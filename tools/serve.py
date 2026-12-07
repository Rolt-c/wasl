"""Serve the website locally with the right file types.

Windows often maps .js to text/plain in the registry, and browsers refuse to run
JavaScript modules served that way. This server forces the correct types.
Usage: python tools/serve.py [port]
"""
import functools
import http.server
import os
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
WEB = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "web")


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".json": "application/json",
        ".css": "text/css",
        ".html": "text/html",
        ".svg": "image/svg+xml",
        ".png": "image/png",
    }


if __name__ == "__main__":
    handler = functools.partial(Handler, directory=os.path.normpath(WEB))
    with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler) as httpd:
        print(f"Wasl is running at http://localhost:{PORT}  (Ctrl+C to stop)")
        httpd.serve_forever()
