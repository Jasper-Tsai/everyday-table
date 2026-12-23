import { en, switchLanguage } from "./locale.js";

if (en) {
  document.documentElement.lang = "en";
  document.title = "Everyday Table | Home Cooking";
  document.querySelector('meta[name="description"]').content =
    "Find Taiwanese home recipes by ingredient, save your favorites and check off ingredients as you cook.";
  document.querySelector('link[rel="manifest"]').href = "manifest.en.webmanifest";
  document.querySelector(".identity").title = "Everyday Table home";
  document.querySelector(".bar nav").setAttribute("aria-label", "Main navigation");
  for (const element of document.querySelectorAll("[data-en]")) {
    element.textContent = element.dataset.en;
  }
}
const language = document.querySelector("#language");
language.lang = en ? "zh-Hant-TW" : "en";
document.querySelector(".identity small").lang = language.lang;
language.addEventListener("click", switchLanguage);
language.hidden = false;
