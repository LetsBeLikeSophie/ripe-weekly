// 날짜·요일·시각 표시 (화면 언어에 맞춘다: lib/i18n)
import { getLang, locale, t } from "./i18n";

const DAYS_BY: Record<string, string[]> = {
  ko: ["일", "월", "화", "수", "목", "금", "토"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  ja: ["日", "月", "火", "水", "木", "金", "土"],
};
// 요일 이름 (0=일). 언어가 바뀌어도 맞게 나오도록 읽을 때마다 고른다
export const DAYS = new Proxy([] as string[], { get: (_, k) => (DAYS_BY[getLang()] ?? DAYS_BY.en)[k as any] }) as string[];

export function md(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  return getLang() === "en" ? `${d.getMonth() + 1}/${d.getDate()}` : `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, "0")}`;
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
  if (h < 12) return t("아침 {h}시", { h: h === 0 ? 12 : h });
  if (h < 18) return t("오후 {h}시", { h: h === 12 ? 12 : h - 12 });
  return t("저녁 {h}시", { h: h - 12 });
}
// "매주 화 · 아침 8시"
export function scheduleLabel(cron: string) {
  const c = parseCron(cron);
  const sep = getLang() === "en" ? ", " : "·";
  const d = c.days.length === 7 ? t("매일") : t("매주 {days}", { days: c.days.map((x) => DAYS[x]).join(sep) });
  return `${d} · ${hourLabel(c.hour)}`;
}
