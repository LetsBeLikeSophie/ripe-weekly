// 웹 결제 서버(ripe-toss) 호출: 카드 등록 마무리·내 웹 구독 보기·해지·해지 취소. 앱(네이티브)은 webpay.native.ts
import { router } from "expo-router";
import { supabase } from "./supabase";
import { t } from "./i18n";

export type WebSub = { plan: "basic" | "plus" | "pro"; period: "month" | "year"; amount: number; status: "active" | "canceled" | "ended"; current_period_end: string; card_label: string | null };

export async function callToss(body: object) {
  const { data, error } = await supabase.functions.invoke("ripe-toss", { body });
  if (error) {
    const msg = await (error as any).context?.json?.().then((j: any) => j?.error).catch(() => null);
    throw new Error(msg ? t(msg) : t("결제 서버에 연결하지 못했어요"));
  }
  return data;
}

export async function loggedInUser() {
  const { data } = await supabase.auth.getUser();
  const u = data.user;
  if (!u || u.is_anonymous) { router.push("/login"); throw new Error(t("구독하려면 먼저 로그인해 주세요")); }
  return u;
}

export async function confirmCard(authKey: string, customerKey: string, plan: string, period: string): Promise<{ plan: string; sub: WebSub }> {
  return callToss({ authKey, customerKey, plan, period });
}
export async function getWebSub(): Promise<WebSub | null> { await loggedInUser(); return (await callToss({ status: true }))?.sub ?? null; }
export async function cancelWebSub(): Promise<WebSub> { return (await callToss({ cancel: true })).sub; }
export async function resumeWebSub(): Promise<WebSub> { return (await callToss({ resume: true })).sub; }
