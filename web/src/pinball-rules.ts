/** Reglas de control de Órbita 2000, aisladas para pruebas de regresión. */
export function pinballNudge(meter: number, secondsSinceLast: number) {
  if (secondsSinceLast < 0.13) return { allowed: false, meter, tilt: false }
  const next = Math.max(0, meter) + 1
  return { allowed: true, meter: next, tilt: next >= 3 }
}
/** Tres objetivos distintos en cualquier orden. Sin dobles puntuaciones por un objetivo ya encendido. */
export function nextMissionMask(mask: number, index: number) {
  if (!Number.isInteger(index) || index < 0 || index > 2) throw RangeError('Objetivo inexistente')
  const next = mask | (1 << index)
  return { mask: next, completed: next === 0b111 }
}

/** Only completed sessions enter the record table. Untrusted localStorage is bounded. */
export function pinballRecords(value: unknown, score?:number): number[] {
  const old=Array.isArray(value)?value.slice(0,100):[]
  const all=score===undefined?old:[...old,score]
  return all.filter(n=>Number.isSafeInteger(n)&&n>0&&n<=999999999).sort((a,b)=>b-a).slice(0,5)
}
