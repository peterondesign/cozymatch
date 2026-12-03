"""Builds the chibi park visitor as an articulated GLB (public/assets/park-v2/park-character.glb).

Each body part is a separate named node under a pivot (Head, ArmL, ArmR, LegL, LegR), so the
runtime can pose walk/sit/wave by rotating pivots and recolour per look through role-named
materials (Skin, Hair, Top, Pants, Shoes, Bag). Optional accessories are their own nodes
(Ponytail, Glasses, Sunglasses, Backpack, Tote, Cup) that the runtime toggles per look.

Blender Z-up; the figure faces Blender -Y, which becomes +Z in glTF, the park's facing convention.
Proportions are chibi: head ~ 1/2.2 of total height, short legs, tapered sweater.
"""
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets" / "park-v2"
OUT.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)

MATS = {}


def make_mat(name, color, roughness=0.8):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    MATS[name] = mat


make_mat("Skin", (0.96, 0.82, 0.66), 0.6)
make_mat("Hair", (0.30, 0.20, 0.14), 0.78)
make_mat("Top", (0.45, 0.50, 0.36), 0.82)
make_mat("Pants", (0.70, 0.60, 0.45), 0.82)
make_mat("Shoes", (0.95, 0.94, 0.90), 0.6)
make_mat("Bag", (0.93, 0.89, 0.80), 0.85)
make_mat("Eye", (0.14, 0.09, 0.06), 0.2)
make_mat("Cheek", (0.94, 0.56, 0.54), 0.7)
make_mat("Glass", (0.24, 0.17, 0.12), 0.4)
make_mat("CupGreen", (0.55, 0.72, 0.29), 0.35)


def smooth(obj, mat_name):
    obj.data.materials.append(MATS[mat_name])
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def attach(obj, name, parent, loc, scale=None):
    obj.name = name
    obj.location = loc
    if scale is not None:
        obj.scale = scale
    if parent is not None:
        obj.parent = parent  # location stays local to the pivot (identity parent inverse)
    return obj


def sphere(name, r, loc, mat, parent=None, scale=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=r)
    return attach(smooth(bpy.context.active_object, mat), name, parent, loc, scale)


def cone(name, r_bottom, r_top, depth, loc, mat, parent=None):
    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=r_bottom, radius2=r_top, depth=depth)
    return attach(smooth(bpy.context.active_object, mat), name, parent, loc)


def cylinder(name, r, depth, loc, mat, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=r, depth=depth)
    return attach(smooth(bpy.context.active_object, mat), name, parent, loc)


def box(name, size, loc, mat, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0)
    return attach(smooth(bpy.context.active_object, mat), name, parent, loc, scale=size)


def ring(name, major, minor, loc, mat, parent=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=24, minor_segments=8)
    obj = attach(smooth(bpy.context.active_object, mat), name, parent, loc)
    obj.rotation_euler = (1.5707963, 0.0, 0.0)  # lie in the XZ plane so the ring faces the front
    return obj


def pivot(name, loc, parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.12
    bpy.context.scene.collection.objects.link(obj)
    return attach(obj, name, parent, loc)


# --- Body (static root) ---
cone("Torso", 0.22, 0.19, 0.46, (0.0, 0.0, 0.83), "Top")
cylinder("Pants", 0.225, 0.16, (0.0, 0.0, 0.6), "Pants")
box("Backpack", (0.30, 0.14, 0.36), (0.0, 0.20, 0.86), "Bag")

# --- Head: big round head, sculpted hair clumps, dot eyes, rosy cheeks ---
head = pivot("Head", (0.0, 0.0, 1.08))
sphere("Skull", 0.32, (0.0, 0.0, 0.2), "Skin", head, scale=(1.0, 0.96, 1.04))
sphere("HairCap", 0.345, (0.0, 0.035, 0.24), "Hair", head, scale=(1.0, 0.96, 0.95))
sphere("BangL", 0.13, (-0.13, -0.25, 0.36), "Hair", head)
sphere("BangM", 0.13, (0.0, -0.28, 0.40), "Hair", head)
sphere("BangR", 0.12, (0.13, -0.24, 0.36), "Hair", head)
sphere("TuftL", 0.12, (-0.21, 0.02, 0.20), "Hair", head)
sphere("TuftR", 0.12, (0.21, 0.02, 0.20), "Hair", head)
sphere("EyeL", 0.034, (-0.10, -0.30, 0.19), "Eye", head)
sphere("EyeR", 0.034, (0.10, -0.30, 0.19), "Eye", head)
sphere("CheekL", 0.05, (-0.18, -0.25, 0.08), "Cheek", head, scale=(1.0, 0.35, 0.8))
sphere("CheekR", 0.05, (0.18, -0.25, 0.08), "Cheek", head, scale=(1.0, 0.35, 0.8))

ponytail = pivot("Ponytail", (0.0, 0.0, 0.0), head)
sphere("PonytailBall", 0.13, (0.0, 0.32, 0.10), "Hair", ponytail)

glasses = pivot("Glasses", (0.0, 0.0, 0.0), head)
ring("GlassRingL", 0.06, 0.008, (-0.10, -0.31, 0.19), "Glass", glasses)
ring("GlassRingR", 0.06, 0.008, (0.10, -0.31, 0.19), "Glass", glasses)

box("Sunglasses", (0.26, 0.03, 0.07), (0.0, -0.29, 0.20), "Glass", head)

# --- Arms: sleeve + hand, pivoted at the shoulder ---
arm_l = pivot("ArmL", (-0.23, 0.0, 0.98))
cylinder("SleeveL", 0.07, 0.24, (0.0, 0.0, -0.12), "Top", arm_l)
sphere("HandL", 0.075, (0.0, 0.0, -0.27), "Skin", arm_l)
tote = pivot("Tote", (0.0, 0.0, 0.0), arm_l)
box("ToteBag", (0.12, 0.10, 0.24), (0.0, -0.10, -0.40), "Bag", tote)

arm_r = pivot("ArmR", (0.23, 0.0, 0.98))
cylinder("SleeveR", 0.07, 0.24, (0.0, 0.0, -0.12), "Top", arm_r)
sphere("HandR", 0.075, (0.0, 0.0, -0.27), "Skin", arm_r)
cup = pivot("Cup", (0.0, 0.0, 0.0), arm_r)
cone("CupBody", 0.042, 0.055, 0.15, (0.0, -0.10, -0.30), "CupGreen", cup)

# --- Legs: short chibi legs with rounded sneakers, pivoted at the hips ---
leg_l = pivot("LegL", (-0.12, 0.0, 0.56))
cylinder("LegTubeL", 0.085, 0.36, (0.0, 0.0, -0.18), "Pants", leg_l)
sphere("ShoeL", 0.10, (0.0, -0.05, -0.50), "Shoes", leg_l, scale=(1.0, 1.4, 0.62))

leg_r = pivot("LegR", (0.12, 0.0, 0.56))
cylinder("LegTubeR", 0.085, 0.36, (0.0, 0.0, -0.18), "Pants", leg_r)
sphere("ShoeR", 0.10, (0.0, -0.05, -0.50), "Shoes", leg_r, scale=(1.0, 1.4, 0.62))

bpy.ops.object.select_all(action="SELECT")
dest = OUT / "park-character.glb"
bpy.ops.export_scene.gltf(
    filepath=str(dest),
    use_selection=True,
    export_format="GLB",
    export_yup=True,
    export_normals=True,
    export_materials="EXPORT",
)
print(f"Blender exported -> {dest.relative_to(ROOT)} ({dest.stat().st_size} bytes)")
