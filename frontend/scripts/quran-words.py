"""Rebuild the study index from the same verified Content Sync databases as quran_library."""
import json
from collections import Counter, defaultdict
from pathlib import Path
import sqlite3
import sys

db = sqlite3.connect(Path(sys.argv[1]).resolve().as_uri()+"?mode=ro", uri=True)
db.execute("attach ? as meanings", (Path(sys.argv[2]).resolve().as_uri()+"?mode=ro",))
records = defaultdict(list)
ids = set()
for ident, ref, pos, form, bare, meaning in db.execute("""
    select id,ref,pos,form,bare,body from words join meanings.glosses using(id,ref,pos)
    order by id
"""):
    assert ident not in ids and bare and meaning.strip()
    ids.add(ident)
    records[bare].append((form, meaning, ref, pos))
assert len(ids) == 77429
result = []
for bare, rows in sorted(records.items(), key=lambda pair: (-len(pair[1]),pair[0]))[:600]:
    # Show one attested example of the most frequent vocalization and gloss pair.
    pair = Counter(row[:2] for row in rows).most_common(1)[0][0]
    example = next(row for row in rows if row[:2] == pair)
    result.append([*example, len(rows)])
assert len(result) == 600
# The third argument is the verified QF chapter snapshot directory. The
# fourth is the unmodified Quranic Arabic Corpus morphology v0.4 file.
import hashlib
morphology = Path(sys.argv[4]).read_bytes().replace(b"\r", b"")
if hashlib.sha256(morphology).hexdigest() != "910b721a8f04f4334ac5d4c62b19e858f5d720c525bb975f2e750ea2c6bb532d":
    raise ValueError("Expected the reviewed morphology release")
license_block, annotations = morphology.decode("utf8").split("LOCATION\tFORM\tTAG\tFEATURES", 1)
tags = defaultdict(list)
for line in annotations.splitlines():
    if line.startswith("("):
        address, _, tag, features = line.split("\t")
        if features.startswith("STEM"):
            tags[address[1:].rsplit(":", 1)[0]].append(tag)
sources = {v["verse_key"]: v for file in Path(sys.argv[3]).glob("by-*.json")
           for v in json.loads(file.read_text(encoding="utf8"))["verses"]}
assert len(sources) == 6236
for row in result:
    word, _, ref, pos, _ = row
    entry = sources[ref]["words"][pos-1]
    record = db.execute("select id,form from words where ref=? and pos=?", (ref,pos)).fetchone()
    assert record == (entry["id"],word) and entry["position"] == pos
    stems = tags[ref+":"+str(pos)]
    assert stems and entry["transliteration"]["text"].strip()
    row.extend([entry["transliteration"]["text"],stems])
root = Path(__file__).resolve().parents[1]
(root/"public/quran-grammar-notice.txt").write_text(license_block.rstrip()+"\n", encoding="utf8")
output = root/"src/components/quran/frequent.json"
output.write_text(json.dumps(result, ensure_ascii=False, separators=(",",":"))+"\n",encoding="utf8")
