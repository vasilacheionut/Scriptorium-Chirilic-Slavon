export interface AuditFinding {
  id: string;
  file: string;
  severity: 'Critic' | 'Important' | 'Îmbunătățire';
  title: string;
  problem: string;
  solution: string;
}

export interface ProjectFileSpec {
  filename: string;
  language: string;
  summary: string;
  content: string;
}

export const AUDIT_FINDINGS: AuditFinding[] = [
  {
    id: 'f1',
    file: 'server.py',
    severity: 'Critic',
    title: 'Expunerea fișierelor interne prin SimpleHTTPRequestHandler',
    problem:
      'Handler-ul implicit servește întregul director BASE_DIR, permițând accesul HTTP la server.py, voci/*.onnx, tts_cache/ și scripturile bash.',
    solution:
      'Restricționarea servirii statice exclusiv la fișierele HTML/CSS/JS/fonturi permise (allowlist) și blocarea explicită a fișierelor .py, .sh, .onnx și a folderelor interne.'
  },
  {
    id: 'f2',
    file: 'server.py',
    severity: 'Critic',
    title: 'Condiție de cursă (race condition) pe cache-ul audio',
    problem:
      'ThreadingHTTPServer poate primi două cereri simultane pentru același text; ambele scriu simultan în același fișier cache, corupând MP3/WAV-ul.',
    solution:
      'Adăugarea unei blocări pe cheie de cache (threading.Lock) și scriere atomică într-un fișier temporar urmată de os.replace().'
  },
  {
    id: 'f3',
    file: 'server.py',
    severity: 'Important',
    title: 'Lipsă timeout la subprocess Piper și trunchiere tăcută la 3500 caractere',
    problem:
      'Apelul subprocess.run() pentru Piper nu are limită de timp și poate bloca un fir de execuție indefinit; textele peste 3500 de caractere sunt tăiate fără avertisment.',
    solution:
      'Limită de 45 s pe procesul Piper, suport pentru parametrul rate (viteza de citire) în Edge-TTS și Piper (--length-scale), precum și limită extinsă la 10.000 de caractere.'
  },
  {
    id: 'f4',
    file: 'transliterator_chirilic_slavon.html',
    severity: 'Critic',
    title: 'Erori lingvistice la decodarea ke/ki/ge/gi, Ѿ/ѿ, оу și ꙟн',
    problem:
      '„кем” devine „cem” în loc de „chem”, „георге” devine „george”, „Ѿтолѣ” rămâne cu „Ѿ” netransliterat, digrama „оу” devine „ou” în loc de „u”, iar „ꙟнчерк” devine „înncerc”.',
    solution:
      'Reguli contextuale pentru к/г înainte de e/i/ѣ (ch/gh) în modul românesc, mapare completă pentru ѿ→ot, оу/оѵ/ѹ→u, prevenirea dublării lui „n” după ꙟ și ortografie autentică de tranziție.'
  },
  {
    id: 'f5',
    file: 'transliterator_chirilic_slavon.html',
    severity: 'Important',
    title: 'Dependență de API-uri învechite și lipsa persistenței',
    problem:
      'Copierea folosește document.execCommand("copy") (învechit), checkServerTTS nu verifică Content-Type JSON, iar textul introdus se pierde la reîncărcarea paginii.',
    solution:
      'Folosirea navigator.clipboard.writeText cu metodă de rezervă sigură, validarea Content-Type: application/json, salvare automată în localStorage și control al vitezei TTS.'
  },
  {
    id: 'f6',
    file: 'install.sh / voci.sh / start.sh',
    severity: 'Important',
    title: 'Reinstalare distructivă și lipsa verificărilor de sistem',
    problem:
      'install.sh șterge venv la fiecare rulare, nu verifică python3-venv pe Ubuntu, iar start.sh folosește pkill -f fără a fixa directorul de lucru.',
    solution:
      'Opțiune nedistructivă pentru venv (cu parametrul --recreate), verificare python3-venv, validare perechi .onnx + .onnx.json în voci.sh și gestionare curată prin PID în start.sh.'
  }
];

const IMPROVED_SERVER_PY = `#!/usr/bin/env python3
"""
Server local Python pentru Scriptorium Chirilic & Slavon (versiune îmbunătățită)
Servește aplicația HTML în siguranță și oferă API-ul /api/tts cu cache atomic,
blocare pe cheie și control al vitezei (Edge-TTS online + Piper TTS offline).
"""

import asyncio
import hashlib
import json
import os
import re
import subprocess
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

try:
    import edge_tts
    HAS_EDGE_TTS = True
except ImportError:
    HAS_EDGE_TTS = False

HOST = os.environ.get("HOST", "127.0.0.1")
PORT = int(os.environ.get("PORT", "8000"))
CACHE_MAX_AGE_DAYS = 7
MAX_TEXT_LENGTH = 10000
PIPER_TIMEOUT_SECONDS = 45

BASE_DIR = Path(__file__).resolve().parent
CACHE_DIR = BASE_DIR / "tts_cache"
VOCI_DIR = BASE_DIR / "voci"
CACHE_DIR.mkdir(exist_ok=True)
VOCI_DIR.mkdir(exist_ok=True)

PIPER_BIN = Path(sys.executable).parent / "piper"
HAS_PIPER = PIPER_BIN.exists()

ALLOWED_STATIC_FILES = {
    "transliterator_chirilic_slavon.html",
    "index.html",
}

EDGE_VOICES = {
    "alina": {"name": "ro-RO-AlinaNeural", "label": "Alina (Online Neural — Feminin)", "engine": "edge"},
    "emil": {"name": "ro-RO-EmilNeural", "label": "Emil (Online Neural — Masculin)", "engine": "edge"},
    "slav": {"name": "ru-RU-DmitryNeural", "label": "Dmitry (Slavă / Rusă)", "engine": "edge"},
}

_CACHE_LOCKS: dict[str, threading.Lock] = {}
_CACHE_LOCKS_GUARD = threading.Lock()


def get_key_lock(cache_key: str) -> threading.Lock:
    with _CACHE_LOCKS_GUARD:
        lock = _CACHE_LOCKS.get(cache_key)
        if lock is None:
            lock = threading.Lock()
            _CACHE_LOCKS[cache_key] = lock
        return lock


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
    """Scanează automat folderul voci/ și validează perechile .onnx + .onnx.json."""
    found: dict[str, Path] = {}
    if not HAS_PIPER or not VOCI_DIR.exists():
        return found

    for onnx_file in sorted(VOCI_DIR.rglob("*.onnx")):
        config_file = Path(f"{onnx_file}.json")
        if not config_file.exists():
            continue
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


def get_available_voices() -> list[dict[str, str]]:
    """Returnează lista structurată a vocilor disponibile pe server."""
    voices = []
    if HAS_EDGE_TTS:
        for vid, meta in EDGE_VOICES.items():
            voices.append({"id": vid, "label": meta["label"], "engine": meta["engine"]})
    for vid in discover_piper_voices().keys():
        voices.append({
            "id": vid,
            "label": f"{vid.capitalize()} (Offline Local Piper)",
            "engine": "piper",
        })
    return voices


def clamp_rate(raw_rate) -> float:
    try:
        val = float(raw_rate)
    except (TypeError, ValueError):
        return 0.95
    return max(0.65, min(1.4, val))


async def generate_edge_mp3(text: str, voice_id: str, rate: float, out_path: Path) -> None:
    """Generează fișierul MP3 atomic folosind edge-tts."""
    voice_meta = EDGE_VOICES.get(voice_id, EDGE_VOICES["alina"])
    pct = int(round((rate - 1.0) * 100))
    rate_str = f"{pct:+d}%"
    tmp_path = out_path.with_suffix(".tmp.mp3")
    communicate = edge_tts.Communicate(text, voice_meta["name"], rate=rate_str)
    await communicate.save(str(tmp_path))
    os.replace(tmp_path, out_path)


def generate_piper_wav(text: str, model_path: Path, rate: float, out_path: Path) -> None:
    """Generează fișierul WAV offline folosind Piper TTS cu timeout și scriere atomică."""
    length_scale = round(1.0 / max(rate, 0.5), 2)
    tmp_path = out_path.with_suffix(".tmp.wav")
    cmd = [
        str(PIPER_BIN),
        "--model", str(model_path),
        "--length-scale", str(length_scale),
        "--output_file", str(tmp_path),
    ]
    try:
        subprocess.run(
            cmd,
            input=text.encode("utf-8"),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=PIPER_TIMEOUT_SECONDS,
            check=True,
        )
        os.replace(tmp_path, out_path)
    except Exception:
        if tmp_path.exists():
            tmp_path.unlink(missing_ok=True)
        raise


class ScriptoriumHandler(SimpleHTTPRequestHandler):
    """Handler HTTP securizat care servește doar fișierele web permise și API-ul TTS."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(BASE_DIR), **kwargs)

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)

        if parsed.path == "/":
            self.path = "/transliterator_chirilic_slavon.html"
            return super().do_GET()

        if parsed.path == "/api/tts-status":
            voices_meta = get_available_voices()
            voice_ids = [v["id"] for v in voices_meta]
            self._send_json(200, {
                "server_tts": len(voices_meta) > 0,
                "voices": voice_ids,
                "voices_detail": voices_meta,
                "max_chars": MAX_TEXT_LENGTH,
                "message": f"Server Python TTS activ ({', '.join(voice_ids)})" if voice_ids else "Niciun motor TTS activ",
            })
            return

        rel_name = parsed.path.lstrip("/")
        if rel_name not in ALLOWED_STATIC_FILES:
            self._send_json(403, {"error": "Acces interzis la acest fișier."})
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
            if content_length <= 0 or content_length > 65536:
                self._send_json(400, {"error": "Dimensiune invalidă a cererii."})
                return

            raw_body = self.rfile.read(content_length).decode("utf-8")
            payload = json.loads(raw_body) if raw_body else {}

            text = re.sub(r"\\s+", " ", str(payload.get("text", ""))).strip()
            voice_key = str(payload.get("voice", "alina")).lower()
            rate = clamp_rate(payload.get("rate", 0.95))

            if not text:
                self._send_json(400, {"error": "Textul este gol."})
                return

            if len(text) > MAX_TEXT_LENGTH:
                text = text[:MAX_TEXT_LENGTH]

            cache_key = hashlib.sha256(f"{voice_key}:{rate:.2f}:{text}".encode("utf-8")).hexdigest()[:24]
            piper_voices = discover_piper_voices()

            with get_key_lock(cache_key):
                if voice_key in piper_voices:
                    audio_path = CACHE_DIR / f"{cache_key}.wav"
                    content_type = "audio/wav"
                    if not audio_path.exists():
                        generate_piper_wav(text, piper_voices[voice_key], rate, audio_path)
                else:
                    if not HAS_EDGE_TTS:
                        self._send_json(503, {"error": "Biblioteca 'edge-tts' nu este instalată pe server."})
                        return
                    audio_path = CACHE_DIR / f"{cache_key}.mp3"
                    content_type = "audio/mpeg"
                    if not audio_path.exists():
                        asyncio.run(generate_edge_mp3(text, voice_key, rate, audio_path))

                audio_bytes = audio_path.read_bytes()

            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(audio_bytes)))
            self.send_header("Cache-Control", "public, max-age=86400")
            self.end_headers()
            self.wfile.write(audio_bytes)

        except subprocess.TimeoutExpired:
            self._send_json(504, {"error": "Generarea audio offline a depășit timpul limită."})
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
    voci_active = [v["id"] for v in get_available_voices()]
    print("=" * 64)
    print("  Scriptorium Chirilic & Slavon — Server Local Python")
    print(f"  Adresa locală : http://{HOST}:{PORT}")
    print(f"  Voci active   : {', '.join(voci_active) if voci_active else 'NICIUNA'}")
    if cleaned:
        print(f"  Cache curățat : {cleaned} fișiere vechi eliminate")
    print("  Apasă Ctrl+C pentru oprire.")
    print("=" * 64)

    server = ThreadingHTTPServer((HOST, PORT), ScriptoriumHandler)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\\nServer oprit.")
        server.server_close()
`;

const IMPROVED_INSTALL_SH = `#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

RECREATE=false
if [[ "\${1:-}" == "--recreate" ]]; then
  RECREATE=true
fi

echo "=== 1. Verificare Python și python3-venv ==="
if ! python3 -m venv --help >/dev/null 2>&1; then
  echo "Eroare: pachetul python3-venv lipsește."
  echo "Rulează: sudo apt update && sudo apt install -y python3-venv python3-pip"
  exit 1
fi

if [[ "$RECREATE" == "true" ]] && [[ -d "venv" ]]; then
  echo "=== Recreare mediu virtual (venv) ==="
  rm -rf venv
fi

if [[ ! -d "venv" ]]; then
  echo "=== Creare mediu virtual (venv) ==="
  python3 -m venv venv
else
  echo "=== Folosire mediu virtual existent (folosește --recreate pentru reset) ==="
fi

echo "=== 2. Instalare / Actualizare biblioteci TTS ==="
./venv/bin/pip install --upgrade pip
./venv/bin/pip install --upgrade edge-tts piper-tts huggingface_hub

echo "=== 3. Verificare și descărcare voci românești offline ==="
chmod +x voci.sh start.sh
./voci.sh

echo "=== 4. Pornire server Scriptorium ==="
./start.sh
`;

const IMPROVED_VOCI_SH = `#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

echo "=== Verificare și descărcare voci românești (High Quality) în voci/ ==="
mkdir -p voci
chmod -R u+w voci 2>/dev/null || true

./venv/bin/python3 - <<'PY'
from huggingface_hub import hf_hub_download, snapshot_download
import glob
import os
import shutil

os.makedirs("voci", exist_ok=True)

for f in glob.glob("voci/*-medium.onnx*"):
    if "mihai" not in f:
        os.remove(f)
if os.path.exists("voci/ro"):
    shutil.rmtree("voci/ro")

def salveaza(sursa: str, destinatie: str) -> None:
    if os.path.exists(destinatie):
        os.chmod(destinatie, 0o644)
    shutil.copyfile(sursa, destinatie)

def are_pereche(nume_baza: str) -> bool:
    onnx = os.path.join("voci", nume_baza)
    return os.path.exists(onnx) and os.path.exists(f"{onnx}.json")

if not are_pereche("ro_RO-mihai-medium.onnx"):
    print("Descarc Mihai (masculin)...")
    for ext in ["", ".json"]:
        f = hf_hub_download("rhasspy/piper-voices", f"ro/ro_RO/mihai/medium/ro_RO-mihai-medium.onnx{ext}")
        salveaza(f, f"voci/ro_RO-mihai-medium.onnx{ext}")

if not are_pereche("ro_RO-liana-high.onnx"):
    print("Descarc Liana (feminin high)...")
    for ext in ["", ".json"]:
        f = hf_hub_download("eduardem/piper-liana-romanian", f"voices/liana-high/ro_RO-liana-high.onnx{ext}")
        salveaza(f, f"voci/ro_RO-liana-high.onnx{ext}")

necesare = ["ro_RO-raluca-high.onnx", "ro_RO-sanda-high.onnx", "ro_RO-lili-high.onnx"]
if not all(are_pereche(v) for v in necesare):
    print("Descarc Raluca, Sanda și Lili (feminin high)...")
    tmp = snapshot_download("eduardem/piper-tts-romanian", allow_patterns=["*-high.onnx", "*-high.onnx.json"])
    for fisier in glob.glob(f"{tmp}/**/*.onnx*", recursive=True):
        salveaza(fisier, os.path.join("voci", os.path.basename(fisier)))

voci_valide = sorted([
    f for f in os.listdir("voci")
    if f.endswith(".onnx") and os.path.exists(os.path.join("voci", f"{f}.json"))
])
print(f"=== Gata! {len(voci_valide)} voci offline valide: {voci_valide} ===")
PY
`;

const IMPROVED_START_SH = `#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

PID_FILE=".scriptorium.pid"

if [[ -f "$PID_FILE" ]]; then
  OLD_PID=$(cat "$PID_FILE" 2>/dev/null || true)
  if [[ -n "$OLD_PID" ]] && kill -0 "$OLD_PID" 2>/dev/null; then
    echo "Oprire instanță anterioară (PID $OLD_PID)..."
    kill "$OLD_PID" 2>/dev/null || true
    sleep 0.5
  fi
  rm -f "$PID_FILE"
fi

if [[ ! -x "./venv/bin/python3" ]]; then
  echo "Eroare: mediul virtual lipsește. Rulează mai întâi ./install.sh"
  exit 1
fi

./venv/bin/python3 server.py &
SERVER_PID=$!
echo "$SERVER_PID" > "$PID_FILE"
trap 'rm -f "$PID_FILE"; kill "$SERVER_PID" 2>/dev/null || true' INT TERM EXIT
wait "$SERVER_PID"
`;

const IMPROVED_HTML = `<!DOCTYPE html>
<html lang="ro">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Scriptorium Chirilic &amp; Slavon — Transliterator Bidirecțional</title>
  <style>
    :root {
      --bg: #f5f2eb;
      --paper: #fcfbf7;
      --paper-alt: #ede7da;
      --ink: #1c1917;
      --muted: #6b655e;
      --accent: #8b231a;
      --accent-hover: #6d1912;
      --border: #ddd6c8;
      --radius: 10px;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: "Source Serif 4", "Noto Serif", "Georgia", serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.6;
    }
    .container { max-width: 1240px; margin: 0 auto; padding: 20px 18px 48px; }
    header {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
      gap: 16px; padding: 16px 22px; background: var(--paper);
      border: 1px solid var(--border); border-radius: var(--radius); margin-bottom: 18px;
    }
    .brand { display: flex; align-items: center; gap: 14px; min-width: 0; }
    .emblem {
      width: 48px; height: 48px; border-radius: 10px;
      background: linear-gradient(135deg, #8b231a, #59140e);
      color: #f9e8c9; border: 2px solid #b08438;
      display: grid; place-items: center; font-size: 26px; font-weight: bold; flex-shrink: 0;
    }
    h1 { margin: 0; font-size: 1.65rem; color: var(--accent); }
    .subtitle { margin: 2px 0 0; color: var(--muted); font-size: 0.92rem; }
    button, select, input[type="range"] { font-family: inherit; font-size: 0.9rem; max-width: 100%; }
    button, select {
      border-radius: 8px; border: 1px solid var(--border); padding: 8px 14px;
      background: var(--paper); color: var(--ink); cursor: pointer;
    }
    button:hover, select:hover { border-color: var(--accent); background: #f7f1e7; }
    button.active { background: var(--accent); color: #fff; border-color: var(--accent); }
    .toolbar {
      background: var(--paper); border: 1px solid var(--border);
      border-radius: var(--radius); padding: 16px 20px; margin-bottom: 18px;
      display: flex; flex-direction: column; gap: 12px;
    }
    .toolbar-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; }
    .group { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .group-label { font-weight: 600; color: var(--muted); font-size: 0.88rem; }
    .editor-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin-bottom: 18px; }
    @media (max-width: 880px) { .editor-grid { grid-template-columns: 1fr; } }
    .panel {
      background: var(--paper); border: 1px solid var(--border);
      border-radius: var(--radius); display: flex; flex-direction: column; overflow: hidden;
    }
    .panel-header {
      padding: 12px 16px; background: var(--paper-alt); border-bottom: 1px solid var(--border);
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
    }
    .panel-header h2 { margin: 0; font-size: 1.02rem; color: var(--accent); }
    .char-count { font-size: 0.82rem; color: var(--muted); font-variant-numeric: tabular-nums; }
    textarea {
      width: 100%; min-height: 260px; border: none; padding: 16px;
      font-family: inherit; font-size: 1.15rem; line-height: 1.65;
      color: var(--ink); background: var(--paper); resize: vertical; outline: none;
    }
    textarea[readonly] { background: #f9f6ef; }
    .panel-footer {
      padding: 10px 14px; background: #f6f1e6; border-top: 1px solid var(--border);
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px;
    }
    .keyboard-box {
      background: var(--paper); border: 1px solid var(--border);
      border-radius: var(--radius); padding: 16px 20px; margin-bottom: 18px;
    }
    .keys { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .key-btn {
      min-width: 44px; min-height: 46px; padding: 4px 7px;
      display: inline-flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
      font-size: 1.05rem; font-weight: 600; line-height: 1;
    }
    .key-hint { font-size: 0.65rem; font-weight: 500; color: var(--muted); line-height: 1; }
    .key-btn:hover .key-hint { color: var(--accent); }
    .toast {
      position: fixed; bottom: 20px; right: 20px; background: #1c1917; color: #fcfbf7;
      padding: 10px 16px; border-radius: 8px; opacity: 0; pointer-events: none; transition: opacity 0.2s;
    }
    .toast.show { opacity: 1; }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div class="brand">
        <div class="emblem" aria-hidden="true">Ѫ</div>
        <div>
          <h1>Scriptorium Chirilic &amp; Slavon</h1>
          <p class="subtitle">Transliterare bidirecțională cu decodare contextuală ke/ki/ge/gi, titlo și cifre chirilice</p>
        </div>
      </div>
      <div class="group">
        <button id="btnSwap">⇄ Interschimbă</button>
        <button id="btnClearAll">Șterge tot</button>
      </div>
    </header>

    <section class="toolbar">
      <div class="toolbar-row">
        <div class="group">
          <button id="modeLatToCyr" class="active">Română → Chirilică</button>
          <button id="modeCyrToLat">Chirilică / Slavonă → Română</button>
        </div>
        <div class="group" id="orthoGroup">
          <span class="group-label">Ortografie:</span>
          <select id="orthoStyle">
            <option value="clasic">Chirilică Românească Clasică (Coresi / Sec. XVII)</option>
            <option value="slavon">Stil Slavon / Arhaic (ѡ, і, ѧ, ѫ, ъ final)</option>
            <option value="tranzitie">Alfabet de Tranziție (Sec. XIX)</option>
          </select>
        </div>
        <div class="group" id="decodeGroup" style="display:none;">
          <span class="group-label">Mod de decodare:</span>
          <select id="decodeMode">
            <option value="romanian">Chirilică Românească (ке→che, ъ→ă)</option>
            <option value="slavonic">Slavonă Bisericească (ке→ce, fără ъ final)</option>
          </select>
        </div>
      </div>

      <div class="toolbar-row">
        <div class="group">
          <span class="group-label">Texte de probă:</span>
          <button class="example-btn" data-example="facerea">Facerea 1:1–2</button>
          <button class="example-btn" data-example="psalm_22">Psalmul 22:1–4</button>
          <button class="example-btn" data-example="matei_ro">Matei 4:17–18</button>
          <button class="example-btn" data-example="tatal_nostru">Tatăl Nostru</button>
          <button class="example-btn" data-example="ioan_1">Ioan 1:1–5</button>
          <button class="example-btn" data-example="corinteni_13">1 Corinteni 13:4–7</button>
        </div>
      </div>

      <div class="toolbar-row" style="border-top: 1px solid var(--border); padding-top: 10px;">
        <span id="serverStatus" class="char-count">Se verifică vocile...</span>
        <div class="group">
          <span class="group-label">Voce Server:</span>
          <select id="serverVoice"><option value="alina">Alina (Online Neural)</option></select>
          <span class="group-label">Viteză: <span id="rateLabel">0.95×</span></span>
          <input id="speechRate" type="range" min="0.7" max="1.3" step="0.05" value="0.95" />
          <select id="browserVoice"></select>
        </div>
      </div>
    </section>

    <section class="editor-grid">
      <div class="panel">
        <div class="panel-header">
          <h2 id="leftTitle">Text în Română (Alfabet Latin)</h2>
          <span id="leftCount" class="char-count">0 caractere</span>
        </div>
        <textarea id="inputText"></textarea>
        <div class="panel-footer">
          <div class="group">
            <button id="btnSpeakLeft">Ascultă</button>
            <select id="leftLangMode">
              <option value="ro">Română (fonetic automat)</option>
              <option value="slav">Slavă / Rusă (aproximare)</option>
            </select>
            <button id="btnStopLeft">Oprește</button>
          </div>
          <button id="btnCopyLeft">Copiază</button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header">
          <h2 id="rightTitle">Rezultat în Chirilică Românească</h2>
          <span id="rightCount" class="char-count">0 caractere</span>
        </div>
        <textarea id="outputText" readonly></textarea>
        <div class="panel-footer">
          <div class="group">
            <button id="btnSpeakRight">Ascultă</button>
            <select id="rightLangMode">
              <option value="ro">Română (fonetic automat)</option>
              <option value="slav">Slavă / Rusă (aproximare)</option>
            </select>
            <button id="btnStopRight">Oprește</button>
          </div>
          <button id="btnCopyRight">Copiază rezultatul</button>
        </div>
      </div>
    </section>

    <section class="keyboard-box">
      <div class="toolbar-row">
        <strong>Tastatură Virtuală — Caractere Chirilice Vechi &amp; Titlo</strong>
        <button id="btnToggleCase">Majuscule / Minuscule</button>
      </div>
      <div id="specialKeys" class="keys"></div>
      <div id="baseKeys" class="keys"></div>
    </section>
  </div>

  <div id="toast" class="toast"></div>
  <script>
    const state = { direction: "lat2cyr", isUpper: true, hasServerTTS: false, currentAudio: null };
    const EXAMPLES = {
      facerea: "La început a făcut Dumnezeu cerul și pământul. Și pământul era netocmit și gol. Întuneric era deasupra adâncului și Duhul lui Dumnezeu Se purta pe deasupra apelor.",
      psalm_22: "Domnul mă paște și nimic nu-mi va lipsi. La loc de pășune, acolo m-a sălășluit; la apa odihnei m-a hrănit. Sufletul meu l-a întors, povățuitu-m-a pe căile dreptății, pentru numele Lui. Că de voi și umbla în mijlocul morții, nu mă voi teme de rele; că Tu cu mine ești.",
      matei_ro: "De atunci a început Iisus să propovăduiască și să spună: Pocăiți-vă, căci s-a apropiat împărăția cerurilor. Pe când umbla pe lângă Marea Galileii, a văzut pe doi frați, pe Simon ce se numește Petru și pe Andrei, fratele lui, care aruncau mreaja în mare, căci erau pescari.",
      tatal_nostru: "Tatăl nostru, Care ești în ceruri, sfințească-Se numele Tău, vie împărăția Ta, fie voia Ta, precum în cer, așa și pe pământ. Pâinea noastră cea de toate zilele dă-ne-o nouă astăzi și ne iartă nouă greșelile noastre, precum și noi iertăm greșiților noștri. Și nu ne duce pe noi în ispită, ci ne izbăvește de cel rău.",
      ioan_1: "La început era Cuvântul și Cuvântul era la Dumnezeu și Dumnezeu era Cuvântul. Acesta era întru început la Dumnezeu. Toate prin El s-au făcut; și fără El nimic nu s-a făcut din ce s-a făcut. Întru El era viața și viața era lumina oamenilor. Și lumina luminează în întuneric și întunericul nu a cuprins-o.",
      corinteni_13: "Dragostea îndelung rabdă; dragostea este binevoitoare, dragostea nu pizmuiește, nu se laudă, nu se trufește. Dragostea nu se poartă cu necuviință, nu caută ale sale, nu se aprinde de mânie, nu gândește răul. Nu se bucură de nedreptate, ci se bucură de adevăr. Toate le suferă, toate le crede, toate le nădăjduiește, toate le rabdă."
    };
    const TITLO_DICT = {
      "исъ": "Iisus", "іисъ": "Iisus", "хсъ": "Hristos", "хрстосъ": "Hristos",
      "бгъ": "Dumnezeu", "бца": "Născătoarea de Dumnezeu", "гдь": "Domnul", "гсдь": "Domnul",
      "дхъ": "Duh", "дхꙋлꙋи": "Duhului", "црство": "împărăție", "црствіе": "împărăție",
      "нбсное": "ceresc", "сфнтъ": "sfânt", "сфнт": "sfânt", "стый": "sfântul", "стаѧ": "sfânta",
      "апслъ": "apostol", "єѵгліе": "evanghelie", "члвѣкъ": "om", "снъ": "fiu",
      "оцъ": "tată", "млтва": "rugăciune", "спсъ": "Mântuitor"
    };
    const MARKS = /[\\u0300-\\u036F\\u0483-\\u0489\\u2DE0-\\u2DFF\\uA66F-\\uA67D\\uA69E\\uA69F]/g;

    const inputText = document.getElementById("inputText");
    const outputText = document.getElementById("outputText");
    const orthoStyle = document.getElementById("orthoStyle");
    const decodeMode = document.getElementById("decodeMode");
    const speechRate = document.getElementById("speechRate");

    function showToast(msg) {
      const t = document.getElementById("toast");
      t.textContent = msg;
      t.classList.add("show");
      clearTimeout(t._timer);
      t._timer = setTimeout(() => t.classList.remove("show"), 2400);
    }

    function preserveCase(orig, repl) {
      if (orig === orig.toUpperCase() && orig !== orig.toLowerCase()) return repl.toUpperCase();
      if (orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase()) return repl.charAt(0).toUpperCase() + repl.slice(1);
      return repl;
    }

    function latinToCyrillic(text, style) {
      if (!text) return "";
      let res = text;
      const rules = [
        [/chea/gi, m => preserveCase(m, style === "tranzitie" ? "кеа" : "кѣ")],
        [/ghea/gi, m => preserveCase(m, style === "tranzitie" ? "геа" : "гѣ")],
        [/cea/gi, m => preserveCase(m, style === "tranzitie" ? "чеа" : "чѣ")],
        [/gea/gi, m => preserveCase(m, style === "tranzitie" ? "џеа" : "џѣ")],
        [/ghe/gi, m => preserveCase(m, "ге")],
        [/ghi/gi, m => preserveCase(m, style === "clasic" ? "ги" : "гі")],
        [/che/gi, m => preserveCase(m, "ке")],
        [/chi/gi, m => preserveCase(m, style === "clasic" ? "ки" : "кі")],
        [/ge/gi, m => preserveCase(m, "џе")],
        [/gi/gi, m => preserveCase(m, style === "clasic" ? "џи" : "џі")],
        [/ce/gi, m => preserveCase(m, "че")],
        [/ci/gi, m => preserveCase(m, style === "clasic" ? "чи" : "чі")],
        [/șt|şt/gi, m => preserveCase(m, "щ")],
        [/ea/gi, m => preserveCase(m, style === "tranzitie" ? "еа" : "ѣ")],
        [/ia/gi, m => preserveCase(m, style === "slavon" ? "ꙗ" : "я")],
        [/iu/gi, m => preserveCase(m, "ю")],
        [/(^|[^a-zA-ZăâîșțĂÂÎȘȚ])în(?=[n])/gi, (_m, sep) => sep + preserveCase(_m.slice(sep.length), style === "clasic" ? "ꙟ" : style === "tranzitie" ? "în" : "ѫ")],
        [/(^|[^a-zA-ZăâîșțĂÂÎȘȚ])în/gi, (_m, sep) => sep + preserveCase(_m.slice(sep.length), style === "clasic" ? "ꙟн" : style === "tranzitie" ? "în" : "ѫн")],
        [/(^|[^a-zA-ZăâîșțĂÂÎȘȚ])îm(?=[m])/gi, (_m, sep) => sep + preserveCase(_m.slice(sep.length), style === "clasic" ? "ꙟ" : style === "tranzitie" ? "îm" : "ѫ")],
        [/(^|[^a-zA-ZăâîșțĂÂÎȘȚ])îm/gi, (_m, sep) => sep + preserveCase(_m.slice(sep.length), style === "clasic" ? "ꙟм" : style === "tranzitie" ? "îm" : "ѫм")]
      ];
      for (const [re, fn] of rules) res = res.replace(re, fn);
      const map = style === "tranzitie"
        ? { a:"а",A:"А",ă:"ă",Ă:"Ă",â:"î",Â:"Î",î:"î",Î:"Î",b:"б",B:"Б",c:"к",C:"К",d:"d",D:"D",e:"е",E:"Е",f:"ф",F:"Ф",g:"г",G:"Г",h:"х",H:"Х",i:"і",I:"І",j:"j",J:"J",l:"л",L:"Л",m:"м",M:"М",n:"n",N:"N",o:"о",O:"О",p:"п",P:"П",r:"р",R:"Р",s:"s",S:"S",ș:"ш",Ș:"Ш",t:"t",T:"T",ț:"ц",Ț:"Ц",u:"у",U:"У",v:"в",V:"В",x:"кс",X:"КС",z:"z",Z:"Z" }
        : { a:"а",A:"А",ă:"ъ",Ă:"Ъ",â:"ѫ",Â:"Ѫ",î:"ѫ",Î:"Ѫ",b:"б",B:"Б",c:"к",C:"К",d:"д",D:"Д",e:"е",E:"Е",f:"ф",F:"Ф",g:"г",G:"Г",h:"х",H:"Х",i:style==="slavon"?"і":"и",I:style==="slavon"?"І":"И",j:"ж",J:"Ж",k:"к",K:"К",l:"л",L:"Л",m:"м",M:"М",n:"н",N:"Н",o:style==="slavon"?"ѡ":"о",O:style==="slavon"?"Ѡ":"О",p:"п",P:"П",r:"р",R:"Р",s:"с",S:"С",ș:"ш",Ș:"Ш",t:"т",T:"Т",ț:"ц",Ț:"Ц",u:"ꙋ",U:"Ѹ",v:"в",V:"В",x:"ѯ",X:"Ѯ",y:"і",Y:"І",z:"з",Z:"З" };
      let out = "";
      for (const ch of res) out += map[ch] ?? ch;
      if (style === "slavon") out = out.replace(/([бвгджзклмнпрстфхцчшщџ])(?=\\s|$|[.,;:!?])/gi, "$1ъ");
      return out;
    }

    function cyrillicToLatin(text, mode) {
      if (!text) return "";
      let res = text.replace(/[\\u0400-\\u052F\\u2DE0-\\u2DFF\\uA640-\\uA69F]+/g, word => {
        const hasTitlo = /[\\u0483\\u0487]/.test(word);
        const clean = word.replace(MARKS, "").toLowerCase();
        if (hasTitlo && TITLO_DICT[clean]) return preserveCase(word, TITLO_DICT[clean]);
        return word.replace(MARKS, "");
      });
      if (mode === "slavonic") {
        res = res.replace(/([бвгджѕзклмнпрстфхцчшщџ])ъ(?=\\s|$|[.,;:!?])/gi, "$1");
      }
      res = res.replace(/оу|оѵ|ѡу/gi, m => preserveCase(m, "u")).replace(/ꙟ(?=[нм])/gi, m => m === "Ꙟ" ? "Î" : "î");
      if (mode === "romanian") {
        res = res.replace(/к(?=[еєиіѣ])/gi, m => m === "К" ? "Ch" : "ch").replace(/г(?=[еєиіѣ])/gi, m => m === "Г" ? "Gh" : "gh");
      }
      res = res.replace(/ч(?![еєиіѣ])/gi, m => m === "Ч" ? "Ci" : "ci").replace(/џ(?![еєиіѣ])/gi, m => m === "Џ" ? "Gi" : "gi");
      const map = { а:"a",А:"A",б:"b",Б:"B",в:"v",В:"V",г:"g",Г:"G",д:"d",Д:"D",е:"e",Е:"E",є:"e",Є:"E",ж:"j",Ж:"J",ѕ:"z",Ѕ:"Z",з:"z",З:"Z",и:"i",И:"I",і:"i",І:"I",й:"i",Й:"I",к:"c",К:"C",л:"l",Л:"L",м:"m",М:"M",н:"n",Н:"N",о:"o",О:"O",ѡ:"o",Ѡ:"O",ѿ:"ot",Ѿ:"Ot",п:"p",П:"P",р:"r",Р:"R",с:"s",С:"S",т:"t",Т:"T",у:"u",У:"U",ꙋ:"u",Ѹ:"U",ѹ:"u",ф:"f",Ф:"F",х:"h",Х:"H",ц:"ț",Ц:"Ț",ч:"c",Ч:"C",ш:"ș",Ш:"Ș",щ:"șt",Щ:"Șt",ъ:"ă",Ъ:"Ă",ы:"î",Ы:"Î",ь:"",Ь:"",ѣ:"ea",Ѣ:"Ea",ю:"iu",Ю:"Iu",я:"ia",Я:"Ia",ꙗ:"ia",Ꙗ:"Ia",ѧ:"ia",Ѧ:"Ia",ѫ:"î",Ѫ:"Î",ꙟ:"în",Ꙟ:"În",ѯ:"x",Ѯ:"X",ѱ:"ps",Ѱ:"Ps",ѳ:"t",Ѳ:"T",ѵ:"i",Ѵ:"I",џ:"g",Џ:"G" };
      let out = "";
      for (const ch of res) out += map[ch] ?? ch;
      if (mode === "romanian") {
        out = out.replace(/([a-zA-ZăâîșțĂÂÎȘȚ])î(?=[a-zA-ZăâîșțĂÂÎȘȚ])/g, "$1â");
      }
      return out;
    }

    function updateConversion() {
      const val = inputText.value;
      outputText.value = state.direction === "lat2cyr" ? latinToCyrillic(val, orthoStyle.value) : cyrillicToLatin(val, decodeMode.value);
      document.getElementById("leftCount").textContent = val.length + " caractere";
      document.getElementById("rightCount").textContent = outputText.value.length + " caractere";
      localStorage.setItem("scriptorium_local_text", val);
      localStorage.setItem("scriptorium_local_dir", state.direction);
    }

    function setDirection(dir) {
      state.direction = dir;
      document.getElementById("modeLatToCyr").classList.toggle("active", dir === "lat2cyr");
      document.getElementById("modeCyrToLat").classList.toggle("active", dir === "cyr2lat");
      document.getElementById("orthoGroup").style.display = dir === "lat2cyr" ? "flex" : "none";
      document.getElementById("decodeGroup").style.display = dir === "cyr2lat" ? "flex" : "none";
      document.getElementById("leftTitle").textContent = dir === "lat2cyr" ? "Text în Română (Alfabet Latin)" : "Text în Chirilică / Slavonă";
      document.getElementById("rightTitle").textContent = dir === "lat2cyr" ? "Rezultat în Chirilică Românească" : "Rezultat Transliterat în Română";
      updateConversion();
    }

    async function copySafe(text, msg) {
      try {
        await navigator.clipboard.writeText(text);
        showToast(msg);
      } catch {
        const tmp = document.createElement("textarea");
        tmp.value = text;
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        document.body.removeChild(tmp);
        showToast(msg);
      }
    }

    async function checkServerTTS() {
      const status = document.getElementById("serverStatus");
      try {
        const resp = await fetch("/api/tts-status");
        const ct = resp.headers.get("content-type") || "";
        if (!resp.ok || !ct.includes("application/json")) throw new Error();
        const data = await resp.json();
        state.hasServerTTS = Boolean(data.server_tts);
        if (state.hasServerTTS && Array.isArray(data.voices_detail)) {
          status.textContent = "Server TTS activ (" + data.voices_detail.length + " voci)";
          const sv = document.getElementById("serverVoice");
          sv.innerHTML = "";
          data.voices_detail.forEach(v => {
            const opt = document.createElement("option");
            opt.value = v.id;
            opt.textContent = v.label;
            sv.appendChild(opt);
          });
        } else {
          status.textContent = "Mod browser (server fără voci active)";
        }
      } catch {
        state.hasServerTTS = false;
        status.textContent = "Mod offline browser (pornește server.py)";
      }
    }

    function stopAudio() {
      if (state.currentAudio) { state.currentAudio.pause(); state.currentAudio = null; }
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    }

    async function speakText(raw, langMode) {
      if (!raw.trim()) return showToast("Nu există text de citit.");
      stopAudio();
      let text = raw.trim();
      if (langMode !== "slav" && /[\\u0400-\\u052F\\u2DE0-\\u2DFF\\uA640-\\uA69F]/.test(text)) {
        text = cyrillicToLatin(text, decodeMode.value);
      }
      const rate = parseFloat(speechRate.value) || 0.95;
      const voice = langMode === "slav" ? "slav" : (document.getElementById("serverVoice").value || "alina");
      if (state.hasServerTTS) {
        try {
          const resp = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, voice, rate })
          });
          if (!resp.ok) throw new Error();
          const url = URL.createObjectURL(await resp.blob());
          const audio = new Audio(url);
          state.currentAudio = audio;
          audio.onended = () => URL.revokeObjectURL(url);
          await audio.play();
          return;
        } catch {}
      }
      if ("speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance(text);
        u.rate = rate;
        u.lang = langMode === "slav" ? "ru-RU" : "ro-RO";
        window.speechSynthesis.speak(u);
      }
    }

    const KEY_HINTS = {
      "ѣ":"ea","ѧ":"ia/ea","ѫ":"î/â","ꙟ":"în/îm","ꙋ":"u","ѹ":"u","ѡ":"o","ѿ":"ot","і":"i","ъ":"ă","ь":"mut",
      "ѕ":"dz/z","ѯ":"x","ѱ":"ps","ѳ":"t/f","ѵ":"i/v","џ":"ge/gi","ꙗ":"ia","҃":"titlo","҂":"×1000",
      "а":"a","б":"b","в":"v","г":"g/gh","д":"d","е":"e","ж":"j","з":"z","и":"i","к":"c/ch","л":"l","м":"m","н":"n",
      "о":"o","п":"p","р":"r","с":"s","т":"t","ф":"f","х":"h","ц":"ț","ч":"ce/ci","ш":"ș","щ":"șt","ю":"iu","я":"ia"
    };

    function renderKeyboard() {
      const special = ["ѣ","ѧ","ѫ","ꙟ","ꙋ","ѹ","ѡ","ѿ","і","ъ","ь","ѕ","ѯ","ѱ","ѳ","ѵ","џ","ꙗ","҃","҂"];
      const base = ["а","б","в","г","д","е","ж","з","и","к","л","м","н","о","п","р","с","т","ф","х","ц","ч","ш","щ","ю","я"];
      const fill = (list, id) => {
        const el = document.getElementById(id);
        el.innerHTML = "";
        list.forEach(ch => {
          const disp = state.isUpper && ch !== "҃" && ch !== "҂" ? ch.toUpperCase() : ch;
          const hint = KEY_HINTS[ch] || "";
          const b = document.createElement("button");
          b.type = "button";
          b.className = "key-btn";
          b.title = hint ? disp + " → " + hint : disp;
          const g = document.createElement("span");
          g.textContent = ch === "҃" ? "◌҃" : disp;
          b.appendChild(g);
          if (hint) {
            const h = document.createElement("span");
            h.className = "key-hint";
            h.textContent = hint;
            b.appendChild(h);
          }
          b.onclick = () => {
            const s = inputText.selectionStart, e = inputText.selectionEnd;
            inputText.value = inputText.value.slice(0, s) + disp + inputText.value.slice(e);
            inputText.focus();
            inputText.selectionStart = inputText.selectionEnd = s + disp.length;
            updateConversion();
          };
          el.appendChild(b);
        });
      };
      fill(special, "specialKeys");
      fill(base, "baseKeys");
    }

    inputText.addEventListener("input", updateConversion);
    orthoStyle.addEventListener("change", updateConversion);
    decodeMode.addEventListener("change", updateConversion);
    speechRate.addEventListener("input", () => {
      document.getElementById("rateLabel").textContent = parseFloat(speechRate.value).toFixed(2) + "×";
    });
    document.getElementById("modeLatToCyr").onclick = () => setDirection("lat2cyr");
    document.getElementById("modeCyrToLat").onclick = () => setDirection("cyr2lat");
    document.getElementById("btnSwap").onclick = () => {
      const nextDir = state.direction === "lat2cyr" ? "cyr2lat" : "lat2cyr";
      if (nextDir === "cyr2lat") {
        decodeMode.value = orthoStyle.value === "slavon" ? "slavonic" : "romanian";
      }
      if (outputText.value.trim()) inputText.value = outputText.value;
      setDirection(nextDir);
    };
    document.getElementById("btnClearAll").onclick = () => { stopAudio(); inputText.value = ""; updateConversion(); };
    document.getElementById("btnToggleCase").onclick = () => { state.isUpper = !state.isUpper; renderKeyboard(); };
    document.querySelectorAll(".example-btn").forEach(b => b.onclick = () => {
      const k = b.dataset.example;
      decodeMode.value = "romanian";
      setDirection("lat2cyr");
      inputText.value = EXAMPLES[k] || "";
      updateConversion();
    });
    document.getElementById("btnSpeakLeft").onclick = () => speakText(inputText.value, document.getElementById("leftLangMode").value);
    document.getElementById("btnSpeakRight").onclick = () => speakText(outputText.value, document.getElementById("rightLangMode").value);
    document.getElementById("btnStopLeft").onclick = stopAudio;
    document.getElementById("btnStopRight").onclick = stopAudio;
    document.getElementById("btnCopyLeft").onclick = () => copySafe(inputText.value, "Textul a fost copiat!");
    document.getElementById("btnCopyRight").onclick = () => copySafe(outputText.value, "Rezultatul a fost copiat!");

    renderKeyboard();
    checkServerTTS();
    const savedDir = localStorage.getItem("scriptorium_local_dir");
    const savedText = localStorage.getItem("scriptorium_local_text");
    const removedSamples = ["Ѿтолѣ начатъ іи҃съ проповѣдати", "Ѿтоли начатъ іи҃съ проповѣдати", "Кꙋ врѣрѣ татълꙋи", "Mudromu i plemenitomu, i cistitomu"];
    const trimmedSaved = (savedText || "").trim();
    const isRemoved = !trimmedSaved || removedSamples.some(p => trimmedSaved.startsWith(p));
    inputText.value = isRemoved ? EXAMPLES.facerea : savedText;
    const isPureCyr = !isRemoved && /[\\u0400-\\u052F]/.test(trimmedSaved) && !/[A-Za-zĂÂÎȘȚăâîșț]/.test(trimmedSaved);
    setDirection(!isRemoved && (savedDir === "cyr2lat" || isPureCyr) ? "cyr2lat" : "lat2cyr");
  </script>
</body>
</html>
`;

export const IMPROVED_PROJECT_FILES: ProjectFileSpec[] = [
  {
    filename: 'server.py',
    language: 'Python',
    summary:
      'Server HTTP securizat (allowlist fișiere statice), lock pe cache-key + scriere atomică, timeout Piper, suport viteză (rate) și limită 10.000 caractere.',
    content: IMPROVED_SERVER_PY
  },
  {
    filename: 'transliterator_chirilic_slavon.html',
    language: 'HTML / JavaScript',
    summary:
      'Versiune standalone actualizată cu reguli contextuale ke/ki/ge/gi, suport ѿ/оу/ѹ/ꙟ, control viteză TTS, clipboard modern și localStorage.',
    content: IMPROVED_HTML
  },
  {
    filename: 'install.sh',
    language: 'Bash',
    summary:
      'Verificare python3-venv înainte de instalare, păstrare venv existent fără ștergere forțată (opțiune --recreate) și execuție relativă sigură.',
    content: IMPROVED_INSTALL_SH
  },
  {
    filename: 'voci.sh',
    language: 'Bash',
    summary:
      'Verifică integritatea perechilor .onnx + .onnx.json înainte de a raporta vocile instalate ca fiind valide.',
    content: IMPROVED_VOCI_SH
  },
  {
    filename: 'start.sh',
    language: 'Bash',
    summary:
      'Gestionează curat procesul prin fișier PID (.scriptorium.pid) în locul comenzii generice pkill -f și validează existența venv.',
    content: IMPROVED_START_SH
  }
];
