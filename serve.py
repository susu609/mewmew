from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class IsolatedHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        super().end_headers()


web = Path(__file__).resolve().parent / "web"
if not (web / "index.html").is_file():
    raise SystemExit("Build the browser bundle with build-web.sh first.")

handler = partial(IsolatedHandler, directory=str(web))
with ThreadingHTTPServer(("127.0.0.1", 8082), handler) as server:
    print("http://127.0.0.1:8082", flush=True)
    server.serve_forever()
