import { parseChatGPT, promptText } from "./library.js";

// Only fixed markup goes into the template. All pasted and saved text is
// assigned via value or textContent, including error messages.
const template = `
  <form autocomplete="off">
    <div class="ed-head">
      <h2 id="ed-heading" tabindex="-1" autofocus>新增食譜</h2>
      <button type="button" class="ed-close" aria-label="關閉">
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <path d="M5 5l14 14M19 5 5 19"/>
        </svg>
      </button>
    </div>
    <div class="ed-scroll">
      <fieldset class="ed-body">
        <div class="ed-modes" role="group" aria-label="新增方式">
          <button type="button" data-kind="link">存網址</button>
          <button type="button" data-kind="manual">手動輸入</button>
          <button type="button" data-kind="chatgpt">ChatGPT</button>
        </div>
        <div class="ed-import">
          <p>用自己的 ChatGPT 整理食譜。複製提示詞，貼到對話中，再附上原文或公開網址。若讀不到網址，改貼原文。本站不會自動傳送資料。</p>
          <div class="ed-row">
            <button type="button" class="ed-copy">複製提示詞</button>
            <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">開啟 ChatGPT
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M3 13 13 3M4 3h9v9"/>
              </svg>
            </a>
          </div>
          <p class="ed-status" role="status"></p>
          <details>
            <summary>查看提示詞</summary>
            <textarea name="prompt" aria-label="提示詞" rows="5" readonly></textarea>
          </details>
          <label>貼上 ChatGPT 回覆
            <textarea rows="5" name="reply" spellcheck="false" placeholder="把整段 JSON 貼在這裡，下一步可以修改"></textarea>
          </label>
          <button type="button" class="ed-resume">回到校對表單</button>
        </div>
        <fieldset class="ed-fields">
          <div class="ed-check" tabindex="-1">
            <p>請核對食材、份量與做法，確認後再儲存。</p>
            <button type="button" class="ed-repaste">重新貼上</button>
          </div>
          <label class="ed-url"><span>來源網址</span>
            <input name="url" type="url" placeholder="https://" autocapitalize="none" spellcheck="false">
          </label>
          <label>菜名 <small class="ed-title-note">必填</small>
            <input name="title" placeholder="例如，薑絲蛤蜊湯">
          </label>
          <div class="ed-recipe">
            <div class="ed-pair">
              <label>料理時間<input name="time" placeholder="15 分鐘"></label>
              <label>份量<input name="portion" placeholder="2 人份"></label>
            </div>
            <label>食材 <small>必填，每行一項</small>
              <textarea rows="3" name="ingredients" placeholder="蛤蜊 300 克&#10;薑絲 1 小把"></textarea>
            </label>
            <label>做法 <small>必填，每行一步</small>
              <textarea rows="4" name="steps" placeholder="水滾後放入薑絲。&#10;加入蛤蜊，煮至開口。"></textarea>
            </label>
          </div>
          <label>筆記
            <textarea name="notes" rows="2" placeholder="想試的變化、火候或下次要注意的事"></textarea>
          </label>
          <div class="ed-photo">
            <img hidden alt="食譜照片預覽" width="108" height="81">
            <div>
              <div class="ed-row">
                <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" hidden>
                <button type="button" class="ed-pick" aria-describedby="ed-limit">加入照片</button>
                <button type="button" class="ed-remove">移除照片</button>
              </div>
              <small id="ed-limit">JPEG、PNG 或 WebP，最多 5 MiB</small>
            </div>
          </div>
        </fieldset>
      </fieldset>
    </div>
    <div class="ed-foot">
      <p role="alert"></p>
      <small>只存在這台裝置的瀏覽器，不會同步。清除網站資料後就會消失。</small>
      <button type="submit" class="primary"></button>
    </div>
  </form>`;

const fields = [
  "title",
  "url",
  "time",
  "portion",
  "notes",
  "ingredients",
  "steps",
];
const lines = (value) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

export function openEditor({ entry, onSave }) {
  const dialog = document.createElement("dialog");
  dialog.className = "recipe-editor";
  dialog.setAttribute("aria-labelledby", "ed-heading");
  dialog.innerHTML = template;
  const find = (selector) => dialog.querySelector(selector);
  const form = find("form");
  const field = (name) => form.elements.namedItem(name);
  const submit = find("[type=submit]");
  const error = find("[role=alert]");
  const image = find("img");
  const modes = dialog.querySelectorAll("[data-kind]");
  const drafts = new Map();
  let kind = entry?.kind ?? "link";
  let photo = entry?.photo ?? null;
  let preview;
  let dirty = false;
  let reviewing = false;
  let reviewChanged = false;

  function warn(event) {
    event.preventDefault();
    event.returnValue = true;
  }
  function changed() {
    error.textContent = "";
    if (!dirty) window.addEventListener("beforeunload", warn);
    dirty = true;
    if (kind === "chatgpt" && reviewing) reviewChanged = true;
  }
  function close() {
    if (submit.disabled) return;
    if (dirty && !confirm("要放棄尚未儲存的內容嗎？")) return;
    dialog.close();
  }
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener("close", () => {
    window.removeEventListener("beforeunload", warn);
    if (preview) URL.revokeObjectURL(preview);
    dialog.remove();
  });
  find(".ed-close").onclick = close;
  form.oninput = (event) => {
    if (event.target !== field("photo")) changed();
  };

  function updatePhoto(blob) {
    if (preview) URL.revokeObjectURL(preview);
    photo = blob;
    preview = photo ? URL.createObjectURL(photo) : null;
    if (preview) image.src = preview;
    else image.removeAttribute("src");
    image.hidden = find(".ed-remove").hidden = !photo;
    find(".ed-pick").textContent = photo ? "更換照片" : "加入照片";
  }
  find(".ed-pick").onclick = () => field("photo").click();
  find(".ed-remove").onclick = () => {
    changed();
    updatePhoto(null);
    find(".ed-pick").focus();
  };
  field("photo").onchange = async () => {
    const file = field("photo").files[0];
    if (!file) return;
    field("photo").value = "";
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      error.textContent = "請選擇 5 MiB 以內的 JPEG、PNG 或 WebP 照片。";
      return;
    }
    // Keep the previous photo if the new file is unreadable.
    const probe = new Image();
    probe.src = URL.createObjectURL(file);
    busy("讀取照片中…");
    try {
      await probe.decode();
      changed();
      updatePhoto(file);
    } catch {
      error.textContent = "無法讀取這張照片，請換一張。";
    } finally {
      URL.revokeObjectURL(probe.src);
      busy("");
    }
  };

  const importing = () => !entry && kind === "chatgpt" && !reviewing;
  function busy(message) {
    submit.disabled =
      find(".ed-body").disabled =
      find(".ed-close").disabled =
        Boolean(message);
    submit.textContent =
      message || (importing() ? "檢查並帶入" : entry ? "儲存變更" : "儲存食譜");
  }
  function display() {
    const link = kind === "link";
    for (const button of modes)
      button.setAttribute("aria-pressed", button.dataset.kind === kind);
    find(".ed-import").hidden = !importing();
    find(".ed-fields").disabled = find(".ed-fields").hidden = importing();
    find(".ed-check").hidden = !reviewing;
    find(".ed-recipe").hidden = link;
    const before = link ? field("title").parentElement : find(".ed-photo");
    find(".ed-fields").insertBefore(find(".ed-url"), before);
    find(".ed-url span").textContent = link ? "食譜網址（必填）" : "來源網址";
    find(".ed-title-note").textContent = link ? "留空會使用網站名稱" : "必填";
    field("url").required = link;
    field("title").required =
      field("ingredients").required =
      field("steps").required =
        !link;
    error.textContent = "";
    find(".ed-scroll").scrollTop = 0;
    busy("");
  }
  const values = () =>
    Object.fromEntries(fields.map((key) => [key, field(key).value]));
  function fill(data) {
    for (const key of fields) {
      const value = data?.[key];
      field(key).value = Array.isArray(value)
        ? value.join("\n")
        : (value ?? "");
    }
    updatePhoto(data?.photo ?? null);
    display();
  }
  // Retain raw multiline text (including blank lines) until the user saves.
  for (const button of modes) {
    button.onclick = () => {
      if (kind === button.dataset.kind) return;
      drafts.set(kind, { ...values(), photo, reviewing });
      kind = button.dataset.kind;
      const draft = drafts.get(kind);
      reviewing = draft?.reviewing ?? false;
      fill(draft);
    };
  }

  field("prompt").value = promptText;
  find(".ed-copy").onclick = async () => {
    const status = find(".ed-status");
    try {
      await navigator.clipboard.writeText(promptText);
      status.textContent = "已複製提示詞。";
    } catch {
      find("details").open = true;
      field("prompt").focus();
      field("prompt").select();
      status.textContent = "無法自動複製，請手動複製下方提示詞。";
    }
  };
  find(".ed-repaste").onclick = () => {
    reviewing = false;
    find(".ed-resume").hidden = false;
    display();
    field("reply").focus();
  };
  find(".ed-resume").hidden = true;
  find(".ed-resume").onclick = () => {
    reviewing = true;
    display();
    find(".ed-check").focus();
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    error.textContent = "";
    try {
      if (importing()) {
        const parsed = parseChatGPT(field("reply").value);
        if (
          reviewChanged &&
          !confirm("重新帶入會取代剛才校對的文字，要繼續嗎？")
        )
          return;
        changed();
        reviewing = true;
        reviewChanged = false;
        fill({ ...parsed, photo });
        find(".ed-check").focus();
        return;
      }
      const draft = { ...values(), kind, photo };
      if (entry) draft.id = entry.id;
      draft.ingredients = lines(draft.ingredients);
      draft.steps = lines(draft.steps);
      busy("儲存中…");
      await onSave(draft);
      dialog.close();
    } catch (err) {
      busy("");
      error.textContent = err.message || "無法完成，請稍後再試。";
    }
  };

  find(".ed-modes").hidden = Boolean(entry);
  if (entry) find("h2").textContent = "編輯食譜";
  fill(entry);
  document.body.append(dialog);
  dialog.showModal();
}
