"""Build the Vitamin C GLB and its studio poster in Blender.

From the project root, choose a working directory for intermediate files:
    python scripts/paint-vitamin-c.py /tmp/behnosh-vitamin-c
    blender -b -noaudio --python-exit-code 1 --python scripts/build-vitamin-c.py -- /tmp/behnosh-vitamin-c
    node scripts/package-vitamin-c.mjs /tmp/behnosh-vitamin-c
"""

import argparse
import math
import sys
from itertools import pairwise
from pathlib import Path

import bpy
from mathutils import Vector

HEIGHT = 3.42
MIDPOINT = HEIGHT / 2
BODY = [
    (0.008, 0.005),
    (0.016, 0.49),
    (0.035, 0.586),
    (0.063, 0.64),
    (0.105, 0.68),
    (0.164, 0.712),
    (0.248, 0.741),
    (0.365, 0.753),
    (0.51, 0.759),
    (1.14, 0.769),
    (1.78, 0.773),
    (1.94, 0.768),
    (2.095, 0.752),
    (2.25, 0.72),
    (2.401, 0.671),
    (2.55, 0.604),
    (2.685, 0.523),
    (2.81, 0.424),
    (2.902, 0.354),
    (2.974, 0.322),
    (3.06, 0.31),
    (3.105, 0.31),
    (3.128, 0.337),
    (3.149, 0.346),
    (3.174, 0.339),
    (3.204, 0.324),
    (3.25, 0.322),
    (3.275, 0.315),
    (3.28, 0.24),
    (3.282, 0.003),
]


def smooth_profile(profile, step=0.027):
    """Interpolate the drawing without overshooting its narrow ridges."""
    slopes = [(b[1] - a[1]) / (b[0] - a[0]) for a, b in pairwise(profile)]
    tangents = [slopes[0]]
    for left, right in pairwise(slopes):
        tangents.append(2 * left * right / (left + right) if left * right > 0 else 0)
    tangents.append(slopes[-1])
    for i, ((z0, r0), (z1, r1)) in enumerate(pairwise(profile)):
        length = z1 - z0
        samples = max(2, math.ceil(length / step))
        for j in range(samples):
            t = j / samples
            a = (2 * t - 3) * t * t + 1
            b = ((t - 2) * t + 1) * t
            c = (-2 * t + 3) * t * t
            d = (t - 1) * t * t
            yield (
                z0 + length * t,
                a * r0
                + b * length * tangents[i]
                + c * r1
                + d * length * tangents[i + 1],
            )
    yield profile[-1]


def lathe(name, profile, material, uv_range, segments=128, rib=None, arc=(0, 1)):
    profile = list(profile)
    bottom, top = uv_range
    vertices, uv, faces = [], [], []
    for z, radius in profile:
        for index in range(segments + 1):
            u = arc[0] + (arc[1] - arc[0]) * index / segments
            angle = (u - 0.5) * math.tau
            r = radius + (rib(angle, z) if rib else 0)
            vertices.append((r * math.sin(angle), -r * math.cos(angle), z - MIDPOINT))
            uv.append((u, (z - bottom) / (top - bottom)))
    stride = segments + 1
    for row in range(len(profile) - 1):
        for col in range(segments):
            i = row * stride + col
            faces.append((i, i + 1, i + 1 + stride, i + stride))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    layer = mesh.uv_layers.new()
    for loop in mesh.loops:
        layer.data[loop.index].uv = uv[loop.vertex_index]
    mesh.update()
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    if arc == (0, 1):
        # A full revolution needs continuous normals across its split UV seam.
        normals = [vertex.normal.copy() for vertex in mesh.vertices]
        for row in range(len(profile)):
            left, right = row * stride, row * stride + segments
            normal = (normals[left] + normals[right]).normalized()
            normals[left] = normals[right] = normal
        mesh.normals_split_custom_set_from_vertices(normals)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(material)
    return obj


def material(
    name,
    color,
    roughness,
    metallic=0,
    coat=0,
    color_map=None,
    normal_map=None,
    specular=0.5,
):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    link = mat.node_tree.links.new
    surface = nodes.get("Principled BSDF")
    surface.inputs["Base Color"].default_value = (*color, 1)
    surface.inputs["Roughness"].default_value = roughness
    surface.inputs["Metallic"].default_value = metallic
    surface.inputs["Specular IOR Level"].default_value = specular
    surface.inputs["Coat Weight"].default_value = coat
    surface.inputs["Coat Roughness"].default_value = 0.21
    if color_map:
        node = nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(color_map))
        link(node.outputs["Color"], surface.inputs["Base Color"])
    if normal_map:
        node = nodes.new("ShaderNodeTexImage")
        node.image = bpy.data.images.load(str(normal_map))
        node.image.colorspace_settings.name = "Non-Color"
        normal = nodes.new("ShaderNodeNormalMap")
        normal.inputs["Strength"].default_value = 0.38
        link(node.outputs["Color"], normal.inputs["Color"])
        link(normal.outputs["Normal"], surface.inputs["Normal"])
    return mat


def tube(name, points, radius, material, closed=False):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 12
    curve.bevel_depth = radius
    curve.bevel_resolution = 4
    curve.use_fill_caps = True
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for handle, point in zip(spline.bezier_points, points):
        handle.co = (point[0], point[1], point[2] - MIDPOINT)
        handle.handle_left_type = handle.handle_right_type = "AUTO"
    spline.use_cyclic_u = closed
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    curve.materials.append(material)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object


def bottle(output):
    amber = material(
        "Filled amber glass",
        (0.12, 0.03, 0.01),
        0.25,
        0.03,
        0.34,
        color_map=output / "glass.png",
        normal_map=output / "glass-normal.png",
    )
    paper = material(
        "Printed yellow label",
        (1, 0.66, 0.01),
        0.59,
        0,
        0.015,
        color_map=output / "label.png",
        specular=0.2,
    )
    enamel = material("Red lacquer over metal", (0.58, 0.008, 0.016), 0.245, 0.23, 0.42)
    silver = material("Crimped aluminum", (0.58, 0.52, 0.43), 0.28, 0.88, 0.14)
    seal = material("Dark pull ring and liner", (0.028, 0.015, 0.013), 0.31, 0.25, 0.34)
    profile = list(smooth_profile(BODY))
    body = lathe(
        "Molded glass with rounded shoulder and recessed heel",
        profile,
        amber,
        (0, HEIGHT),
    )
    label_bottom, label_top = 0.438, 1.79
    label_profile = [(label_bottom, 0.762)]
    label_profile += [
        (z, r + 0.0040) for z, r in profile if label_bottom < z < label_top
    ]
    label_profile.append((label_top, 0.777))
    label = lathe(
        "Paper label with exposed glass at the back",
        label_profile,
        paper,
        (label_bottom, label_top),
        arc=(0.128, 0.872),
    )

    def knurl(angle, z):
        taper = max(0, min((z - 3.257) / 0.024, (3.335 - z) / 0.035, 1))
        return math.cos(angle * 32) * 0.0055 * taper

    crimp = [
        (3.255, 0.326),
        (3.259, 0.35),
        (3.268, 0.356),
        (3.284, 0.355),
        (3.305, 0.35),
        (3.322, 0.351),
        (3.337, 0.35),
    ]
    rim = lathe(
        "Rolled and crimped silver rim",
        smooth_profile(crimp),
        silver,
        (3.25, 3.34),
        192,
        knurl,
    )
    cap_profile = [
        (3.305, 0.343),
        (3.311, 0.354),
        (3.329, 0.361),
        (3.352, 0.36),
        (3.379, 0.349),
        (3.401, 0.326),
        (3.413, 0.282),
        (3.416, 0.003),
    ]
    cap = lathe(
        "Rounded red crown", smooth_profile(cap_profile), enamel, (3.30, HEIGHT)
    )
    gasket = lathe(
        "Crown liner",
        [(3.245, 0.321), (3.25, 0.342), (3.262, 0.342), (3.266, 0.324)],
        seal,
        (3.24, 3.27),
    )
    tab = tube(
        "Pull tab hinge",
        [
            (0.261, -0.084, 3.275),
            (0.322, -0.081, 3.253),
            (0.362, -0.057, 3.194),
            (0.383, -0.035, 3.14),
        ],
        0.028,
        seal,
    )
    ring = tube(
        "Hanging pull ring",
        [
            (0.338, -0.087, 3.174),
            (0.392, -0.047, 3.146),
            (0.419, -0.016, 3.076),
            (0.455, 0.017, 2.986),
            (0.492, 0.053, 2.915),
            (0.47, 0.058, 2.899),
            (0.421, 0.03, 2.945),
            (0.368, -0.028, 3.038),
            (0.338, -0.066, 3.115),
        ],
        0.021,
        seal,
        closed=True,
    )
    root = bpy.data.objects.new("Synergy Vitamin C 240 mL", None)
    bpy.context.collection.objects.link(root)
    for obj in [body, label, rim, cap, gasket, tab, ring]:
        obj.parent = root
    return root


def aim(obj, point):
    obj.rotation_euler = (
        (Vector(point) - obj.location).to_track_quat("-Z", "Y").to_euler()
    )


def area(name, position, size, power, color):
    light = bpy.data.lights.new(name, "AREA")
    light.shape = "RECTANGLE"
    light.size, light.size_y = size
    light.energy, light.color = power, color
    obj = bpy.data.objects.new(name, light)
    bpy.context.collection.objects.link(obj)
    obj.location = position
    aim(obj, (0, 0, 0))


def render(scene, output, root, samples):
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.view_settings.exposure = -0.10
    scene.world = bpy.data.worlds.new("Studio ambience")
    scene.world.color = (0.16, 0.16, 0.16)
    area("Broad softbox", (-3.7, -4.5, 3.7), (2.7, 4.1), 525, (1, 0.86, 0.72))
    area("Right strip", (3.4, -2.0, 0.85), (0.95, 4.5), 285, (0.79, 0.88, 1))
    area("Golden rim", (-2.4, 2.8, 2.35), (1.9, 3.1), 510, (1, 0.54, 0.27))
    area("Label fill", (0, -4.0, -0.25), (4.4, 4.1), 100, (1, 0.94, 0.83))
    area("Cap highlight", (0.8, 0.2, 4.4), (2.8, 1.6), 220, (1, 0.94, 0.84))
    camera_data = bpy.data.cameras.new("Studio camera")
    camera = bpy.data.objects.new("Studio camera", camera_data)
    bpy.context.collection.objects.link(camera)
    camera.data.type = "ORTHO"
    scene.camera = camera
    scene.render.resolution_x = scene.render.resolution_y = 1000
    camera.location = (0, -9, 0.42)
    aim(camera, (0, 0, 0))
    camera_data.ortho_scale = 4.05
    root.rotation_euler.z = -0.07
    scene.render.filepath = str(output / "hero.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--samples", type=int, default=48)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    model = bottle(args.output)
    bpy.ops.export_scene.gltf(
        filepath=str(args.output / "vitamin-c.glb"),
        export_format="GLB",
        export_tangents=True,
        export_materials="EXPORT",
    )
    render(bpy.context.scene, args.output, model, args.samples)
