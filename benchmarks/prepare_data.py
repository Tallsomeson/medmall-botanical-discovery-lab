import hashlib
import shutil
import sys
import zipfile
from pathlib import Path
from urllib.request import urlopen

DATA = Path(__file__).resolve().parent / "data"
DEV_SPLIT = DATA / "medhop_dev.json"
ARCHIVE = DATA / "qangaroo_v1.1.zip"
SOURCE = "https://zenodo.org/records/6407402/files/qangaroo_v1.1.zip"
ARCHIVE_MD5 = "dd4f65d2f73244c0946b5810e24a8e43"
DEV_SHA256 = "0322871d4ff37d1e5cd62f40f186b6a0638ac66e7abb6bcef190766ed3c8c899"


def install():
    if DEV_SPLIT.exists():
        if hashlib.sha256(DEV_SPLIT.read_bytes()).hexdigest() != DEV_SHA256:
            raise ValueError(f"MedHop development split checksum mismatch: {DEV_SPLIT}")
        print(f"Using {DEV_SPLIT}")
        return
    DATA.mkdir(exist_ok=True)
    if not ARCHIVE.exists():
        print(f"Downloading QAngaroo v1.1 from {SOURCE}", flush=True)
        partial = ARCHIVE.with_suffix(".zip.part")
        with urlopen(SOURCE, timeout=60) as response, partial.open("wb") as output:
            shutil.copyfileobj(response, output)
        partial.replace(ARCHIVE)
    with ARCHIVE.open("rb") as stream:
        digest = hashlib.file_digest(stream, lambda: hashlib.md5(usedforsecurity=False))
    if digest.hexdigest() != ARCHIVE_MD5:
        raise ValueError(f"QAngaroo archive checksum mismatch: {ARCHIVE}")
    with zipfile.ZipFile(ARCHIVE) as archive:
        member = "qangaroo_v1.1/medhop/dev.json"
        temporary = DEV_SPLIT.with_suffix(".json.part")
        with archive.open(member) as source, temporary.open("wb") as output:
            shutil.copyfileobj(source, output)
        if hashlib.sha256(temporary.read_bytes()).hexdigest() != DEV_SHA256:
            raise ValueError("Extracted MedHop development split checksum mismatch")
        temporary.replace(DEV_SPLIT)
    print(f"Extracted official MedHop development split to {DEV_SPLIT}")


if __name__ == "__main__":
    try:
        install()
    except (OSError, ValueError, KeyError, zipfile.BadZipFile) as error:
        sys.exit(f"MedHop download failed: {error}")
