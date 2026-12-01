"""Render an original silent Behnosh reel from the shipped product models.

blender -b -t 6 --python scripts/render-brand-reel.py -- --preview
blender -b -t 6 --python scripts/render-brand-reel.py
Frames are disposable; source models and artwork are never modified.
"""
import math
import random
import sys
import argparse
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / ".local/brand-reel"
OUT.mkdir(parents=True, exist_ok=True)
PREVIEW = "--preview" in sys.argv
parser = argparse.ArgumentParser()
parser.add_argument("--preview", action="store_true")
parser.add_argument("--step", type=int, default=1)
parser.add_argument("--resume", action="store_true")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
FPS = 24
SHOT_FRAMES = 72

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 6
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGB"
scene.render.fps = FPS
scene.view_settings.view_transform = "AgX"
scene.world.use_nodes = True
scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.7, .8, 1, 1)
scene.world.node_tree.nodes["Background"].inputs[1].default_value = .35


def aim(obj, point):
    obj.rotation_euler = (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()


def material(name, color, metal=0, rough=.3):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Metallic"].default_value = metal
    shader.inputs["Roughness"].default_value = rough
    return mat


for name, location, power, size in [
    ("Key softbox", (-4, -5, 7), 1300, 5),
    ("Silver rim", (4, 1, 4), 1600, 3),
    ("Front fill", (1, -6, 0), 550, 4),
]:
    light = bpy.data.lights.new(name, "AREA")
    light.energy = power
    light.shape = "DISK"
    light.size = size
    obj = bpy.data.objects.new(name, light)
    scene.collection.objects.link(obj)
    obj.location = location
    aim(obj, (0, 0, 0))

bpy.ops.object.camera_add(location=(0, -13, 2.6))
camera = bpy.context.object
aim(camera, (0, 0, 0))
camera.data.type = "ORTHO"
camera.data.ortho_scale = 10
scene.camera = camera

backdrop = material("Color studio", (.42, .14, .025), rough=.55)
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 6, 0), rotation=(math.pi / 2, 0, 0))
bpy.context.object.data.materials.append(backdrop)

products = []
for name in ["can-lemon", "can-tropical", "can-black", "can-peach", "can-pineapple"]:
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT / f"apps/web/public/assets/showcase/{name}-v3.glb"))
    imported = set(bpy.data.objects) - before
    meshes = [obj for obj in imported if obj.type == "MESH"]
    points = [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]
    low = Vector(tuple(min(point[i] for point in points) for i in range(3)))
    high = Vector(tuple(max(point[i] for point in points) for i in range(3)))
    center = (low + high) * .5
    holder = bpy.data.objects.new(name, None)
    scene.collection.objects.link(holder)
    for obj in imported:
        if obj.parent not in imported:
            obj.parent = holder
            obj.location -= center
    size = 3.6 / (high.z - low.z)
    products.append((holder, meshes, size))

# Bright, softly focused fizz creates depth without obscuring the labels.
rand = random.Random(19)
fizz = material("Fizz highlights", (.82, .9, 1), metal=.55, rough=.12)
bubbles = []
for i in range(45):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=rand.uniform(.025, .11))
    obj = bpy.context.object
    obj.data.materials.append(fizz)
    for face in obj.data.polygons:
        face.use_smooth = True
    bubbles.append((obj, rand.uniform(-8, 8), rand.uniform(-1, 4), rand.uniform(-5, 5), rand.uniform(.5, 1.2)))

colors = [(.58, .26, .025), (.48, .055, .09), (.025, .11, .22), (.12, .29, .20)]


def compose(frame):
    shot = frame // SHOT_FRAMES
    t = (frame % SHOT_FRAMES) / (SHOT_FRAMES - 1)
    eased = t * t * (3 - 2 * t)
    backdrop.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*colors[shot], 1)
    camera.data.ortho_scale = (7.4 - t * .9) if shot < 3 else (11.7 - eased * .5)
    for index, (holder, meshes, size) in enumerate(products):
        visible = index == shot if shot < 3 else True
        for obj in meshes:
            obj.hide_render = not visible
        holder.scale = (size,) * 3
        if shot < 3:
            holder.location = (math.sin(t * math.pi) * .25, 0, math.sin(t * math.pi * 2) * .12)
            holder.rotation_euler = (.16 + math.sin(t * math.pi) * .10, -.25 + eased * .5, -.22 + eased * .44)
        else:
            holder.location = ((index - 2) * 2.0, .4 * abs(index - 2), math.sin(t * math.pi * 2 + index) * .16)
            holder.rotation_euler = (.10, (index - 2) * .10, (index - 2) * -.09 + math.sin(t * math.pi + index) * .025)
    for obj, x, y, z, speed in bubbles:
        obj.location = (x + math.sin(t * 3 + z) * .18, y, ((z + t * 3 * speed + 5) % 10) - 5)


if not PREVIEW:
    OUT = OUT / "frames"
    OUT.mkdir(exist_ok=True)
for output_index, frame in enumerate([0, 72, 144, 216] if PREVIEW else range(0, SHOT_FRAMES * 4, args.step)):
    destination = OUT / f"frame-{frame if PREVIEW else output_index:04d}.png"
    if args.resume and destination.exists():
        continue
    compose(frame)
    scene.render.filepath = str(destination)
    bpy.ops.render.render(write_still=True)
    print(f"REEL_FRAME {frame + 1}/{SHOT_FRAMES * 4}", flush=True)
