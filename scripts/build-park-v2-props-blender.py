import math
import random
from pathlib import Path
import bpy
import bmesh
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets" / "park-v2"
OUT.mkdir(parents=True, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.75, metallic=0.0, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
    return mat


def add_box(name, size, loc, mat, rot=(0, 0, 0), bevel_w=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel_w > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel_w
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier="Bevel")
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def add_cyl(name, r, h, loc, mat, rot=(0, 0, 0), segs=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=segs, radius=r, depth=h, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def add_sphere(name, r, loc, mat, scale=(1, 1, 1), segs=20, rings=14):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def add_leaf_neon_outline(*leaves, y, mat, half_w, length, samples=22, bevel=0.024):
    """Neon outline of matcha leaves (plus midrib) as a beveled curve converted to mesh.

    Each leaf is given as ((base_x, base_z), (tip_x, tip_z)) in world XZ; the curve lies in
    the XZ plane at Blender y=`y` (the gable face) so it reads as a flat emblem from the camera.
    """
    curve = bpy.data.curves.new("LeafNeonCurve", type="CURVE")
    curve.dimensions = "2D"
    curve.bevel_depth = bevel
    curve.bevel_resolution = 3
    curve.fill_mode = "NONE"
    for (bx, bz), (tx, tz) in leaves:
        dx, dz = tx - bx, tz - bz
        d_len = math.hypot(dx, dz)
        ux, uz = dx / d_len, dz / d_len
        nx, nz = -uz, ux
        outline = []
        for i in range(samples + 1):  # upper edge, base -> tip
            t = i / samples
            w = half_w * (math.sin(math.pi * t) ** 0.85) * (1.0 - 0.18 * t)
            s = length * t
            outline.append((bx + ux * s + nx * w, bz + uz * s + nz * w))
        for i in range(samples, -1, -1):  # lower edge, tip -> base
            t = i / samples
            w = half_w * (math.sin(math.pi * t) ** 0.85) * (1.0 - 0.18 * t)
            s = length * t
            outline.append((bx + ux * s - nx * w, bz + uz * s - nz * w))
        spline = curve.splines.new("POLY")
        spline.points.add(len(outline) - 1)
        for p, (px, pz) in zip(spline.points, outline):
            p.co = (px, pz, 0.0, 1.0)
        spline.use_cyclic_u = True
        # Midrib: a short open line from base towards tip
        rib = curve.splines.new("POLY")
        rib.points.add(1)
        for p, t in zip(rib.points, (0.06, 0.92)):
            p.co = (bx + ux * length * t, bz + uz * length * t, 0.0, 1.0)
    obj = bpy.data.objects.new("LeafNeon", curve)
    bpy.context.scene.collection.objects.link(obj)
    obj.rotation_euler = (math.radians(90), 0.0, 0.0)  # local +Y -> world +Z (upright on the gable)
    obj.location = (0.0, y, 0.0)
    obj.data.materials.append(mat)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    obj = bpy.context.view_layer.objects.active
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def export_all(filename):
    bpy.ops.object.select_all(action="SELECT")
    dest = OUT / filename
    bpy.ops.export_scene.gltf(
        filepath=str(dest),
        use_selection=True,
        export_format="GLB",
        export_yup=True,
        export_normals=True,
        export_materials="EXPORT",
    )
    print(f"Blender exported -> {dest.relative_to(ROOT)} ({dest.stat().st_size} bytes)")


# ============================================================
# 1. ARCHED-ROOF GROCER PAVILION (park-grocer.glb)
#    Exact 1:1 architecture matching top-left of Park_v2.webp
# ============================================================
def build_grocer():
    clear_scene()
    m_roof = make_mat("GrocerRoof", (0.37, 0.48, 0.30), roughness=0.78)
    m_roof_trim = make_mat("GrocerTrim", (0.48, 0.56, 0.34), roughness=0.72)
    m_wall = make_mat("GrocerWall", (0.93, 0.85, 0.69), roughness=0.82)
    m_wood = make_mat("GrocerWood", (0.64, 0.42, 0.22), roughness=0.72)
    m_dark_wood = make_mat("GrocerDarkWood", (0.36, 0.24, 0.14), roughness=0.75)
    m_interior = make_mat("GrocerGlow", (1.0, 0.84, 0.55), roughness=0.9, emission=(1.0, 0.78, 0.42), emission_strength=1.4)
    m_glass = make_mat("GrocerGlass", (0.92, 0.96, 0.98), roughness=0.12, alpha=0.22)
    m_stripe_g = make_mat("AwningGreen", (0.42, 0.56, 0.28), roughness=0.82)
    m_stripe_c = make_mat("AwningCream", (0.96, 0.92, 0.80), roughness=0.82)
    m_leaf_glow = make_mat("LeafNeon", (0.95, 1.0, 0.82), roughness=0.2, emission=(0.90, 1.0, 0.72), emission_strength=2.6)
    m_lamp = make_mat("WallLamp", (1.0, 0.90, 0.62), roughness=0.2, emission=(1.0, 0.82, 0.42), emission_strength=2.4)
    m_pot = make_mat("Pot", (0.72, 0.44, 0.26), roughness=0.78)
    m_foliage = make_mat("Shrub", (0.44, 0.60, 0.26), roughness=0.85)
    m_fruits = [
        make_mat("FruitRed", (0.86, 0.24, 0.20), roughness=0.5),
        make_mat("FruitOrange", (0.94, 0.58, 0.16), roughness=0.5),
        make_mat("FruitYellow", (0.95, 0.82, 0.22), roughness=0.5),
        make_mat("FruitGreen", (0.48, 0.72, 0.26), roughness=0.5),
    ]

    # Note: In Blender Z is up, -Y faces camera (+Z in Three.js)
    # Stone plinth base
    add_box("Base", (6.8, 4.4, 0.24), (0, 0, 0.12), make_mat("Plinth", (0.78, 0.72, 0.60), roughness=0.9), bevel_w=0.04)

    # Back & side walls
    add_box("BackWall", (6.4, 0.28, 2.55), (0, 1.85, 1.48), m_wall, bevel_w=0.03)
    add_box("LeftWallBack", (0.28, 1.4, 2.55), (-3.06, 1.2, 1.48), m_wall, bevel_w=0.03)
    add_box("RightWallBack", (0.28, 1.4, 2.55), (3.06, 1.2, 1.48), m_wall, bevel_w=0.03)
    # Front corner pillars
    add_box("LeftPillar", (0.58, 0.34, 2.55), (-2.92, -1.85, 1.48), m_wall, bevel_w=0.04)
    add_box("RightPillar", (0.58, 0.34, 2.55), (2.92, -1.85, 1.48), m_wall, bevel_w=0.04)
    # Warm glowing interior backdrop & floor
    add_box("InteriorFloor", (6.0, 3.6, 0.08), (0, 0, 0.26), m_wood)
    add_box("InteriorBackGlow", (5.9, 0.06, 2.3), (0, 1.65, 1.45), m_interior)

    # Interior wooden produce racks visible through glass!
    for rx, ry, fi in [(-1.85, -0.35, 0), (-0.75, 0.15, 1), (0.85, 0.15, 2), (1.85, -0.35, 3)]:
        add_box(f"Rack_{rx}", (1.15, 0.72, 0.85), (rx, ry, 0.68), m_wood, bevel_w=0.02)
        for k in range(5):
            add_sphere(f"F_{rx}_{k}", 0.13, (rx - 0.36 + k * 0.18, ry - 0.12, 1.14), m_fruits[(fi + k) % 4], segs=10, rings=8)

    # Front glass storefront mullions & glass pane
    add_box("GlassFront", (5.2, 0.04, 2.2), (0, -1.82, 1.38), m_glass)
    for mx in [-2.6, -1.5, -0.55, 0.55, 1.5, 2.6]:
        add_box(f"Mullion_{mx}", (0.08, 0.10, 2.35), (mx, -1.84, 1.42), m_dark_wood)
    add_box("DoorHeader", (5.4, 0.12, 0.12), (0, -1.84, 2.48), m_dark_wood)

    # Curved arched olive-green barrel roof (exact signature silhouette of Park_v2.webp!)
    bm = bmesh.new()
    segs_arch = 24
    half_w = 3.55
    depth = 4.6
    arch_h = 1.42
    thick = 0.24
    rings_front_o, rings_back_o = [], []
    rings_front_i, rings_back_i = [], []
    for i in range(segs_arch + 1):
        u = (i / segs_arch) * 2.0 - 1.0  # -1..1
        x = u * half_w
        z = 2.68 + arch_h * (1.0 - u * u)
        rings_front_o.append(bm.verts.new((x, -depth / 2, z + thick)))
        rings_back_o.append(bm.verts.new((x, depth / 2, z + thick)))
        rings_front_i.append(bm.verts.new((x, -depth / 2, z)))
        rings_back_i.append(bm.verts.new((x, depth / 2, z)))
    for i in range(segs_arch):
        bm.faces.new((rings_front_o[i], rings_front_o[i + 1], rings_back_o[i + 1], rings_back_o[i]))
        bm.faces.new((rings_back_i[i], rings_back_i[i + 1], rings_front_i[i + 1], rings_front_i[i]))
        bm.faces.new((rings_front_i[i], rings_front_i[i + 1], rings_front_o[i + 1], rings_front_o[i]))
        bm.faces.new((rings_back_o[i], rings_back_o[i + 1], rings_back_i[i + 1], rings_back_i[i]))
    bm.faces.new((rings_front_i[0], rings_front_o[0], rings_back_o[0], rings_back_i[0]))
    bm.faces.new((rings_back_i[-1], rings_back_o[-1], rings_front_o[-1], rings_front_i[-1]))
    # Gable front & back infill
    mesh_roof = bpy.data.meshes.new("ArchedRoofMesh")
    bm.normal_update()
    bm.to_mesh(mesh_roof)
    bm.free()
    roof_obj = bpy.data.objects.new("ArchedRoof", mesh_roof)
    bpy.context.scene.collection.objects.link(roof_obj)
    roof_obj.data.materials.append(m_roof)
    for p in roof_obj.data.polygons:
        p.use_smooth = True

    # Front gable tympanum wall (green arch panel holding the glowing leaf emblem)
    bm_g = bmesh.new()
    top_v = []
    bot_v = []
    for i in range(segs_arch + 1):
        u = (i / segs_arch) * 2.0 - 1.0
        x = u * (half_w - 0.16)
        z = 2.66 + arch_h * (1.0 - u * u)
        top_v.append(bm_g.verts.new((x, -2.02, z)))
        bot_v.append(bm_g.verts.new((x, -2.02, 2.55)))
    for i in range(segs_arch):
        bm_g.faces.new((bot_v[i], bot_v[i + 1], top_v[i + 1], top_v[i]))
    mesh_g = bpy.data.meshes.new("GableMesh")
    bm_g.normal_update()
    bm_g.to_mesh(mesh_g)
    bm_g.free()
    g_obj = bpy.data.objects.new("Gable", mesh_g)
    bpy.context.scene.collection.objects.link(g_obj)
    g_obj.data.materials.append(m_roof_trim)

    # Glowing twin matcha leaves on the front gable: neon outlines with midribs, drawn in the XZ plane
    add_leaf_neon_outline(
        [(0.0, 3.22), (-0.62, 3.98)], [(0.0, 3.22), (0.62, 3.98)],
        y=-2.14, mat=m_leaf_glow, half_w=0.24, length=0.86,
    )

    # Striped green-and-cream awning above storefront
    strips = 11
    sw = 5.4 / strips
    for i in range(strips):
        sx = -2.7 + sw * (i + 0.5)
        add_box(f"Awning_{i}", (sw - 0.01, 0.92, 0.08), (sx, -2.26, 2.48), m_stripe_g if i % 2 == 0 else m_stripe_c, rot=(0.36, 0, 0), bevel_w=0.015)

    # Outdoor wooden fruit crates in front left
    for cx, fi in [(-2.05, 0), (-1.15, 1)]:
        add_box(f"OutCrate_{cx}", (0.82, 0.62, 0.58), (cx, -2.35, 0.36), m_wood, bevel_w=0.025)
        for k in range(4):
            add_sphere(f"OF_{cx}_{k}", 0.11, (cx - 0.22 + k * 0.14, -2.35, 0.68), m_fruits[(fi + k % 2) % 4], segs=10, rings=8)

    # Two warm wall sconces & potted corner plants
    for sx in [-2.92, 2.92]:
        add_box(f"Sconce_{sx}", (0.22, 0.22, 0.34), (sx, -2.10, 1.88), m_lamp, bevel_w=0.03)
        add_cyl(f"Pot_{sx}", 0.26, 0.38, (sx * 0.96, -2.25, 0.26), m_pot, segs=14)
        add_sphere(f"Shrub_{sx}", 0.34, (sx * 0.96, -2.25, 0.62), m_foliage, scale=(1.1, 1.0, 0.85), segs=12, rings=10)

    export_all("park-grocer.glb")


# ============================================================
# 2. WOODEN MATCHA TEA KIOSK (park-kiosk.glb)
#    Exact 1:1 match to top-right kiosk in Park_v2.webp
# ============================================================
def build_kiosk():
    clear_scene()
    m_cedar = make_mat("KioskCedar", (0.67, 0.45, 0.25), roughness=0.78)
    m_roof = make_mat("KioskRoof", (0.50, 0.32, 0.18), roughness=0.75)
    m_dark = make_mat("KioskDark", (0.34, 0.22, 0.13), roughness=0.78)
    m_counter = make_mat("KioskCounter", (0.80, 0.58, 0.34), roughness=0.72)
    m_glow = make_mat("KioskGlow", (1.0, 0.86, 0.58), roughness=0.8, emission=(1.0, 0.78, 0.42), emission_strength=1.5)
    m_cup_neon = make_mat("CupNeon", (0.98, 0.96, 0.82), roughness=0.2, emission=(1.0, 0.92, 0.65), emission_strength=2.8)
    m_stripe_g = make_mat("KioskAwningG", (0.44, 0.58, 0.29), roughness=0.82)
    m_stripe_c = make_mat("KioskAwningC", (0.96, 0.92, 0.80), roughness=0.82)
    m_lamp = make_mat("KioskLamp", (1.0, 0.90, 0.62), roughness=0.2, emission=(1.0, 0.82, 0.42), emission_strength=2.5)
    m_skin = make_mat("BaristaSkin", (0.95, 0.78, 0.63), roughness=0.65)
    m_hair = make_mat("BaristaHair", (0.32, 0.20, 0.14), roughness=0.75)
    m_shirt = make_mat("BaristaShirt", (0.95, 0.91, 0.82), roughness=0.8)
    m_bin = make_mat("TrashGreen", (0.38, 0.52, 0.28), roughness=0.75)
    m_chalk = make_mat("Chalkboard", (0.20, 0.24, 0.21), roughness=0.92)

    # Kiosk main body + glowing recessed window
    add_box("Body", (3.2, 2.2, 2.15), (0, 0, 1.08), m_cedar, bevel_w=0.05)
    add_box("WindowGlow", (2.45, 0.10, 0.95), (0, -1.06, 1.38), m_glow)
    add_box("CounterTop", (2.8, 0.62, 0.12), (0, -1.24, 0.92), m_counter, bevel_w=0.03)
    add_box("CounterFront", (2.65, 0.45, 0.86), (0, -1.18, 0.44), m_cedar, bevel_w=0.03)

    # Friendly barista inside window + drink & orange mound on counter
    add_cyl("BaristaBody", 0.20, 0.42, (0, -0.94, 1.15), m_shirt, segs=14)
    add_sphere("BaristaHead", 0.21, (0, -0.94, 1.50), m_skin, segs=16, rings=12)
    add_sphere("BaristaHair", 0.22, (0, -0.88, 1.56), m_hair, scale=(1.02, 0.95, 0.82), segs=14, rings=10)
    add_cyl("IcedMatcha", 0.08, 0.24, (-0.72, -1.28, 1.10), make_mat("DrinkGreen", (0.55, 0.74, 0.28), roughness=0.3), segs=12)
    add_sphere("Oranges", 0.14, (0.68, -1.26, 1.04), make_mat("Orange", (0.94, 0.56, 0.15), roughness=0.5), scale=(1.3, 1.0, 0.85), segs=12, rings=10)

    # Striped green-and-cream awning
    strips = 7
    sw = 2.8 / strips
    for i in range(strips):
        sx = -1.4 + sw * (i + 0.5)
        add_box(f"KAwning_{i}", (sw - 0.01, 0.82, 0.07), (sx, -1.42, 1.98), m_stripe_g if i % 2 == 0 else m_stripe_c, rot=(0.35, 0, 0), bevel_w=0.012)

    # Pitched cedar gable roof
    add_box("RoofL", (2.15, 2.75, 0.14), (-0.92, 0, 2.58), m_roof, rot=(0, -0.46, 0), bevel_w=0.03)
    add_box("RoofR", (2.15, 2.75, 0.14), (0.92, 0, 2.58), m_roof, rot=(0, 0.46, 0), bevel_w=0.03)
    add_cyl("Ridge", 0.08, 2.82, (0, 0, 3.04), m_dark, rot=(math.pi / 2, 0, 0), segs=12)

    # Front gable prism holding glowing matcha cup emblem
    bm = bmesh.new()
    v1 = bm.verts.new((-1.55, -1.12, 2.15))
    v2 = bm.verts.new((1.55, -1.12, 2.15))
    v3 = bm.verts.new((0.0, -1.12, 2.98))
    v4 = bm.verts.new((-1.55, 1.12, 2.15))
    v5 = bm.verts.new((1.55, 1.12, 2.15))
    v6 = bm.verts.new((0.0, 1.12, 2.98))
    bm.faces.new((v1, v2, v3))
    bm.faces.new((v5, v4, v6))
    bm.faces.new((v1, v3, v6, v4))
    bm.faces.new((v2, v5, v6, v3))
    gmesh = bpy.data.meshes.new("KioskGableMesh")
    bm.normal_update(); bm.to_mesh(gmesh); bm.free()
    gobj = bpy.data.objects.new("KioskGable", gmesh)
    bpy.context.scene.collection.objects.link(gobj)
    gobj.data.materials.append(m_cedar)

    # Glowing 3D neon cup outline on gable front
    add_cyl("NeonCup", 0.22, 0.46, (0, -1.20, 2.52), m_cup_neon, segs=12)
    add_cyl("NeonStraw", 0.035, 0.28, (0.08, -1.22, 2.84), m_cup_neon, rot=(0, 0.22, 0), segs=8)

    # Two warm wall lanterns
    for sx in [-1.38, 1.38]:
        add_box(f"KLamp_{sx}", (0.20, 0.20, 0.30), (sx, -1.22, 1.56), m_lamp, bevel_w=0.025)

    # A-frame chalkboard sign on right + green bin & potted plant on left
    add_box("ChalkF", (0.64, 0.06, 0.88), (2.05, -1.05, 0.44), m_dark, rot=(0.20, 0, -0.25), bevel_w=0.015)
    add_box("ChalkB", (0.64, 0.06, 0.88), (2.12, -0.82, 0.44), m_dark, rot=(-0.20, 0, -0.25), bevel_w=0.015)
    add_box("ChalkFace", (0.50, 0.02, 0.70), (2.02, -1.09, 0.46), m_chalk, rot=(0.20, 0, -0.25))
    add_cyl("GreenBin", 0.24, 0.64, (-2.12, -0.58, 0.32), m_bin, segs=14)
    add_cyl("KPot", 0.24, 0.34, (-1.62, -1.16, 0.17), make_mat("KPotM", (0.72, 0.44, 0.26), roughness=0.8), segs=14)
    add_sphere("KShrub", 0.30, (-1.62, -1.16, 0.48), make_mat("KShrubM", (0.45, 0.60, 0.28), roughness=0.85), segs=12, rings=10)

    export_all("park-kiosk.glb")


# ============================================================
# 3. 4-LANTERN ARCHED WOODEN BRIDGE (park-bridge.glb)
# ============================================================
def build_bridge():
    clear_scene()
    m_wood = make_mat("BridgeWood", (0.70, 0.46, 0.25), roughness=0.74)
    m_plank = make_mat("BridgePlank", (0.78, 0.56, 0.33), roughness=0.78)
    m_dark = make_mat("BridgeDark", (0.46, 0.29, 0.15), roughness=0.78)
    m_lantern = make_mat("BridgeLantern", (1.0, 0.92, 0.64), roughness=0.18, emission=(1.0, 0.82, 0.40), emission_strength=3.0)

    span = 5.4
    width = 2.05
    arch_h = 0.92
    n_planks = 18

    # Slatted arched wooden deck
    for i in range(n_planks):
        u = ((i + 0.5) / n_planks) * 2.0 - 1.0  # -1..1
        x = u * (span * 0.5)
        z = arch_h * (1.0 - u * u)
        slope = math.atan(-2.0 * arch_h * u / (span * 0.5))
        add_box(f"Plank_{i}", (span / n_planks - 0.03, width, 0.11), (x, 0, z), m_plank, rot=(0, -slope, 0), bevel_w=0.015)

    # Curved side stringers & handrails
    for sy in [-width * 0.5, width * 0.5]:
        for i in range(14):
            u = ((i + 0.5) / 14) * 2.0 - 1.0
            x = u * (span * 0.5)
            z = arch_h * (1.0 - u * u)
            slope = math.atan(-2.0 * arch_h * u / (span * 0.5))
            # Lower arch beam
            add_box(f"Beam_{sy}_{i}", (span / 14 + 0.04, 0.16, 0.24), (x, sy, z - 0.06), m_wood, rot=(0, -slope, 0), bevel_w=0.02)
            # Upper curved handrail
            add_box(f"Rail_{sy}_{i}", (span / 14 + 0.04, 0.14, 0.12), (x, sy, z + 0.72), m_wood, rot=(0, -slope, 0), bevel_w=0.02)
            # Vertical balusters
            if i % 2 == 1:
                add_box(f"Bal_{sy}_{i}", (0.10, 0.10, 0.68), (x, sy, z + 0.36), m_dark, bevel_w=0.015)

        # 4 Corner Lantern Posts with glowing amber caps!
        for sx in [-span * 0.5, span * 0.5]:
            add_box(f"Post_{sx}_{sy}", (0.24, 0.24, 1.05), (sx, sy, 0.42), m_wood, bevel_w=0.03)
            add_box(f"Lantern_{sx}_{sy}", (0.20, 0.20, 0.24), (sx, sy, 1.05), m_lantern, bevel_w=0.02)
            add_box(f"Cap_{sx}_{sy}", (0.28, 0.28, 0.07), (sx, sy, 1.20), m_dark, bevel_w=0.015)

    export_all("park-bridge.glb")


# ============================================================
# 4. FENCED VEGETABLE / MATCHA GARDEN PLOT (park-garden.glb)
# ============================================================
def build_garden():
    clear_scene()
    m_wood = make_mat("FenceWood", (0.64, 0.43, 0.23), roughness=0.80)
    m_soil = make_mat("Soil", (0.38, 0.27, 0.17), roughness=0.95)
    m_leaf1 = make_mat("Cabbage1", (0.46, 0.66, 0.27), roughness=0.82)
    m_leaf2 = make_mat("Cabbage2", (0.58, 0.76, 0.33), roughness=0.82)

    gw, gd = 3.8, 2.7
    add_box("SoilBed", (gw - 0.18, gd - 0.18, 0.16), (0, 0, 0.08), m_soil, bevel_w=0.04)

    # Chunky rounded wooden fence posts & double rails
    post_xs = [-gw / 2, -gw / 6, gw / 6, gw / 2]
    post_ys = [-gd / 2, 0.0, gd / 2]
    for px in post_xs:
        for py in [-gd / 2, gd / 2]:
            add_cyl(f"P_{px}_{py}", 0.08, 0.76, (px, py, 0.38), m_wood, segs=12)
    for py in post_ys:
        for px in [-gw / 2, gw / 2]:
            add_cyl(f"PS_{px}_{py}", 0.08, 0.76, (px, py, 0.38), m_wood, segs=12)

    for rz in [0.28, 0.56]:
        for py in [-gd / 2, gd / 2]:
            add_box(f"RH_{py}_{rz}", (gw + 0.08, 0.09, 0.10), (0, py, rz), m_wood, bevel_w=0.02)
        for px in [-gw / 2, gw / 2]:
            add_box(f"RV_{px}_{rz}", (0.09, gd + 0.08, 0.10), (px, 0, rz), m_wood, bevel_w=0.02)

    # 3x3 neat rows of leafy matcha/cabbage rosettes
    for r in range(3):
        for c in range(3):
            cx = -1.1 + c * 1.1
            cy = -0.78 + r * 0.78
            add_sphere(f"Core_{r}_{c}", 0.22, (cx, cy, 0.24), m_leaf2, scale=(1.1, 1.1, 0.75), segs=12, rings=10)
            for k in range(5):
                a = (k / 5.0) * math.tau + r * 0.4
                add_sphere(f"Lf_{r}_{c}_{k}", 0.16, (cx + math.cos(a) * 0.20, cy + math.sin(a) * 0.20, 0.22), m_leaf1, scale=(1.2, 0.9, 0.65), segs=10, rings=8)

    export_all("park-garden.glb")


# ============================================================
# 5. STYLIZED PIXAR TREES, BUSH, BOULDER, BENCH, LAMP
# ============================================================
def build_tree(filename, trunk_col, canopy_cols, height=3.8, puffs=None):
    clear_scene()
    m_trunk = make_mat("Bark", trunk_col, roughness=0.88)
    m_can = [make_mat(f"Canopy_{i}", col, roughness=0.84) for i, col in enumerate(canopy_cols)]

    # Tapered organic trunk + flared root base + 2 subtle branches
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.34, radius2=0.18, depth=height * 0.58, location=(0, 0, height * 0.29))
    tr = bpy.context.active_object
    tr.data.materials.append(m_trunk)
    for p in tr.data.polygons:
        p.use_smooth = True
    add_cyl("BranchL", 0.11, 0.9, (-0.32, 0, height * 0.50), m_trunk, rot=(0, 0.55, 0), segs=10)
    add_cyl("BranchR", 0.10, 0.85, (0.30, 0.08, height * 0.52), m_trunk, rot=(-0.15, -0.52, 0), segs=10)

    # Multi-puff plush Disney/Pixar canopy
    for idx, (x, y, z, r, ci) in enumerate(puffs):
        add_sphere(f"Puff_{idx}", r, (x, y, z), m_can[ci % len(m_can)], scale=(1.08, 1.02, 0.88), segs=18, rings=14)

    export_all(filename)


def build_bush():
    clear_scene()
    m1 = make_mat("Bush1", (0.48, 0.61, 0.28), roughness=0.86)
    m2 = make_mat("Bush2", (0.56, 0.68, 0.33), roughness=0.86)
    puffs = [
        (0.0, 0.0, 0.42, 0.50, m2),
        (-0.42, 0.12, 0.30, 0.36, m1),
        (0.40, -0.10, 0.32, 0.38, m1),
        (0.08, -0.34, 0.28, 0.32, m2),
        (-0.18, 0.34, 0.30, 0.34, m2),
        (0.18, 0.22, 0.58, 0.34, m2),
    ]
    for i, (x, y, z, r, m) in enumerate(puffs):
        add_sphere(f"BP_{i}", r, (x, y, z), m, scale=(1.05, 1.05, 0.90), segs=16, rings=12)
    export_all("park-bush.glb")


def build_boulder():
    clear_scene()
    m_stone = make_mat("Boulder", (0.64, 0.63, 0.62), roughness=0.88)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.68, location=(0, 0, 0.34))
    obj = bpy.context.active_object
    rng = random.Random(11)
    for v in obj.data.vertices:
        v.co.x *= 1.25 + rng.uniform(-0.08, 0.08)
        v.co.y *= 0.95 + rng.uniform(-0.08, 0.08)
        v.co.z = max(-0.34, v.co.z * 0.72 + rng.uniform(-0.04, 0.04))
    obj.data.materials.append(m_stone)
    for p in obj.data.polygons:
        p.use_smooth = True
    export_all("park-boulder.glb")


def build_bench():
    clear_scene()
    m_wood = make_mat("BenchWood", (0.72, 0.48, 0.26), roughness=0.76)
    m_iron = make_mat("BenchIron", (0.24, 0.24, 0.25), roughness=0.55, metallic=0.35)
    # Slatted seat & backrest
    for i, sy in enumerate([-0.18, 0.0, 0.18]):
        add_box(f"Seat_{i}", (1.65, 0.14, 0.06), (0, sy, 0.44), m_wood, bevel_w=0.015)
    for i, sz in enumerate([0.66, 0.84]):
        add_box(f"Back_{i}", (1.65, 0.06, 0.14), (0, 0.26, sz), m_wood, rot=(0.14, 0, 0), bevel_w=0.015)
    # Legs & armrests
    for sx in [-0.68, 0.68]:
        add_box(f"LegF_{sx}", (0.07, 0.07, 0.44), (sx, -0.20, 0.22), m_iron, bevel_w=0.01)
        add_box(f"LegB_{sx}", (0.07, 0.07, 0.88), (sx, 0.24, 0.44), m_iron, bevel_w=0.01)
        add_box(f"Arm_{sx}", (0.08, 0.46, 0.06), (sx, 0.02, 0.62), m_iron, bevel_w=0.012)
    export_all("park-bench.glb")


def build_lamp():
    clear_scene()
    m_iron = make_mat("LampIron", (0.22, 0.22, 0.24), roughness=0.50, metallic=0.45)
    m_glow = make_mat("LampGlow", (1.0, 0.93, 0.70), roughness=0.15, emission=(1.0, 0.84, 0.44), emission_strength=3.2)
    add_cyl("Pedestal", 0.15, 0.24, (0, 0, 0.12), m_iron, segs=12)
    add_cyl("Pole", 0.055, 2.05, (0, 0, 1.15), m_iron, segs=12)
    add_cyl("Collar", 0.12, 0.08, (0, 0, 2.16), m_iron, segs=12)
    add_cyl("Bulb", 0.16, 0.34, (0, 0, 2.38), m_glow, segs=8)
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.25, radius2=0.04, depth=0.20, location=(0, 0, 2.64))
    cap = bpy.context.active_object
    cap.data.materials.append(m_iron)
    export_all("park-lamp.glb")


build_grocer()
build_kiosk()
build_bridge()
build_garden()
build_tree(
    "park-cherry-tree.glb",
    trunk_col=(0.48, 0.32, 0.22),
    canopy_cols=[(0.96, 0.68, 0.72), (0.99, 0.78, 0.80), (0.90, 0.56, 0.63)],
    height=3.9,
    puffs=[
        (0.0, 0.0, 2.85, 0.95, 0),
        (-0.82, 0.12, 2.45, 0.74, 2),
        (0.84, -0.10, 2.50, 0.76, 1),
        (0.08, -0.68, 2.42, 0.68, 0),
        (-0.18, 0.65, 2.52, 0.72, 1),
        (-0.48, -0.35, 3.05, 0.68, 1),
        (0.52, 0.32, 3.02, 0.66, 0),
        (0.0, 0.0, 3.38, 0.64, 1),
    ],
)
build_tree(
    "park-oak-tree.glb",
    trunk_col=(0.46, 0.31, 0.20),
    canopy_cols=[(0.52, 0.64, 0.30), (0.62, 0.73, 0.37), (0.44, 0.55, 0.25)],
    height=4.0,
    puffs=[
        (0.0, 0.0, 2.88, 0.98, 0),
        (-0.85, 0.15, 2.42, 0.76, 2),
        (0.86, -0.08, 2.46, 0.78, 1),
        (0.10, -0.68, 2.38, 0.70, 0),
        (-0.20, 0.66, 2.48, 0.72, 1),
        (-0.46, -0.28, 3.12, 0.68, 1),
        (0.48, 0.28, 3.08, 0.66, 0),
        (0.0, 0.0, 3.45, 0.66, 1),
    ],
)
build_bush()
build_boulder()
build_bench()
build_lamp()
print("All Layer 3 Blender GLB hero props built successfully!")
