"""Local-network tracker. Only public assets and the caught API are served."""
import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

root = Path(__file__).resolve().parent
save = Path(os.getenv("SAVE_DIR", "/data")) / "progress.json"
lock = threading.Lock()


def validate(raw):
    data = json.loads(raw)
    if not isinstance(data, dict) or any(
        k not in ids or type(v) is not int or v != 1 for k, v in data.items()
    ):
        raise ValueError("Invalid progress format")
    return data


ids = {str(i) for i in range(1, 252)}


def write(raw):
    temp = save.with_suffix(".tmp")
    temp.write_bytes(raw)
    temp.replace(save)


class Tracker(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(root / "public"))

    def list_directory(self, path):
        self.send_error(404)

    def reply(self, body):
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if urlsplit(self.path).path != "/api/caught":
            return super().do_GET()
        try:
            with lock:
                raw = save.read_bytes()
                validate(raw)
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
            if not 0 < size <= 16384:
                return self.send_error(400)
            data = validate(self.rfile.read(size))
        except (ValueError, RecursionError):
            return self.send_error(400)
        try:
            with lock:
                write(json.dumps(data, separators=(",", ":")).encode())
            self.reply(b'{"ok":true}')
        except OSError:
            self.send_error(500)


if __name__ == "__main__":
    save.parent.mkdir(exist_ok=True, parents=True)
    if not save.exists():
        original = (root / "original.json").read_bytes()
        validate(original)
        write(original)
    print("Caught:", len(validate(save.read_bytes())))
    ThreadingHTTPServer(("0.0.0.0", 8000), Tracker).serve_forever()
