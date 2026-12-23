"""Local-network tracker. Only public assets and the caught API are served."""
import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

APP_DIR = Path(__file__).resolve().parent
SAVE_PATH = Path(os.getenv("SAVE_DIR", "/data")) / "progress.json"
SAVE_LOCK = threading.Lock()
VALID_IDS = {str(number) for number in range(1, 650)}
MAX_SAVE_BYTES = 16 * 1024


def parse_progress(raw):
    """Accept only National Dex numbers mapped to the integer 1."""
    data = json.loads(raw)
    if not isinstance(data, dict) or any(
        k not in VALID_IDS or type(v) is not int or v != 1 for k, v in data.items()
    ):
        raise ValueError("Invalid progress format")
    return data


def write_progress(raw):
    """Replace the save atomically after the full snapshot is written."""
    temp = SAVE_PATH.with_suffix(".tmp")
    temp.write_bytes(raw)
    temp.replace(SAVE_PATH)


def build_sprite_index():
    """Index local images once on startup so text-only clients avoid failed requests."""
    packs = {}
    for image in (APP_DIR / "public" / "sprites").glob("*/*.png"):
        if image.stem in VALID_IDS:
            packs.setdefault(image.parent.name, []).append(int(image.stem))
    return ("window.spriteIndex = " + json.dumps(packs) + ";").encode()


class Tracker(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(APP_DIR / "public"))

    def list_directory(self, path):
        self.send_error(404)

    def reply(self, body, content_type="application/json"):
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/sprite-index.js":
            return self.reply(self.server.sprites, "application/javascript")
        if path != "/api/caught":
            return super().do_GET()
        try:
            with SAVE_LOCK:
                raw = SAVE_PATH.read_bytes()
                parse_progress(raw)
            self.reply(raw)
        except (OSError, ValueError):
            self.send_error(500)

    def do_POST(self):
        if urlsplit(self.path).path != "/api/caught":
            return self.send_error(404)
        if self.headers.get_content_type() != "application/json":
            return self.send_error(415)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_SAVE_BYTES:
                return self.send_error(400)
            data = parse_progress(self.rfile.read(size))
        except (ValueError, RecursionError):
            return self.send_error(400)
        try:
            with SAVE_LOCK:
                write_progress(json.dumps(data, separators=(",", ":")).encode())
            self.reply(b'{"ok":true}')
        except OSError:
            self.send_error(500)


def main():
    SAVE_PATH.parent.mkdir(exist_ok=True, parents=True)
    if not SAVE_PATH.exists():
        original = (APP_DIR / "original.json").read_bytes()
        parse_progress(original)
        write_progress(original)
    print("Caught:", len(parse_progress(SAVE_PATH.read_bytes())))
    server = ThreadingHTTPServer(("0.0.0.0", 8000), Tracker)
    server.sprites = build_sprite_index()
    server.serve_forever()


if __name__ == "__main__":
    main()
