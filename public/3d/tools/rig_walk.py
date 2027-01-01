"""
Nook character auto-rig + walk cycle + GLB export for Blender (4.x / 5.x)
Usage: Blender -> Scripting workspace -> Open this file -> Run Script (▶)
Creates an armature, binds the character mesh with automatic region weights,
adds a looping walk animation ("Walk"), and exports
  C:/Users/<you>/Downloads/nook_char_rigged.glb
"""
import bpy
import math
import os
from mathutils import Vector

OUT_NAME = "nook_char_rigged.glb"


def log(*a):
    print("[NOOK-RIG]", *a)


def main():
    scene = bpy.context.scene
    # ---------------------------------------------------------------- find mesh
    meshes = [o for o in scene.objects if o.type == 'MESH']
    if not meshes:
        log("ERROR: no mesh object in scene. Import nook_outfit10_trellis.glb first.")
        return
    mesh = max(meshes, key=lambda o: len(o.data.vertices))
    log("mesh:", mesh.name, "verts", len(mesh.data.vertices))

    # make sure the mesh is active/visible and in object mode
    if bpy.context.object and bpy.context.object.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.select_all(action='DESELECT')
    mesh.select_set(True)
    bpy.context.view_layer.objects.active = mesh

    # remove any previous rig from earlier runs
    for o in list(scene.objects):
        if o.type == 'ARMATURE' and o.name.startswith("NookRig"):
            bpy.data.objects.remove(o, do_unlink=True)

    # ------------------------------------------------------------ measure bounds
    mw = mesh.matrix_world
    xs = [(mw @ v.co).x for v in mesh.data.vertices]
    ys = [(mw @ v.co).y for v in mesh.data.vertices]
    zs = [(mw @ v.co).z for v in mesh.data.vertices]
    zmin, zmax = min(zs), max(zs)
    h = zmax - zmin
    zc = zmin                       # feet
    log("bounds z %.3f..%.3f  height %.3f  x %.3f..%.3f" % (zmin, zmax, h, min(xs), max(xs)))

    def Z(t):   # t = 0 at feet, 1 at top of head
        return zc + h * t

    # proportions (fraction of height from the feet)
    P = dict(
        hip=0.40, waist=0.48, chest=0.57, neck=0.635, head_base=0.665, head_top=0.93,
        shoulder=0.60, shoulder_x=0.065, elbow=0.50, elbow_x=0.095, wrist=0.375, wrist_x=0.118,
        hand=0.30, hand_x=0.128,
        leg_x=0.045, knee=0.255, ankle=0.065, toe=0.01,
        cape_top=0.56, cape_hem=0.30, cape_x=0.075, cape_back=0.05,
    )

    # ------------------------------------------------------------ build armature
    arm_data = bpy.data.armatures.new("NookRigData")
    arm = bpy.data.objects.new("NookRig", arm_data)
    scene.collection.objects.link(arm)
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    def bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect
        return b

    # spine chain (x=0)
    bone("Hips", (0, 0, Z(P['hip'])), (0, 0, Z(P['waist'])))
    bone("Spine", (0, 0, Z(P['waist'])), (0, 0, Z(P['chest'])), "Hips", True)
    bone("Chest", (0, 0, Z(P['chest'])), (0, 0, Z(P['neck'])), "Spine", True)
    bone("Neck", (0, 0, Z(P['neck'])), (0, 0, Z(P['head_base'])), "Chest", True)
    bone("Head", (0, 0, Z(P['head_base'])), (0, 0, Z(P['head_top'])), "Neck", True)

    for side, sx in (("L", 1.0), ("R", -1.0)):
        sx_ = sx
        bone("Shoulder." + side, (sx_ * 0.02, 0, Z(P['shoulder'])),
             (sx_ * P['shoulder_x'], 0, Z(P['shoulder'] - 0.01)), "Chest")
        bone("UpperArm." + side, (sx_ * P['shoulder_x'], 0, Z(P['shoulder'] - 0.01)),
             (sx_ * P['elbow_x'], 0, Z(P['elbow'])), "Shoulder." + side, True)
        bone("LowerArm." + side, (sx_ * P['elbow_x'], 0, Z(P['elbow'])),
             (sx_ * P['wrist_x'], 0, Z(P['wrist'])), "UpperArm." + side, True)
        bone("Hand." + side, (sx_ * P['wrist_x'], 0, Z(P['wrist'])),
             (sx_ * P['hand_x'], 0, Z(P['hand'])), "LowerArm." + side, True)

        bone("UpperLeg." + side, (sx_ * P['leg_x'], 0, Z(P['hip'])),
             (sx_ * P['leg_x'], 0, Z(P['knee'])), "Hips")
        bone("LowerLeg." + side, (sx_ * P['leg_x'], 0, Z(P['knee'])),
             (sx_ * P['leg_x'], 0, Z(P['ankle'])), "UpperLeg." + side, True)
        bone("Foot." + side, (sx_ * P['leg_x'], 0, Z(P['ankle'])),
             (sx_ * P['leg_x'], -0.07, Z(P['toe'])), "LowerLeg." + side, True)

        # cape bones for soft cloak sway
        bone("Cape." + side, (sx_ * P['cape_x'] * 0.5, 0.02, Z(P['cape_top'])),
             (sx_ * P['cape_x'], 0.05, Z(P['cape_hem'])), "Chest")

    bpy.ops.object.mode_set(mode='OBJECT')
    log("armature bones:", len(arm_data.bones))

    # ------------------------------------------------- bind mesh with our own weights
    # clean old groups / modifiers
    for g in list(mesh.vertex_groups):
        mesh.vertex_groups.remove(g)
    for m in list(mesh.modifiers):
        if m.type == 'ARMATURE':
            mesh.modifiers.remove(m)

    # bone segments in world space
    seg = {}
    for b in arm_data.bones:
        seg[b.name] = (arm.matrix_world @ b.head_local, arm.matrix_world @ b.tail_local)

    # groups that deform vertices (skip Shoulder to avoid double influence near chest)
    deform = [n for n in seg.keys() if not n.startswith("Shoulder")]
    groups = {n: mesh.vertex_groups.new(name=n) for n in deform}

    inv = mesh.matrix_world.inverted()
    for v in mesh.data.vertices:
        p = mw @ v.co
        # distance to each bone segment
        best = []
        for n in deform:
            a, b = seg[n]
            ab = b - a
            L2 = ab.length_squared or 1e-9
            t = max(0.0, min(1.0, (p - a).dot(ab) / L2))
            c = a + ab * t
            d = (p - c).length
            # region bias: keep arms/legs on their own side, cape on the cloak
            w = 1.0 / (d ** 4 + 1e-6)
            if n.endswith(".L") and p.x < -0.01:
                w *= 0.05
            if n.endswith(".R") and p.x > 0.01:
                w *= 0.05
            if n.startswith("Cape") and p.y < -0.02:      # front of cloak stays on body
                w *= 0.15
            if n.startswith(("UpperArm", "LowerArm", "Hand")) and p.y < -0.02 and abs(p.x) < 0.03:
                w *= 0.05
            best.append((w, n))
        best.sort(reverse=True)
        top = best[:2]
        s = sum(w for w, _ in top) or 1.0
        for w, n in top:
            groups[n].add([v.index], w / s, 'REPLACE')

    mod = mesh.modifiers.new(name="Armature", type='ARMATURE')
    mod.object = arm
    mesh.parent = arm
    log("bound with region weights")

    # ------------------------------------------------------------- walk animation
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 24

    if arm.animation_data is None:
        arm.animation_data_create()
    action = bpy.data.actions.new("Walk")
    arm.animation_data.action = action
    # Blender 4.4+/5.x action slots
    try:
        if hasattr(arm.animation_data, "action_slot") and action.slots:
            arm.animation_data.action_slot = action.slots[0]
    except Exception as e:
        log("slot note:", e)

    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')

    pb = arm.pose.bones
    for name in pb.keys():
        pb[name].rotation_mode = 'XYZ'

    N = 24
    for f in range(1, N + 2):           # frame 25 duplicates 1 for a clean loop
        ph = (f - 1) / N * 2 * math.pi    # 0..2pi

        def sw(amp, phase=0.0):
            return math.radians(amp) * math.sin(ph + phase)

        # legs: opposite phase
        pb["UpperLeg.L"].rotation_euler.x = sw(26)
        pb["UpperLeg.R"].rotation_euler.x = sw(-26)
        # knee bends when the leg swings back
        pb["LowerLeg.L"].rotation_euler.x = -abs(sw(24)) - 0.06
        pb["LowerLeg.R"].rotation_euler.x = -abs(sw(24)) - 0.06
        # feet keep level-ish
        pb["Foot.L"].rotation_euler.x = sw(-10)
        pb["Foot.R"].rotation_euler.x = sw(10)

        # arms (under the cloak) swing against the legs
        pb["UpperArm.L"].rotation_euler.x = sw(-13)
        pb["UpperArm.R"].rotation_euler.x = sw(13)
        pb["LowerArm.L"].rotation_euler.x = 0.10 + sw(-6)
        pb["LowerArm.R"].rotation_euler.x = 0.10 + sw(6)

        # torso: slight counter twist + bob feel
        pb["Spine"].rotation_euler.z = sw(3)
        pb["Chest"].rotation_euler.z = sw(-2)
        pb["Head"].rotation_euler.z = sw(1.2)
        pb["Head"].rotation_euler.x = sw(1.5)

        # cloak sway with a lag
        pb["Cape.L"].rotation_euler.x = sw(6, -0.7)
        pb["Cape.R"].rotation_euler.x = sw(6, -0.7)
        pb["Cape.L"].rotation_euler.y = sw(3, -0.4)
        pb["Cape.R"].rotation_euler.y = sw(-3, -0.4)

        for name in ("UpperLeg.L", "UpperLeg.R", "LowerLeg.L", "LowerLeg.R",
                     "Foot.L", "Foot.R", "UpperArm.L", "UpperArm.R",
                     "LowerArm.L", "LowerArm.R", "Spine", "Chest", "Head",
                     "Cape.L", "Cape.R"):
            pb[name].keyframe_insert(data_path="rotation_euler", frame=f)

    # smooth interpolation for every curve (API differs between Blender versions)
    try:
        for fc in action.fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = 'BEZIER'
    except Exception as e:
        log("fcurve smooth note:", e)

    bpy.ops.object.mode_set(mode='OBJECT')
    scene.frame_set(1)
    log("walk action keyed, fcurves:", len(action.fcurves))

    # ---------------------------------------------------------------------- export
    out_dir = os.path.join(os.path.expanduser("~"), "Downloads")
    if not os.path.isdir(out_dir):
        out_dir = os.path.expanduser("~")
    out = os.path.join(out_dir, OUT_NAME)

    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    mesh.select_set(True)
    bpy.context.view_layer.objects.active = arm

    kw = dict(filepath=out, export_format='GLB', use_selection=True,
              export_animations=True, export_frame_range=True, export_skins=True)
    try:
        bpy.ops.export_scene.gltf(**kw, export_animation_mode='ACTIONS')
    except TypeError:
        bpy.ops.export_scene.gltf(**kw)
    log("DONE ->", out, os.path.getsize(out) if os.path.exists(out) else "?")


main()
