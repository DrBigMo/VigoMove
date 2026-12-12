# Run inside Blender in background mode (see .github/workflows/model.yml):
#   blender -b Startup.blend --python scripts/export_gltf.py -- out_dir
# Writes one GLB per body system, index.json (each exported structure and its system)
# and excluded.txt (structures left out because Z-Anatomy licenses them for non-commercial use only).

import bmesh
import json
import os
import re
import sys

import bpy

out_dir = sys.argv[sys.argv.index("--") + 1]
os.makedirs(out_dir, exist_ok=True)

# Kidney (CC BY-NC 4.0) and inner ear (CC BY-NC-SA 4.0) models, as Z-Anatomy's Readme lists them
NON_COMMERCIAL = re.compile(
    r"\b(kidney|renal|cochlea|semicircular|vestibule|utricle|saccule|organ of corti|endolymph|perilymph)\b",
    re.IGNORECASE,
)
NERVOUS_WORDS = re.compile(r"nerve|tract|nucle|brain|cerebr|cerebell|spinal|medulla|cord|ganglion|gyrus|sulcus|fasciculus|lobule", re.IGNORECASE)
SENSORY_WORDS = re.compile(r"\b(eye\w*|cornea|retina|lacrimal\w*|cochlea|vestibul\w*|semicircular|auricle|ear|nose|olfact\w*|tongue)\b", re.IGNORECASE)
VISCERAL_KINDS = [
    ("respiratory", r"respirat|bronch|\blung|trache|larynx|pleura|pharyn|alveol|nasal"),
    ("urinary", r"urinar|ureter|bladder|urethr|kidney|\brenal\b"),
    ("reproductive", r"reproduct|genital|uter|ovar|prostat|testi|penis|scrot|vagin|seminal|epididym|deferens"),
    ("endocrine", r"endocrin|thyroid|adrenal|pituitar|pineal|parathyroid|thymus"),
    ("digestive", r"digest|\bmouth\b|\boral\b|stomach|intestin|liver|pancrea|esophag|gastr|colon|rectum|\banal\b|gallbladder|cecum|appendi|duoden|jejun|ileum|tongue"),
]


def system_for(collection_name, object_name):
    # Top-level collections start with their number, e.g. "4: Muscular system"
    match = re.match(r"(\d+):", collection_name)
    if not match:
        return None
    number = match.group(1)
    text = object_name + " " + collection_name
    if number == "1":
        return "skeletal"
    if number == "3":
        return "connective"
    if number == "4":
        return "muscular"
    if number == "5":
        if re.search("arter", text, re.IGNORECASE):
            return "arterial"
        if re.search("vein|venous", text, re.IGNORECASE):
            return "venous"
        return "cardiac"
    if number == "6":
        return "lymphatic"
    if number == "7":
        if NERVOUS_WORDS.search(text):
            return "nervous"
        if SENSORY_WORDS.search(text):
            return "sensory"
        return "nervous"
    if number == "8":
        for kind, pattern in VISCERAL_KINDS:
            if re.search(pattern, text, re.IGNORECASE):
                return kind
        return "visceral"
    # 2 (muscle insertions), 9 (regions) and the reference collections are not structures
    return None


def smooth(obj):
    """Welds the source model's seams and shades the surface smooth.

    The source meshes are cut into patches whose edges do not share vertices, so without
    welding the surface stays visibly faceted however it is shaded. The model is in meters,
    so 0.1 mm is well below any real anatomical gap.
    """
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0001)
    bm.to_mesh(mesh)
    bm.free()
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    mesh.update()


systems = {}
parts = []
excluded = []

for obj in bpy.data.objects:
    if obj.type != "MESH" or len(obj.data.vertices) < 4:
        continue
    system = None
    for collection in obj.users_collection:
        system = system_for(collection.name, obj.name)
        if system:
            break
    if not system:
        continue
    if NON_COMMERCIAL.search(obj.name):
        excluded.append(obj.name.strip())
        continue
    smooth(obj)
    systems.setdefault(system, []).append(obj)
    parts.append({"id": obj.name, "name": obj.name.strip(), "system": system})


# Make every collection visible so its objects can be selected for export
def show_all(layer_collection):
    layer_collection.exclude = False
    layer_collection.hide_viewport = False
    for child in layer_collection.children:
        show_all(child)


for child in bpy.context.view_layer.layer_collection.children:
    show_all(child)

# jsDelivr serves a file only up to 20 MB, so a system larger than this becomes several files
MAX_BYTES = 18 * 1024 * 1024

def export_objects(objects, path):
    """Exports the objects to path, splitting them in two while the file stays too large."""
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.hide_viewport = False
        obj.hide_render = False
        obj.hide_set(False)
        obj.select_set(True)
        # Z-Anatomy's material node groups break the glTF exporter, and this interface
        # colours every structure by body system itself, so the materials are not exported
        obj.data.materials.clear()
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_materials="NONE",
        export_apply=True,
        use_selection=True,
    )
    # jsDelivr serves a file only up to 20 MB, so a large system becomes several files
    if os.path.getsize(path) > MAX_BYTES and len(objects) > 1:
        os.remove(path)
        half = len(objects) // 2
        stem = path[:-4]
        return (export_objects(objects[:half], stem + "-1.glb")
                + export_objects(objects[half:], stem + "-2.glb"))
    return [path]


exported = {}
for system, objects in systems.items():
    files = export_objects(objects, os.path.join(out_dir, system + ".glb"))
    exported[system] = {
        "files": [os.path.basename(name) for name in files],
        "count": len(objects),
    }
    print(f"Exported {system}: {len(objects)} structures in {len(files)} files")

index = {
    "source": "Z-Anatomy",
    "systems": exported,
    "parts": sorted(parts, key=lambda part: part["name"].lower()),
}
with open(os.path.join(out_dir, "index.json"), "w", encoding="utf-8") as out:
    json.dump(index, out, ensure_ascii=False)
with open(os.path.join(out_dir, "excluded.txt"), "w", encoding="utf-8") as out:
    out.write("\n".join(sorted(excluded)) + "\n")
print(f"Exported {len(parts)} structures, excluded {len(excluded)}")
