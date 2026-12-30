"""Generate only verse positions for exact repeated three-word sequences."""
import json
from collections import defaultdict
from pathlib import Path
import sqlite3
import sys

db = sqlite3.connect(Path(sys.argv[1]).resolve().as_uri()+"?mode=ro", uri=True)
forms = defaultdict(list)
for ref, pos, bare in db.execute("select ref,pos,bare from words order by id"):
    assert pos == len(forms[ref])+1 and bare
    forms[ref].append(bare)
assert len(forms) == 6236
grams = defaultdict(list)
for ref, words in forms.items():
    for n in range(len(words)-2):
        grams[tuple(words[n:n+3])].append((ref,n+1))
index = defaultdict(list)
for entries in grams.values():
    if len({entry[0] for entry in entries}) > 1:
        for ref, pos in entries:
            index[ref].append(pos)
output=Path(__file__).resolve().parents[1]/"src/components/quran/repeated.json"
output.write_text(json.dumps(index,separators=(",",":"))+"\n",encoding="utf8")
