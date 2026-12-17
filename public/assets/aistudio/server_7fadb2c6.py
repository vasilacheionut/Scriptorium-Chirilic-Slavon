#!/usr/bin/env python3
"""
Server local Python pentru Scriptorium Chirilic & Slavon
Servește pagina HTML și oferă un endpoint /api/tts care generează
audio cu voce neurală românească (Edge-TTS online + Piper TTS offline).
"""

import asyncio
import hashlib
import json
import re
import subprocess
import sys
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

try:
    import edge_tts
    HAS_EDGE_TTS = True
except ImportError:
    HAS_EDGE_TTS = False

PORT = 8000
CACHE_MAX_AGE_DAYS = 7
BASE_DIR = Path(__file__).resolve().parent
CACHE_DIR = BASE_DIR / "tts_cache"
VOCI_DIR = BASE_DIR / "voci"
CACHE_DIR.mkdir(exist_ok=True)
VOCI_DIR.mkdir(exist_ok=True)

# Calea către executabilul piper din mediul virtual (venv)
PIPER_BIN = Path(sys.executable).parent / "piper"
HAS_PIPER = PIPER_BIN.exists()

# Voci online (edge-tts)
EDGE_VOICES = {
    "alina": "ro-RO-AlinaNeural",   # Voce feminină română naturală
    "emil": "ro-RO-EmilNeural",     # Voce masculină română naturală
    "slav": "ru-RU-DmitryNeural"    # Aproximare slavă/rusă pentru texte slavone
}


def cleanup_old_cache() -> int:
    """Șterge fișierele audio din cache mai vechi de CACHE_MAX_AGE_DAYS zile."""
    removed = 0
    cutoff = time.time() - (CACHE_MAX_AGE_DAYS * 86400)
    for item in CACHE_DIR.iterdir():
        if item.is_file() and item.stat().st_mtime < cutoff:
            try:
                item.unlink()
                removed += 1
            except OSError:
                pass
    return removed


def discover_piper_voices() -> dict[str, Path]:
    """Scanează automat folderul voci/ și mapează numele scurt către fișierul .onnx."""
    found = {}
    if not HAS_PIPER or not VOCI_DIR.exists():
        return found

    for onnx_file in sorted(VOCI_DIR.rglob("*.onnx")):
        stem = onnx_file.stem.lower()
        parts = re.split(r"[-_]", stem)
        short_name = None
        for p in parts:
            if p not in {"ro", "high", "medium", "low", "x", "piper", "tts"} and len(p) > 2:
                short_name = p
                break
        key = short_name or stem
        if key in found:
            key = stem
        found[key] = onnx_file
    return found


def get_available_voices() -> list[str]:
    """Returnează lista tuturor vocilor disponibile efectiv pe server."""
    available = []
    if HAS_EDGE_TTS:
        available.extend(EDGE_VOICES.keys())
    available.extend(discover_piper_voices().keys())
    return available


async def generate_edge_mp3(text: str, voice_id: str, out_path: Path) -> None:
    """Generează fișierul MP3 folosind edge-tts."""
    voice_name = EDGE_VOICES.get(voice_id, EDGE_VOICES["alina"])
    communicate = edge_tts.Communicate(text, voice_name, rate="-5%")
    await communicate.save(str(out_path))


def generate_piper_wav(text: str, model_path: Path, out_path: Path) -> None:
    """Generează fișierul WAV offline folosind Piper TTS."""
    cmd = [
        str(PIPER_BIN),
        "--model", str(model_path),
        "--output_file", str(out_path)
    ]
    subprocess.run(
        cmd,
        input=text.encode("utf-8"),
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        check=True
    )


class ScriptoriumHandler(SimpleHTTPRequestHandler):
    """Handler HTTP care servește fișierele statice și API-ul /api/tts."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def do_GET(self):
        parsed = urlparse(self.path)

        # Redirecționează rădăcina "/" direct către aplicația HTML
        if parsed.path == "/":
            self.path = "/transliterator_chirilic_slavon.html"
            return super().do_GET()

        # Endpoint de verificare stare server TTS
        if parsed.path == "/api/tts-status":
            voices = get_available_voices()
            self._send_json(200, {
                "server_tts": len(voices) > 0,
                "voices": voices,
                "message": f"Server Python TTS activ ({', '.join(voices)})" if voices else "Niciun motor TTS activ"
            })
            return

        return super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)

        if parsed.path == "/api/tts":
            self._handle_tts_request()
            return

        self._send_json(404, {"error": "Endpoint inexistent"})

    def _handle_tts_request(self):
        try:
            content_length = int(self.headers.get("Content-Length", 0))
            raw_body = self.rfile.read(content_length).decode("utf-8")
            payload = json.loads(raw_body) if raw_body else {}

            text = str(payload.get("text", "")).strip()
            voice_key = str(payload.get("voice", "alina")).lower()

            if not text:
                self._send_json(400, {"error": "Textul este gol."})
                return

            text = re.sub(r"\s+", " ", text)[:3500]
            cache_key = hashlib.sha256(f"{voice_key}:{text}".encode("utf-8")).hexdigest()[:24]

            piper_voices = discover_piper_voices()

            # Cazul 1: Voce locală Piper TTS
            if voice_key in piper_voices:
                model_path = piper_voices[voice_key]
                audio_path = CACHE_DIR / f"{cache_key}.wav"
                content_type = "audio/wav"

                if not audio_path.exists():
                    generate_piper_wav(text, model_path, audio_path)

            # Cazul 2: Voce online Edge-TTS
            else:
                if not HAS_EDGE_TTS:
                    self._send_json(503, {"error": "Biblioteca 'edge-tts' nu este instalată pe server."})
                    return

                audio_path = CACHE_DIR / f"{cache_key}.mp3"
                content_type = "audio/mpeg"

                if not audio_path.exists():
                    asyncio.run(generate_edge_mp3(text, voice_key, audio_path))

            audio_bytes = audio_path.read_bytes()

            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(audio_bytes)))
            self.send_header("Cache-Control", "public, max-age=86400")
            self.end_headers()
            self.wfile.write(audio_bytes)

        except Exception as exc:
            self._send_json(500, {"error": f"Eroare la generarea audio: {exc}"})

    def _send_json(self, status_code: int, data: dict):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        print(f"[Scriptorium] {self.address_string()} - {format % args}")


if __name__ == "__main__":
    cleaned = cleanup_old_cache()
    voci_active = get_available_voices()
    print("=" * 64)
    print("  Scriptorium Chirilic & Slavon — Server Local Ubuntu/Python")
    print(f"  Adresa locală : http://localhost:{PORT}")
    print(f"  Voci active   : {', '.join(voci_active) if voci_active else 'NICIUNA'}")
    if cleaned:
        print(f"  Cache curățat : {cleaned} fișiere vechi eliminate")
    print("  Apasă Ctrl+C pentru oprire.")
    print("=" * 64)

    server = ThreadingHTTPServer(("127.0.0.1", PORT), ScriptoriumHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServer oprit.")
        server.server_close()
