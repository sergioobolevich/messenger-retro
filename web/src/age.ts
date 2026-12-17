import { mountStrategyScreen } from './strategy.js'

export function mountAge(w: HTMLElement, activate: () => void) {
  return mountStrategyScreen(
    w,
    activate,
    'aoe',
    'aoe',
    'Skirmish',
    `<div class="aoe-mark" aria-hidden="true">II</div>
        <h1>Age <i>of</i> Empires II</h1>
        <p class="aoe-sub">The Conquerors</p>`,
    'En Skirmish elegí la demo de <b>The Conquerors</b> o agregá la carpeta de tu copia de <b>Age of Empires II HD</b>. Si pide el archivo de la demo, buscá <b>Age2XTrial.exe</b>.',
  )
}
