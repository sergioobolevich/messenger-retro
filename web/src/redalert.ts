import { mountStrategyScreen } from './strategy.js'

export function mountTournament(w: HTMLElement, activate: () => void) {
  return mountStrategyScreen(
    w,
    activate,
    'ut',
    'ra',
    'UT99.io',
    `<p class="ra-mark">Unreal</p><h1>Tournament</h1><p class="ra-sub">UT99.io <span>1999</span></p>`,
    'El cliente de <b>UT99.io</b> se abre en el navegador. Si no carga dentro de XP, elegí jugar en otra pestaña.',
  )
}

export function mountRedAlert(w: HTMLElement, activate: () => void) {
  return mountStrategyScreen(
    w,
    activate,
    'redalert',
    'ra',
    'Commandory',
    `<p class="ra-mark">Command &amp; Conquer</p>
        <h1>Red Alert</h1>
        <p class="ra-sub">Commandory <span>1996</span></p>`,
    'En Commandory buscá <b>1996 · Red Alert</b>. Elegí <b>Single Player</b> para jugar solo o <b>Start Multiplayer</b> para jugar en línea.',
  )
}
