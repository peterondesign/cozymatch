import json
import math
import random
from pathlib import Path
import bpy
import bmesh
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
WORK = ROOT / ".park-v2-work"
OUT = ROOT / "public" / "assets" / "park-v2"
OUT.mkdir(parents=True, exist_ok=True)

meta = json.loads((WORK / "park-v2-meta.json").read_text())
bounds = meta["bounds"]
min_x, max_x = bounds["minX"], bounds["maxX"]
min_z, max_z = bounds["minZ"], bounds["maxZ"]
h_min, h_max = meta["heightRange"]

# Reset clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# Load heightmap via Blender image API
hm_img = bpy.data.images.load(str(WORK / "park-heightmap.png"))
hm_w, hm_h = hm_img.size
hm_pixels = list(hm_img.pixels)  # RGBA float flat list, bottom-to-top in Blender!

def sample_height(u: float, v_top_down: float) -> float:
    # v_top_down: 0 at minZ (top of PNG), 1 at maxZ (bottom of PNG)
    # Blender image pixels are stored bottom-to-top, so row 0 = bottom (v_top_down=1)
    px = max(0, min(hm_w - 1, int(round(u * (hm_w - 1)))))
    py = max(0, min(hm_h - 1, int(round((1.0 - v_top_down) * (hm_h - 1)))))
    val = hm_pixels[(py * hm_w + px) * 4]
    return h_min + val * (h_max - h_min)

# 1. Build Sculpted Park Terrain Mesh (160 x 120 grid)
NX, NZ = 160, 120
mesh = bpy.data.meshes.new("ParkTerrainMesh")
obj = bpy.data.objects.new("ParkTerrain", mesh)
scene.collection.objects.link(obj)

bm = bmesh.new()
uv_layer = bm.loops.layers.uv.new("UVMap")

verts = []
for iz in range(NZ + 1):
    v_td = iz / NZ  # 0 at minZ (far), 1 at maxZ (near)
    wz = min_z + v_td * (max_z - min_z)
    row = []
    for ix in range(NX + 1):
        u = ix / NX
        wx = min_x + u * (max_x - min_x)
        wy = sample_height(u, v_td)
        # Blender Z-up -> glTF Y-up mapping: (bx=wx, by=-wz, bz=wy)
        row.append(bm.verts.new((wx, -wz, wy)))
    verts.append(row)

for iz in range(NZ):
    for ix in range(NX):
        v00 = verts[iz][ix]
        v10 = verts[iz][ix + 1]
        v11 = verts[iz + 1][ix + 1]
        v01 = verts[iz + 1][ix]
        # Winding for +Z normal in Blender
        f = bm.faces.new((v01, v11, v10, v00))
        f.smooth = True
        u0, u1 = ix / NX, (ix + 1) / NX
        v0, v1 = 1.0 - iz / NZ, 1.0 - (iz + 1) / NZ
        uvs = [(u0, v1), (u1, v1), (u1, v0), (u0, v0)]
        for loop, uv in zip(f.loops, uvs):
            loop[uv_layer].uv = uv

bm.normal_update()
bm.to_mesh(mesh)
bm.free()

# Smooth pass so river banks & hills are extra buttery
mod = obj.modifiers.new("Smooth", "SMOOTH")
mod.factor = 0.45
mod.iterations = 3
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.object.modifier_apply(modifier="Smooth")

# 2. Bake Velvet Ambient Occlusion with Cycles CPU (1024x768, 16 samples)
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = 16
scene.cycles.use_denoising = False

ao_img = bpy.data.images.new("ParkAO", width=1024, height=768, alpha=False)
bake_mat = bpy.data.materials.new("TerrainBakeMat")
bake_mat.use_nodes = True
nodes = bake_mat.node_tree.nodes
links = bake_mat.node_tree.links
nodes.clear()
out_node = nodes.new("ShaderNodeOutputMaterial")
bsdf = nodes.new("ShaderNodeBsdfPrincipled")
ao_node = nodes.new("ShaderNodeAmbientOcclusion")
ao_node.samples = 16
ao_node.inputs["Distance"].default_value = 3.2
tex_bake = nodes.new("ShaderNodeTexImage")
tex_bake.image = ao_img
links.new(ao_node.outputs["AO"], bsdf.inputs["Base Color"])
links.new(bsdf.outputs["BSDF"], out_node.inputs["Surface"])
obj.data.materials.append(bake_mat)

# Make tex_bake active target for baking
for n in nodes:
    n.select = False
tex_bake.select = True
nodes.active = tex_bake

bpy.ops.object.bake(type="AO")
ao_path = WORK / "park-ao-bake.png"
ao_img.filepath_raw = str(ao_path)
ao_img.file_format = "PNG"
ao_img.save()
print("Baked Blender Cycles AO ->", ao_path)

# Composite Cycles AO cleanly onto albedo pixel-by-pixel for guaranteed glTF 2.0 Base Color export
albedo_img = bpy.data.images.load(str(WORK / "park-ground-albedo.png"))
ao_loaded = bpy.data.images.load(str(ao_path))
aw, ah = albedo_img.size
ao_loaded.scale(aw, ah)
alb_px = list(albedo_img.pixels)
ao_px = list(ao_loaded.pixels)
baked_img = bpy.data.images.new("ParkGroundBaked", width=aw, height=ah, alpha=False)
baked_px = [0.0] * len(alb_px)
for i in range(0, len(alb_px), 4):
    ao_v = 0.58 + 0.42 * ao_px[i]
    baked_px[i] = alb_px[i] * ao_v
    baked_px[i + 1] = alb_px[i + 1] * ao_v
    baked_px[i + 2] = alb_px[i + 2] * ao_v
    baked_px[i + 3] = 1.0
baked_img.pixels.foreach_set(baked_px)
baked_path = WORK / "park-ground-baked.png"
baked_img.filepath_raw = str(baked_path)
baked_img.file_format = "PNG"
baked_img.save()
baked_img.pack()

# Direct single-texture Principled BSDF (100% standard glTF 2.0)
final_mat = bpy.data.materials.new("ParkGroundPBR")
final_mat.use_nodes = True
fn = final_mat.node_tree.nodes
fl = final_mat.node_tree.links
fn.clear()
f_out = fn.new("ShaderNodeOutputMaterial")
f_bsdf = fn.new("ShaderNodeBsdfPrincipled")
f_bsdf.inputs["Roughness"].default_value = 0.94
f_bsdf.inputs["Metallic"].default_value = 0.0
f_alb = fn.new("ShaderNodeTexImage")
f_alb.image = baked_img
fl.new(f_alb.outputs["Color"], f_bsdf.inputs["Base Color"])
fl.new(f_bsdf.outputs["BSDF"], f_out.inputs["Surface"])

obj.data.materials[0] = final_mat

# Faceted bank stones along the land side of the river, sitting on the sculpted terrain
water_img = bpy.data.images.load(str(WORK / "park-water-mask.png"))
water_img.colorspace_settings.name = "Non-Color"
mw, mh = water_img.size
water_px = list(water_img.pixels)  # bottom-to-top rows; list() avoids slow per-item bpy access


def is_water(i, j):
    return water_val(i, j) > 0.5


def water_val(i, j):
    if i < 0 or j < 0 or i >= mw or j >= mh:
        return 0.0
    return water_px[((mh - 1 - j) * mw + i) * 4]


stone_mats = []
for k, (r, g, b) in enumerate([(0.64, 0.59, 0.52), (0.56, 0.52, 0.46), (0.71, 0.66, 0.58)]):
    m = bpy.data.materials.new(f"BankStone{k}")
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (r, g, b, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.88
    stone_mats.append(m)

stone_rng = random.Random(7)
WATER_Y = -0.34
stone_bm = bmesh.new()
stone_count = 0


def add_stone(wx, wz, radius, flatten, lift, at_water_edge=False):
    """One faceted, slightly irregular stone at world (wx, wz), resting on the sculpted terrain."""
    global stone_count
    u = (wx - min_x) / (max_x - min_x)
    v_td = (wz - min_z) / (max_z - min_z)
    wy = sample_height(u, v_td)
    if at_water_edge:
        # Keep curb stones above the water plane (src/park/parkV2Config.ts waterLevel) so they stay visible
        wy = max(wy, WATER_Y)
    res = bmesh.ops.create_icosphere(stone_bm, subdivisions=1, radius=1.0)
    sx = stone_rng.uniform(1.0, 1.3)
    sy = flatten * stone_rng.uniform(0.85, 1.1)
    sz = stone_rng.uniform(0.8, 1.05)
    rot = Matrix.Rotation(stone_rng.uniform(0.0, math.tau), 4, "Z")
    place = Matrix.Translation(Vector((wx, -wz, wy + radius * lift)))
    xform = place @ rot @ Matrix.Diagonal((sx * radius, sy * radius, sz * radius, 1.0))
    for vert in res["verts"]:
        jitter = Vector((stone_rng.uniform(-0.12, 0.12), stone_rng.uniform(-0.12, 0.12), stone_rng.uniform(-0.12, 0.12)))
        vert.co = xform @ (vert.co + jitter)
    mat_index = stone_rng.randrange(len(stone_mats))
    for face in {f for vert in res["verts"] for f in vert.link_faces}:
        face.material_index = mat_index
    stone_count += 1


# Pebble curb hugging the water's edge, on land only (mask ~0), like the reference's rounded bank stones
for j in range(0, mh, 2):
    for i in range(0, mw, 2):
        if water_val(i, j) > 0.08:
            continue
        near_water = any(is_water(i + di, j + dj) for di in range(-5, 6) for dj in range(-5, 6))
        if not near_water or stone_rng.random() > 0.22:
            continue
        u = (i + 0.5) / mw
        v_td = (j + 0.5) / mh
        radius = stone_rng.choice([0.16, 0.2, 0.24]) * stone_rng.uniform(0.85, 1.15)
        add_stone(min_x + u * (max_x - min_x), min_z + v_td * (max_z - min_z), radius, flatten=0.7, lift=0.25, at_water_edge=True)

stone_mesh = bpy.data.meshes.new("BankStonesMesh")
for m in stone_mats:
    stone_mesh.materials.append(m)
stone_bm.normal_update()
stone_bm.to_mesh(stone_mesh)
stone_bm.free()
stone_obj = bpy.data.objects.new("BankStones", stone_mesh)
scene.collection.objects.link(stone_obj)
print("Placed bank stones:", stone_count)

# Export park-terrain.glb (glTF 2.0, Y-up) with terrain + bank stones
bpy.ops.object.select_all(action="DESELECT")
obj.select_set(True)
stone_obj.select_set(True)
terrain_glb = OUT / "park-terrain.glb"
bpy.ops.export_scene.gltf(
    filepath=str(terrain_glb),
    use_selection=True,
    export_format="GLB",
    export_yup=True,
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
)
print("Exported Blender terrain GLB ->", terrain_glb)

# 3. Build 3 Layered Rolling Horizon Hill Ribbons -> park-horizon.glb
bpy.ops.object.select_all(action="DESELECT")
horizon_objs = []
for layer in meta["horizon"]["layers"]:
    name = layer["name"]
    z_world = layer["z"]
    base_y = layer["baseY"]
    amp = layer["amp"]
    phase = layer["phase"]
    freq = layer["freq"]
    col = layer["color"]

    hmesh = bpy.data.meshes.new(name + "_mesh")
    hobj = bpy.data.objects.new(name, hmesh)
    scene.collection.objects.link(hobj)
    hbm = bmesh.new()

    segs = 72
    half_w = abs(z_world) * 1.45
    top_verts = []
    bot_verts = []
    for i in range(segs + 1):
        u = i / segs
        wx = -half_w + u * (half_w * 2.0)
        wy_top = (
            base_y
            + amp * (0.5 + 0.5 * math.sin(wx * freq + phase))
            + amp * 0.35 * math.cos(wx * freq * 1.85 - phase * 0.7)
        )
        wy_bot = -8.0
        top_verts.append(hbm.verts.new((wx, -z_world, wy_top)))
        bot_verts.append(hbm.verts.new((wx, -z_world, wy_bot)))

    for i in range(segs):
        f = hbm.faces.new((bot_verts[i], bot_verts[i + 1], top_verts[i + 1], top_verts[i]))
        f.smooth = True

    hbm.normal_update()
    hbm.to_mesh(hmesh)
    hbm.free()

    hmat = bpy.data.materials.new(name + "_mat")
    hmat.use_nodes = True
    bs = hmat.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value = (col[0], col[1], col[2], 1.0)
    bs.inputs["Roughness"].default_value = 0.96
    hobj.data.materials.append(hmat)
    hobj.select_set(True)
    horizon_objs.append(hobj)

horizon_glb = OUT / "park-horizon.glb"
bpy.ops.export_scene.gltf(
    filepath=str(horizon_glb),
    use_selection=True,
    export_format="GLB",
    export_yup=True,
    export_normals=True,
    export_materials="EXPORT",
)
print("Exported Blender horizon GLB ->", horizon_glb)
