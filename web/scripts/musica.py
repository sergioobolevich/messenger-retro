"""Sierras al atardecer · Retro Club

Composición y síntesis determinista sin samples ni bancos de sonidos.
Ejecutar con Python 3, NumPy, SciPy y ffmpeg con libmp3lame disponible.
El MP3 terminado se incluye en la distribución. Esto no forma parte del build.
"""
from pathlib import Path
from subprocess import run
import numpy as np
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
BPM = 128
BEAT = 60 / BPM
TAU = 2 * np.pi
N = round((24 * 4 * BEAT + 1) * SR)
rng = np.random.default_rng(38421)
drums, bass, pads, lead, bells, air = (np.zeros((N, 2)) for i in range(6))


def axis(seconds):
    return np.arange(round(SR * seconds)) / SR


def filt(wave, cutoff, mode='lowpass'):
    return sosfilt(butter(2, cutoff, fs=SR, btype=mode, output='sos'), wave, axis=0)


def add(track, beat, wave, level, pan=0):
    start = round(SR * BEAT * beat)
    length = min(len(wave), N - start)
    if length > 0:
        track[start:start+length] += wave[:length, None] * level * np.sqrt([1-pan, 1+pan])


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def env(t, length, atk, rel):
    return np.minimum(1, t / atk) * np.exp(-np.maximum(0, t - length) / rel)


def hiss(t, low, high):
    w = filt(rng.standard_normal(len(t)), [low, high], 'bandpass')
    return w / w.std()


# La caída de tono aporta el golpe inicial del bombo y deja espacio para el bajo.
t = axis(.42)
kick = np.sin(TAU * (52*t + 3.2*(1-np.exp(-t/.023)) + 1.05*(1-np.exp(-t/.003))))
kick = np.tanh(1.6*kick) * env(t, .036, .0008, .081)
kick += hiss(t, 1700, 6300) * .12 * np.exp(-t/.003)


def clap(beat, gain, pan=0):
    t = axis(.29)
    palm = sum(env(t-d, .001, .001, .008) * (t > d) for d in [0, .009, .019])
    w = hiss(t, 940, 7500) * (palm + .48 * env(t, .027, .006, .055))
    body = np.sin(TAU * (193*t + .64*(1-np.exp(-t/.009)))) * np.exp(-t/.046)
    add(drums, beat, np.tanh(.85*w + 1.1*body), gain, pan)


def hat(beat, size, gain, pan):
    t = axis(size*6)
    v = hiss(t, 6400, 12800) + .35*hiss(t, 4200, 9700)
    add(drums, beat, np.tanh(.79*v) * env(t, .001, .001, size), gain, pan)


def sweep(beat, n, up, volume):
    t = axis(n*BEAT)
    for p in (-.78, .78):
        mod = (t / (n*BEAT))**2.8 if up else np.exp(-t/.46)
        w = .52*hiss(t, 1900, 6700) + .48*hiss(t, 6400, 12300)
        add(air, beat, w * mod * env(t, n*BEAT-.05, .01, .012), volume, p)


def low(beat, note, beats, amp):
    t = axis(beats * BEAT + .09)
    x = TAU * hz(note) * t
    sound = np.sin(x) + .43*np.sin(2*x) + .25*np.sin(3*x) + .11*np.sin(4*x)
    sound += .18*np.sin(x*2.006) + .07*np.sin(5*x)*np.exp(-t/.13)
    add(bass, beat, np.tanh(sound) * env(t, beats*BEAT, .008, .014), amp)


def keys(beat, note, beats, gain, pan, pluck=False):
    t = axis(beats * BEAT + (.42 if pluck else .68))
    detune = -.003 if pan < 0 else .003
    x = TAU * (hz(note)*(1+detune)*t + .014*np.sin(TAU*2.1*t))
    attack = np.exp(-t / (.075 if pluck else .23))
    wave = np.sin(x) + .44*np.sin(2*x) + .22*np.sin(3*x)
    for h in range(4, 10):
        wave += (.23 + .73*attack) * np.sin(h*x) / h
    if pluck:
        wave *= .14 + .86*attack
    wave *= env(t, beats*BEAT, .004 if pluck else .025, .07 if pluck else .116)
    add(pads, beat, wave, gain, pan)


def sparkle(beat, note, gain, pan):
    t = axis(.84)
    x = TAU*hz(note)*t
    depth = 1.05*np.exp(-t/.058)
    w = np.sin(x + depth*np.sin(2.002*x)) + .21*np.sin(2.006*x) + .095*np.sin(4.008*x)
    add(bells, beat, w * env(t, .012, .004, .123), gain, pan)


def melody(beat, note, beats, gain, bend):
    t = axis(beats*BEAT+.24)
    vibrato = np.minimum(t/.3, 1) * .023*np.sin(TAU*5.45*t)
    cycles = hz(note)*(t + bend*.015*(1-np.exp(-t/.015))) + vibrato
    wave = np.zeros_like(t)
    bright = np.exp(-t/.12)
    for cents, p, level in [(0, 0, .62), (-9, -.58, .26), (8, .58, .26)]:
        x = TAU*cycles*2**(cents/1200)
        wave[:] = np.sin(x) + .30*np.sin(2*x) + .21*np.sin(3*x)
        for k in range(4, min(14, int(15000 / hz(note)))):
            wave += (.28+.54*bright) * np.sin(k*x) / k
        wave *= env(t, beats*BEAT, .008, .039) * (.78+.22*bright)
        add(lead, beat, np.tanh(1.15*wave), gain * level, p)


# La mayor. Bajo, cuatro voces y voicings alternativos en el puente.
chords = {
    'D': (38, [57, 62, 66, 69]), 'A': (33, [57, 61, 64, 71]),
    'F#m': (42, [57, 61, 64, 69]), 'E': (40, [56, 59, 64, 68]),
    'Bm': (35, [57, 59, 62, 66]), 'C#m': (37, [56, 59, 61, 64]),
}
sequence = (
    'D A F#m E   D A F#m E   D A Bm E   Bm C#m D E   D A F#m E   D Bm E A'
).split()
for bar, chord in enumerate(sequence):
    b, root, tones = 4*bar, *chords[chord]
    drop = 4 <= bar < 12 or 16 <= bar < 23
    build = bar in (3, 15)
    final = bar == 23
    for j, pitch in enumerate(tones):
        for side in [-1, 1]:
            keys(b, pitch, 3.78 if final else 3.83, .020 if drop else .026,
                 side * (.47 + .09*j))
    if final:
        low(b, root, 2.8, .178)
        add(drums, b, kick, .61)
        for k, pitch in enumerate([69, 73, 76, 81]):
            sparkle(b+k*.14, pitch, .095, -.5+k*.3)
        continue
    for step, index in enumerate([0, 1, 2, 1, 3, 1, 2, 1]):
        if build and step >= 6:
            break
        start = b + step*.5
        sparkle(start, tones[index]+12, .029 if drop else .071, [-.5, .4, .2, -.32][step % 4])
    if 12 <= bar < 15:
        low(b, root, 3.4, .138)
        for n in [0, 1.5, 2, 3.5]:
            hat(b+n, .025, .06, -.3)
        continue
    for n in range(4):
        now = b+n
        if bar >= 2 and not (build and n == 3):
            add(drums, now, kick, .65 if drop else .50)
        if bar >= 1 and n % 2 and not build:
            clap(now+.005, .281 if drop else .208)
            clap(now+.019, .098, -.56)
        if bar >= 1:
            hat(now, .018, .058, -.36)
            if not build or n < 3:
                hat(now+.5, .076 if drop else .036, .14, .36)
        if drop or bar == 2:
            hat(now+.774, .014, .046, -.61)
            low(now+.47, root, .40, .254)
            if n in (1, 3):
                low(now+.215, root+12, .196, .12)
            for i in [0, 1, 2]:
                keys(now+.5, tones[i], .21, .071, (i-1)*.42, True)
        elif n == 0 and bar > 0:
            low(now, root, 2.7, .13)
    if build:
        for j in range(12):
            clap(b+1+j*.25, .051+j*.012, .22*(-1)**j)
        sweep(b, 4, True, .076)
    if bar in (4, 8, 12, 16, 20):
        sweep(b, 5, False, .077)

# Notas en semicorcheas. Cada tupla indica posición, altura MIDI y duración.
hook = [
    [(0,78,3), (3,76,2), (6,73,2), (8,74,3), (12,78,2), (14,81,2)],
    [(0,80,2), (2,81,3), (6,76,4), (11,73,2), (14,71,2)],
    [(0,73,3), (3,76,2), (6,78,4), (11,76,2), (13,73,3)],
    [(0,71,5), (6,68,2), (8,71,2), (10,73,2), (12,76,3)],
    [(0,78,3), (3,76,2), (6,73,2), (8,74,3), (12,78,2), (14,81,2)],
    [(0,80,2), (2,81,3), (6,76,4), (11,73,2), (14,76,2)],
    [(0,74,3), (4,73,2), (6,71,4), (11,73,2), (14,74,2)],
    [(0,76,5), (7,71,3), (12,68,3)],
]
bridge = [
    [(2,66,4), (8,69,5)], [(2,68,5), (8,71,5)],
    [(2,69,4), (8,74,5)], [(0,71,4), (6,73,2), (8,76,4)],
]
last = hook[:5] + [
    [(0,83,5), (6,81,2), (8,78,4), (13,74,2)],
    [(0,76,4), (4,80,2), (6,83,3), (10,80,2), (12,76,3)],
    [(0,81,11)],
]
previous = 78
for bar, notes in enumerate(hook + bridge + last, 4):
    for step, pitch, length in notes:
        b = 4*bar + step/4
        bend = 2**((previous-pitch)/12)-1 if length >= 3 else -.015
        melody(b, pitch, length*.221, .191 if 12 <= bar < 16 else .214, bend)
        if bar >= 16 and length >= 3:
            melody(b, pitch-12, length*.21, .067, 0)
        previous = pitch
sweep(92, 5, False, .065)
sweep(0, 4, False, .037)


def echo(stereo):
    send = filt(filt(stereo, 370, 'highpass'), 4800)
    result = np.zeros_like(send)
    for i, gain in enumerate([.29, .16, .09, .056], 1):
        d = round(.75 * i * BEAT * SR)
        result[d:] += send[:-d, ::-1 if i % 2 else 1] * gain
    return result


def room(stereo):
    t = axis(1.5)
    result = np.zeros_like(stereo)
    source = filt(filt(stereo, 330, 'highpass'), 5800)
    for ch in [0, 1]:
        impulse = rng.standard_normal(len(t)) * env(t, .028, .025, .237)
        impulse /= np.linalg.norm(impulse)
        result[:, ch] = fftconvolve(source[:, ch], impulse)[:N]
    return result


t = np.arange(N) / SR
# Bombeo rítmico de los acordes sin recortar los transitorios del bombo.
phase = (t % BEAT)
duck = 1 - .52*np.exp(-phase/.099) * ((t > 8*BEAT) & ((t < 48*BEAT) | (t >= 60*BEAT)))
duck = filt(duck, 90)
duck[:int(.05*SR)] = 1
accompaniment = pads + bass + bells + echo(bells)
fx = echo(lead) + .36*room(lead + .66*bells + .42*pads + .26*drums)
mix = drums + air + (accompaniment + fx) * duck[:, None] + lead
mix = filt(mix, 30, 'highpass')
mix = .670*np.tanh(1.45*mix)
mix *= np.minimum(1, t/.015)[:, None] * np.minimum(1, (t[-1]-t)/.84)[:, None]
target = Path(__file__).resolve().parents[1] / 'public' / 'assets' / 'music' / 'sierras.mp3'
target.parent.mkdir(parents=True, exist_ok=True)
run([
    'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR),
    '-ac', '2', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '96k', '-id3v2_version', '3',
    '-metadata', 'title=Sierras al atardecer', '-metadata', 'artist=Retro Club',
    '-metadata', 'album=Escritorio Retro', '-metadata', 'genre=Synthpop', str(target)
], input=mix.astype('<f4').tobytes(), check=True)
print(f'{target.name} · {len(mix)/SR:.1f} s · {target.stat().st_size} bytes')
