#!/usr/bin/env python3
"""Biten Reels videosunu onay kuyruğuna yazar: docs/reels/<gün>_<ad>.mp4 + queue/<gün>-<ad>.json (durum "bekliyor").

Kullanım: python3 tools/ozel/video/kuyruga.py <video.mp4> <ad> <YYYY-AA-GGTSS:DD> "<başlık>" <açıklama.txt> [kapak_ms]
--depo verilirse video depoya değil Cloudflare'e (https://medya.wattkac.com/reels/…) yüklenir (tools/medya_yukle.py).
Commit ve push yapmaz. Paylaşım yalnızca kullanıcının panelden onayıyla olur."""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

KOK = Path(__file__).resolve().parents[3]
ZORUNLU = "ℹ️ Reklam veya işbirliği değildir. Kampanyaları bağımsız olarak, kurumların resmi kaynaklarından derliyoruz."


def main():
    depo = "--depo" in sys.argv
    sys.argv = [a for a in sys.argv if a != "--depo"]
    if len(sys.argv) < 6:
        sys.exit(__doc__)
    video, ad, zaman, baslik, metin = sys.argv[1:6]
    kapak = int(sys.argv[6]) if len(sys.argv) > 6 else 1000
    if not re.fullmatch(r"[a-z0-9_]+", ad) or not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d", zaman):
        sys.exit("ad yalnızca a-z, 0-9 ve _ olur; zaman 2027-01-05T19:00 biçiminde (Türkiye saati) yazılır")
    aciklama = Path(metin).read_text(encoding="utf-8").strip()
    if ZORUNLU not in aciklama or (("#" in aciklama) and aciklama.index("#") < aciklama.index(ZORUNLU)):
        sys.exit("Açıklamada, hashtag'lerden önce şu satır olmalı:\n" + ZORUNLU)
    bilgi = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_name,width,height", "-of", "json", video], capture_output=True, check=True, text=True).stdout)["streams"]
    if not any((s.get("width"), s.get("height"), s["codec_name"]) == (1080, 1920, "h264") for s in bilgi) or not any(s["codec_name"] == "aac" for s in bilgi):
        sys.exit("Video 1080x1920 h264 ve sesi aac olmalı")
    gun = zaman[:10]
    mp4, kuyruk = KOK / f"docs/reels/{gun}_{ad}.mp4", KOK / f"queue/{gun}-{ad.replace('_', '-')}.json"
    if mp4.exists() or kuyruk.exists():
        sys.exit(f"Zaten var: {mp4.name} / {kuyruk.name}")
    for f in sorted((KOK / "queue").glob(f"{gun}*.json")):
        for o in json.loads(f.read_text(encoding="utf-8")):
            print(f"Aynı gün: {o['zaman'][11:16]} {o['durum']} {o['baslik']}")
    if depo:
        sys.path.insert(0, str(KOK / "tools"))
        from medya_yukle import yukle

        dosya = yukle(video, f"reels/{mp4.name}")
    else:
        shutil.copy(video, mp4)
        dosya = str(mp4.relative_to(KOK))
    oge = {"id": f"{ad}_reels", "grup": kuyruk.stem, "tip": "reels", "tur": "reels", "zaman": f"{zaman}:00+03:00", "baslik": f"Reels · {baslik}",
           "kaynaklar": [{"ad": "WattKaç", "url": "https://wattkac.com/", "tur": "resmi"}], "gorseller": [dosya], "kapak_ms": kapak,
           "aciklama": aciklama, "durum": "bekliyor", "deneme": 0, "ig_media_id": None, "hata": None}
    kuyruk.write_text(json.dumps([oge], ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("Yazıldı:", kuyruk.relative_to(KOK), "+", dosya)


main()
