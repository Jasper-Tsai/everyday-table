import assert from 'node:assert/strict'
import { readFileSync, realpathSync, statSync } from 'node:fs'
import { join, sep } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const root = realpathSync(fileURLToPath(new URL('../docs/', import.meta.url)))

function asset(path) {
  assert.match(path, /^(?:\.\/)?[a-z0-9_-]+(?:[./][a-z0-9_-]+)*$/i)
  const file = realpathSync(join(root, path))
  assert.ok(file.startsWith(root + sep), path)
  const info = statSync(file)
  assert.ok(info.isFile() && info.size > 0, path)
  return file
}

const read = path => readFileSync(asset(path), 'utf8')

function text(value, label) {
  assert.ok(typeof value === 'string' && value.trim(), label)
}

function list(value, label) {
  assert.ok(Array.isArray(value) && value.length, label)
  return value
}

const image = /^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.(avif|webp|png|jpe?g|gif|svg)$/i
const movie = /^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.(mp4|m4v|webm|mov)$/i

function media(id, name, pattern = image) {
  assert.match(name, pattern)
  asset(`media/${id}/${name}`)
}

test('首頁署名、相對資產與網站圖示', () => {
  const html = read('index.html')
  assert.match(html, /<meta\s+name="author"\s+content="GPT-6\.3 Astra"\s*\/?>/)
  assert.ok(readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes('本站由 GPT-6.3 Astra 完成'))
  assert.match(html, /<footer\b[^>]*>[\s\S]*本站由 GPT-6\.3 Astra 完成[\s\S]*?<\/footer>/)
  for (const [, path] of html.matchAll(/\b(?:src|href)=["']([^"'#]*)["']/g)) asset(path)
  const manifest = JSON.parse(read('manifest.webmanifest'))
  for (const icon of list(manifest.icons, 'icons')) asset(icon.src)
})

async function checkCatalog(t, file) {
  const menu = list(JSON.parse(read(file)), file)
  const ids = new Set()
  for (const dish of menu) {
    await t.test(String(dish.id), () => {
      const { id } = dish
      assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      assert.ok(!ids.has(id), '識別碼重複')
      ids.add(id)
      for (const key of ['title', 'intro', 'time', 'portion']) {
        text(dish[key], key)
      }
      for (const key of ['active', 'tip', 'imageAlt', 'imageLabel']) {
        if (key in dish) text(dish[key], key)
      }
      text(dish.source.name, 'source.name')
      if ('url' in dish.source) {
        const url = new URL(dish.source.url)
        assert.ok(url.protocol === 'https:' && !url.username && !url.password, 'source.url')
      }
      for (const key of ['aliases', 'tags', 'tools', 'notes']) {
        if (key === 'aliases' && !(key in dish)) continue
        assert.ok(Array.isArray(dish[key]), key)
        for (const item of dish[key]) text(item, key)
      }
      for (const group of list(dish.groups, 'groups')) {
        text(group.name, '食材組名')
        for (const row of list(group.items, group.name)) {
          assert.ok(Array.isArray(row) && [2, 3].includes(row.length), group.name)
          text(row[0], '食材名')
          text(row[1], '分量')
          if (row.length === 3) assert.equal(typeof row[2], 'string', '食材短註')
        }
      }
      for (const step of list(dish.steps, 'steps')) {
        for (const key of ['title', 'instruction', 'cue']) text(step[key], key)
        if ('image' in step) media(id, step.image)
        if ('at' in step) assert.match(step.at, /^\d{1,4}:[0-5]\d$/)
        if ('phases' in step) {
          assert.ok(Array.isArray(step.phases), 'phases')
          for (const phase of step.phases) {
            assert.ok(Array.isArray(phase) && phase.length === 3 && phase.every(v => typeof v === 'string'), 'phase')
          }
        }
      }
      text(dish.cover, 'cover')
      const filename = dish.cover.split('/').pop()
      assert.equal(dish.cover, `media/${id}/${filename}`)
      media(id, filename)
      for (const key of ['finish', 'card']) {
        if (key in dish) media(id, dish[key])
      }
      if ('video' in dish) media(id, dish.video, movie)
    })
  }
}

for (const file of ['menu.json', 'menu.en.json']) {
  test(file + ' contents and media', t => checkCatalog(t, file))
}
