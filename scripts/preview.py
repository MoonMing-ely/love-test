from argparse import ArgumentParser
from functools import partial
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
PAGES = {"/quiz": "/html/text.html", "/result": "/html/result.html", "/about": "/html/about.html"}
LEGACY = {"/index.html": "/", **{filename: route for route, filename in PAGES.items()}}


class PreviewHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        url = urlsplit(self.path)
        if url.path in LEGACY:
            suffix = f"?{url.query}" if url.query else ""
            self.send_response(HTTPStatus.FOUND)
            self.send_header("Location", LEGACY[url.path] + suffix)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return None

        if url.path in PAGES:
            self.path = PAGES[url.path]
        return super().send_head()


if __name__ == "__main__":
    parser = ArgumentParser(description="预览 Love-test")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    handler = partial(PreviewHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", args.port), handler) as server:
        print(f"Love-test 预览地址 http://127.0.0.1:{server.server_port}/", flush=True)
        server.serve_forever()
