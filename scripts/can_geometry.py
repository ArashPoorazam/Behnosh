"""Shared 330 ml can: continuous print UVs, stamped metal and joined dew mesh.

Loaded by build-showcase.py inside Blender. The label atlas has its front at
u=.25 and its rear at u=.75; its lighting is supplied entirely by the scene.
"""
import math
import random

import bpy
from mathutils import Vector

PROFILE = [(490, 0), (490, 78), (488, 87), (484, 94), (478, 100),
           (470, 107), (462, 110), (450, 111), (190, 111), (182, 110),
           (175, 107), (165, 101), (155, 95), (149, 92), (140, 91), (134, 90)]


def material(name, color, metal, rough, coat=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Coat Weight'].default_value = coat
    shader.inputs['Coat Roughness'].default_value = .19
    return mat


def lathe(name, profile, mat, wrap=False):
    vertices, faces, coords = [], [], []
    segments = 192
    for y, radius in profile:
        for j in range(segments + 1):
            theta = -math.pi / 2 + math.tau * j / segments
            vertices.append((radius * .01 * math.sin(theta),
                             -radius * .01 * math.cos(theta), (600 - y) * .01))
            coords.append((j / segments, max(0, min(1, (470 - y) / 290))))
    for row in range(len(profile) - 1):
        for j in range(segments):
            a = row * (segments + 1) + j
            b = a + segments + 1
            faces.append((a, a + 1, b + 1, b))
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(mat)
    for face in data.polygons:
        face.use_smooth = True
    if wrap:
        uv = data.uv_layers.new(name='Continuous front and back wrap')
        for loop in data.loops:
            uv.data[loop.index].uv = coords[loop.vertex_index]
    return obj


def ring(name, radius, tube, location, mat, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=tube,
                                   major_segments=96, minor_segments=12,
                                   location=location)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(mat)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def build_can(texture):
    print_mat = material('Refined full-wrap lacquer print', (1, 1, 1), .16, .31, .48)
    image = bpy.data.images.load(str(texture), check_existing=True)
    image.pack()
    tex = print_mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    tex.extension = 'EXTEND'
    print_mat.node_tree.links.new(tex.outputs['Color'],
                                 print_mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    lathe('Continuous printed can body', PROFILE, print_mat, wrap=True)

    silver = material('Satin stamped aluminium', (.68, .71, .75), 1, .27)
    bright = material('Polished rolled aluminium', (.8, .83, .86), 1, .19)
    groove = material('Recessed aluminium grooves', (.32, .35, .38), 1, .32)
    lathe('Double rolled upper seam', [(141, 90), (139, 94), (135, 96),
          (131, 96), (128, 94), (127, 91), (129, 88), (133, 88), (136, 90)], bright)
    lathe('Recessed stamped lid', [(139, 0), (139, 67), (140, 73),
          (142, 78), (141, 83), (136, 88), (133, 89)], silver)
    for radius, z, tube, mat in [(.77, 4.595, .009, groove),
                               (.84, 4.625, .012, bright),
                               (.91, 4.718, .009, silver)]:
        ring('Concentric lid tooling', radius, tube, (0, 0, z), mat)
    lathe('Rolled standing rim', [(479, 98), (484, 96), (489, 91),
          (493, 86), (494, 82), (492, 79), (488, 79)], bright)
    lathe('Concave aluminium base', [(488, 79), (483, 71), (479, 58),
          (477, 35), (477, 0)], silver)

    # Raised stamped tab with a real finger aperture, hinge bridge and rivet.
    ring('Pull tab finger aperture', .205, .052, (0, .16, 4.665), bright,
         (1.03, 1.55, .36))
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -.085, 4.66))
    bridge = bpy.context.object
    bridge.name = 'Rounded pull tab bridge'
    bridge.scale = (.29, .29, .03)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    bridge.data.materials.append(silver)
    bevel = bridge.modifiers.new('Stamped bridge corners', 'BEVEL')
    bevel.width = .055
    bevel.segments = 4
    bridge.modifiers.new('Weighted bridge normals', 'WEIGHTED_NORMAL')
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=12,
                                      radius=.064, location=(0, -.105, 4.69))
    rivet = bpy.context.object
    rivet.name = 'Pull tab rivet'
    rivet.scale.z = .35
    rivet.data.materials.append(bright)
    for face in rivet.data.polygons:
        face.use_smooth = True
    ring('Scored drinking aperture', .23, .009, (0, -.36, 4.618), groove,
         (1.05, 1.27, .45))

    # One joined draw call instead of one object/material per droplet.
    water = material('Clear condensation', (.96, .98, 1), 0, .08, .4)
    shader = water.node_tree.nodes['Principled BSDF']
    shader.inputs['Transmission Weight'].default_value = .92
    shader.inputs['IOR'].default_value = 1.333
    randomizer = random.Random(33)
    droplets = []
    for _ in range(68):
        theta = randomizer.uniform(-math.pi, math.pi)
        y = randomizer.uniform(194, 451)
        # Leave most of the central wordmark unobscured.
        if abs(theta) < .65 and 275 < y < 352:
            continue
        normal = Vector((math.sin(theta), -math.cos(theta), 0))
        size = randomizer.uniform(.009, .026)
        position = normal * (1.11 + size * .24)
        position.z = (600 - y) * .01
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=size, location=position)
        obj = bpy.context.object
        obj.rotation_euler = normal.to_track_quat('Y', 'Z').to_euler()
        obj.scale = (1, .55, randomizer.uniform(1.1, 1.55))
        obj.data.materials.append(water)
        for face in obj.data.polygons:
            face.use_smooth = True
        droplets.append(obj)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in droplets:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = droplets[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Fine surface condensation'
    return PROFILE
