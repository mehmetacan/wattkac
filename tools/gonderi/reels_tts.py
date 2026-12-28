"""WattKaç Reels Türkçe seslendirme (TTS) ve müzik miksajı.

ElevenLabs API (ELEVENLABS_API_KEY) kullanarak her sahne için doğal Türkçe seslendirme üretir,
sürelerini ölçer, sessiz boşluklarla birleştirir ve arka plan müziğini konuşma sırasında kısarak (ducking)
tek bir stereo WAV/AAC dosyası oluşturur.

Kullanım:
  python3 tools/gonderi/reels_tts.py <girdi.json> <calisma_klasoru>
Çıktı (stdout JSON):
  {"wav": "...", "sureler": [...], "toplam": ..., "tts_kullanildi": true/false}
"""
import json
import os
import subprocess
import sys
import urllib.error
import urllib.request

# Varsayılan çok dilli doğal ses (ElevenLabs Rachel/Adam/Sarah yerine Türkçe uyumlu varsayılan;
# girdi JSON'da "ses_id" veya env ELEVENLABS_VOICE_ID ile değiştirilebilir)
VARSAYILAN_SES_ID = os.environ.get("ELEVENLABS_VOICE_ID", "pNInz6obpgDQGcFmaJgB")  # Adam (multilingual v2)
VARSAYILAN_MODEL = os.environ.get("ELEVENLABS_MODEL_ID", "eleven_multilingual_v2")


def ffprobe_sure(yol):
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            yol,
        ],
        text=True,
    ).strip()
    return float(out)


def elevenlabs_uret(metin, hedef_mp3, api_key, ses_id, model_id):
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{ses_id}"
    govde = json.dumps(
        {
            "text": metin,
            "model_id": model_id,
            "voice_settings": {
                "stability": 0.42,
                "similarity_boost": 0.78,
                "style": 0.45,
                "use_speaker_boost": True,
            },
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=govde,
        headers={
            "xi-api-key": api_key,
            "Content-Type": "application/json",
            "Accept": "audio/mpeg",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=60) as resp:
        with open(hedef_mp3, "wb") as f:
            f.write(resp.read())


def main():
    if len(sys.argv) < 3:
        print("Kullanım: reels_tts.py <girdi.json> <calisma_klasoru>", file=sys.stderr)
        sys.exit(1)

    girdi_yol = sys.argv[1]
    calisma = sys.argv[2]
    os.makedirs(calisma, exist_ok=True)
    veri = json.loads(open(girdi_yol, encoding="utf-8").read())
    sahneler = veri.get("sahneler", [])

    api_key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    ses_id = veri.get("ses_id") or VARSAYILAN_SES_ID
    model_id = veri.get("tts_model") or VARSAYILAN_MODEL

    konusma_var = any((s.get("konusma") or "").strip() for s in sahneler)
    if not konusma_var or not api_key:
        # TTS yok veya anahtar tanımlı değil: yalnızca arka plan müziği üret
        sureler = [float(s.get("sure", 3.5)) for s in sahneler]
        toplam = round(sum(sureler), 2)
        gecisler = []
        acc = 0.0
        for d in sureler:
            gecisler.append(round(acc, 2))
            acc += d
        muzik_wav = os.path.join(calisma, "final_ses.wav")
        bura = os.path.dirname(os.path.abspath(__file__))
        subprocess.check_call(
            [sys.executable, os.path.join(bura, "reels_ses.py"), muzik_wav, str(toplam), ",".join(map(str, gecisler))]
        )
        print(json.dumps({"wav": muzik_wav, "sureler": sureler, "toplam": toplam, "tts_kullanildi": False}))
        return

    # Her sahne için TTS üret ve sahne süresini gerçek konuşma süresine göre eşitle
    sahne_wavlar = []
    sureler = []
    gecisler = []
    acc = 0.0
    for i, s in enumerate(sahneler):
        gecisler.append(round(acc, 2))
        metin = (s.get("konusma") or "").strip()
        min_sure = float(s.get("sure", 2.6))
        sahne_wav = os.path.join(calisma, f"sahne_{i}.wav")
        if metin:
            ham_mp3 = os.path.join(calisma, f"sahne_{i}.mp3")
            elevenlabs_uret(metin, ham_mp3, api_key, ses_id, model_id)
            kon_sure = ffprobe_sure(ham_mp3)
            hedef_sure = round(max(min_sure, kon_sure + 0.35), 2)
            # Başta 0.12 sn nefes, sonda hedef_sure'ye kadar sessizlik ekle
            subprocess.check_call(
                [
                    "ffmpeg", "-v", "error", "-y",
                    "-i", ham_mp3,
                    "-af", f"adelay=120|120,apad=whole_dur={hedef_sure}",
                    "-t", str(hedef_sure),
                    "-ar", "48000", "-ac", "2",
                    sahne_wav,
                ]
            )
        else:
            hedef_sure = round(min_sure, 2)
            subprocess.check_call(
                [
                    "ffmpeg", "-v", "error", "-y",
                    "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
                    "-t", str(hedef_sure),
                    sahne_wav,
                ]
            )
        sahne_wavlar.append(sahne_wav)
        sureler.append(hedef_sure)
        acc += hedef_sure

    toplam = round(sum(sureler), 2)

    # Tüm konuşma parçalarını uç uca ekle
    liste_txt = os.path.join(calisma, "concat.txt")
    with open(liste_txt, "w", encoding="utf-8") as f:
        for w in sahne_wavlar:
            f.write(f"file '{w}'\n")
    konusma_wav = os.path.join(calisma, "konusma.wav")
    subprocess.check_call(
        ["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", liste_txt, "-c", "copy", konusma_wav]
    )

    # Arka plan müziği üret ve konuşma altında kısık miksle (%18 müzik + %100 net konuşma)
    muzik_wav = os.path.join(calisma, "muzik.wav")
    bura = os.path.dirname(os.path.abspath(__file__))
    subprocess.check_call(
        [sys.executable, os.path.join(bura, "reels_ses.py"), muzik_wav, str(toplam), ",".join(map(str, gecisler))]
    )

    final_wav = os.path.join(calisma, "final_ses.wav")
    subprocess.check_call(
        [
            "ffmpeg", "-v", "error", "-y",
            "-i", konusma_wav,
            "-i", muzik_wav,
            "-filter_complex",
            "[0:a]loudnorm=I=-16:TP=-1.5:LRA=11[v];"
            "[1:a]volume=0.18[m];"
            "[v][m]amix=inputs=2:duration=first:dropout_transition=0.4,alimiter=limit=0.95[out]",
            "-map", "[out]",
            "-ar", "48000", "-ac", "2",
            final_wav,
        ]
    )
    print(json.dumps({"wav": final_wav, "sureler": sureler, "toplam": toplam, "tts_kullanildi": True}))


if __name__ == "__main__":
    main()
