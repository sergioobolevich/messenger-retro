import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { Script } from 'node:vm'
const root = new URL('../', import.meta.url)
const read = (p) => readFile(new URL(p, root))
for (const folder of ['desktop', 'extra', 'ie']) {
  test('Coinciden los recursos locales con ' + folder + '-sources.json', async () => {
    const dir = 'public/assets/' + folder + '/'
    const sources = JSON.parse(await read(folder + '-sources.json'))
    assert.deepEqual((await readdir(new URL(dir, root))).sort(), Object.keys(sources).sort())
    for (const [file, s] of Object.entries(sources)) {
      const bytes = await read(dir + file)
      assert.equal(
        createHash('sha1')
          .update('blob ' + bytes.length + '\0')
          .update(bytes)
          .digest('hex'),
        s.gitSha,
        file,
      )
      if (s.sha256) assert.equal(createHash('sha256').update(bytes).digest('hex'), s.sha256, file)
      assert.deepEqual(await read('dist/assets/' + folder + '/' + file), bytes)
    }
  })
}
test('El HTML es autónomo, compila y contiene los tres WAV idénticos', async () => {
  const html = (await read('Escritorio-Retro-v0.16.html')).toString()
  const js = html.split('<script>')[1].split('</script>')[0]
  assert.ok(js && !html.includes('<script type="module"'))
  new Script(js)
  assert.ok(!/url\(['"]?(?:\.|http)|(?:src|href)="(?:\.|http)/i.test(html.split('<script>')[0]))
  for (const tone of ['message', 'nudge', 'online']) {
    assert.ok(
      html.includes(
        'data:audio/wav;base64,' +
          (await read('public/assets/original/' + tone + '.wav')).toString('base64'),
      ),
    )
  }
})
test('El código de la demo se ejecuta sin llamadas a servicios externos', async () => {
  for (const f of ['app', 'emoticons', 'model', 'catalog', 'fotolog']) {
    const js = (await read('dist/js/' + f + '.js')).toString()
    assert.doesNotMatch(js, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/)
  }
})
