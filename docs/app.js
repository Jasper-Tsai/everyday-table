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

function action(r, expanded = false) {
  const marked = saved.has(r.id);
  return `<button class="mark${expanded ? " wide" : ""}" data-save="${r.id}"
    aria-label="${marked ? "移除收藏" : "加入收藏"}：${esc(r.title)}" aria-pressed="${marked}">
    ${icon("bookmark", 22)}${expanded ? `<span>${marked ? "已收藏" : "收藏"}</span>` : ""}
 </button>`;
}

function meta(r) {
  return `<div class="meta">
   <span>${icon("time")}${esc(r.time)}</span>
   <span>${icon("plate")}${esc(r.portion)}</span>
 </div>`;
}

function photo(r) {
  return `<figure>
   <img alt="${esc(r.imageAlt ?? r.title)}" class="cover" src="${r.cover}" width="1260" height="840">
   ${r.imageLabel ? `<figcaption>${esc(r.imageLabel)}</figcaption>` : ""}
 </figure>`;
}

function card(r) {
  const href = "#/r/" + r.id;
  return `<article class="card">
   <div class="visual">
     <a href="${href}" tabindex="-1" aria-hidden="true">${photo(r)}</a>
     ${action(r)}
   </div>
   <section class="story">
     <div class="tagline">${esc(r.tags.join("　／　"))}</div>
     <h2><a href="${href}">${esc(r.title)}</a></h2>
     <p>${esc(r.intro)}</p>
     ${meta(r)}
     <div class="actions">
       <a class="primary" href="${href}">${icon("page")}查看食譜</a>
       ${r.video ? `<a class="simple" href="${href}/video">${icon("play")}看影片 ${esc(r.source.duration)}</a>` : ""}
     </div>
   </section>
 </article>`;
}

function emptyState(searching) {
  return `<section class="empty">
   ${icon(searching ? "search" : "bookmark", 35)}
   <h2>${searching ? "沒找到這道菜" : "還沒有收藏"}</h2>
   <p>${searching ? "換個菜名、食材或料理方式試試。" : "點食譜右上方的書籤，就能在這個瀏覽器找到它。"}</p>
   ${searching ? '<button data-reset class="primary">清除搜尋</button>' : '<a class="primary" href="#/">去看食譜</a>'}
 </section>`;
}

function results() {
  const words = q.trim().split(/\s+/).map(normalize).filter(Boolean);
  const visible = recipes.filter(
    (r) =>
      (mode !== "saved" || saved.has(r.id)) &&
      words.every((word) => r.search.some((field) => field.includes(word))),
  );
  const caption = q.trim()
    ? "搜尋結果"
    : mode === "saved"
      ? "我的收藏"
      : "全部食譜";
  $("#caption").textContent = `${caption} · ${visible.length} 道`;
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
  const tags = [...new Set(available.flatMap((r) => r.tags))].slice(0, 4);
  document.title = (savedOnly ? "我的收藏" : "日日有味") + "｜家常食譜";
  main.innerHTML = `<section class="finder">
   <h1>${savedOnly ? "我的收藏" : "今天想煮什麼？"}</h1>
   <div class="searchset">
     <form id="look" role="search">
       <label for="query">${icon("search", 23)}<span class="sr">搜尋菜名、食材或料理方式</span></label>
       <input id="query" type="search" enterkeyhint="search" placeholder="搜尋菜名、食材或料理方式" value="${esc(q)}" autocomplete="off">
       <button type="button" aria-label="清除搜尋" id="reset" data-reset>${icon("clear")}</button>
     </form>
     <div id="picks">
       ${tags.length ? "<span>試試</span>" : ""}
       ${tags.map((t) => `<button data-q="${esc(t)}">${esc(t)}</button>`).join("")}
     </div>
   </div>
 </section>
 <div class="collection">
   <h2 id="caption" aria-live="polite"></h2>
   ${savedOnly ? "<small>收藏只存在這個瀏覽器</small>" : ""}
 </div>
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
    toast("瀏覽器無法儲存勾選進度");
}

function ingredients(r) {
  const picked = new Set(get("ingredients:" + r.id));
  return `<section class="section" id="ingredients" tabindex="-1">
   <div class="sectionTop">
     <h2>備料清單</h2><span id="count" aria-live="polite"></span><button id="zero">重設</button>
   </div>
   ${r.groups
     .map(
       (group, i) => `<div class="ingredients">
     <h3>${esc(group.name)}</h3>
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
   ${r.tools.length ? `<h3>工具</h3><p>${esc(r.tools.join("、"))}</p>` : ""}
 </section>`;
}

function film(r) {
  if (!r.video) return "";
  const poster = media(r.id, r.finish) || r.cover;
  return `<section id="film" class="section" tabindex="-1">
   <h2>料理影片 <small>${esc(r.source.duration)}</small></h2>
   <video class="movie" controls playsinline preload="metadata" poster="${poster}" src="${r.video}" aria-label="${esc(r.title)}料理影片">這個瀏覽器不支援影片。</video>
   <p id="movieError" role="alert" hidden>影片暫時無法播放，請稍後再試。</p>
 </section>`;
}

function step(r, s, index) {
  const image = media(r.id, s.image);
  const seek = r.video && /^\d{1,4}:[0-5]\d$/.test(s.at);
  return `<li>
   <div class="stepTitle"><span class="num">${index + 1}</span><h3>${esc(s.title)}</h3></div>
   ${image ? `<img class="stepImage" src="${image}" loading="lazy" alt="${esc(s.title)}示範">` : ""}
   <p>${esc(s.instruction)}</p>
   ${
     s.phases?.length
       ? `<div class="heat">
     ${s.phases.map(([label, value, note]) => `<div><span>${esc(label)}</span><b>${esc(value)}</b><span>${esc(note)}</span></div>`).join("")}
   </div>`
       : ""
   }
   ${s.cue ? `<div class="cue">${esc(s.cue)}</div>` : ""}
   ${seek ? `<button class="stamp" data-seek="${esc(s.at)}">${icon("play", 18)}從 ${esc(s.at)} 看這一步</button>` : ""}
 </li>`;
}

function sourceLink(source) {
  if (!source.url) return "";
  try {
    const url = new URL(source.url);
    if (url.protocol === "https:" && !url.username && !url.password)
      return `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${esc(source.platform || "原作")}</a>`;
  } catch {
    /* A missing or invalid optional link does not hide the credit. */
  }
  return "";
}

function credits(r) {
  const image = media(r.id, r.card);
  const parts = [
    esc(r.source.name),
    sourceLink(r.source),
    esc(r.source.duration),
  ].filter(Boolean);
  return `<section class="source section" id="source" tabindex="-1">
   <h2>食譜來源</h2>
   <p>${parts.join("　·　")}</p>
   ${r.notes.map((note) => `<p>${esc(note)}</p>`).join("")}
   ${image ? `<details><summary>查看食譜卡</summary><img class="formula" loading="lazy" src="${image}" alt="${esc(r.title)}食譜卡"></details>` : ""}
 </section>`;
}

function jump(key) {
  const target = document.getElementById(key);
  target?.scrollIntoView({ block: "start" });
  target?.focus({ preventScroll: true });
}

function detail(r, video) {
  document.title = r.title + "｜日日有味";
  const method = [esc(r.active), r.steps.length + " 個步驟"].filter(Boolean);
  const savedOnly = mode === "saved";
  main.innerHTML = `<div class="subbar">
   <a href="${savedOnly ? "#/saved" : "#/"}">${icon("page", 18)}${savedOnly ? "回到我的收藏" : "回到食譜庫"}</a>
   ${action(r, true)}
 </div>
 <article class="detail">
   <div class="dish">
     ${photo(r)}
     <div class="lead">
       <div class="tagline">${esc(r.tags.join("　／　"))}</div>
       <h1>${esc(r.title)}</h1>
       <p>${esc(r.intro)}</p>
       ${meta(r)}
       <p class="method">${method.join("　·　")}</p>
     </div>
   </div>
   <nav class="jump" aria-label="食譜段落">
     <button data-jump="ingredients">${icon("list", 18)}備料</button>
     <button data-jump="steps">${icon("chef", 19)}做法</button>
     ${r.video ? `<button data-jump="film">${icon("play")}影片</button>` : ""}
     <button data-jump="source">來源</button>
   </nav>
   <div class="columns">
     <aside>${ingredients(r)}${film(r)}</aside>
     <section class="section" id="steps" tabindex="-1">
       <h2>料理步驟</h2>
       <ol>${r.steps.map((s, i) => step(r, s, i)).join("")}</ol>
       ${r.tip ? `<div class="tip"><h3>下廚提醒</h3><p>${esc(r.tip)}</p></div>` : ""}
     </section>
   </div>
   ${credits(r)}
 </article>`;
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
  const [page, id, section] = location.hash.slice(2).split("/");
  const selected = page === "r" ? recipes.find((r) => r.id === id) : null;
  if (!selected) {
    const nextMode = page === "saved" ? "saved" : "all";
    if (mode !== nextMode) q = "";
    mode = nextMode;
  }
  inDish = Boolean(selected);
  $("#home").setAttribute("aria-current", mode === "saved" ? "false" : "page");
  $("#book").setAttribute("aria-current", mode === "saved" ? "page" : "false");
  window.scrollTo(0, 0);
  if (selected) detail(selected, section === "video");
  else list();
}

function toggleSaved(btn, id) {
  const recipe = recipes.find((r) => r.id === id);
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  const ok = put("saved", [...saved]);
  toast(
    !ok
      ? "收藏變更僅保留到重新載入"
      : saved.has(id)
        ? "已加入這個瀏覽器的收藏"
        : "已移除收藏",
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
    video.play().catch(() => toast("請點影片的播放鍵"));
  }
  if (d.save) toggleSaved(btn, d.save);
});

$(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  jump("main");
});

async function start() {
  try {
    const response = await fetch("menu.json", { cache: "no-store" });
    if (!response.ok) throw Error("Menu unavailable");
    recipes = prepareMenu(await response.json());
    render();
    window.addEventListener("hashchange", () => {
      render();
      main.focus({ preventScroll: true });
    });
  } catch {
    main.innerHTML = `<section class="empty">
     <h1>暫時打不開食譜</h1>
     <p>請確認網路連線後再試一次。</p>
     <button id="retry" class="primary">重新載入</button>
  </section>`;
    $("#retry").onclick = () => location.reload();
  }
}
start();
