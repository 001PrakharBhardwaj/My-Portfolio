"""Rebuilds assets/car.bin after a change to tools/car-source.js.
Run this, then open http://localhost:5190/tools/bake.html and wait for "Saved"."""
import http.server, os, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
os.chdir(ROOT)

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def do_POST(self):
        if self.path != '/car.bin': return self.send_error(404)
        (ROOT / 'assets' / 'car.bin').write_bytes(self.rfile.read(int(self.headers['Content-Length'])))
        self.send_response(204); self.end_headers()

http.server.ThreadingHTTPServer(('127.0.0.1', 5190), Handler).serve_forever()
