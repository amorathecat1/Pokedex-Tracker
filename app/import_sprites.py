"""Copy numbered front sprites from local Veekun main-sprite archives."""
import sys
import tarfile
from pathlib import Path, PurePosixPath

MAX_IMAGE_BYTES = 256 * 1024
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
PACKS = {
    "red-blue", "yellow", "gold", "silver", "crystal", "ruby-sapphire",
    "emerald", "firered-leafgreen", "diamond-pearl", "platinum",
    "heartgold-soulsilver", "black-white",
}
DESTINATION = Path(__file__).resolve().parent / "public" / "sprites"


def import_pack(source):
    """Import numbered front sprites only, without extracting archive paths."""
    count = 0
    with tarfile.open(source, "r|gz") as archive:
        for item in archive:
            path = PurePosixPath(item.name)
            # Never extract paths, links, back sprites or alternate frames.
            if not item.isfile() or item.size > MAX_IMAGE_BYTES or path.parent.name not in PACKS:
                continue
            if path.suffix != ".png" or not path.stem.isascii() or not path.stem.isdecimal():
                continue
            if len(path.stem) > 3 or not 1 <= int(path.stem) <= 649:
                continue
            data = archive.extractfile(item).read()
            if not data.startswith(PNG_SIGNATURE):
                continue
            folder = DESTINATION / path.parent.name
            folder.mkdir(exist_ok=True, parents=True)
            (folder / f"{int(path.stem)}.png").write_bytes(data)
            count += 1
    return count


if __name__ == "__main__":
    sources = [Path(arg) for arg in sys.argv[1:]] or sorted(Path("imports").glob("*.tar.gz"))
    if not sources:
        sys.exit("Put main sprite .tar.gz files in imports first.")
    for source in sources:
        print(f"{source.name}: {import_pack(source)} images imported")
