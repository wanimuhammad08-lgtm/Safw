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
output = Path(__file__).resolve().parents[1] / "src/components/quran/frequent.json"
output.write_text(json.dumps(result, ensure_ascii=False, separators=(",",":"))+"\n",encoding="utf8")
