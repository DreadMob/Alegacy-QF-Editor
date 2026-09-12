export type Lang = "ru" | "en";


import { core } from "./i18n/core";
import { quest } from "./i18n/quest";
import { content } from "./i18n/content";
import { systems } from "./i18n/systems";
import { misc } from "./i18n/misc";

const translations: Record<string, Record<Lang, string>> = {
  ...core,
  ...quest,
  ...content,
  ...systems,
  ...misc,
};

let currentLang: Lang = (localStorage.getItem("alegacy-lang") as Lang) || "ru";

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang) {
  currentLang = lang;
  localStorage.setItem("alegacy-lang", lang);
}

export function t(key: string, lang?: Lang, params?: Record<string, string | number | undefined> | (string | number | undefined)[]): string {
  const entry = translations[key];
  const useLang = lang ?? currentLang;
  let s = entry ? (entry[useLang] || entry["en"] || key) : key;
  if (params) {
    if (Array.isArray(params)) {
      params.forEach((v, i) => { s = s.replaceAll(`{${i}}`, String(v)); });
    } else {
      for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, String(v));
    }
  }
  return s;
}
