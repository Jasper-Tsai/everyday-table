// A shared link always opens in its requested language, including in a fresh browser.
const preference = "everyday-table:v1:lang";

export function resolveLanguage(search, readPreference) {
  const lang = new URLSearchParams(search).get("lang");
  if (lang === "en" || lang === "zh") return lang;
  try {
    return readPreference() === "en" ? "en" : "zh";
  } catch {
    return "zh";
  }
}

export const en = resolveLanguage(globalThis.location?.search, () =>
  globalThis.window?.localStorage?.getItem(preference)
) === "en";

export const tr = (zh, english) => en ? english : zh;

export function switchLanguage() {
  const next = en ? "zh" : "en";
  const url = new URL(location.href);
  url.searchParams.set("lang", next);
  try {
    localStorage.setItem(preference, next);
  } catch {
    // The URL still works when browser storage is unavailable.
  }
  location.assign(url.href);
}
