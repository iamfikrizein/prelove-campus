"""Uji ejaan fonetik: buat suara dengan Edge TTS lalu transkripsi dengan Whisper.
Jika Whisper menulis istilah Inggrisnya (AI, COD, preloved, ...), pengucapannya sudah mirip pelafalan umum.
Pakai: .venv/bin/python check_pronunciation.py "ejaan 1" "ejaan 2" ...
"""
import subprocess
import sys
from pathlib import Path

from faster_whisper import WhisperModel

ROOT = Path(__file__).parent
OUT = ROOT / 'build' / 'pron'
OUT.mkdir(parents=True, exist_ok=True)
VOICE = 'id-ID-ArdiNeural'

model = WhisperModel('small', device='cpu', compute_type='int8')
for i, text in enumerate(sys.argv[1:]):
    mp3 = OUT / f'{i}.mp3'
    subprocess.run([str(ROOT / '.venv/bin/edge-tts'), '--voice', VOICE, '--text', text, '--write-media', str(mp3)], check=True, capture_output=True)
    segs, _ = model.transcribe(str(mp3), language='id', beam_size=5)
    print(f'{text!r:45} -> {" ".join(s.text.strip() for s in segs)}')
