// 화면 글자 다국어. 한국어 원문을 그대로 열쇠로 쓴다: t("새 리포트") → 영어면 "New report"
//  - 변수는 {이름}: t("이번 달 {n}번 남았어요", { n: 3 })
//  - 사전: 영·일은 lib/i18n/<언어>/*.ts (화면 묶음별), 나머지는 lib/i18n/<언어>/strings.json (영어 사전을 보고 옮긴 것). 없는 말은 한국어 그대로 보인다 → scripts/i18n-check.mjs 로 빠진 것 찾기
//  - 언어: 프로필 언어(언어 화면에서 고름) > 저장해 둔 값 > 폰 언어. 지원 안 하는 언어는 영어
//  - 서버가 보내는 한국어 오류도 t(res.error) 로 옮긴다 (사전 server.ts)
import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import en from "./i18n/en";
import ja from "./i18n/ja";
import zh from "./i18n/zh/strings.json";
import es from "./i18n/es/strings.json";
import fr from "./i18n/fr/strings.json";
import de from "./i18n/de/strings.json";
import pt from "./i18n/pt/strings.json";
import it from "./i18n/it/strings.json";
import vi from "./i18n/vi/strings.json";
import th from "./i18n/th/strings.json";
import id from "./i18n/id/strings.json";

// 서버 리포트 언어(_shared LANG_NAMES)와 같은 12개
export const UI_LANGS = ["ko", "en", "ja", "zh", "es", "fr", "de", "pt", "it", "vi", "th", "id"] as const;
export type UiLang = (typeof UI_LANGS)[number];
const DICT: Record<string, Record<string, string>> = { en, ja, zh, es, fr, de, pt, it, vi, th, id };
const KEY = "ripe.ui_lang";

function norm(l?: string | null): UiLang {
  const s = (l ?? "").slice(0, 2).toLowerCase();
  return (UI_LANGS as readonly string[]).includes(s) ? (s as UiLang) : "en";
}
function device(): UiLang {
  try { return norm(Intl.DateTimeFormat().resolvedOptions().locale || "ko"); } catch { return "ko"; }
}

let lang: UiLang = device();
const subs = new Set<() => void>();

export function getLang() { return lang; }
// 언어 이름 (그 나라 말 그대로)
export const LANG_NATIVE: Record<string, string> = { ko: "한국어", en: "English", ja: "日本語", zh: "简体中文", es: "Español", fr: "Français", de: "Deutsch", pt: "Português", it: "Italiano", vi: "Tiếng Việt", th: "ไทย", id: "Bahasa Indonesia" };
export function setLang(l?: string | null) {
  const n = norm(l);
  if (n === lang) return;
  lang = n;
  AsyncStorage.setItem(KEY, n).catch(() => {});
  subs.forEach((f) => f());
}
// 앱 시작 때 한 번: 전에 고른 언어
export async function loadLang() {
  const s = await AsyncStorage.getItem(KEY).catch(() => null);
  if (s) setLang(s);
}
export function useLang() {
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, getLang, getLang);
}

export function t(ko: string, vars?: Record<string, string | number | null | undefined>) {
  let s = lang === "ko" ? ko : (DICT[lang]?.[ko] ?? ko);
  if (vars) for (const k in vars) s = s.split(`{${k}}`).join(String(vars[k] ?? ""));
  return s;
}
// 날짜·숫자용 로캘
const LOCALE: Record<string, string> = { ko: "ko-KR", en: "en-US", ja: "ja-JP", zh: "zh-CN", es: "es-ES", fr: "fr-FR", de: "de-DE", pt: "pt-BR", it: "it-IT", vi: "vi-VN", th: "th-TH", id: "id-ID" };
export function locale() { return LOCALE[lang] ?? "en-US"; }
