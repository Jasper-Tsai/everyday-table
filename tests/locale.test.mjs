import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { resolveLanguage } from '../docs/locale.js'
import { parseChatGPT } from '../docs/library.js'

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')
const zh = JSON.parse(read('docs/menu.json'))
const en = JSON.parse(read('docs/menu.en.json'))

test('Explicit language wins over saved preferences, including with storage blocked', () => {
  const unavailable = () => { throw new Error('Storage blocked') }
  assert.equal(resolveLanguage('?lang=en', unavailable), 'en')
  assert.equal(resolveLanguage('?lang=zh', () => 'en'), 'zh')
  assert.equal(resolveLanguage('?other=1&lang=en', () => 'zh'), 'en')
  assert.equal(resolveLanguage('', () => 'en'), 'en')
  assert.equal(resolveLanguage('?lang=unsupported', () => 'en'), 'en')
  assert.equal(resolveLanguage('', unavailable), 'zh')
  assert.equal(resolveLanguage('', () => null), 'zh')
})

test('Recipe links, checklist positions and step media match across languages', () => {
  const layout = recipe => ({
    id: recipe.id,
    cover: recipe.cover,
    video: recipe.video,
    groups: recipe.groups.map(group => group.items.length),
    steps: recipe.steps.map(({ image, at }) => [image, at])
  })
  assert.deepEqual(en.map(layout), zh.map(layout))
  for (const [i, recipe] of en.entries()) {
    for (const key of ['title', 'intro', 'tip', 'imageAlt']) {
      assert.notEqual(recipe[key], zh[i][key], recipe.id + ' ' + key)
    }
  }
})

test('English app metadata and site credits are present', () => {
  const manifest = JSON.parse(read('docs/manifest.en.webmanifest'))
  assert.equal(manifest.lang, 'en')
  assert.equal(manifest.start_url, './?lang=en')
  assert.deepEqual(manifest.icons, JSON.parse(read('docs/manifest.webmanifest')).icons)
  assert.match(read('docs/index.html'), /data-en="Built with GPT-6\.3 Astra"/)
})

test('Both READMEs link to one another and include usable examples and recipe links', () => {
  for (const [lang, file, other] of [['zh', 'README.md', 'README.en.md'], ['en', 'README.en.md', 'README.md']]) {
    const markdown = read(file)
    assert.ok(markdown.includes('](' + other + ')'))
    assert.ok(markdown.includes('GPT-6.3 Astra'))
    const base = 'https://jasper-tsai.github.io/everyday-table/?lang=' + lang
    assert.ok(markdown.includes('](' + base + ')'))
    for (const [, id] of markdown.matchAll(/#\/r\/([a-z0-9-]+)/g)) {
      assert.ok(zh.some(recipe => recipe.id === id), id)
      assert.ok(markdown.includes(base + '#/r/' + id))
    }
    const example = markdown.split('```json')[1].split('```')[0]
    assert.ok(parseChatGPT(example).ingredients.length > 0)
  }
})
