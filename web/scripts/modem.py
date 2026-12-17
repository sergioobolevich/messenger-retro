"""Escena sonora original para el acceso telefónico de Escritorio Retro.

Los 30 segundos de audio acompañan la línea, el marcado y el intercambio de
dos módems. El altavoz se apaga al establecer la portadora. XP sigue con la
autenticación durante seis segundos. Recreación sonora sin llamadas ni datos.
Requiere Python 3, NumPy y SciPy para regenerar el WAV que usa el navegador.
"""
from pathlib import Path
import wave

import numpy as np
from scipy.signal import butter, resample_poly, sosfilt

SR = 22050
NUMBER = "06105550100"
OUT = Path(__file__).resolve().parents[1] / "public/assets/dialup/modem.wav"
rng = np.random.default_rng(561998)
mix = np.zeros(30 * SR)
tau = 2 * np.pi


def tone(t, hz, phase=0.0):
    return np.sin(tau * hz * t + phase)


def clip(start, end, level, source, attack=.005, release=.007):
    """Mezcla con envolvente de medio coseno y nivel RMS dado."""
    a, b = round(start * SR), round(end * SR)
    t = np.arange(b - a) / SR
    y = source(t)
    x = np.minimum(t / attack, (t[-1] - t) / release)
    env = np.sin(np.minimum(1, x) * np.pi / 2) ** 2
    mix[a:b] += level * env * y / np.sqrt(np.mean(y ** 2))


def switch(t):
    return (tone(t, 866) + .6 * tone(t, 1780) + rng.normal(size=t.size)) * np.exp(-t * 185)


# Descolgar, tono de la central y los once dígitos del cuadro de conexión.
clip(0, .030, .058, switch, .001)
clip(.048, .085, .024, switch, .001)
clip(.125, 1.796, .095, lambda t: tone(t, 425) + .023 * tone(t, 850))
rows = (697, 770, 852, 941)
cols = (1209, 1336, 1477)
for i, digit in enumerate(NUMBER):
    r, c = divmod("123456789*0#".index(digit), 3)
    start = 1.800 + .180 * i
    clip(start, start + .107, .115,
         lambda t: .87 * tone(t, rows[r]) + tone(t, cols[c]), .003, .004)

# Dos llamadas, con la línea abierta entre los tonos de retorno.
clip(4.065, 4.097, .024, switch, .001)
for ring in (4.55, 9.55):
    clip(ring, ring + .965, .084,
         lambda t: tone(t, 425) * (1 + .085 * tone(t, 25)) + .035 * tone(t, 850))
clip(10.552, 10.601, .046, switch, .001)
clip(10.623, 10.662, .015, switch, .001)


# Respuesta, modulación de 15 Hz con inversión de fase y diálogo de los módems.
def answer(t):
    return tone(t, 2100) * (1 + .2 * tone(t, 15)) * (-1.) ** np.floor(t / .45)


def menu(t, center, bits):
    symbols = np.array([1 if x == "1" else -1 for x in bits])
    pos = (t * 300).astype(int) % symbols.size
    return np.sin((tau / SR) * np.cumsum(center + 100 * symbols[pos]))


clip(10.85, 13.188, .075, answer)
clip(12.210, 13.881, .088, lambda t: menu(t, 1080, "11111111110000000001010000000100010000010101000101"))
clip(13.213, 13.946, .074, lambda t: menu(t, 1750, "11111111110000000001010000000101000000010101000101"))
clip(13.897, 14.004, .082, lambda t: menu(t, 1080, "0000000001"))


# Intercambio de portadoras y sondas de línea. Cada extremo deja oír su retorno.
def carrier(t, hz, reversal):
    return tone(t, hz) * np.tanh((reversal - t) * 3000)


def probe(t, direction):
    harmonics = [k for k in range(1, 26) if k not in (6, 8, 12, 16)]
    return sum(tone(t, k * 150 + direction * .6, np.pi * k * k / 23)
               for k in harmonics) * np.where(t < .18, 1, .58)


clip(14.085, 14.544, .069, lambda t: menu(t, 1750, "111100000011000101010001"))
clip(14.137, 14.534, .077, lambda t: menu(t, 1080, "100011111101010011111110"))
clip(14.555, 15.390, .084, lambda t: carrier(t, 1200, .676))
clip(14.594, 15.371, .068, lambda t: carrier(t, 2400, .473))
clip(15.397, 16.328, .113, lambda t: probe(t, 1))
clip(15.374, 16.338, .042, lambda t: tone(t, 2400))
clip(16.342, 16.858, .083, lambda t: carrier(t, 1200, .355))
clip(16.409, 16.837, .062, lambda t: carrier(t, 2400, .128))
clip(16.857, 17.781, .112, lambda t: probe(t, -1))
clip(16.856, 17.807, .055, lambda t: tone(t, 1200))
clip(17.806, 18.352, .072, lambda t: carrier(t, 2400, .302))
clip(17.820, 18.376, .087, lambda t: carrier(t, 1200, .440))
clip(18.360, 18.882, .071, lambda t: menu(t, 1750, "111100000011000101010001"))
clip(18.449, 18.941, .074, lambda t: menu(t, 1080, "1111001001010111000110100001"))


# Sincronización y entrenamiento. Alternan el chirrido a dos tonos, los pulsos
# periódicos de ajuste y el siseo de datos, en lugar de repetir una grabación.
def training(t, baud, carrier_hz, order, period=0):
    def axis():
        n = int(t[-1] * baud) + 2
        values = 2 * rng.integers(order, size=period or n) - order + 1
        return resample_poly(np.resize(values, n).astype(float), SR, baud)[:t.size]
    return axis() * tone(t, carrier_hz) + axis() * tone(t, carrier_hz, np.pi / 2)


def sync(t, carrier_hz, baud):
    return tone(t, carrier_hz) * tone(t, baud / 4) * np.where(t < .169, 1, -1)


clip(19.005, 19.372, .098, lambda t: sync(t, 1800, 2400))
clip(19.370, 20.120, .111, lambda t: training(t, 2400, 1800, 2, 16))
clip(20.117, 21.631, .123, lambda t: training(t, 2400, 1800, 2))
clip(21.716, 21.982, .092, lambda t: sync(t, 1920, 3200))
clip(21.977, 22.553, .119, lambda t: training(t, 3200, 1920, 2, 16))
clip(22.549, 24.175, .114, lambda t: training(t, 3200, 1920, 4))
clip(24.214, 24.544, .085, lambda t: sync(t, 1800, 3000))
clip(24.333, 24.657, .064, lambda t: sync(t, 1920, 3200))
clip(24.540, 25.201, .107, lambda t: training(t, 3000, 1800, 2, 48))
clip(24.649, 25.207, .072, lambda t: training(t, 3200, 1920, 2, 32))
clip(25.198, 27.145, .099, lambda t: training(t, 3200, 1920, 4))
clip(25.259, 27.226, .060, lambda t: training(t, 3000, 1800, 2))
clip(27.153, 27.691, .100, lambda t: training(t, 3200, 1920, 4, 128))
clip(27.250, 27.802, .068, lambda t: training(t, 3000, 1800, 4, 128))
clip(27.691, 29.882, .102, lambda t: training(t, 3200, 1920, 16))
clip(27.800, 29.898, .057, lambda t: training(t, 3000, 1800, 8))
clip(29.908, 29.954, .031, switch, .001)

# Ruido de línea, retorno y filtrado de banda telefónica.
clip(.013, 29.916, .0040, lambda t: rng.normal(size=t.size), .014, .018)
clip(.016, 29.907, .0016, lambda t: tone(t, 100) + .32 * tone(t, 300))
for delay, gain in [(.008, .070), (.021, .033)]:
    n = round(SR * delay)
    mix[n:] += gain * mix[:-n].copy()
band = butter(4, [275, 3420], btype="bandpass", fs=SR, output="sos")
signal = .75 * np.tanh(1.85 * sosfilt(band, mix))
signal[-300:] *= np.linspace(1., 0., 300)
pcm = np.rint(signal * 32767).astype("<i2")
OUT.parent.mkdir(parents=True, exist_ok=True)
with wave.open(str(OUT), "wb") as track:
    track.setparams((1, 2, SR, pcm.size, "NONE", "not compressed"))
    track.writeframes(pcm.tobytes())
print(f"{OUT.name} · {pcm.size / SR:.2f} s · {SR} Hz · mono PCM16")
print(f"Pico {20 * np.log10(abs(signal).max()):.1f} dBFS · RMS {10 * np.log10(np.mean(signal ** 2)):.1f} dBFS")
