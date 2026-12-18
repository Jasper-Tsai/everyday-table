export const promptText = `請用台灣繁體中文整理我另外提供的食譜內容或網址。若無法讀取網址，請先向我索取食譜原文。只根據原文整理，不要臆測或補寫。缺少菜名、食材或做法時，請先讓我補充資料。
資料足夠時，只輸出一個合法的 JSON 物件，不要加說明或 Markdown。格式如下：
{"title":"菜名","url":"","notes":"","time":"","portion":"","ingredients":["食材與份量"],"steps":["做法"]}
url 僅填我提供的不含帳號密碼的 http 或 https 網址。notes 為備註，time 為料理時間，portion 為份量。這四欄沒有資料時請填空字串。ingredients 和 steps 都是字串陣列，每項一行純文字，做法依序排列，不要加編號。`;

function field(value = "", label) {
  if (typeof value !== "string") throw Error(`${label}必須是文字。`);
  return value.trim();
}

function lines(values = [], label) {
  if (!Array.isArray(values)) throw Error(`${label}必須是文字陣列。`);
  return Array.from(values, (value) => {
    const line = field(value, label);
    if (!line || /[\r\n\u2028\u2029]/.test(line))
      throw Error(`${label}每一項都要填寫，且只能有一行文字。`);
    return line;
  });
}

function source(value) {
  const url = field(value, "網址");
  if (!url) return null;
  try {
    // Reject ambiguous authorities that the URL parser might silently fix.
    if (
      !/^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(url) ||
      /[\\\s\x00-\x1f\x7f]/.test(url)
    )
      throw Error();
    const parsed = new URL(url);
    if (parsed.username || parsed.password) throw Error();
    return parsed;
  } catch {
    throw Error("請填寫完整的 http:// 或 https:// 網址，且不可包含帳號或密碼。");
  }
}

function normalize(data, kind) {
  if (!data || typeof data !== "object" || Array.isArray(data))
    throw Error("請提供一個食譜 JSON 物件。");
  if (!["manual", "chatgpt", "link"].includes(kind))
    throw Error("請選擇新增食譜的方式。");
  const parsed = source(data.url);
  const title = field(data.title, "菜名");
  const ingredients = lines(data.ingredients, "食材");
  const steps = lines(data.steps, "做法");
  if (kind === "link") {
    if (!parsed) throw Error("請填寫食譜網址。");
  } else {
    if (!title) throw Error("請填寫菜名。");
    if (!ingredients.length) throw Error("請至少填寫一項食材。");
    if (!steps.length) throw Error("請至少填寫一個做法步驟。");
  }
  return {
    kind,
    title: title || parsed.hostname,
    url: parsed?.href ?? "",
    notes: field(data.notes, "備註"),
    time: field(data.time, "料理時間"),
    portion: field(data.portion, "份量"),
    ingredients,
    steps,
    photo: null,
  };
}

export function parseChatGPT(text) {
  const input = field(text, "ChatGPT 回覆");
  const fenced = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n```$/i.exec(input);
  let data;
  try {
    data = JSON.parse(fenced ? fenced[1] : input);
  } catch {
    throw Error("無法讀取 JSON。請只貼上一份完整的食譜 JSON，不要夾帶說明文字。");
  }
  // Imported data cannot set id, kind, timestamps or photos.
  return normalize(data, "chatgpt");
}

const signatures = {
  "image/jpeg": /^\xff\xd8\xff/,
  "image/png": /^\x89PNG\r\n\x1a\n/,
  "image/webp": /^RIFF[\s\S]{4}WEBP/,
};

function checkPhoto(photo) {
  if (!(photo instanceof Blob) || !Object.hasOwn(signatures, photo.type))
    throw Error("照片只支援 JPEG、PNG 或 WebP。");
  if (!photo.size || photo.size > 5 * 1024 * 1024)
    throw Error("照片不可為空，且不可超過 5 MiB。");
}

async function preparePhoto(photo) {
  if (photo == null) return null;
  checkPhoto(photo);
  // Strip file names and modification dates before persisting a File.
  const blob = photo.slice(0, photo.size, photo.type);
  let url;
  try {
    const bytes = await blob.slice(0, 12).arrayBuffer();
    if (!signatures[blob.type].test(String.fromCharCode(...new Uint8Array(bytes))))
      throw Error();
    const image = new Image();
    url = URL.createObjectURL(blob);
    image.src = url;
    await image.decode();
    return blob;
  } catch {
    throw Error("無法讀取照片，請選擇可開啟的 JPEG、PNG 或 WebP 圖片。");
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}

const storeName = "entries";
const unavailable = "無法開啟本機食譜庫，請確認瀏覽器允許此網站儲存資料。";

function openLibrary() {
  return new Promise((resolve, reject) => {
    let request;
    try {
      request = indexedDB.open("everyday-table:library", 1);
    } catch {
      reject(Error(unavailable));
      return;
    }
    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(Error("請先關閉其他分頁中的食譜庫，再試一次。"));
    };
    request.onerror = () => reject(Error(unavailable));
    request.onupgradeneeded = () => {
      request.result.createObjectStore(storeName, { keyPath: "id" });
    };
    request.onsuccess = () => {
      if (blocked) request.result.close();
      else resolve(request.result);
    };
  });
}

function storageError(error) {
  return Error(
    error?.name === "QuotaExceededError"
      ? "本機儲存空間不足，請清出空間或縮小照片後再試。"
      : "無法讀寫本機食譜庫，請確認瀏覽器儲存設定後再試。",
  );
}

// A successful request can still be rolled back. Wait for the whole transaction.
async function inStore(mode, execute) {
  const db = await openLibrary();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      const request = execute(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
    });
  } catch (error) {
    throw storageError(error);
  } finally {
    db.close();
  }
}

function checkId(id) {
  if (
    typeof id !== "string" ||
    !/^local-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)
  )
    throw Error("無法辨識這份本機食譜。");
}

export async function listEntries() {
  const records = await inStore("readonly", (store) => store.getAll());
  const entries = [];
  for (const record of records) {
    try {
      const { id, createdAt, updatedAt, photo } = record;
      checkId(id);
      if (!Number.isFinite(createdAt) || !Number.isFinite(updatedAt)) continue;
      const entry = normalize(record, record.kind);
      if (photo != null) {
        checkPhoto(photo);
        entry.photo = photo;
      }
      entries.push({ ...entry, id, createdAt, updatedAt });
    } catch {
      // Leave a damaged record untouched. Other recipes remain available.
    }
  }
  return entries.sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveEntry(draft) {
  const entry = normalize(draft, draft?.kind);
  const { id } = draft;
  if (id !== undefined) checkId(id);
  entry.photo = await preparePhoto(draft.photo);
  const now = Date.now();
  if (id === undefined) {
    if (!globalThis.crypto?.randomUUID)
      throw Error("請使用支援安全連線的瀏覽器，以 HTTPS 或 localhost 開啟食譜庫。");
    entry.id = "local-" + crypto.randomUUID();
    entry.createdAt = entry.updatedAt = now;
    await inStore("readwrite", (store) => store.add(entry));
  } else {
    // Read and update in one transaction, so a deleted recipe stays deleted.
    const current = await inStore("readwrite", (store) => {
      const request = store.get(id);
      request.onsuccess = () => {
        if (!Number.isFinite(request.result?.createdAt)) return;
        entry.id = id;
        entry.createdAt = request.result.createdAt;
        entry.updatedAt = now;
        store.put(entry);
      };
      return request;
    });
    if (!Number.isFinite(current?.createdAt))
      throw Error("找不到原本的食譜，請重新整理後再試。");
  }
  return entry;
}

export async function deleteEntry(id) {
  checkId(id);
  await inStore("readwrite", (store) => store.delete(id));
}
