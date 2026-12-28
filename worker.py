"""Worker local: Piper (voce) si FFmpeg (MP4).
Rulare: python worker.py https://site-ul-tau.onrender.com"""
import json, os, subprocess, sys, tempfile
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

VOICE = os.environ.get("PIPER_VOICE", "en_US-lessac-medium")
ALLOWED = {"http://localhost:8000", *[a.rstrip("/") for a in sys.argv[1:]]}


class Handler(BaseHTTPRequestHandler):
    def reply(self, code, body=b"", kind="text/plain"):
        self.send_response(code)
        self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin", ""))
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Content-Type", kind)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.reply(204 if self.headers.get("Origin") in ALLOWED else 403)

    def do_POST(self):
        if self.headers.get("Origin") not in ALLOWED:
            return self.reply(403, b"origin refuzat")
        data = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        try:
            with tempfile.TemporaryDirectory() as tmp:
                src, out = os.path.join(tmp, "in"), os.path.join(tmp, "out")
                if self.path == "/tts":
                    text = json.loads(data)["text"]
                    cmd = [sys.executable, "-m", "piper", "-m", VOICE, "-f", out, "--", text]
                    kind = "audio/wav"
                elif self.path == "/mp4":
                    with open(src, "wb") as f:
                        f.write(data)
                    cmd = ["ffmpeg", "-i", src, "-vf", "scale=1080:1920", "-r", "30", "-c:v", "libx264",
                           "-pix_fmt", "yuv420p", "-c:a", "aac", "-f", "mp4", out]
                    kind = "video/mp4"
                else:
                    return self.reply(404)
                subprocess.run(cmd, check=True, capture_output=True)
                with open(out, "rb") as f:
                    self.reply(200, f.read(), kind)
        except Exception as e:
            self.reply(500, str(e).encode())


print("Worker pe http://127.0.0.1:8765, permis pentru:", ", ".join(ALLOWED))
ThreadingHTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
