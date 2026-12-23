import { deleteEntry, listEntries, saveEntry } from "./library.js";
import { openEditor } from "./editor.js";
import { en, tr } from "./locale.js";

const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const main = $("#main");
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (a) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        a
      ],
  );
const symbol = {
  add: '<path d="M12 5v14M5 12h14"/>',
  link: '<path d="M10 14l4-4m-6 1-2 2a4 4 0 0 0 6 6l2-2m2-4 2-2a4 4 0 0 0-6-6l-2 2"/>',
  out: '<path d="M14 4h6v6M20 4 9 15M10 5H4v15h15v-6"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  bookmark: '<path d="M5 5q0-2 2-2h10q2 0 2 2v16l-7-4-7 4Z"/>',
  plate: '<path d="M2 17h20M4 15a8 8 0 0 1 16 0M12 4v3M6 20h12"/>',
  play: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/>',
  clear: '<path d="m6 6 12 12M18 6 6 18"/>',
  page: '<path d="M12 6v14m0-14c-4-2-7-2-10-1v14c3-1 6-1 10 1 4-2 7-2 10-1V5c-3-1-6-1-10 1Z"/>',
  chef: '<path d="M6 18v-5a5 5 0 1 1 1-10 6 6 0 0 1 10 0 5 5 0 1 1 1 10v5H6ZM6 21h12M12 11v4"/>',
  list: '<path d="m3 6 2 2 3-4m-5 9 2 2 3-4m-5 9 2 2 3-4M12 6h9m-9 7h9m-9 7h9"/>',
};
function icon(k, n = 20) {
  return (
    '<svg aria-hidden="true" width="' +
    n +
    '" height="' +
    n +
    '" viewBox="0 0 24 24" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.7" fill="none">' +
    symbol[k] +
    "</svg>"
  );
}

// Keep browser state separate from other sites hosted on the same origin.
const storeKey = "everyday-table:v1:";
function get(key) {
  try {
    const data = JSON.parse(localStorage.getItem(storeKey + key));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
function put(key, values) {
  try {
    localStorage.setItem(storeKey + key, JSON.stringify(values));
    return true;
  } catch {
    return false;
  }
}
const saved = new Set(get("saved"));
let recipes = [],
  libraryUnavailable = false,
  mineOnly = false,
  q = "",
  mode = "all",
  inDish = false,
  timer;

function toast(msg) {
  const notice = $("#notice");
  notice.textContent = msg;
  notice.classList.add("show");
  clearTimeout(timer);
  timer = setTimeout(() => notice.classList.remove("show"), 2200);
}

// Menu text is escaped at output. Asset paths are local, single-file names
// relative to each recipe directory, even on a project hosted in a subfolder.
function media(id, filename) {
  if (
    typeof filename !== "string" ||
    !/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.(?:avif|webp|png|jpe?g|gif|svg|mp4|m4v|webm|mov)$/i.test(
      filename,
    )
  )
    return "";
  return "media/" + id + "/" + filename;
}
function prepareMenu(data) {
  if (!Array.isArray(data) || !data.length) throw Error("Empty menu");
  const ids = new Set();
  return data.map((r) => {
    if (
      typeof r.id !== "string" ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(r.id) ||
      ids.has(r.id)
    )
      throw Error("Invalid recipe ID");
    ids.add(r.id);
    const cover = media(r.id, r.cover?.split("/").pop());
    if (!cover || r.cover !== cover) throw Error("Invalid cover location");
    const fields = [
      r.title,
      ...(r.aliases ?? []),
      ...r.tags,
      ...r.tools,
      r.source.name,
      ...r.groups.flatMap((g) => g.items.map(([name]) => name)),
    ];
    return {
      ...r,
      cover,
      video: media(r.id, r.video),
      search: fields.map(normalize),
    };
  });
}
const variants = {
  烧: "燒",
  广: "廣",
  锅: "鍋",
  猪: "豬",
  气: "氣",
  饭: "飯",
  盐: "鹽",
  葱: "蔥",
  鸡: "雞",
  虾: "蝦",
  酱: "醬",
  台: "臺",
  面: "麵",
  汤: "湯",
  浓: "濃",
};
function normalize(text) {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[烧广锅猪气饭盐葱鸡虾酱台面汤浓]/g, (c) => variants[c])
    .replace(/[\s\p{P}]+/gu, "");
}

// Keep the editable record separate from display-only menu fields.
function personalRecipe(entry) {
  const { id, title, kind, url, notes, time, portion, ingredients, steps } =
    entry;
  if (!/^local-[a-z0-9-]+$/.test(id))
    throw Error(tr("無效的食譜編號", "Invalid recipe ID"));
  const tags = [
    tr("我新增的", "My recipes"),
    kind === "link"
      ? tr("網址", "Link")
      : kind === "manual"
        ? tr("手動輸入", "Manual entry")
        : tr("ChatGPT 整理", "From ChatGPT"),
  ];
  return {
    id,
    title,
    entry,
    tags,
    time,
    portion,
    intro: notes,
    tools: [],
    groups: ingredients.length
      ? [{ name: tr("食材", ""), items: ingredients.map((line) => [line]) }]
      : [],
    steps: steps.map((instruction) => ({ instruction })),
    search: [
      title,
      ...tags,
      notes,
      url,
      time,
      portion,
      ...ingredients,
      ...steps,
    ].map(normalize),
  };
}

// Only visible photos need object URLs. Release them when their view is replaced.
const photos = new Map();
function releasePhotos() {
  for (const url of photos.values()) URL.revokeObjectURL(url);
  photos.clear();
}
function placeholder(r) {
  const link = r.entry.kind === "link";
  return `<div class="cover placeholder${link ? " link" : ""}" aria-hidden="true">
    ${icon(link ? "link" : "chef", 62)}
  </div>`;
}
main.addEventListener(
  "error",
  (event) => {
    const id = event.target.dataset?.photo;
    const recipe = id && recipes.find((r) => r.id === id);
    if (!recipe?.entry || !photos.has(id)) return;
    URL.revokeObjectURL(photos.get(id));
    photos.delete(id);
    event.target.outerHTML = placeholder(recipe);
  },
  true,
);

function action(r, expanded = false) {
  const marked = saved.has(r.id);
  const label = marked
    ? tr("移除收藏：", "Remove from favorites: ")
    : tr("加入收藏：", "Add to favorites: ");
  const text = marked ? tr("已收藏", "Favorited") : tr("收藏", "Favorite");
  return `<button class="mark${expanded ? " wide" : ""}" data-save="${r.id}"
    aria-label="${label}${esc(r.title)}" aria-pressed="${marked}">
    ${icon("bookmark", 22)}${expanded ? `<span>${text}</span>` : ""}
 </button>`;
}

function meta(r) {
  if (!r.time && !r.portion) return "";
  return `<div class="meta">
   ${r.time ? `<span>${icon("time")}${esc(r.time)}</span>` : ""}
   ${r.portion ? `<span>${icon("plate")}${esc(r.portion)}</span>` : ""}
 </div>`;
}

function photo(r) {
  if (r.entry) {
    if (!(r.entry.photo instanceof Blob))
      return `<figure>${placeholder(r)}</figure>`;
    const url = URL.createObjectURL(r.entry.photo);
    photos.set(r.id, url);
    return `<figure><img class="cover" data-photo="${r.id}" src="${esc(url)}" alt="${esc(r.title)}" width="1260" height="840" loading="lazy" decoding="async"></figure>`;
  }
  return `<figure>
   <img alt="${esc(r.imageAlt ?? r.title)}" class="cover" src="${r.cover}" width="1260" height="840">
   ${r.imageLabel ? `<figcaption>${esc(r.imageLabel)}</figcaption>` : ""}
 </figure>`;
}

function card(r) {
  const href = "#/r/" + r.id;
  const linkOnly = r.entry?.kind === "link";
  return `<article class="card">
   <div class="visual">
     <a href="${href}" tabindex="-1" aria-hidden="true">${photo(r)}</a>
     ${action(r)}
   </div>
   <section class="story">
     <div class="tagline">${esc(r.tags.join(tr("　／　", " · ")))}</div>
     <h2><a href="${href}">${esc(r.title)}</a></h2>
     ${r.intro ? `<p${r.entry ? ' class="note-preview"' : ""}>${esc(r.intro)}</p>` : ""}
     ${meta(r)}
     <div class="actions">
       <a class="primary" href="${href}">${icon("page")}${linkOnly ? tr("查看詳情", "View details") : tr("查看食譜", "View recipe")}</a>
       ${linkOnly ? personalLink(r) : ""}
       ${r.video ? `<a class="simple" href="${href}/video">${icon("play")}${tr("看影片", "Watch video")} ${esc(r.source.duration)}</a>` : ""}
     </div>
   </section>
 </article>`;
}

function emptyState(searching) {
  if (mineOnly && !searching) {
    const inBook = mode === "saved";
    const title = inBook
      ? tr(
          "收藏裡還沒有自己新增的食譜",
          "None of your recipes are in Favorites yet",
        )
      : tr("還沒新增食譜", "You haven’t added any recipes yet");
    const hint = inBook
      ? tr(
          "新增的食譜會自動加入收藏。取消收藏後，仍能在食譜庫找到它。",
          "New recipes go straight to Favorites. If you remove one from Favorites, you can still find it under Recipes.",
        )
      : tr(
          "點「新增食譜」，存下網址或寫下自己的做法。",
          "Choose “Add recipe” to save a link or write down your own recipe.",
        );
    return `<section class="empty">
     ${icon("page", 35)}
     <h2>${title}</h2>
     <p>${hint}</p>
     ${inBook ? `<a class="primary" href="#/">${tr("回到食譜庫", "Back to recipes")}</a>` : ""}
    </section>`;
  }
  const hint = searching
    ? tr(
        "換個菜名、食材或料理方式試試。",
        "Try another dish, ingredient, or cooking method.",
      )
    : tr(
        "點食譜右上方的書籤，就能在這個瀏覽器找到它。",
        "Tap the bookmark on a recipe to save it in this browser.",
      );
  return `<section class="empty">
   ${icon(searching ? "search" : "bookmark", 35)}
   <h2>${searching ? tr("沒找到這道菜", "No recipes found") : tr("還沒有收藏", "No favorites yet")}</h2>
   <p>${hint}</p>
   ${searching ? `<button data-reset class="primary">${tr("清除搜尋", "Clear search")}</button>` : `<a class="primary" href="#/">${tr("去看食譜", "Browse recipes")}</a>`}
 </section>`;
}

function results() {
  releasePhotos();
  const words = q.trim().split(/\s+/).map(normalize).filter(Boolean);
  const visible = recipes.filter(
    (r) =>
      (mode !== "saved" || saved.has(r.id)) &&
      (!mineOnly || r.entry) &&
      words.every((word) => r.search.some((field) => field.includes(word))),
  );
  const caption = q.trim()
    ? tr("搜尋結果", "Search results")
    : mineOnly
      ? tr("個人食譜", "My recipes")
      : mode === "saved"
        ? tr("我的收藏", "Favorites")
        : tr("全部食譜", "All recipes");
  $("#mine").setAttribute("aria-pressed", String(mineOnly));
  $("#caption").textContent = `${caption} · ${visible.length}${tr(" 道", "")}`;
  $("#grid").classList.toggle("single", visible.length === 1);
  $("#grid").innerHTML = visible.length
    ? visible.map(card).join("")
    : emptyState(Boolean(q.trim()));
  $("#reset").hidden = !q;
  $$("#picks button").forEach((b) =>
    b.setAttribute("aria-pressed", String(q === b.dataset.q)),
  );
}

function list() {
  const savedOnly = mode === "saved";
  const available = savedOnly
    ? recipes.filter((r) => saved.has(r.id))
    : recipes;
  const tags = [
    ...new Set(available.filter((r) => !r.entry).flatMap((r) => r.tags)),
  ].slice(0, 4);
  document.title = savedOnly
    ? tr("我的收藏｜家常食譜", "Favorites | Everyday Table")
    : tr("日日有味｜家常食譜", "Everyday Table | Home Cooking");
  const searchLabel = tr(
    "搜尋菜名、食材或料理方式",
    "Search by dish, ingredient, or method",
  );
  const warning = tr(
    "無法讀取個人食譜。請確認瀏覽器允許儲存網站資料，再重新載入。仍可閱讀內建食譜。",
    "We couldn’t load your recipes. Allow site data in this browser and reload. You can still browse the built-in recipes.",
  );
  main.innerHTML = `<section class="finder">
   <h1>${savedOnly ? tr("我的收藏", "Favorites") : tr("今天想煮什麼？", "What’s cooking today?")}</h1>
   <div class="searchset">
     <form id="look" role="search">
       <label for="query">${icon("search", 23)}<span class="sr">${searchLabel}</span></label>
       <input id="query" type="search" enterkeyhint="search" placeholder="${tr(searchLabel, "Search dishes or ingredients")}" value="${esc(q)}" autocomplete="off">
       <button type="button" aria-label="${tr("清除搜尋", "Clear search")}" id="reset" data-reset>${icon("clear")}</button>
     </form>
     <div id="picks">
       ${tags.length ? `<span>${tr("試試", "Try")}</span>` : ""}
       ${tags.map((t) => `<button data-q="${esc(t)}">${esc(t)}</button>`).join("")}
     </div>
   </div>
 </section>
 ${libraryUnavailable ? `<p class="storage-warning" role="alert">${warning}</p>` : ""}
 <div class="collection">
   <div class="filters">
     <h2 id="caption" aria-live="polite"></h2>
     <button id="mine" aria-pressed="false">${tr("我新增的", "My recipes")}</button>
   </div>
   <button class="primary" data-add aria-haspopup="dialog">${icon("add")}${tr("新增食譜", "Add recipe")}</button>
 </div>
 ${savedOnly ? `<p class="storage-note">${tr("收藏只存在這個瀏覽器", "Favorites are saved only in this browser.")}</p>` : ""}
 <section aria-labelledby="caption" id="grid"></section>`;
  $("#query").addEventListener("input", (e) => {
    q = e.target.value;
    results();
  });
  $("#look").addEventListener("submit", (e) => {
    e.preventDefault();
    $("#query").blur();
    results();
  });
  results();
}

function checkUpdate(r, persist = true) {
  const checked = $$(".ing input:checked").map((n) => n.value);
  $("#count").textContent = checked.length + " / " + $$(".ing input").length;
  $("#zero").disabled = !checked.length;
  if (persist && !put("ingredients:" + r.id, checked))
    toast(
      tr(
        "瀏覽器無法儲存勾選進度",
        "This browser couldn’t save your checklist.",
      ),
    );
}

function ingredients(r) {
  const picked = new Set(get("ingredients:" + r.id));
  return `<section class="section" id="ingredients" tabindex="-1">
   <div class="sectionTop">
     <h2>${tr("備料清單", "Ingredients")}</h2><span id="count" aria-live="polite"></span><button id="zero">${tr("重設", "Reset")}</button>
   </div>
   ${r.groups
     .map(
       (group, i) => `<div class="ingredients">
     ${group.name ? `<h3>${esc(group.name)}</h3>` : ""}
     ${group.items
       .map(([name, qty, note], j) => {
         const key = `${i}.${j}`;
         return `<label class="ing">
         <input type="checkbox" value="${key}" ${picked.has(key) ? "checked" : ""}>
         <span>${esc(name)}${note ? `<small>${esc(note)}</small>` : ""}</span>
         <b>${esc(qty)}</b>
       </label>`;
       })
       .join("")}
   </div>`,
     )
     .join("")}
   ${r.tools.length ? `<h3>${tr("工具", "Equipment")}</h3><p>${esc(r.tools.join(tr("、", ", ")))}</p>` : ""}
 </section>`;
}

function film(r) {
  if (!r.video) return "";
  const poster = media(r.id, r.finish) || r.cover;
  return `<section id="film" class="section" tabindex="-1">
   <h2>${tr("料理影片", "Recipe video")} <small>${esc(r.source.duration)}</small></h2>
   <video class="movie" controls playsinline preload="metadata" poster="${poster}" src="${r.video}" aria-label="${esc(r.title)}${tr("料理影片", " video")}">${tr("這個瀏覽器不支援影片。", "Your browser doesn’t support video.")}</video>
   <p id="movieError" role="alert" hidden>${tr("影片暫時無法播放，請稍後再試。", "The video is unavailable. Please try again later.")}</p>
 </section>`;
}

function step(r, s, index) {
  if (r.entry)
    return `<li class="stepTitle"><span class="num">${index + 1}</span><p>${esc(s.instruction)}</p></li>`;
  const image = media(r.id, s.image);
  const seek = r.video && /^\d{1,4}:[0-5]\d$/.test(s.at);
  return `<li>
   <div class="stepTitle"><span class="num">${index + 1}</span><h3>${esc(s.title)}</h3></div>
   ${image ? `<img class="stepImage" src="${image}" loading="lazy" alt="${tr("", "Demonstration: ")}${esc(s.title)}${tr("示範", "")}">` : ""}
   <p>${esc(s.instruction)}</p>
   ${
     s.phases?.length
       ? `<div class="heat">
     ${s.phases.map(([label, value, note]) => `<div><span>${esc(label)}</span><b>${esc(value)}</b><span>${esc(note)}</span></div>`).join("")}
   </div>`
       : ""
   }
   ${s.cue ? `<div class="cue">${esc(s.cue)}</div>` : ""}
   ${seek ? `<button class="stamp" data-seek="${esc(s.at)}">${icon("play", 18)}${tr("從", "Watch this step at")} ${esc(s.at)}${tr(" 看這一步", "")}</button>` : ""}
 </li>`;
}

function safeURL(value, allowHttp = false) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      (url.protocol === "https:" || (allowHttp && url.protocol === "http:")) &&
      !url.username &&
      !url.password
    )
      return url;
  } catch {
    /* Invalid links should never become clickable. */
  }
  return null;
}

function personalLink(r, showHost = false) {
  const url = safeURL(r.entry.url, true);
  if (!url) return "";
  return `<a class="simple" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">
    ${icon("out", 18)}<span>${tr("開啟原文", "Open original")}${showHost ? " · " + esc(url.host) : ""}</span>
  </a>`;
}

function sourceLink(source) {
  const url = safeURL(source.url);
  return url
    ? `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${esc(source.platform || tr("原作", "Original recipe"))}</a>`
    : "";
}

function credits(r) {
  const image = media(r.id, r.card);
  const parts = [
    esc(r.source.name),
    sourceLink(r.source),
    esc(r.source.duration),
  ].filter(Boolean);
  return `<section class="source section" id="source" tabindex="-1">
   <h2>${tr("食譜來源", "Recipe source")}</h2>
   <p>${parts.join(tr("　·　", " · "))}</p>
   ${r.notes.map((note) => `<p>${esc(note)}</p>`).join("")}
   ${image ? `<details><summary>${tr("查看食譜卡", "View recipe card")}</summary><img class="formula" loading="lazy" src="${image}" alt="${esc(r.title)}${tr("食譜卡", " recipe card")}"></details>` : ""}
 </section>`;
}

function jump(key) {
  const target = document.getElementById(key);
  target?.scrollIntoView({ block: "start" });
  target?.focus({ preventScroll: true });
}

function detail(r, video) {
  document.title = r.title + tr("｜日日有味", " | Everyday Table");
  const hasIngredients = r.groups.length > 0;
  const hasSteps = r.steps.length > 0;
  const count = r.steps.length;
  const method = [
    esc(r.active),
    hasSteps && count + tr(" 個步驟", count === 1 ? " step" : " steps"),
  ].filter(Boolean);
  const savedOnly = mode === "saved";
  const back = savedOnly
    ? tr("回到我的收藏", "Back to favorites")
    : tr("回到食譜庫", "Back to recipes");
  main.innerHTML = `<div class="subbar">
   <a href="${savedOnly ? "#/saved" : "#/"}">${icon("page", 18)}${back}</a>
   ${action(r, true)}
 </div>
 <article class="detail${r.entry ? " personal" : ""}">
   <div class="dish">
     ${photo(r)}
     <div class="lead">
       <div class="tagline">${esc(r.tags.join(tr("　／　", " · ")))}</div>
       <h1>${esc(r.title)}</h1>
       ${r.intro ? `<p>${esc(r.intro)}</p>` : ""}
       ${meta(r)}
       ${method.length ? `<p class="method">${method.join(tr("　·　", " · "))}</p>` : ""}
       ${
         r.entry
           ? `${personalLink(r, true)}
         <div class="actions">
           <button data-edit="${r.id}" class="primary" aria-haspopup="dialog">${tr("編輯食譜", "Edit recipe")}</button>
           <button data-delete="${r.id}" class="simple">${tr("刪除食譜", "Delete recipe")}</button>
         </div>`
           : ""
       }
     </div>
   </div>
   ${
     hasIngredients || hasSteps
       ? `<nav class="jump" aria-label="${tr("食譜段落", "Recipe sections")}">
     ${hasIngredients ? `<button data-jump="ingredients">${icon("list", 18)}${tr("備料", "Ingredients")}</button>` : ""}
     ${hasSteps ? `<button data-jump="steps">${icon("chef", 19)}${tr("做法", "Steps")}</button>` : ""}
     ${r.video ? `<button data-jump="film">${icon("play")}${tr("影片", "Video")}</button>` : ""}
     ${r.entry ? "" : `<button data-jump="source">${tr("來源", "Source")}</button>`}
   </nav>
   <div class="columns">
     ${hasIngredients ? `<aside>${ingredients(r)}${film(r)}</aside>` : ""}
     ${
       hasSteps
         ? `<section class="section" id="steps" tabindex="-1">
       <h2>${tr("料理步驟", "Steps")}</h2>
       <ol>${r.steps.map((s, i) => step(r, s, i)).join("")}</ol>
       ${r.tip ? `<div class="tip"><h3>${tr("下廚提醒", "Cooking tip")}</h3><p>${esc(r.tip)}</p></div>` : ""}
     </section>`
         : ""
     }
   </div>`
       : ""
   }
   ${r.entry ? "" : credits(r)}
 </article>`;
  if (!hasIngredients) return;
  checkUpdate(r, false);
  $("#ingredients").addEventListener("change", () => checkUpdate(r));
  $("#zero").onclick = () => {
    $$(".ing input").forEach((x) => (x.checked = false));
    checkUpdate(r);
  };
  $("video")?.addEventListener(
    "error",
    () => ($("#movieError").hidden = false),
  );
  if (video && r.video) requestAnimationFrame(() => jump("film"));
}

function render() {
  releasePhotos();
  const [page, id, section] = location.hash.slice(2).split("/");
  const selected = page === "r" ? recipes.find((r) => r.id === id) : null;
  if (!selected) {
    const nextMode = page === "saved" ? "saved" : "all";
    if (mode !== nextMode) {
      q = "";
      mineOnly = false;
    }
    mode = nextMode;
  }
  inDish = Boolean(selected);
  $("#home").setAttribute("aria-current", mode === "saved" ? "false" : "page");
  $("#book").setAttribute("aria-current", mode === "saved" ? "page" : "false");
  window.scrollTo(0, 0);
  if (selected) detail(selected, section === "video");
  else list();
}

function clearChecks(id) {
  try {
    localStorage.removeItem(storeKey + "ingredients:" + id);
    return true;
  } catch {
    return false;
  }
}

function edit(entry = null) {
  openEditor({
    entry,
    async onSave(draft) {
      const record = await saveEntry(draft);
      const recipe = personalRecipe(record);
      let message;
      if (entry) {
        recipes = recipes.map((r) => (r.id === record.id ? recipe : r));
        const changed =
          JSON.stringify(entry.ingredients) !==
          JSON.stringify(record.ingredients);
        message = !changed
          ? tr("已更新食譜", "Recipe updated.")
          : clearChecks(record.id)
            ? tr(
                "已更新食譜並重設備料勾選",
                "Recipe updated and checklist reset.",
              )
            : tr(
                "已更新食譜，但無法清除勾選進度",
                "Recipe updated. Couldn’t reset the checklist.",
              );
      } else {
        recipes.unshift(recipe);
        q = "";
        saved.add(record.id);
        message = put("saved", [...saved])
          ? tr("已新增食譜並加入收藏", "Recipe saved and added to Favorites.")
          : tr(
              "已新增食譜，收藏僅保留到重新載入",
              "Recipe saved. It will stay in Favorites only until you reload.",
            );
      }
      if (libraryUnavailable) await loadLibrary();
      const hash = "#/r/" + record.id;
      if (location.hash === hash) render();
      else location.hash = hash;
      toast(message);
    },
  });
}

async function removeRecipe(entry, button) {
  if (
    !window.confirm(
      en
        ? `Delete “${entry.title}”? This permanently removes the recipe, its photo, and its checklist.`
        : `確定刪除「${entry.title}」？食譜、照片和勾選進度都會移除，刪除後無法復原。`,
    )
  )
    return;
  button.disabled = true;
  try {
    await deleteEntry(entry.id);
  } catch (error) {
    button.disabled = false;
    toast(
      error.message ||
        tr(
          "無法刪除食譜，請再試一次",
          "Couldn’t delete the recipe. Please try again.",
        ),
    );
    return;
  }
  recipes = recipes.filter((r) => r.id !== entry.id);
  const checksCleared = clearChecks(entry.id);
  const savedCleared = !saved.delete(entry.id) || put("saved", [...saved]);
  if (location.hash.split("/")[2] === entry.id) {
    location.replace(mode === "saved" ? "#/saved" : "#/");
  } else {
    render();
  }
  toast(
    checksCleared && savedCleared
      ? tr("已刪除食譜", "Recipe deleted.")
      : tr(
          "已刪除食譜，但部分收藏或勾選紀錄無法清除",
          "Recipe deleted. Some favorites or checklist data couldn’t be cleared.",
        ),
  );
}

function toggleSaved(btn, id) {
  const recipe = recipes.find((r) => r.id === id);
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  const ok = put("saved", [...saved]);
  toast(
    !ok
      ? tr(
          "收藏變更僅保留到重新載入",
          "Changes to Favorites will be lost when you reload.",
        )
      : saved.has(id)
        ? tr("已加入這個瀏覽器的收藏", "Added to Favorites in this browser.")
        : tr("已移除收藏", "Removed from Favorites."),
  );
  if (!inDish && mode === "saved") {
    list();
    const target = $("#grid button") || $("#grid a") || $("#query");
    target.focus({
      preventScroll: true,
    });
  } else {
    btn.outerHTML = action(recipe, inDish);
    main.querySelector(`[data-save="${id}"]`)?.focus({ preventScroll: true });
  }
}

main.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const d = btn.dataset;
  if ("add" in d) edit();
  if (d.edit || d.delete) {
    const entry = recipes.find((r) => r.id === (d.edit || d.delete))?.entry;
    if (!entry) return;
    if (d.edit) edit(entry);
    else removeRecipe(entry, btn);
  }
  if (btn.id === "mine") {
    mineOnly = !mineOnly;
    results();
  }
  if ("q" in d || "reset" in d) {
    q = d.q && d.q !== q ? d.q : "";
    $("#query").value = q;
    results();
    if (!q) $("#query").focus();
  }
  if (d.jump) jump(d.jump);
  if (d.seek) {
    const video = $("video");
    jump("film");
    const [min, sec] = d.seek.split(":").map(Number);
    video.currentTime = min * 60 + sec;
    video
      .play()
      .catch(() => toast(tr("請點影片的播放鍵", "Tap Play on the video.")));
  }
  if (d.save) toggleSaved(btn, d.save);
});

$(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  jump("main");
});

async function loadLibrary() {
  try {
    const entries = await listEntries();
    recipes = [
      ...entries.map(personalRecipe),
      ...recipes.filter((r) => !r.entry),
    ];
    libraryUnavailable = false;
  } catch {
    libraryUnavailable = true;
  }
}

async function loadMenu(english) {
  const response = await fetch(english ? "menu.en.json" : "menu.json", {
    cache: "no-store",
  });
  if (!response.ok) throw Error("Menu unavailable");
  return prepareMenu(await response.json());
}

// The other menu adds search terms only. A slow or missing translation must
// never hold up the current page, change its content, or touch private recipes.
async function addSearchTerms() {
  let other;
  try {
    other = await loadMenu(!en);
  } catch {
    return;
  }
  const byId = new Map(other.map((r) => [r.id, r.search]));
  for (const r of recipes) {
    if (!r.entry && byId.has(r.id)) r.search.push(...byId.get(r.id));
  }
  if (!inDish && q.trim()) results();
}

async function start() {
  try {
    recipes = await loadMenu(en);
    await loadLibrary();
    render();
    void addSearchTerms();
    window.addEventListener("hashchange", () => {
      render();
      main.focus({ preventScroll: true });
    });
  } catch {
    main.innerHTML = `<section class="empty">
     <h1>${tr("暫時打不開食譜", "Couldn’t load recipes")}</h1>
     <p>${tr("請確認網路連線後再試一次。", "Check your connection and try again.")}</p>
     <button id="retry" class="primary">${tr("重新載入", "Reload")}</button>
  </section>`;
    $("#retry").onclick = () => location.reload();
  }
}
start();
