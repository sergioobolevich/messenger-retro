import { listenXpVolume } from './volume.js'

type TableCue = 'deal' | 'place' | 'flag' | 'unflag' | 'open' | 'win' | 'loss'

// Efectos breves sintetizados al jugar. El reloj de audio programa y termina cada nota.
export function createTableSounds() {
  let audio: AudioContext | undefined, output: GainNode | undefined
  let volume = 0, closed = false
  const unsubscribe = listenXpVolume(level => {
    volume = level
    if (output) output.gain.value = level
  })
  function play(cue: TableCue) {
    if (closed || !volume || typeof AudioContext === 'undefined') return
    try {
      if (!audio) {
        audio = new AudioContext()
        output = audio.createGain()
        output.gain.value = volume
        output.connect(audio.destination)
      }
      if (!output) return
      const ctx = audio, master = output
      if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      const now = ctx.currentTime
      function note(from: number, to: number, duration: number, peak: number, delay = 0) {
        const tone = ctx.createOscillator(), envelope = ctx.createGain()
        const start = now + delay, end = start + duration
        tone.type = from === to ? 'sine' : 'triangle'
        tone.frequency.setValueAtTime(from, start)
        tone.frequency.exponentialRampToValueAtTime(to, end)
        envelope.gain.setValueAtTime(0, start)
        envelope.gain.linearRampToValueAtTime(peak, start + 0.003)
        envelope.gain.exponentialRampToValueAtTime(0.0001, end)
        tone.connect(envelope).connect(master)
        tone.start(start)
        tone.stop(end)
      }
      if (cue === 'deal' || cue === 'place') {
        // Roce de la carta y golpe seco sobre el tapete.
        if (cue === 'deal') note(1950, 320, 0.034, 0.018)
        note(880, 120, 0.037, 0.03, cue === 'deal' ? 0.028 : 0)
      } else if (cue === 'open') note(520, 160, 0.028, 0.018)
      else if (cue === 'flag') note(755, 1160, 0.056, 0.024)
      else if (cue === 'unflag') note(920, 490, 0.05, 0.022)
      else if (cue === 'win') {
        note(587, 587, 0.15, 0.038)
        note(740, 740, 0.16, 0.036, 0.072)
        note(988, 988, 0.23, 0.032, 0.15)
      } else {
        note(349, 349, 0.15, 0.036)
        note(220, 220, 0.23, 0.04, 0.092)
      }
    } catch { /* El juego sigue disponible si el navegador bloquea el audio. */ }
  }
  function dispose() {
    if (closed) return
    closed = true
    unsubscribe()
    output?.disconnect()
    void audio?.close().catch(() => {})
  }
  return { play, dispose }
}
