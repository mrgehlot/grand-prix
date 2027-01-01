# Records every line in src/data/lines.js with Kyutai's Pocket TTS, on this computer.
#   node tools/lines.mjs > lines.json && POCKET_TTS=folder-with-config.yaml VOICE=sample.wav python tools/voice.py lines.json [part/parts]
import json, os, subprocess, sys
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); L = json.load(open(sys.argv[1])); part, parts = map(int, (sys.argv[2] if len(sys.argv) > 2 else '0/1').split('/')); OUT = ROOT + '/public/voice'; os.makedirs(OUT, exist_ok=True); VOICE = os.path.abspath(os.environ['VOICE']); os.chdir(os.environ['POCKET_TTS'])
import torch; torch.set_num_threads(3)
from pocket_tts import TTSModel
m = TTSModel.load_model(config='config.yaml'); v = m.get_state_for_audio_prompt(VOICE); sr = m.sample_rate
# the engineer comes over the radio; the commentator is up close and a little faster
FX = {'e': 'asetrate=24000*.93,aresample=24000,atempo=1.15,highpass=f=380,lowpass=f=3300,acompressor=threshold=-24dB:ratio=6:makeup=8dB,volume=1.5,alimiter=limit=.9', 'c': 'atempo=1.07,highpass=f=90,equalizer=f=3200:t=q:w=1:g=3,acompressor=threshold=-20dB:ratio=3.5:makeup=5dB,alimiter=limit=.95'}
for name, text in L[part::parts]:
    f = f'{OUT}/{name}.mp3'
    if os.path.exists(f): continue
    words = len(text.split())
    for go in range(6): # a clip that is far too short or too long for its words has been cut off or has wandered: record it again
        a = m.generate_audio(v, text).detach().cpu().numpy().squeeze().astype(np.float32); on = np.flatnonzero(np.abs(a) > .02 * np.abs(a).max()); a = a[max(0, on[0] - 700):on[-1] + 2400]; s = len(a) / sr
        if .17 * words + .15 < s < .58 * words + 1.1: break
    else: print('CHECK', name, round(s, 2), text, flush=True)
    a = (a / np.abs(a).max() * 29000).astype(np.int16); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', FX['e' if name[0] == 'e' and not name.startswith('end') else 'c'], '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '40k', f], input=a.tobytes(), check=True)
