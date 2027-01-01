"""
Headless Blender Asset Pipeline PoC for Vector Skies
Generates a smooth sculpted PBR F-22A Raptor and exports compressed glTF (.glb).

Usage (requires Blender 4.x+):
    blender --background --python tools/blender-pipeline/build_f22_glb.py -- --output "assets/models/f22.glb"
"""

import argparse
import math
import os
import sys

import bpy
import bmesh
from mathutils import Vector


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description="Build PBR F-22A Raptor .glb via Headless Blender")
    parser.add_argument("--output", default="assets/models/f22.glb", help="Output .glb file path")
    return parser.parse_args(argv)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_pbr_material(name, base_color, metallic=0.45, roughness=0.48, clearcoat=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = clearcoat
    return mat


def add_lofted_fuselage(name, sections, mat):
    """Build a smooth chined stealth fuselage from (z, y_center, half_w, half_h) cross-sections."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()

    rings = []
    segs = 16
    for z, cy, hw, hh in sections:
        ring = []
        for i in range(segs):
            a = (i / segs) * math.tau
            ca, sa = math.cos(a), math.sin(a)
            # Stealth chine edge pinch along horizontal equator
            chine_x = math.copysign(abs(ca) ** 0.82, ca) * hw
            chine_y = cy + math.copysign(abs(sa) ** 1.12, sa) * hh
            ring.append(bm.verts.new((chine_x, z, chine_y)))
        rings.append(ring)

    for r in range(len(rings) - 1):
        for i in range(segs):
            j = (i + 1) % segs
            bm.faces.new((rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]))

    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def add_airfoil_panel(name, corners_xy, y_height, thicknesses, mat):
    """Create a sharp beveled stealth wing or tail surface."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()

    top = [bm.verts.new((x, z, y_height + t * 0.5)) for (x, z), t in zip(corners_xy, thicknesses)]
    bot = [bm.verts.new((x, z, y_height - t * 0.5)) for (x, z), t in zip(corners_xy, thicknesses)]
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    n = len(top)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((top[i], top[j], bot[j], bot[i]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj.data.materials.append(mat)
    return obj


def build_f22():
    # Stealth air-superiority PBR materials
    mat_skin = make_pbr_material("F22_Stealth_Titanium", (0.39, 0.44, 0.48), metallic=0.48, roughness=0.46)
    mat_nozzle = make_pbr_material("F22_2D_Nozzle", (0.14, 0.15, 0.17), metallic=0.88, roughness=0.28)
    mat_canopy = make_pbr_material("F22_Gold_Canopy", (0.42, 0.38, 0.22), metallic=0.25, roughness=0.06, clearcoat=1.0)

    # 1. Chined stealth fuselage (Vector Skies scale: ~107 units long, +Y in Blender -> +Z in glTF)
    sections = [
        (62.0, 3.6, 0.35, 0.32),
        (50.0, 4.0, 4.4, 3.2),
        (34.0, 4.5, 8.2, 5.2),
        (14.0, 4.6, 12.6, 5.8),
        (-14.0, 4.5, 13.8, 5.6),
        (-36.0, 4.3, 12.2, 4.6),
        (-45.0, 4.2, 10.6, 3.8),
    ]
    add_lofted_fuselage("F22_Fuselage", sections, mat_skin)

    # 2. Diamond stealth main wings + horizontal stabilators + canted twin vertical tails
    for side in (-1, 1):
        suffix = "L" if side < 0 else "R"
        add_airfoil_panel(
            f"F22_Wing_{suffix}",
            [(side * 9.0, 16.0), (side * 52.0, -14.0), (side * 52.0, -24.0), (side * 9.0, -22.0)],
            4.0,
            [1.9, 0.35, 0.28, 1.15],
            mat_skin,
        )
        add_airfoil_panel(
            f"F22_HTail_{suffix}",
            [(side * 12.0, -30.0), (side * 33.0, -41.0), (side * 33.0, -47.0), (side * 12.0, -44.0)],
            3.6,
            [1.1, 0.28, 0.24, 0.85],
            mat_skin,
        )

        # Canted twin vertical tail
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(side * 16.5, -31.0, 15.0))
        vtail = bpy.context.active_object
        vtail.name = f"F22_VTail_{suffix}"
        vtail.scale = (0.7, 19.0, 22.0)
        vtail.rotation_euler = (0.28, side * -0.44, 0.0)
        vtail.data.materials.append(mat_skin)

        # Iconic square pointy 2D thrust-vectoring stealth exhaust nozzles
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(side * 8.2, -47.5, 4.1))
        nozzle = bpy.context.active_object
        nozzle.name = f"F22_Nozzle_{suffix}"
        nozzle.scale = (7.2, 8.8, 4.6)
        nozzle.data.materials.append(mat_nozzle)

    # 3. Seamless gold-tinted bubble canopy
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1.0, location=(0.0, 24.0, 9.2))
    canopy = bpy.context.active_object
    canopy.name = "F22_Canopy"
    canopy.scale = (4.6, 15.5, 4.2)
    canopy.data.materials.append(mat_canopy)
    for poly in canopy.data.polygons:
        poly.use_smooth = True


def export_glb(output_path):
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(output_path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )


def main():
    args = parse_args()
    clear_scene()
    build_f22()
    export_glb(args.output)
    print(f"Exported Vector Skies PBR asset: {args.output}")


if __name__ == "__main__":
    main()
