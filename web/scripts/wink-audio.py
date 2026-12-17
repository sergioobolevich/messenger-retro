"""Pistas de audio de los guiños clásicos de Messenger.

Uso desde la carpeta del proyecto:
    python3 scripts/wink-audio.py /ruta/a/los/swf [--output carpeta]

Requiere Python 3, NumPy y FFmpeg con libmp3lame. Conversión local opcional,
para los archivos originales del desarrollador. No es parte del build.
Lee etiquetas de audio sin abrir Flash ni interpretar ActionScript. Solo admite
las líneas temporales y el audio MP3 usados en estos quince archivos.
"""
from argparse import ArgumentParser
from pathlib import Path
from struct import unpack_from
from subprocess import run
import zlib

import numpy as np

SR = 44100  # InPoint, OutPoint y las posiciones de las envolventes usan esta unidad.
DEST = Path(__file__).resolve().parents[1] / "public/assets/wink-audio"
FF = ["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-threads", "1"]
MAX_BYTES = 8 << 20


def require(test, message):
    if not test:
        raise ValueError(message)


def header(path):
    require(8 <= path.stat().st_size <= MAX_BYTES, "Tamaño de SWF inesperado")
    data = path.read_bytes()
    expected, = unpack_from("<I", data, 4)
    require(data[:3] in (b"FWS", b"CWS") and expected <= MAX_BYTES, "Cabecera inválida")
    raw = data[8:]
    if data[:3] == b"CWS":
        raw = zlib.decompressobj().decompress(raw, MAX_BYTES)
    require(len(raw) + 8 == expected, "SWF incompleto")
    pos = (5 + 4 * (raw[0] >> 3) + 7) // 8  # RECT
    rate, frames = unpack_from("<HH", raw, pos)
    require(rate > 0 and 0 < frames <= 500, "Duración fuera del catálogo")
    return rate / 256, frames, raw[pos + 4:]


def tags(data):
    pos = frame = 0
    while pos < len(data):
        h, = unpack_from("<H", data, pos)
        pos += 2
        size = h & 63
        if size == 63:
            size, = unpack_from("<I", data, pos)
            pos += 4
        require(pos + size <= len(data), "Etiqueta SWF incompleta")
        kind = h >> 6
        if kind == 0:
            return
        yield frame, kind, data[pos:pos + size]
        pos += size
        if kind == 1:
            frame += 1  # ShowFrame


def decode(raw, channels, filename=None):
    """La salida siempre contiene dos canales en coma flotante a 44,1 kHz."""
    src = str(filename) if filename else "pipe:0"
    command = FF + ["-f", "mp3", "-i", src, "-ac", str(channels), "-ar", str(SR), "-f", "f32le", "pipe:1"]
    result = run(command, input=raw, capture_output=True, check=True)
    frames = np.frombuffer(result.stdout, "<f4").reshape((-1, channels))
    # Duplicar mono después de decodificar para evitar los −3 dB de la
    # conversión mono a estéreo de FFmpeg. SOUNDINFO puede alterar el balance.
    return frames if channels == 2 else np.repeat(frames, 2, axis=1)


def samples(audio, fmt, skip, count):
    require(fmt >> 4 == 2 and fmt & 12, "El audio debe estar en MP3")
    # SeekSamples incluye el retardo del codificador de Flash, en muestras
    # de la frecuencia original. Se descuenta una vez, después del remuestreo.
    ratio = 1 << (3 - ((fmt >> 2) & 3))
    decoded = decode(audio, 1 + (fmt & 1))
    require(0 <= skip and count > 0 and len(decoded) >= (skip + count) * ratio, "Duración MP3 inesperada")
    return decoded[skip * ratio:(skip + count) * ratio]


def event(source, info):
    """SOUNDINFO. Cada StartSound crea una voz independiente, aun si se solapan."""
    flags, pos = info[0], 1
    require(flags & ~15 == 0, "Evento no contemplado por el catálogo")

    def integer(width):
        nonlocal pos
        require(pos + width <= len(info), "SOUNDINFO incompleto")
        pos += width
        return int.from_bytes(info[pos - width:pos], "little")

    start = integer(4) if flags & 1 else 0
    end = integer(4) if flags & 2 else len(source)
    repeats = integer(2) if flags & 4 else 1
    require(start < end <= len(source) + 1 and 0 < repeats <= 8, "Recorte de sonido inválido")
    sound = np.tile(source[start:end], (repeats, 1))
    if flags & 8:
        nodes = np.array([(integer(4), integer(2), integer(2)) for _ in range(integer(1))])
        for side in range(2):
            sound[:, side] *= np.interp(np.arange(len(sound)), nodes[:, 0], nodes[:, 1 + side] / 32768)
    require(pos == len(info), "SOUNDINFO sin interpretar")
    return sound


def render(path):
    fps, length, data = header(path)
    sounds, sprites, events, blocks = {}, {}, [], []
    stream_fmt = None
    placed = []
    for frame, kind, tag in tags(data):
        if kind == 14:  # DefineSound
            uid, fmt, count, skip = unpack_from("<HBIh", tag)
            sounds[uid] = samples(tag[9:], fmt, skip, count)
        elif kind == 15:  # StartSound
            events.append((frame, tag))
        elif kind in (18, 45) and tag[1] >> 4:  # SoundStreamHead / Head2
            stream_fmt = tag[1]
        elif kind == 19:  # SoundStreamBlock
            count, seek = unpack_from("<Hh", tag)
            blocks.append((frame, count, seek, tag[4:]))
        elif kind == 39:  # DefineSprite
            uid, total = unpack_from("<HH", tag)
            child = [(tick, chunk) for tick, t, chunk in tags(tag[4:]) if t == 15]
            if child:
                sprites[uid] = (total, child)
        elif kind == 26 and tag[0] & 2:  # PlaceObject2 con identificador
            placed.append((frame, unpack_from("<H", tag, 3)[0]))

    # Llanto tiene un solo fotograma raíz. Los tres sonidos y la animación
    # viven dentro de un sprite de 99 fotogramas, colocado en el primero.
    for first, uid in placed:
        if uid in sprites:
            total, child = sprites[uid]
            length = max(length, first + total)
            events.extend((first + tick, chunk) for tick, chunk in child)
    require(0 < length / fps <= 20, "Fuera del rango de duración de los guiños")
    output = np.zeros((round(length * SR / fps), 2), dtype=np.float64)

    def mix(frame, clip):
        start = round(frame * SR / fps)
        size = min(len(clip), len(output) - start)
        require(size > 0, "Inicio de audio fuera de la escena")
        output[start:start + size] += clip[:size]

    if blocks:
        # Los bloques MP3 conservan un depósito de bits compartido. Hay que
        # concatenarlos sin cabeceras SWF antes de decodificar, incluidos los
        # fotogramas sin datos. Los seek posteriores solo sirven al reposicionar.
        first, _, skip, _ = blocks[0]
        raw = b"".join(x[3] for x in blocks)
        count = sum(x[1] for x in blocks)
        mix(first, samples(raw, stream_fmt, skip, count - skip))
    for frame, tag in events:
        uid, = unpack_from("<H", tag)
        mix(frame, event(sounds[uid], tag[2:]))
    peak = np.max(np.abs(output))
    require(0 < peak < 10, "Pista vacía o inválida")
    # Conservar los niveles y el balance de la mezcla. Dejar un margen
    # para los picos de la recodificación sin amplificar las pistas suaves.
    output *= min(1.0, 0.91 / peak)
    return output, len(blocks), len(events)


def export(path, dest):
    track, blocks, events = render(path)
    channels = 1 if np.array_equal(track[:, 0], track[:, 1]) else 2
    out = dest / (path.stem + ".mp3")
    # Salida buscable para escribir la duración exacta y el retardo LAME.
    cmd = FF + ["-y", "-f", "f32le", "-ac", str(channels), "-ar", str(SR),
                "-i", "pipe:0", "-map_metadata", "-1", "-codec:a", "libmp3lame",
                "-q:a", "1", "-write_xing", "1", "-id3v2_version", "0", str(out)]
    pcm = track[:, :channels]
    run(cmd, input=pcm.astype("<f4").tobytes(), check=True)
    check = decode(None, channels, out).astype(np.float64)
    require(np.max(np.abs(check)) < 1.0, "Pico MP3 fuera de rango")
    require(check.shape == track.shape, "Desajuste temporal tras codificar")
    quality = np.sum(check * track) / np.sqrt(np.sum(track ** 2) * np.sum(check ** 2))
    require(quality > 0.97, "La pista recodificada difiere demasiado del original")
    print(f"{out.name:22s} {len(track) / SR:7.3f}s  {channels}ch  "
          f"{blocks:3} bloques  {events} eventos  correlación {quality:.5f}")


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("--output", type=Path, default=DEST)
    args = parser.parse_args()
    paths = sorted(args.input.glob("*.swf"))
    require(paths, "No hay archivos .swf en la carpeta de entrada")
    args.output.mkdir(parents=True, exist_ok=True)
    for path in paths:
        export(path, args.output)


if __name__ == "__main__":
    main()
