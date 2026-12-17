/*
 * Modern Times MSN — creado por Sergio Obolevich · https://sergio.obolevich.dev
 * Made by Sergio Obolevich. If you reuse or fork this project, keep this credit
 * (it is part of the MIT copyright notice) and, if you can, a visible link.
 *
 * Firma del autor y un easter egg discreto: escribí «sergio» sobre el escritorio
 * (fuera de cualquier campo de texto) y aparece un aviso breve que no bloquea nada.
 * Fuente única: shared/firma.ts → web/src y desktop/mac/src (tools/sync-locales.mjs).
 */
export const authorName = 'Sergio Obolevich'
export const authorUrl = 'https://sergio.obolevich.dev'
export const authorSignature = 'Hecho por Sergio Obolevich'
const authorSecretWord = 'sergio'

/** Recibe teclas (KeyboardEvent.key) y devuelve true cuando se completa la palabra secreta. */
export function createAuthorSecret(word: string = authorSecretWord) {
  const target = word.toLowerCase()
  let typed = ''
  return (key: string): boolean => {
    if (key.length !== 1) return false
    typed = (typed + key.toLowerCase()).slice(-target.length)
    if (typed !== target) return false
    typed = ''
    return true
  }
}

const authorEditable = (target: EventTarget | null) =>
  typeof Element !== 'undefined' &&
  target instanceof Element &&
  !!target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])')

/** Aviso tipo globo, sin foco ni clics: desaparece solo y no interrumpe. */
export function showAuthorNote(doc: Document = document, ms = 4200): HTMLElement {
  doc.getElementById('author-note')?.remove()
  const note = doc.createElement('aside')
  note.id = 'author-note'
  note.dataset.author = authorName
  note.setAttribute('role', 'status')
  note.setAttribute('aria-live', 'polite')
  note.style.cssText =
    'position:fixed;left:50%;bottom:46px;transform:translateX(-50%);z-index:2147483000;' +
    'padding:6px 12px;border:1px solid #7f9db9;border-radius:3px;background:#ffffe1;color:#000;' +
    'font:11px Tahoma,Verdana,sans-serif;box-shadow:2px 2px 4px rgba(0,0,0,.25);pointer-events:none'
  const text = doc.createElement('span')
  text.textContent = authorSignature
  const link = doc.createElement('span')
  link.textContent = authorUrl.replace('https://', '')
  note.append(text, doc.createTextNode(' · '), link)
  doc.body.append(note)
  setTimeout(() => note.remove(), ms)
  return note
}

export function installAuthorEgg(doc: Document = document) {
  const secret = createAuthorSecret()
  doc.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || authorEditable(e.target)) return
    if (secret(e.key)) showAuthorNote(doc)
  })
}
