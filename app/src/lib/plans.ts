// 요금제 한곳에 (11-27 개편). 서버 규칙과 같게: ripe.week_limit (DB), ripe-ask LIMIT
//  - week: 한 주에 받는 리포트 수. 켜 둔 리포트들의 받는 요일 수를 다 더한 값 (3개×주1번, 1개×주3번 등 자유)
//  - 체험은 플러스와 같게 (7일)
import { getLang, locale, t } from "./i18n";

export type PaidPlan = "basic" | "plus" | "pro";
export type Plan = "trial" | PaidPlan | "expired";

export const PLANS: Record<PaidPlan, { name: string; month: number; year: number; week: number; ask: number }> = {
  basic: { name: "베이직", month: 3500, year: 35000, week: 1, ask: 10 },
  plus: { name: "플러스", month: 5500, year: 55000, week: 3, ask: 30 },
  pro: { name: "프로", month: 12000, year: 120000, week: 7, ask: 100 },
};
export const PAID: PaidPlan[] = ["basic", "plus", "pro"];

export function weekLimit(plan?: string | null) {
  if (plan === "pro") return 7;
  if (plan === "plus" || plan === "trial" || !plan) return 3;
  return 1;
}
// 원화 가격 글자: 한국어 "3,500원", 다른 언어 "₩3,500"
export const won = (n: number) => getLang() === "ko" ? `${n.toLocaleString("ko-KR")}원` : new Intl.NumberFormat(locale(), { style: "currency", currency: "KRW" }).format(n);
// 요금제 이름 (화면 언어로)
export const planName = (p: PaidPlan) => t(PLANS[p].name);
// 다음 단계 요금제 (상한에 닿았을 때 권할 것)
export function nextPlan(plan?: string | null): PaidPlan | null {
  return plan === "pro" ? null : plan === "plus" || plan === "trial" ? "pro" : "plus";
}
// "켜 둔 리포트들의 받는 요일 수 합"
export function cronDays(cron: string) {
  const d = cron.trim().split(/\s+/)[4] ?? "";
  return d === "*" ? 7 : d.split(",").filter(Boolean).length;
}
