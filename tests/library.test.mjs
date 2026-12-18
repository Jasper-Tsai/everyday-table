import assert from 'node:assert/strict'
import { test } from 'node:test'
import { deleteEntry, listEntries, parseChatGPT, promptText, saveEntry } from '../docs/library.js'

const recipe = { title: '煎蛋', ingredients: ['蛋 1 顆'], steps: ['小火煎熟'] }
const parse = extra => parseChatGPT(JSON.stringify({ ...recipe, ...extra }))

test('提示詞的範例可匯入，允許純 JSON 及 Markdown 圍欄', () => {
  assert.equal(parseChatGPT(promptText.match(/^\{.*\}$/m)[0]).kind, 'chatgpt')
  const json = JSON.stringify(recipe)
  for (const text of [json, '```JSON\r\n' + json + '\r\n```', ' ```\n' + json + '\n``` ']) {
    assert.deepEqual(parseChatGPT(text), {
      ...recipe, kind: 'chatgpt', photo: null, url: '', notes: '', time: '', portion: '',
    })
  }
})

test('僅採用指定文字欄位，忽略匯入資料中的身分、照片與控制欄位', () => {
  const fields = {
    url: 'https://example.org/dish?a=1&b=2', notes: '加蔥\n加蒜', time: '5 分', portion: '1 人',
  }
  assert.deepEqual(parse({
    ...fields, title: ' 煎蛋 ', id: 'local-invalid', kind: 'link', photo: 'other',
    createdAt: 1, updatedAt: 2, ['__proto__']: { changed: true },
  }), { ...recipe, ...fields, kind: 'chatgpt', photo: null })
})

test('拒絕其他格式、不完整的食譜及型別錯誤', () => {
  for (const input of ['', 'null', '[]', '{}', '說明\n' + JSON.stringify(recipe), '{'])
    assert.throws(() => parseChatGPT(input), /JSON|菜名/)
  for (const invalid of [
    { title: ' ' }, { title: {} }, { ingredients: [] }, { ingredients: '蛋' },
    { ingredients: [null] }, { steps: [' '] }, { steps: ['炒\n煮'] }, { steps: [] },
    { notes: [] }, { time: 5 }, { portion: true }, { url: null },
  ]) assert.throws(() => parse(invalid), /菜名|食材|做法|文字/)
})

test('匯入與直接儲存都拒絕非 HTTP(S)、夾帶帳密或不完整的網址', async () => {
  for (const url of [
    'javascript:alert(1)', 'data:text/html,test', 'file:///test', '//example.org',
    'http:example.org', 'https://', 'https:///example.org', 'https://a@example.org',
    'http://a:b@example.org', 'https://@example.org', 'https://exa\nmple.org',
    'https://example.org\\@elsewhere.org', 'https://bad url',
  ]) {
    assert.throws(() => parse({ url }), /網址/)
    await assert.rejects(saveEntry({ kind: 'link', url }), /網址/)
  }
  assert.equal(parse({ url: ' HTTP://Example.org/path/@name ' }).url, 'http://example.org/path/@name')
})

test('手動新增與刪除會先驗證資料', async () => {
  await assert.rejects(saveEntry({ kind: 'link', url: '' }), /網址/)
  await assert.rejects(saveEntry({ kind: 'manual', title: '煎蛋' }), /食材/)
  await assert.rejects(saveEntry({ ...recipe, kind: 'manual', steps: [] }), /做法/)
  await assert.rejects(saveEntry({ ...recipe, kind: 'chatgpt', id: 'pan-tofu' }), /辨識/)
  await assert.rejects(deleteEntry('pan-tofu'), /辨識/)
})

test('瀏覽器禁止存取 IndexedDB 時顯示本機儲存錯誤', async t => {
  stubGlobal(t, 'indexedDB', { open() { throw new DOMException('', 'SecurityError') } })
  await assert.rejects(listEntries(), /儲存資料/)
  await assert.rejects(saveEntry(parse()), /儲存資料/)
})

function stubGlobal(t, key, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, key)
  Object.defineProperty(globalThis, key, { configurable: true, value })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, key, previous)
    else delete globalThis[key]
  })
}

// Only model the request/transaction events used here. No browser data is touched.
function mockDatabase(t) {
  const db = {
    rows: new Map(),
    close() {},
    transaction() {
      const rows = structuredClone(db.rows)
      const requests = []
      function enqueue(result) {
        const request = { result }
        requests.push(request)
        return request
      }
      const store = {
        getAll: () => enqueue([...rows.values()]),
        get: id => enqueue(rows.get(id)),
        put(entry) {
          rows.set(entry.id, structuredClone(entry))
          return enqueue(entry.id)
        },
        add(entry) {
          assert.ok(!rows.has(entry.id))
          return this.put(entry)
        },
        delete(id) {
          rows.delete(id)
          return enqueue()
        },
      }
      const tx = { objectStore: () => store }
      queueMicrotask(() => {
        for (const request of requests) request.onsuccess?.()
        setImmediate(() => {
          if (db.abort) {
            tx.error = new DOMException('', 'QuotaExceededError')
            tx.onabort()
          } else {
            db.rows = rows
            tx.oncomplete()
          }
        })
      })
      return tx
    },
  }
  stubGlobal(t, 'indexedDB', {
    open() {
      const request = { result: db }
      queueMicrotask(() => request.onsuccess())
      return request
    },
  })
  return db
}

test('網址預設標題、建立順序、更新保留身分，刪除後無法用舊資料復原', async t => {
  const db = mockDatabase(t)
  let now = 100
  t.mock.method(Date, 'now', () => ++now)
  const link = await saveEntry({ kind: 'link', url: 'https://example.org/post' })
  assert.match(link.id, /^local-[0-9a-f-]{36}$/)
  assert.equal(link.title, 'example.org')
  assert.deepEqual(link.ingredients, [])
  const manual = await saveEntry({ ...recipe, kind: 'manual' })
  const edited = await saveEntry({ ...link, createdAt: 0, title: '蔥蛋' })
  assert.equal(edited.id, link.id)
  assert.equal(edited.createdAt, link.createdAt)
  assert.ok(edited.updatedAt > link.updatedAt)
  assert.deepEqual(await listEntries(), [manual, edited])
  await deleteEntry(link.id)
  await assert.rejects(saveEntry(edited), /找不到/)
  assert.deepEqual([...db.rows.values()], [manual])
})

test('請求成功但交易失敗，新增、更新與刪除都回報錯誤', async t => {
  const db = mockDatabase(t)
  const entry = await saveEntry(parse())
  db.abort = true
  await assert.rejects(saveEntry(parse()), /空間不足/)
  await assert.rejects(saveEntry({ ...entry, title: '改名' }), /空間不足/)
  await assert.rejects(deleteEntry(entry.id), /空間不足/)
  assert.deepEqual([...db.rows.values()], [entry])
})

test('讀取跳過受損記錄，保留其他食譜且不改動原資料', async t => {
  const db = mockDatabase(t)
  const valid = await saveEntry(parse())
  for (const bad of [{ url: 'javascript:bad' }, { steps: [{}] }, { photo: 'bad' }, { createdAt: null }]) {
    const id = 'local-' + crypto.randomUUID()
    db.rows.set(id, { ...valid, id, ...bad })
  }
  db.rows.set('pan-tofu', { ...valid, id: 'pan-tofu' })
  assert.deepEqual(await listEntries(), [valid])
  assert.equal(db.rows.size, 6)
})

test('圖片必須符合型別、大小與檔頭，解碼失敗不可寫入，讀取不重複解碼', async t => {
  const db = mockDatabase(t)
  const save = photo => saveEntry({ ...parse(), photo })
  const png = { type: 'image/png' }
  await assert.rejects(save(new Blob(['x'], { type: 'image/svg+xml' })), /JPEG/)
  await assert.rejects(save(new Blob([], png)), /5 MiB/)
  await assert.rejects(save(new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], png)), /5 MiB/)
  let decodes = 0
  let fail = true
  stubGlobal(t, 'Image', class {
    async decode() {
      decodes++
      if (fail) throw Error()
    }
  })
  const revoke = t.mock.method(URL, 'revokeObjectURL')
  await assert.rejects(save(new Blob(['<svg/>'], png)), /無法讀取照片/)
  assert.equal(decodes, 0)
  const file = new File([Buffer.from('89504e470d0a1a0a', 'hex')], 'private.png', png)
  await assert.rejects(save(file), /無法讀取照片/)
  assert.equal(db.rows.size, 0)
  fail = false
  await save(file)
  const [entry] = await listEntries()
  assert.ok(entry.photo instanceof Blob)
  assert.equal(entry.photo.name, undefined)
  assert.equal(entry.photo.type, png.type)
  assert.equal(decodes, 2)
  assert.equal(revoke.mock.callCount(), 2)
})
