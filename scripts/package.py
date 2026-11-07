"""Create a deterministic Chrome Web Store ZIP from the extension directory."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
extension = root / "extension"
version = json.loads((extension / "manifest.json").read_text())["version"]
dist = root / "dist"
dist.mkdir(exist_ok=True)
destination = dist / f"panopto-mp4-saver-{version}.zip"

with ZipFile(destination, "w") as archive:
    for path in sorted(extension.rglob("*")):
        relative = path.relative_to(extension)
        if path.is_file() and not any(part.startswith(".") for part in relative.parts):
            entry = ZipInfo(relative.as_posix(), (2020, 1, 1, 0, 0, 0))
            entry.external_attr = 0o644 << 16
            archive.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)

print(destination)
