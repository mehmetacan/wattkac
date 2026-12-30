#!/usr/bin/env python3
"""Sessiz tanıtım videosuna seslendirme ekler: cümleleri duraklarından keser, sahne saniyelerine yerleştirir.

Kullanım: python3 tools/ozel/video/seslendir.py <klasör> <video adı> [...]
Klasörde <ad>.mp4, ses/<ad>.mp3 ve ses/yerlesim.json bulunur; çıktı <ad>_sesli.mp4 olur, görüntü yeniden kodlanmaz.
yerlesim.json: {"<ad>": {"parcalar": [{"kes": [baş, son], "sahne": videodaki saniye, "ses": "başka.mp3" (isteğe bağlı)}]}}
"""
import json
import re
import subprocess
import sys
from pathlib import Path

HEDEF = -15.0  # LUFS; telefonda rahat duyulan düzey


def calistir(*komut):
    return subprocess.run(komut, check=True, capture_output=True, text=True)


def sure(dosya):
    return float(calistir("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(dosya)).stdout)


def duzey(dosya):
    cikti = calistir("ffmpeg", "-hide_banner", "-nostats", "-i", str(dosya), "-af", "ebur128", "-f", "null", "-").stderr
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", cikti)[-1])


def seslendir(klasor, ad, parcalar):
    video = klasor / f"{ad}.mp4"
    toplam = sure(video)
    sesler = sorted({p.get("ses", f"{ad}.mp3") for p in parcalar})
    kazanc = [HEDEF - duzey(klasor / "ses" / s) for s in sesler]
    onceki, suzgec = 0.0, []
    for i, p in enumerate(parcalar):
        bas, son = p["kes"]
        bitis = p["sahne"] + son - bas
        if p["sahne"] < onceki or bitis > toplam:
            sys.exit(f"{ad}: {i + 1}. parça sığmıyor ({p['sahne']}–{bitis:.2f}, önceki {onceki:.2f}, video {toplam:.2f})")
        onceki, no = bitis, sesler.index(p.get("ses", f"{ad}.mp3"))
        suzgec.append(
            f"[{no + 1}:a]atrim={bas}:{son},asetpts=PTS-STARTPTS,aresample=48000,volume={kazanc[no]:.2f}dB,"
            f"afade=t=in:d=0.02,afade=t=out:st={son - bas - 0.04:.3f}:d=0.04,adelay={round(p['sahne'] * 1000)}:all=1[p{i}]"
        )
    girisler = "".join(f"[p{i}]" for i in range(len(parcalar)))
    suzgec.append(f"{girisler}amix=inputs={len(parcalar)}:normalize=0,alimiter=limit=0.84:level=0,apad=whole_dur={toplam}[a]")
    cikti = klasor / f"{ad}_sesli.mp4"
    girdi = [x for s in sesler for x in ("-i", str(klasor / "ses" / s))]
    calistir("ffmpeg", "-y", "-i", str(video), *girdi, "-filter_complex", ";".join(suzgec), "-map", "0:v", "-map", "[a]",
             "-c:v", "copy", "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-t", str(toplam), "-movflags", "+faststart", str(cikti))
    print(f"{cikti.name}: {sure(cikti):.2f} sn, {duzey(cikti):.1f} LUFS")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    yer = Path(sys.argv[1])
    yerlesim = json.loads((yer / "ses" / "yerlesim.json").read_text(encoding="utf-8"))
    for ad in sys.argv[2:]:
        seslendir(yer, ad, yerlesim[ad]["parcalar"])
