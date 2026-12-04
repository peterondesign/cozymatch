"""Rigs the Tripo3D "matcha owner" model as the park's main character.

Source: a static, T-posed Tripo3D GLB (no skeleton). Output:
public/assets/park-v2/park-owner.glb, a skinned mesh with four looping clips:

  Idle  - 2 s breathing loop, arms relaxed at the sides
  Walk  - one full stride cycle (left + right step); the runtime scrubs it from actor.phase
  Sit   - seated on a park bench (pelvis lowered/moved back onto the seat), gentle breathing
  Wave  - right arm raised and waving; the runtime layers only the right-arm tracks

Run:
  /Applications/Blender.app/Contents/MacOS/Blender --background \
    --python scripts/build-park-v2-owner-blender.py -- "/path/to/matcha_owner.glb"

Conventions match the park figures: feet on z=0, facing Blender -Y (glTF +Z), left side +X.
Joint landmarks below were measured by slicing the source mesh after it is oriented and scaled
(arm thickness profile along X, leg centres, neck/head extents).
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets" / "park-v2" / "park-owner.glb"
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
SRC = Path(argv[0]) if argv else Path.home() / "Downloads" / "Cozy Matcha Cafe" / "matcha_owner.glb"

HEIGHT = 1.75
TARGET_FACES = 28000
TEXTURE_SIZE = 1024
FPS = 24

# Bone layout (head, tail, parent, connected). Left side is +X; .R bones are mirrored.
SPINE = [
    ("hips", (0.0, 0.06, 0.60), (0.0, 0.05, 0.78), None, False),
    ("spine", (0.0, 0.05, 0.78), (0.0, 0.035, 1.00), "hips", True),
    ("chest", (0.0, 0.035, 1.00), (0.0, 0.03, 1.24), "spine", True),
    ("neck", (0.0, 0.03, 1.24), (0.0, 0.025, 1.34), "chest", True),
    ("head", (0.0, 0.025, 1.34), (0.0, 0.03, 1.75), "neck", True),
]
LIMBS_L = [
    ("shoulder", (0.04, 0.035, 1.22), (0.17, 0.035, 1.24), "chest", False),
    ("upper_arm", (0.17, 0.035, 1.24), (0.36, 0.025, 1.24), "shoulder", True),
    ("forearm", (0.36, 0.025, 1.24), (0.54, 0.02, 1.24), "upper_arm", True),
    ("hand", (0.54, 0.02, 1.24), (0.75, 0.0, 1.24), "forearm", True),
    ("thigh", (0.095, 0.06, 0.60), (0.095, 0.07, 0.33), "hips", False),
    ("shin", (0.095, 0.07, 0.33), (0.09, 0.075, 0.11), "thigh", True),
    ("foot", (0.09, 0.075, 0.11), (0.09, -0.15, 0.04), "shin", True),
]

X_AXIS = Vector((1.0, 0.0, 0.0))  # character's side-to-side axis: legs/arms swing fore-aft about it
Y_AXIS = Vector((0.0, 1.0, 0.0))  # front-back axis: raises/lowers arms in the frontal plane
Z_AXIS = Vector((0.0, 0.0, 1.0))  # vertical axis: twists


def log(*args):
    print("[owner]", *args, flush=True)


# ---------------------------------------------------------------- mesh
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = FPS
bpy.ops.import_scene.gltf(filepath=str(SRC), merge_vertices=True)
mesh_obj = next(o for o in bpy.context.scene.objects if o.type == "MESH")
mesh_obj.name = "MatchaOwner"
mesh = mesh_obj.data
for o in list(bpy.context.scene.objects):
    if o is not mesh_obj:
        bpy.data.objects.remove(o, do_unlink=True)

# Bake the import transform, then turn the model from facing +X to facing -Y
mesh.transform(mesh_obj.matrix_world)
mesh_obj.matrix_world = Matrix.Identity(4)
mesh.transform(Matrix.Rotation(math.radians(-90.0), 4, "Z"))
xs = [v.co.x for v in mesh.vertices]
zs = [v.co.z for v in mesh.vertices]
scale = HEIGHT / (max(zs) - min(zs))
mesh.transform(Matrix.Diagonal((scale, scale, scale, 1.0)) @ Matrix.Translation((-(max(xs) + min(xs)) / 2, 0.0, -min(zs))))
log("source faces", len(mesh.polygons))

bpy.context.view_layer.objects.active = mesh_obj
mesh_obj.select_set(True)
decimate = mesh_obj.modifiers.new("Decimate", "DECIMATE")
decimate.ratio = min(1.0, TARGET_FACES / len(mesh.polygons))
bpy.ops.object.modifier_apply(modifier=decimate.name)
if mesh.has_custom_normals:
    bpy.ops.mesh.customdata_custom_splitnormals_clear()
for poly in mesh.polygons:
    poly.use_smooth = True
log("decimated faces", len(mesh.polygons))

for image in bpy.data.images:
    if image.size[0] > TEXTURE_SIZE:
        image.scale(TEXTURE_SIZE, TEXTURE_SIZE)
        log("texture", image.name, "->", tuple(image.size))

# ---------------------------------------------------------------- armature
arm_data = bpy.data.armatures.new("OwnerRig")
arm = bpy.data.objects.new("OwnerRig", arm_data)
bpy.context.scene.collection.objects.link(arm)
bpy.ops.object.select_all(action="DESELECT")
bpy.context.view_layer.objects.active = arm
arm.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")


def add_bone(name, head, tail, parent, connected):
    bone = arm_data.edit_bones.new(name)
    bone.head = head
    bone.tail = tail
    bone.roll = 0.0
    if parent:
        bone.parent = arm_data.edit_bones[parent]
        bone.use_connect = connected


for spec in SPINE:
    add_bone(*spec)
for side, sx in ((".L", 1.0), (".R", -1.0)):
    for name, head, tail, parent, connected in LIMBS_L:
        parent_name = parent if parent in ("chest", "hips") else parent + side
        add_bone(
            name + side,
            (head[0] * sx, head[1], head[2]),
            (tail[0] * sx, tail[1], tail[2]),
            parent_name,
            connected,
        )
bpy.ops.object.mode_set(mode="OBJECT")
log("bones", len(arm_data.bones))

# Automatic (bone heat) weights
bpy.ops.object.select_all(action="DESELECT")
mesh_obj.select_set(True)
arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type="ARMATURE_AUTO")


def segment_distance(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length


# Any vertex heat weighting missed goes fully to its nearest bone
unweighted = [v for v in mesh.vertices if sum(g.weight for g in v.groups) < 1e-4]
if unweighted:
    bones = [(b.name, b.head_local.copy(), b.tail_local.copy()) for b in arm_data.bones]
    for v in unweighted:
        name = min(bones, key=lambda b: segment_distance(v.co, b[1], b[2]))[0]
        mesh_obj.vertex_groups[name].add([v.index], 1.0, "REPLACE")
log("vertices without heat weights (assigned to nearest bone):", len(unweighted))

# ---------------------------------------------------------------- posing helpers
pose_bones = arm.pose.bones
for pb in pose_bones:
    pb.rotation_mode = "QUATERNION"


def reset_pose():
    for pb in pose_bones:
        pb.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        pb.location = (0.0, 0.0, 0.0)
        pb.scale = (1.0, 1.0, 1.0)
    bpy.context.view_layer.update()


def rot(name, axis, degrees):
    """Rotate a bone about a world-space axis through its (posed) head."""
    pb = pose_bones[name]
    current = pb.matrix.copy()
    pivot = current.to_translation()
    turn = Matrix.Rotation(math.radians(degrees), 4, axis)
    pb.matrix = Matrix.Translation(pivot) @ turn @ Matrix.Translation(-pivot) @ current
    bpy.context.view_layer.update()


def move(name, offset):
    pb = pose_bones[name]
    pb.matrix = Matrix.Translation(Vector(offset)) @ pb.matrix
    bpy.context.view_layer.update()


def arms_down(left=72.0, right=72.0):
    rot("upper_arm.L", Y_AXIS, left)
    rot("upper_arm.R", Y_AXIS, -right)


# ---------------------------------------------------------------- clip poses (s in [0, 2pi))
def pose_idle(s):
    move("hips", (0.0, 0.0, 0.003 * math.sin(s)))
    rot("chest", X_AXIS, -1.2 * math.sin(s))
    rot("head", X_AXIS, 1.5 * math.sin(s + 1.0))
    rot("head", Z_AXIS, 2.0 * math.sin(0.5 * s))
    arms_down(72.0 + 1.5 * math.sin(s), 72.0 + 1.5 * math.sin(s))
    rot("forearm.L", X_AXIS, -10.0)
    rot("forearm.R", X_AXIS, -10.0)


def pose_walk(s):
    swing = math.sin(s)
    move("hips", (0.0, 0.0, 0.026 * abs(math.cos(s)) - 0.012))
    rot("hips", Y_AXIS, 2.5 * swing)
    rot("hips", Z_AXIS, 6.0 * swing)
    rot("spine", Z_AXIS, -9.0 * swing)
    rot("chest", X_AXIS, -3.0)  # slight forward lean
    rot("head", Z_AXIS, 3.0 * swing)
    # Legs: forward swing is a negative rotation about +X; knees flex while the leg swings through
    for side, sign, flex in (("L", -1.0, max(0.0, math.cos(s))), ("R", 1.0, max(0.0, -math.cos(s)))):
        rot(f"thigh.{side}", X_AXIS, sign * 27.0 * swing)
        rot(f"shin.{side}", X_AXIS, 6.0 + 38.0 * flex)
        rot(f"foot.{side}", X_AXIS, -0.5 * (sign * 27.0 * swing + 6.0 + 38.0 * flex))
    # Arms swing opposite to the legs
    arms_down(74.0, 74.0)
    rot("upper_arm.L", X_AXIS, 24.0 * swing)
    rot("upper_arm.R", X_AXIS, -24.0 * swing)
    rot("forearm.L", X_AXIS, -14.0 - 12.0 * max(0.0, -swing))
    rot("forearm.R", X_AXIS, -14.0 - 12.0 * max(0.0, swing))


def pose_sit(s):
    # Bench seat top is ~0.45 high; move the pelvis back onto the seat and down to rest on it
    move("hips", (0.0, 0.10, -0.06 + 0.003 * math.sin(s)))
    rot("hips", X_AXIS, -6.0)
    rot("spine", X_AXIS, 4.0)
    rot("chest", X_AXIS, 2.0 - 1.0 * math.sin(s))
    rot("head", X_AXIS, 3.0 + 1.5 * math.sin(s + 1.0))
    for side in ("L", "R"):
        rot(f"thigh.{side}", X_AXIS, -82.0)
        rot(f"shin.{side}", X_AXIS, 80.0)
        rot(f"foot.{side}", X_AXIS, -6.0)
    # Hands resting on the thighs
    arms_down(80.0, 80.0)
    rot("upper_arm.L", X_AXIS, -12.0)
    rot("upper_arm.R", X_AXIS, -12.0)
    rot("forearm.L", X_AXIS, -30.0)
    rot("forearm.R", X_AXIS, -30.0)


def pose_wave(s):
    pose_idle(0.0)
    # Raise the right arm (rest points -X) up and slightly forward, forearm upright and waving
    pose_bones["upper_arm.R"].rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
    pose_bones["forearm.R"].rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
    bpy.context.view_layer.update()
    rot("shoulder.R", Y_AXIS, 8.0)
    rot("upper_arm.R", Y_AXIS, 32.0)
    rot("upper_arm.R", Z_AXIS, 16.0)
    rot("forearm.R", Y_AXIS, 46.0 + 16.0 * math.sin(2.0 * s))
    rot("hand.R", Y_AXIS, 10.0 * math.sin(2.0 * s - 0.6))
    rot("head", Y_AXIS, -4.0)


CLIPS = [("Idle", 48, pose_idle), ("Walk", 24, pose_walk), ("Sit", 48, pose_sit), ("Wave", 24, pose_wave)]

arm.animation_data_create()
for clip_name, frames, pose_fn in CLIPS:
    action = bpy.data.actions.new(clip_name)
    action.use_fake_user = True
    arm.animation_data.action = action
    previous = {}
    for frame in range(frames + 1):
        reset_pose()
        pose_fn(2.0 * math.pi * frame / frames)
        for pb in pose_bones:
            q = pb.rotation_quaternion.copy()
            if pb.name in previous:
                q.make_compatible(previous[pb.name])  # keep quaternion signs continuous for clean slerp
            pb.rotation_quaternion = q
            previous[pb.name] = q
            pb.keyframe_insert("rotation_quaternion", frame=frame)
            pb.keyframe_insert("location", frame=frame)
    log("clip", clip_name, frames, "frames")

arm.animation_data.action = None
reset_pose()

# ---------------------------------------------------------------- export
bpy.ops.object.select_all(action="SELECT")
OUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(OUT),
    use_selection=True,
    export_format="GLB",
    export_yup=True,
    export_normals=True,
    export_texcoords=True,
    export_materials="EXPORT",
    export_image_format="JPEG",
    export_jpeg_quality=85,
    export_skins=True,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_rest_position_armature=True,
)
log("exported", OUT.relative_to(ROOT), OUT.stat().st_size, "bytes")
