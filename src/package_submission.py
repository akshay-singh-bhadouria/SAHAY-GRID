"""Create an allowlisted source archive and verify its contents."""
from hashlib import sha256
from pathlib import Path
import json
import re
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
files = """
.gitignore .env.example README.md DATA.md ARCHITECTURE.md EVALUATION.md
src/package_submission.py package.json package-lock.json src/index.html .gitattributes
evaluation/benchmark.json evaluation/extension.json evaluation/replay.json evaluation/negatives.json
""".split()
files.extend("src/" + name for name in """
app.jsx audit.mjs benchmark.mjs bharatgen-config.mjs core.mjs embeddings.mjs
evaluation.mjs extension.mjs flows.mjs identity.mjs insights.jsx integration.mjs
journey.mjs languages.mjs logic.test.mjs map.mjs negatives.mjs portal.css
portal.jsx probe.mjs promote.mjs replay.mjs scenario.mjs semantic.mjs server.mjs
sheet.mjs storage.mjs style.css verify-live.mjs
""".split())
files.extend("extra/" + name + ".png" for name in
             "welcome command guide graph mobile-citizen organisation scenario database night".split())
for x in range(1524, 1529):
    for y in range(890, 894):
        files.extend([f"tiles/{x}-{y}.pbf", f"public/{x}-{y}.svg"])
archive = root / "SAHAY-GRID-2.0.zip"
data = {}
for name in files:
    path = root / name
    assert path.resolve() == path and path.is_file()
    blob = path.read_bytes()
    assert not blob.startswith(b"SQLite format 3")
    assert not re.search(rb"sk-[A-Za-z0-9_-]{16,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|Bearer [A-Za-z0-9._-]{16,}|BHARATGEN_API_KEY[ \t]*=[ \t]*[^\s]+", blob), name
    data[name] = blob
assert all(re.fullmatch(r"BHARATGEN_[A-Z_]+=", line) for line in data[".env.example"].decode().splitlines())
assert sha256(data["evaluation/benchmark.json"]).hexdigest() == "8c4f170ce70cf320ce163e69565706eaabbedb2d739d71c964d9a29f1945b9ac"
report = json.loads(data["evaluation/benchmark.json"])
assert report["cloud"]["dimension"] == 2048 and report["cloud"]["status"] == "validated"
assert all(report["methods"].values()) and all(report["workflows"].values())
assert len(json.loads(data["evaluation/extension.json"])["rows"]) == 10
assert len(json.loads(data["evaluation/negatives.json"])["rows"]) == 9
assert len(json.loads(data["evaluation/replay.json"])["scores"]) == 38
with ZipFile(archive, "w", compression=ZIP_DEFLATED) as z:
    for name, blob in data.items():
        z.writestr(name, blob)
with ZipFile(archive) as z:
    assert z.testzip() is None
    assert sorted(z.namelist()) == sorted(files)
    assert all(z.read(name) == blob for name, blob in data.items())
print(f"Verified {len(files)} files in {archive.name}")
print("SHA256", sha256(archive.read_bytes()).hexdigest())

