import { reactive } from "vue";
import { pt } from "./i18n-pt";
import { en } from "./i18n-en";
import { es } from "./i18n-es";

export type Locale = "pt-BR" | "en" | "es";
const dicts: Record<Locale, Record<string, string>> = {
  "pt-BR": pt,
  en,
  es,
};
const stored = localStorage.getItem("habora-locale");
export const localeState = reactive<{ locale: Locale }>({
  locale: stored === "en" || stored === "es" ? stored : "pt-BR",
});
export function setLocale(locale: Locale): void {
  localeState.locale = locale;
  localStorage.setItem("habora-locale", locale);
  document.documentElement.lang = locale;
}
export function t(key: string): string {
  return dicts[localeState.locale][key] ?? pt[key] ?? key;
}
export const LOCALES: { value: Locale; label: string }[] = [
  { value: "pt-BR", label: "Português" },
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
];
