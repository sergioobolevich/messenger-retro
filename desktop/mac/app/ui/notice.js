'use strict'
const {receive, command} = window.retroNotice
const toast = document.getElementById('toast')
const face = document.getElementById('face')
const portrait = face.querySelector('img')
function avatar(n) {
  if (n === 12) return './assets/extra/avatar-butterfly.png'
  if (n === 13) return './assets/extra/avatar-mobile.png'
  if (Number.isInteger(n) && n > 0 && n <= 11) return './assets/extra/avatar-' + n + '.png'
  return './assets/original/avatar-default.png'
}
receive(info => {
  document.documentElement.dataset.msn = info.edition
  document.getElementById('brand').textContent = info.brand
  document.getElementById('name').textContent = info.name
  document.getElementById('detail').textContent = info.text
  toast.classList.toggle('contact-online', info.arrival)
  face.hidden = info.avatar == null
  face.classList.toggle('notice-face', !face.hidden)
  if (!face.hidden) portrait.src = info.photo || avatar(info.avatar)
  if (toast.hidden) {
    toast.hidden = false
    command('painted')
  }
}, () => toast.classList.add('leaving'))
toast.querySelector('.notice').addEventListener('click', () => command('open'))
toast.querySelector('.dismiss').addEventListener('click', () => command('dismiss'))
toast.querySelector('.link').addEventListener('click', () => command('options'))
toast.addEventListener('mouseenter', () => command('pause'))
toast.addEventListener('mouseleave', () => command('resume'))
