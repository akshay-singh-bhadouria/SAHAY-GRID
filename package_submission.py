"""Build a reproducible, allowlisted source archive without local state."""
from pathlib import Path
import json
import re
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
files = """
.gitignore README.md DATA.md ARCHITECTURE.md EVALUATION.md
package_submission.py package.json package-lock.json app.jsx style.css
server.mjs core.mjs evaluation.mjs benchmark.mjs logic.test.mjs audit.mjs
flows.mjs sheet.mjs map.mjs bharatgen-config.mjs embeddings.mjs semantic.mjs
probe.mjs verify-live.mjs public/index.html public/benchmark.json
""".split()
for x in range(1524,1529):
    for y in range(890,894):
        files.extend([f"tiles/{x}-{y}.pbf", f"public/{x}-{y}.svg"])
archive = root / "SAHAY-GRID-source.zip"
with ZipFile(archive, "w", compression=ZIP_DEFLATED) as z:
    for name in files:
        path = root / name
        assert path.resolve() == path and path.is_file()
        assert ".env" not in path.name.lower()
        assert path.suffix.lower() not in {".db", ".sqlite", ".sqlite3", ".pem", ".key"}
        z.write(path, name)
with ZipFile(archive) as z:
    assert z.testzip() is None
    assert set(z.namelist()) == set(files)
    for name in files:
        data = z.read(name)
        assert data == (root / name).read_bytes()
        assert not data.startswith(b"SQLite format 3")
        assert not re.search(rb"sk-[A-Za-z0-9_-]{16,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|Bearer [A-Za-z0-9._-]{16,}|BHARATGEN_API_KEY\s*=\s*[^\s]+", data)
    report = json.loads(z.read("public/benchmark.json"))
    assert report["cloud"]["status"] == "validated"
    assert all(report["methods"].values()) and all(report["workflows"].values())
    print(f"Verified {len(files)} source files and assets")

