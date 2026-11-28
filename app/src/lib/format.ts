// 날짜·요일·시각 표시 (화면 언어에 맞춘다: lib/i18n)
import { getLang, locale, t } from "./i18n";

const DAYS_BY: Record<string, string[]> = {
  ko: ["일", "월", "화", "수", "목", "금", "토"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  ja: ["日", "月", "火", "水", "木", "金", "土"],
};
// 그 밖의 언어는 Intl 로 짧은 요일 이름 (2026-11-01 이 일요일)
const intlDays = (l: string) => { try { return [0, 1, 2, 3, 4, 5, 6].map((i) => new Date(2026, 10, 1 + i).toLocaleDateString(l, { weekday: "short" })); } catch { return DAYS_BY.en; } };
const cache: Record<string, string[]> = {};
const daysFor = (l: string) => DAYS_BY[l] ?? (cache[l] ??= intlDays(locale()));
// 요일 이름 (0=일). 언어가 바뀌어도 맞게 나오도록 읽을 때마다 고른다
export const DAYS = new Proxy([] as string[], { get: (_, k) => daysFor(getLang())[k as any] }) as string[];

export function md(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return getLang() !== "ko" && getLang() !== "ja" && getLang() !== "zh" ? d.toLocaleDateString(locale(), { month: "numeric", day: "numeric" }) : `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, "0")}`;
}
export function monthDay(iso?: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(locale(), { month: "long", day: "numeric" });
}

// "0 8 * * 2" → { days: [2], hour: 8, minute: 0 }
export function parseCron(cron: string) {
  const [mi, h, , , dow] = cron.trim().split(/\s+/);
  return { minute: +mi, hour: +h, days: dow === "*" ? [0, 1, 2, 3, 4, 5, 6] : dow.split(",").map(Number) };
}
export function makeCron(days: number[], hour: number, minute = 0) {
  return `${minute} ${hour} * * ${[...days].sort().join(",") || "2"}`;
}
export function hourLabel(h: number) {
  const l = getLang();
  if (l === "en") return h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`;
  if (l !== "ko" && l !== "ja") { try { return new Date(2026, 10, 1, h).toLocaleTimeString(locale(), { hour: "numeric" }); } catch { /* 아래 */ } }
  if (h < 12) return t("아침 {h}시", { h: h === 0 ? 12 : h });
  if (h < 18) return t("오후 {h}시", { h: h === 12 ? 12 : h - 12 });
  return t("저녁 {h}시", { h: h - 12 });
}
// 요일을 이을 때: 한·중·일은 "·", 나머지는 ", "
export const daySep = () => (["ko", "ja", "zh"].includes(getLang()) ? "·" : ", ");
// "매주 화 · 아침 8시"
export function scheduleLabel(cron: string) {
  const c = parseCron(cron);
  const sep = daySep();
  const d = c.days.length === 7 ? t("매일") : t("매주 {days}", { days: c.days.map((x) => DAYS[x]).join(sep) });
  return `${d} · ${hourLabel(c.hour)}`;
}
