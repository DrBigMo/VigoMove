# Compares the exported structures with the muscle names of Terminologia Anatomica (TA2.csv,
# published with Z-Anatomy). Writes one row per TA2 muscle: its id, its English name, whether an
# exported structure covers it, and which structure matched.
# Run: python3 scripts/coverage.py export/index.json TA2.csv coverage.tsv

import json
import re
import sys

index_path, ta2_path, out_path = sys.argv[1:4]

# Words that carry no identity in a name, so they are ignored when matching
STOP = {
    "muscle", "muscles", "musculi", "musculus", "of", "the", "part", "parts",
    "and", "left", "right", "a", "an",
}


def words(text):
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", " ", text)
    tokens = []
    for token in text.split():
        if token in STOP or len(token) < 3:
            continue
        # Plural and adjective endings differ between the two lists
        if len(token) > 4 and token.endswith("s"):
            token = token[:-1]
        tokens.append(token)
    return tokens


def covers(name_tokens, wanted):
    return all(any(token.startswith(word) or word.startswith(token) for token in name_tokens) for word in wanted)


with open(index_path, encoding="utf-8") as f:
    parts = json.load(f)["parts"]
exported = [(part["name"], words(part["name"])) for part in parts]
print(f"{len(exported)} exported structures")

# TA2 rows are in section order: the muscles run from the "Muscles" row to "Digestive system"
in_section = False
rows = []
with open(ta2_path, encoding="utf-8-sig") as f:
    for line in f:
        fields = line.strip().strip('"').split(";")
        if len(fields) < 3 or not fields[0].isdigit():
            continue
        english = fields[1]
        if english == "Muscles":
            in_section = True
            continue
        if english == "Digestive system":
            break
        if in_section:
            rows.append((fields[0], english))

missing = []
with open(out_path, "w", encoding="utf-8") as out:
    out.write("ta2id\tname\tcovered\tmatched structure\n")
    for ta2_id, english in rows:
        wanted = words(english)
        match = None
        for name, name_tokens in exported:
            if wanted and covers(name_tokens, wanted):
                match = name
                break
        out.write(f"{ta2_id}\t{english}\t{'yes' if match else 'no'}\t{match or ''}\n")
        if not match:
            missing.append(english)

covered = len(rows) - len(missing)
print(f"{covered} of {len(rows)} TA2 muscle names have a structure ({round(100 * covered / len(rows))}%)")
for english in missing:
    print("missing:", english)
