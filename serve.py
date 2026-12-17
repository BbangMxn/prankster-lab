"""Serve the frontend lab and proxy /api/* to the public Prankster API.

The public API sends no CORS headers for local origins, so the lab reads it
through this same-origin proxy instead of changing the gateway.

    python docs/v4/frontend/lab/serve.py [port]
    open http://localhost:8765/discover/index.html
"""

import http.server
import sys
import urllib.error
import urllib.request
from pathlib import Path

API = "https://api.bbangmxn.com"
ROOT = Path(__file__).resolve().parent


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def do_GET(self):
        if not self.path.startswith("/api/"):
            return super().do_GET()
        target = API + self.path[len("/api"):]
        request = urllib.request.Request(target, headers={"Accept": "application/json", "User-Agent": "prankster-lab"})
        try:
            with urllib.request.urlopen(request, timeout=15) as response:
                status, body, kind = response.status, response.read(), response.headers.get("Content-Type", "application/json")
        except urllib.error.HTTPError as error:
            status, body, kind = error.code, error.read(), "application/json"
        except (urllib.error.URLError, TimeoutError):
            status, body, kind = 502, b'{"error":"upstream unavailable"}', "application/json"
        self.send_response(status)
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    print(f"lab on http://localhost:{port}/discover/index.html (API via /api -> {API})")
    http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
