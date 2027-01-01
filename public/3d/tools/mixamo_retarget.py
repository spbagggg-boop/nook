"""
Nook character — Mixamo walk retarget onto the NookRig armature (Blender 4.x / 5.x)
Usage: Blender -> Scripting -> Open this file -> Run Script (▶)
Requires: the rigged Nook character (rig_walk.py already run) and a Mixamo FBX
(e.g. X Bot + Walking) saved in the user's Downloads folder.

It imports the newest .fbx in Downloads, copies the humanoid motion onto our
NookRig bones (world-space rotation deltas relative to the clip's first frame),
adds gentle cape sway, and exports all actions to Downloads/nook_char_mixamo.glb
"""
import bpy
import glob
import math
import os

OUT_NAME = "nook_char_mixamo.glb"
CLIP_NAME = "WalkMixamo"

# Mixamo bone (without "mixamorig" prefix) -> our bone
MAP = {
    "Hips": "Hips", "Spine": "Spine", "Spine1": "Chest", "Spine2": "Chest",
    "Neck": "Neck", "Head": "Head",
    "LeftShoulder": "Shoulder.L", "LeftArm": "UpperArm.L", "LeftForeArm": "LowerArm.L", "LeftHand": "Hand.L",
    "RightShoulder": "Shoulder.R", "RightArm": "UpperArm.R", "RightForeArm": "LowerArm.R", "RightHand": "Hand.R",
    "LeftUpLeg": "UpperLeg.L", "LeftLeg": "LowerLeg.L", "LeftFoot": "Foot.L",
    "RightUpLeg": "UpperLeg.R", "RightLeg": "LowerLeg.R", "RightFoot": "Foot.R",
}


def log(*a):
    print("[NOOK-MIXAMO]", *a)


def main():
    scene = bpy.context.scene
    our = None
    for o in scene.objects:
        if o.type == 'ARMATURE' and o.name.startswith("NookRig"):
            our = o
    if our is None:
        log("ERROR: no NookRig armature. Run rig_walk.py first.")
        return

    dl = os.path.join(os.path.expanduser("~"), "Downloads")
    fbx = sorted(glob.glob(os.path.join(dl, "*.fbx")), key=os.path.getmtime)
    if not fbx:
        log("ERROR: no .fbx in Downloads. Download a Mixamo FBX first.")
        return
    path = fbx[-1]
    log("importing", path)

    mode_before = bpy.context.object.mode if bpy.context.object else 'OBJECT'
    if mode_before != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    ours_scale_r = None
    try:
        bpy.ops.import_scene.fbx(filepath=path)
    except Exception as e:
        log("FBX import failed:", e)
        return

    mix = None
    for o in bpy.context.selected_objects:
        if o.type == 'ARMATURE' and not o.name.startswith("NookRig"):
            mix = o
    if mix is None:
        for o in scene.objects:
            if o.type == 'ARMATURE' and not o.name.startswith("NookRig"):
                mix = o
    if mix is None:
        log("ERROR: no armature in the imported FBX")
        return
    log("mixamo rig:", mix.name, "bones", len(mix.data.bones))

    def short(n):
        return n.split(":")[-1]

    mb = {short(b.name): b.name for b in mix.data.bones}
    log("has:", [k for k in MAP if k in mb])

    # mixamo action range
    if mix.animation_data is None or mix.animation_data.action is None:
        log("ERROR: no animation in FBX")
        return
    act_m = mix.animation_data.action
    try:
        m_start, m_end = act_m.frame_range
    except Exception:
        m_start, m_end = 1, 30
    log("mixamo frames", m_start, m_end)

    # hide helper rig mesh from future exports
    # ---------------------------------------------------- build our action
    if our.animation_data is None:
        our.animation_data_create()
    old = bpy.data.actions.get(CLIP_NAME)
    if old is not None:
        bpy.data.actions.remove(old)
    our.animation_data.action = None
    act = bpy.data.actions.new(CLIP_NAME)
    act.use_fake_user = True
    our.animation_data.action = act
    try:
        if hasattr(our.animation_data, "action_slot") and act.slots:
            our.animation_data.action_slot = act.slots[0]
    except Exception as e:
        log("slot note:", e)

    bpy.ops.object.select_all(action='DESELECT')
    our.select_set(True)
    bpy.context.view_layer.objects.active = our
    bpy.ops.object.mode_set(mode='POSE')
    pb_our = our.pose.bones
    for n in pb_our.keys():
        pb_our[n].rotation_mode = 'QUATERNION'
        pb_our[n].rotation_quaternion = (1, 0, 0, 0)
        pb_our[n].location = (0, 0, 0)

    from mathutils import Matrix, Vector, Quaternion

    N = 24                                   # our cycle: 24 frames @ 24fps = 1 s
    fps_m = scene.render.fps / scene.render.fps_base if False else None

    def sample(mframe):
        scene.frame_set(int(round(mframe)))
        bpy.context.view_layer.update()
        out = {}
        for k, bn in mb.items():
            if k in MAP:
                p = mix.pose.bones[bn]
                Mw = (mix.matrix_world @ p.matrix).to_3x3().normalized()
                out[MAP[k]] = Mw
        hips_pos = (mix.matrix_world @ mix.pose.bones[mb["Hips"]].matrix).translation.copy() if "Hips" in mb else Vector()
        return out, hips_pos

    # reference (first frame of the clip)
    ref_rot, ref_hip = sample(m_start)

    # our rest rotations (armature space) and height scale
    rest_rot = {}
    for k, n in MAP.items():
        if n in our.data.bones:
            rest_rot[n] = our.data.bones[n].matrix_local.to_3x3().normalized()
    h_our = max((our.matrix_world @ our.data.bones[n].head_local).z for n in rest_rot) - \
        min((our.matrix_world @ our.data.bones[n].head_local).z for n in rest_rot)
    h_mix = max((mix.matrix_world @ b.head_local).z for b in mix.data.bones) - \
        min((mix.matrix_world @ b.head_local).z for b in mix.data.bones)
    ratio = (h_our / h_mix) if h_mix else 1.0
    log("height ratio", round(ratio, 3))

    order = ["Hips", "Spine", "Chest", "Neck", "Head", "Shoulder.L", "UpperArm.L", "LowerArm.L", "Hand.L",
             "Shoulder.R", "UpperArm.R", "LowerArm.R", "Hand.R",
             "UpperLeg.L", "LowerLeg.L", "Foot.L", "UpperLeg.R", "LowerLeg.R", "Foot.R"]

    for f in range(1, N + 2):
        t = (f - 1) / N
        mf = m_start + t * (m_end - m_start)
        rot, hip = sample(mf)
        for n in order:
            if n not in rest_rot or n not in rot:
                continue
            pb = pb_our[n]
            delta = rot[n] @ ref_rot[n].inverted()
            target = (delta @ rest_rot[n]).to_4x4()
            cur = pb.matrix.copy()
            target.translation = cur.translation
            if n == "Hips":
                target.translation = cur.translation + (hip - ref_hip) * ratio
            pb.matrix = target
            bpy.context.view_layer.update()
        # cape sway (procedural, lagging behind the step)
        ph = t * 2 * math.pi
        for s, sign in (("Cape.L", 1.0), ("Cape.R", -1.0)):
            q = Quaternion((1, 0, 0), math.radians(6.0) * math.sin(ph - 0.6))
            qz = Quaternion((0, 0, 1), math.radians(2.5) * sign * math.sin(ph - 0.4))
            pb_our[s].rotation_quaternion = qz @ q
        for n in order + ["Cape.L", "Cape.R"]:
            if n in pb_our:
                pb_our[n].keyframe_insert(data_path="rotation_quaternion", frame=f)
        pb_our["Hips"].keyframe_insert(data_path="location", frame=f)

    bpy.ops.object.mode_set(mode='OBJECT')
    scene.frame_set(1)
    log(CLIP_NAME, "keyed")

    # ---------------------------------------------------- export
    mesh = None
    for o in scene.objects:
        if o.type == 'MESH' and o.get("is_mixamo_helper") is None:
            pass
    meshes = [o for o in scene.objects if o.type == 'MESH']
    for o in meshes:
        if not o.visible_get():
            continue
        if len(o.data.vertices) > 1000 and (mesh is None or abs(len(o.data.vertices) - 6841) < abs(len(mesh.data.vertices) - 6841)):
            mesh = o
    out = os.path.join(dl, OUT_NAME)

    bpy.ops.object.select_all(action='DESELECT')
    our.select_set(True)
    if mesh is not None:
        mesh.select_set(True)
    bpy.context.view_layer.objects.active = our

    # make sure all our actions go along
    for a in bpy.data.actions:
        a.use_fake_user = True

    kw = dict(filepath=out, export_format='GLB', use_selection=True,
              export_animations=True, export_frame_range=False, export_skins=True)
    try:
        bpy.ops.export_scene.gltf(**kw, export_animation_mode='ACTIONS')
    except TypeError:
        bpy.ops.export_scene.gltf(**kw)
    log("DONE ->", out, os.path.getsize(out) if os.path.exists(out) else "?")


main()
