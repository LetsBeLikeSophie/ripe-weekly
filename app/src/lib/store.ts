// 스토어 결제: 구글 플레이 구독을 직접 쓴다 (RevenueCat 없음, expo-iap).
// 요금제(profiles.plan)는 앱이 바꾸지 않는다. 결제 영수증을 서버 ripe-play 가 구글에 직접 확인하고 바꾼다.
// 갱신·해지·환불은 서버가 하루 한 번 구글에 다시 물어 맞춘다.
import { Platform } from "react-native";
import { router } from "expo-router";
import {
  ErrorCode, fetchProducts, finishTransaction, getAvailablePurchases, initConnection,
  Purchase, purchaseErrorListener, purchaseUpdatedListener, requestPurchase,
} from "expo-iap";
import { supabase } from "./supabase";
import { t } from "./i18n";

export const PRODUCT_IDS = { basic_month: "ripe_basic_month", basic_year: "ripe_basic_year", plus_month: "ripe_plus_month", plus_year: "ripe_plus_year", pro_month: "ripe_pro_month", pro_year: "ripe_pro_year" } as const;
const ALL = Object.values(PRODUCT_IDS) as string[];
export function manageSubscriptionUrl() {
  return Platform.OS === "ios" ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions";
}

let connected = false;

// 구글 플레이가 알려 주는 그 나라 돈 가격 ("₩3,500", "$2.99" …). 못 받으면 null → 화면은 원화로 보인다
export async function storePrices(): Promise<Record<string, string> | null> {
  if (Platform.OS !== "android") return null;
  try {
    if (!connected) { await initConnection(); connected = true; }
    const list = ((await fetchProducts({ skus: ALL, type: "subs" })) ?? []) as any[];
    const out: Record<string, string> = {};
    for (const p of list) if (p?.id && p?.displayPrice) out[p.id] = p.displayPrice;
    return Object.keys(out).length ? out : null;
  } catch { return null; }
}
// 게스트로 사면 폰을 바꾸거나 앱을 지우면 구독을 잃는다: 계정 로그인 뒤에만 결제
async function ready() {
  if (Platform.OS !== "android") throw new Error(t("결제는 안드로이드 앱에서 할 수 있어요"));
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id;
  if (!uid || data.user?.is_anonymous) { router.push("/login"); throw new Error(t("구독하려면 먼저 로그인해 주세요")); }
  if (!connected) { await initConnection(); connected = true; }
  return uid;
}

// 서버가 구글에 확인하고 요금제를 바꾼다. 확인되면 그때 결제를 마무리(승인)한다
async function verify(p: Purchase): Promise<string | null> {
  const token = p.purchaseToken;
  if (!token || !ALL.includes(p.productId)) return null;
  const { data, error } = await supabase.functions.invoke("ripe-play", { body: { purchase_token: token, product_id: p.productId } });
  if (error) throw new Error(t("결제를 확인하지 못했어요. 잠시 뒤 구매 복원을 눌러 주세요"));
  await finishTransaction({ purchase: p, isConsumable: false }).catch(() => {});
  return data?.plan ?? null;
}

export async function purchase(plan: "basic" | "plus" | "pro", period: "month" | "year"): Promise<boolean> {
  const uid = await ready();
  const id = PRODUCT_IDS[`${plan}_${period}`];
  const [product] = ((await fetchProducts({ skus: [id], type: "subs" })) ?? []) as any[];
  const offer = product?.subscriptionOffers?.find((o: any) => o.offerTokenAndroid);
  if (!offer) throw new Error(t("상품 정보를 불러오지 못했어요"));
  // 이미 구독 중이면 새로 하나 더 사지 않고 바꾼다: 올리면 차액만(남은 기간 계산), 내리면 다음 결제일부터
  const RANK: Record<string, number> = { basic: 1, plus: 2, pro: 3 };
  const old = (await getAvailablePurchases().catch(() => [] as Purchase[])).find((p) => ALL.includes(p.productId) && p.productId !== id);
  let change: any = {};
  if (old?.purchaseToken) {
    const [oldPlan, oldPeriod] = old.productId.replace("ripe_", "").split("_");
    const mode = RANK[plan] < RANK[oldPlan] ? "deferred" : RANK[plan] > RANK[oldPlan] && oldPeriod === period ? "charge-prorated-price" : "with-time-proration";
    change = { purchaseToken: old.purchaseToken, subscriptionProductReplacementParams: { oldProductId: old.productId, replacementMode: mode } };
  }

  return new Promise<boolean>((resolve, reject) => {
    const done = (fn: () => void) => { okSub.remove(); errSub.remove(); fn(); };
    const okSub = purchaseUpdatedListener(async (p) => {
      if (p.productId !== id) return;
      try { const got = await verify(p); done(() => resolve(!!got)); }
      catch (e) { done(() => reject(e)); }
    });
    const errSub = purchaseErrorListener((e) => {
      done(() => (e.code === ErrorCode.UserCancelled ? resolve(false) : reject(new Error(e.message || t("결제하지 못했어요")))));
    });
    requestPurchase({
      type: "subs",
      // 영수증에 내 계정 id 를 넣어 두면 서버가 다른 계정의 영수증을 막을 수 있다
      request: { google: { skus: [id], subscriptionOffers: [{ sku: id, offerToken: offer.offerTokenAndroid }], obfuscatedAccountId: uid, ...change } },
    }).catch((e: any) => done(() => reject(e)));
  });
}

// 이 폰의 구글 계정으로 산 구독을 다시 확인해서 요금제를 되살린다
export async function restore(): Promise<boolean> {
  await ready();
  const list = (await getAvailablePurchases()).filter((p) => ALL.includes(p.productId));
  if (!list.length) throw new Error(t("복원할 구독이 없어요"));
  let plan: string | null = null;
  for (const p of list) plan = (await verify(p)) ?? plan;
  if (!plan) throw new Error(t("복원할 구독이 없어요"));
  return true;
}
