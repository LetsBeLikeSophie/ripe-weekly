// 웹 결제: 토스페이먼츠 카드 자동결제. 카드 등록 창 → /pay-confirm 으로 돌아옴 → 서버(ripe-toss)가 첫 결제·요금제 반영
// 앱(안드로이드)은 store.ts 의 구글 플레이 결제를 쓴다. 앱 안에서는 웹 결제를 보여 주지 않는다 (스토어 정책)
import { loadTossPayments } from "@tosspayments/tosspayments-sdk";
import { callToss, loggedInUser } from "./webpay";
import { t } from "./i18n";

export const PRODUCT_IDS = { basic_month: "ripe_basic_month", basic_year: "ripe_basic_year", plus_month: "ripe_plus_month", plus_year: "ripe_plus_year", pro_month: "ripe_pro_month", pro_year: "ripe_pro_year" } as const;
export function manageSubscriptionUrl() { return "/subscription"; }

// 카드 등록 창으로 넘어간다 (돌아오면 /pay-confirm 이 결제를 마무리)
export async function purchase(plan: "basic" | "plus" | "pro", period: "month" | "year"): Promise<boolean> {
  const u = await loggedInUser();
  const clientKey = process.env.EXPO_PUBLIC_TOSS_CLIENT_KEY;
  if (!clientKey) throw new Error(t("아직 웹 결제가 준비되지 않았어요"));
  const toss = await loadTossPayments(clientKey);
  await toss.payment({ customerKey: u.id }).requestBillingAuth({
    method: "CARD",
    successUrl: `${window.location.origin}/pay-confirm?plan=${plan}&period=${period}`,
    failUrl: `${window.location.origin}/paywall?plan=${plan}&fail=1`,
    ...(u.email ? { customerEmail: u.email } : {}),
  });
  return false;
}

// 웹에서는 서버에 저장된 구독으로 요금제를 다시 맞춘다
export async function restore(): Promise<boolean> {
  await loggedInUser();
  const r = await callToss({ status: true });
  if (!r?.plan) throw new Error(t("복원할 구독이 없어요"));
  return true;
}

// 웹은 원화 그대로
export async function storePrices(): Promise<Record<string, string> | null> { return null; }
