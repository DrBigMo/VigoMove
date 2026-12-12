# Run inside Blender in background mode:
#   blender -b file.blend --python scripts/blend_inventory.py -- out.tsv
# Writes one line per object: name, type, collections, hidden flags, vertex count.

import sys

import bpy

out_path = sys.argv[sys.argv.index("--") + 1]

with open(out_path, "w", encoding="utf-8") as out:
    out.write("name\ttype\tcollections\thide_viewport\thide_render\tvertices\n")
    for obj in bpy.data.objects:
        collections = "/".join(c.name for c in obj.users_collection)
        vertices = len(obj.data.vertices) if obj.type == "MESH" else 0
        out.write(
            f"{obj.name}\t{obj.type}\t{collections}\t"
            f"{int(obj.hide_viewport)}\t{int(obj.hide_render)}\t{vertices}\n"
        )
