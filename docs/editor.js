import { en, tr } from "./locale.js";
import { parseChatGPT, promptText } from "./library.js";

// Only fixed markup goes into the template. All pasted and saved text is
// assigned via value or textContent, including error messages.
const template = `
  <form autocomplete="off">
    <div class="ed-head">
      <h2 id="ed-heading" tabindex="-1" autofocus>${tr("新增食譜", "Add recipe")}</h2>
      <button type="button" class="ed-close" aria-label="${tr("關閉", "Close")}">
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
          <path d="M5 5l14 14M19 5 5 19"/>
        </svg>
      </button>
    </div>
    <div class="ed-scroll">
      <fieldset class="ed-body">
        <div class="ed-modes" role="group" aria-label="${tr("新增方式", "How to add a recipe")}">
          <button type="button" data-kind="link">${tr("存網址", "Save link")}</button>
          <button type="button" data-kind="manual">${tr("手動輸入", "Enter manually")}</button>
          <button type="button" data-kind="chatgpt">ChatGPT</button>
        </div>
        <div class="ed-import">
          <p>${tr("用自己的 ChatGPT 整理食譜。複製提示詞，貼到對話中，再附上原文或公開網址。若讀不到網址，改貼原文。本站不會自動傳送資料。", "Copy the prompt into your own ChatGPT conversation, then add the recipe text or a public link. If ChatGPT can’t open the link, paste the recipe text. This site won’t send anything automatically.")}</p>
          <div class="ed-row">
            <button type="button" class="ed-copy">${tr("複製提示詞", "Copy prompt")}</button>
            <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">${tr("開啟 ChatGPT", "Open ChatGPT")}
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
                <path d="M3 13 13 3M4 3h9v9"/>
              </svg>
            </a>
          </div>
          <p class="ed-status" role="status"></p>
          <details>
            <summary>${tr("查看提示詞", "View prompt")}</summary>
            <textarea name="prompt" aria-label="${tr("提示詞", "Prompt")}" rows="5" readonly></textarea>
          </details>
          <label>${tr("貼上 ChatGPT 回覆", "Paste the ChatGPT response")}
            <textarea rows="5" name="reply" spellcheck="false" placeholder="${tr("把整段 JSON 貼在這裡，下一步可以修改", "Paste the full JSON here. You can edit the recipe in the next step.")}"></textarea>
          </label>
          <button type="button" class="ed-resume">${tr("回到校對表單", "Back to review")}</button>
        </div>
        <fieldset class="ed-fields">
          <div class="ed-check" tabindex="-1">
            <p>${tr("請核對食材、份量與做法，確認後再儲存。", "Check the ingredients, quantities and steps before saving.")}</p>
            <button type="button" class="ed-repaste">${tr("重新貼上", "Paste a new response")}</button>
          </div>
          <label class="ed-url"><span>${tr("來源網址", "Source URL")}</span>
            <input name="url" type="url" placeholder="https://" autocapitalize="none" spellcheck="false">
          </label>
          <label>${tr("菜名", "Recipe title")} <small class="ed-title-note">${tr("必填", "Required")}</small>
            <input name="title" placeholder="${tr("例如，薑絲蛤蜊湯", "Clam soup with ginger")}">
          </label>
          <div class="ed-recipe">
            <div class="ed-pair">
              <label>${tr("料理時間", "Cooking time")}<input name="time" placeholder="${tr("15 分鐘", "15 minutes")}"></label>
              <label>${tr("份量", "Servings")}<input name="portion" placeholder="${tr("2 人份", "Serves 2")}"></label>
            </div>
            <label>${tr("食材", "Ingredients")} <small>${tr("必填，每行一項", "Required, one per line")}</small>
              <textarea rows="3" name="ingredients" placeholder="${tr("蛤蜊 300 克&#10;薑絲 1 小把", "300 g clams&#10;1 small handful of sliced ginger")}"></textarea>
            </label>
            <label>${tr("做法", "Steps")} <small>${tr("必填，每行一步", "Required, one step per line")}</small>
              <textarea rows="4" name="steps" placeholder="${tr("水滾後放入薑絲。&#10;加入蛤蜊，煮至開口。", "Add the ginger to boiling water.&#10;Add the clams and cook until they open.")}"></textarea>
            </label>
          </div>
          <label>${tr("筆記", "Notes")}
            <textarea name="notes" rows="2" placeholder="${tr("想試的變化、火候或下次要注意的事", "Variations to try, cooking tips or reminders for next time")}"></textarea>
          </label>
          <div class="ed-photo">
            <img hidden alt="${tr("食譜照片預覽", "Recipe photo preview")}" width="108" height="81">
            <div>
              <div class="ed-row">
                <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" hidden>
                <button type="button" class="ed-pick" aria-describedby="ed-limit">${tr("加入照片", "Add photo")}</button>
                <button type="button" class="ed-remove">${tr("移除照片", "Remove photo")}</button>
              </div>
              <small id="ed-limit">${tr("JPEG、PNG 或 WebP，最多 5 MiB", "JPEG, PNG or WebP, up to 5 MiB")}</small>
            </div>
          </div>
        </fieldset>
      </fieldset>
    </div>
    <div class="ed-foot">
      <p role="alert"></p>
      <small>${tr("只存在這台裝置的瀏覽器，不會同步。清除網站資料後就會消失。", "Saved only in this browser. Recipes won’t sync across devices. Clearing site data deletes them.")}</small>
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
    if (
      dirty &&
      !confirm(tr("要放棄尚未儲存的內容嗎？", "Discard unsaved changes?"))
    )
      return;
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
  // Keep validation in English even if the browser uses a different language.
  if (en) {
    form.addEventListener(
      "invalid",
      ({ target }) => {
        target.setCustomValidity(
          target.validity.typeMismatch
            ? "Enter a full URL starting with http:// or https://."
            : "Please fill in this field.",
        );
      },
      true,
    );
  }
  form.oninput = (event) => {
    if (en) event.target.setCustomValidity("");
    if (event.target !== field("photo")) changed();
  };

  function updatePhoto(blob) {
    if (preview) URL.revokeObjectURL(preview);
    photo = blob;
    preview = photo ? URL.createObjectURL(photo) : null;
    if (preview) image.src = preview;
    else image.removeAttribute("src");
    image.hidden = find(".ed-remove").hidden = !photo;
    find(".ed-pick").textContent = photo
      ? tr("更換照片", "Change photo")
      : tr("加入照片", "Add photo");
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
      error.textContent = tr(
        "請選擇 5 MiB 以內的 JPEG、PNG 或 WebP 照片。",
        "Choose a JPEG, PNG or WebP photo no larger than 5 MiB.",
      );
      return;
    }
    // Keep the previous photo if the new file is unreadable.
    const probe = new Image();
    probe.src = URL.createObjectURL(file);
    busy(tr("讀取照片中…", "Loading photo…"));
    try {
      await probe.decode();
      changed();
      updatePhoto(file);
    } catch {
      error.textContent = tr(
        "無法讀取這張照片，請換一張。",
        "Couldn’t open this photo. Try a different one.",
      );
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
      message ||
      (importing()
        ? tr("檢查並帶入", "Review recipe")
        : entry
          ? tr("儲存變更", "Save changes")
          : tr("儲存食譜", "Save recipe"));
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
    find(".ed-url span").textContent = link
      ? tr("食譜網址（必填）", "Recipe URL (required)")
      : tr("來源網址", "Source URL");
    find(".ed-title-note").textContent = link
      ? tr("留空會使用網站名稱", "Leave blank to use the website name")
      : tr("必填", "Required");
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
      if (en) field(key).setCustomValidity("");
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
      status.textContent = tr("已複製提示詞。", "Prompt copied.");
    } catch {
      find("details").open = true;
      field("prompt").focus();
      field("prompt").select();
      status.textContent = tr(
        "無法自動複製，請手動複製下方提示詞。",
        "Couldn’t copy automatically. Copy the prompt below.",
      );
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
          !confirm(
            tr(
              "重新帶入會取代剛才校對的文字，要繼續嗎？",
              "Replace your edits with the new response?",
            ),
          )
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
      busy(tr("儲存中…", "Saving…"));
      await onSave(draft);
      dialog.close();
    } catch (err) {
      busy("");
      error.textContent =
        err.message ||
        tr("無法完成，請稍後再試。", "Something went wrong. Please try again.");
    }
  };

  find(".ed-modes").hidden = Boolean(entry);
  if (entry) find("h2").textContent = tr("編輯食譜", "Edit recipe");
  fill(entry);
  document.body.append(dialog);
  dialog.showModal();
}
