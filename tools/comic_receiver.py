"""Přijímač obrázků pro komiksy HD. Spustit: python3 tools/comic_receiver.py <kam ukládat>
Hra v prohlížeči (tools/comic_shots.js) posílá PNG na http://localhost:4318/<jméno>, tady se zmenší a uloží jako WebP."""
import io, re, sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from PIL import Image, ImageFilter

OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
ORIGIN = 'http://localhost:4317'


class H(BaseHTTPRequestHandler):
    def _head(self, code):
        self.send_response(code)
        self.send_header('Access-Control-Allow-Origin', ORIGIN)
        self.send_header('Access-Control-Allow-Headers', 'content-type')
        self.end_headers()

    def do_OPTIONS(self):
        self._head(204)

    def do_POST(self):
        name = self.path.strip('/')
        if not re.fullmatch(r'[a-z0-9-]{1,40}', name) or self.headers.get('Origin') != ORIGIN:
            return self._head(400)
        im = Image.open(io.BytesIO(self.rfile.read(int(self.headers['Content-Length'])))).convert('RGB')
        w = 1000 if im.width / im.height > 1.3 else 640
        im = im.resize((w, round(w * im.height / im.width)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(0.8, 40, 2))
        im.save(OUT / f'{name}.webp', quality=80, method=6)
        self._head(200)
        self.wfile.write(b'ok')

    def log_message(self, *a):
        pass


HTTPServer(('127.0.0.1', 4318), H).serve_forever()
