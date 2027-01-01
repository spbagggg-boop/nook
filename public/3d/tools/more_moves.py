"""
Nook character — add Idle + Greet actions to the rigged character and export
Usage: Blender -> Scripting workspace -> Open this file -> Run Script (▶)
Run AFTER rig_walk.py has been run (scene must already contain the NookRig armature).
Adds:
  Idle  - gentle breathing loop (2 s, 24 fps)
  Greet - raise right arm and wave (2 s, 24 fps)
Exports all actions (Walk + Idle + Greet) to
  C:/Users/<you>/Downloads/nook_char_moves.glb
"""
import bpy
import math
import os

OUT_NAME = "nook_char_moves.glb"
FPS = 24


def log(*a):
    print("[NOOK-MOVES]", *a)


def get_rig(scene):
    arms = [o for o in scene.objects if o.type == 'ARMATURE' and o.name.startswith("NookRig")]
    if not arms:
        return None
    return arms[0]


def new_action(arm, name):
    if arm.animation_data is None:
        arm.animation_data_create()
    old = bpy.data.actions.get(name)
    if old is not None:
        bpy.data.actions.remove(old)
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data.action = act
    try:
        if hasattr(arm.animation_data, "action_slot") and act.slots:
            arm.animation_data.action_slot = act.slots[0]
    except Exception as e:
        log("slot note:", e)
    return act


def key_bones(pb, names, frame):
    for n in names:
        pb[n].keyframe_insert(data_path="rotation_euler", frame=frame)


def main():
    scene = bpy.context.scene
    arm = get_rig(scene)
    if arm is None:
        log("ERROR: no NookRig armature in scene. Run rig_walk.py first.")
        return

    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm

    scene.render.fps = FPS

    # keep the Walk action from the previous script
    walk = bpy.data.actions.get("Walk")
    if walk is not None:
        walk.use_fake_user = True
        log("Walk action present")
    else:
        log("note: no Walk action found (continue)")

    bpy.ops.object.mode_set(mode='POSE')
    pb = arm.pose.bones
    for n in pb.keys():
        pb[n].rotation_mode = 'XYZ'

    def reset_pose():
        for n in pb.keys():
            pb[n].rotation_euler = (0.0, 0.0, 0.0)

    # ------------------------------------------------------------------ Idle
    act = new_action(arm, "Idle")
    reset_pose()
    N = 48                                    # 2 s loop
    idle_bones = ("Spine", "Chest", "Head", "UpperArm.L", "UpperArm.R",
                  "LowerArm.L", "LowerArm.R", "Cape.L", "Cape.R")
    for f in range(1, N + 2):
        ph = (f - 1) / N * 2 * math.pi
        s = math.sin(ph)
        r = math.radians
        pb["Spine"].rotation_euler.x = r(0.9) * s
        pb["Chest"].rotation_euler.x = r(1.1) * s
        pb["Head"].rotation_euler.x = r(-0.7) * s
        pb["UpperArm.L"].rotation_euler.x = r(1.6) * s
        pb["UpperArm.R"].rotation_euler.x = r(1.6) * s
        pb["LowerArm.L"].rotation_euler.x = r(1.0) * s
        pb["LowerArm.R"].rotation_euler.x = r(1.0) * s
        pb["Cape.L"].rotation_euler.x = r(2.2) * math.sin(ph - 0.7)
        pb["Cape.R"].rotation_euler.x = r(2.2) * math.sin(ph - 0.7)
        key_bones(pb, idle_bones, f)
    log("Idle keyed")

    # ------------------------------------------------------------------ Greet
    act = new_action(arm, "Greet")
    reset_pose()
    N = 48                                    # 2 s: raise -> wave x3 -> lower
    greet_bones = ("UpperArm.R", "LowerArm.R", "Hand.R", "Head", "Spine", "UpperArm.L")

    def ease(t):
        # smooth 0..1
        t = max(0.0, min(1.0, t))
        return t * t * (3 - 2 * t)

    for f in range(1, N + 2):
        if f <= 8:                            # raise
            up = ease((f - 1) / 7.0)
        elif f <= 40:                         # hold + wave
            up = 1.0
        else:                                 # lower
            up = 1.0 - ease((f - 40) / 8.0)
        wave = math.sin((f - 8) / 32.0 * 2 * math.pi * 3) * (1.0 if 8 < f <= 40 else 0.0)
        r = math.radians
        # right arm comes forward/up, forearm lifted, hand waves side to side
        pb["UpperArm.R"].rotation_euler.x = r(-70.0) * up
        pb["UpperArm.R"].rotation_euler.z = r(12.0) * up
        pb["LowerArm.R"].rotation_euler.x = r(-55.0) * up
        pb["LowerArm.R"].rotation_euler.z = r(20.0) * wave * up
        pb["Hand.R"].rotation_euler.z = r(18.0) * wave * up
        pb["Head"].rotation_euler.z = r(-5.0) * up
        pb["Head"].rotation_euler.x = r(4.0) * up
        pb["Spine"].rotation_euler.z = r(3.0) * up
        pb["UpperArm.L"].rotation_euler.x = r(6.0) * up
        key_bones(pb, greet_bones, f)
    log("Greet keyed")

    bpy.ops.object.mode_set(mode='OBJECT')
    scene.frame_set(1)
    try:
        arm.animation_data.action = bpy.data.actions.get("Walk") or arm.animation_data.action
    except Exception as e:
        log("restore action note:", e)

    # ------------------------------------------------------------------ export
    mesh = None
    for o in scene.objects:
        if o.type == 'MESH' and len(o.data.vertices) > 1000:
            mesh = o
            break
    out_dir = os.path.join(os.path.expanduser("~"), "Downloads")
    if not os.path.isdir(out_dir):
        out_dir = os.path.expanduser("~")
    out = os.path.join(out_dir, OUT_NAME)

    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    if mesh is not None:
        mesh.select_set(True)
    bpy.context.view_layer.objects.active = arm

    kw = dict(filepath=out, export_format='GLB', use_selection=True,
              export_animations=True, export_frame_range=False, export_skins=True)
    try:
        bpy.ops.export_scene.gltf(**kw, export_animation_mode='ACTIONS')
    except TypeError:
        bpy.ops.export_scene.gltf(**kw)
    log("DONE ->", out, os.path.getsize(out) if os.path.exists(out) else "?")


main()
