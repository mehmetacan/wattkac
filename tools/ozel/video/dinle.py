#!/usr/bin/env python3
"""Seslendirmeyi yazıya döker: her sözcüğün başı ve sonu (sn). Okunuşu denetlemek ve sahnelere yerleştirmek için.

Kurulum (depo dışında): python3 -m venv <klasör>/asr && <klasör>/asr/bin/pip install faster-whisper numpy
Kullanım: <klasör>/asr/bin/python tools/ozel/video/dinle.py <ses ya da video> [...]
Model ilk çalıştırmada iner. Dosyanın sonunda, konuşma yokken uydurulan sözcükler ("Altyazı M.K.") yok sayılır."""
import subprocess
import sys

import numpy as np
from faster_whisper import WhisperModel

model = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")
for dosya in sys.argv[1:]:
    ham = subprocess.run(["ffmpeg", "-v", "error", "-i", dosya, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    parcalar, _ = model.transcribe(np.frombuffer(ham, np.float32), language="tr", word_timestamps=True, beam_size=5, condition_on_previous_text=False)
    print("==", dosya.split("/")[-1])
    for p in parcalar:
        print("  ", " ".join(f"{w.word.strip()}[{w.start:.2f}-{w.end:.2f}]" for w in p.words))
