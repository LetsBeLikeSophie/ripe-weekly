// 스토어 결제: RevenueCat(react-native-purchases)으로 구글 플레이·앱스토어 구독을 산다.
// 요금제(profiles.plan)는 앱이 바꾸지 않는다. RevenueCat 웹훅 → ripe-revenuecat 함수가 서버에서 바꾼다.
import { Platform } from "react-native";
import { router } from "expo-router";
import Purchases, { PRODUCT_CATEGORY, PURCHASES_ERROR_CODE } from "react-native-purchases";
import { supabase } from "./supabase";
import { getProfile } from "./api";

export const PRODUCT_IDS = { basic_month: "ripe_basic_month", basic_year: "ripe_basic_year", plus_month: "ripe_plus_month", plus_year: "ripe_plus_year" } as const;
export function manageSubscriptionUrl() {
  return Platform.OS === "ios" ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions";
}

const API_KEY = Platform.select({
  android: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY,
  ios: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY,
});

let configuredFor: string | null = null;

// RevenueCat 사용자 = Supabase 사용자 id (웹훅이 이 id로 프로필을 찾는다)
async function ready() {
  if (Platform.OS === "web") throw new Error("결제는 앱에서만 할 수 있어요");
  if (!API_KEY) throw new Error("아직 스토어 결제가 연결되지 않았어요");
  const { data } = await supabase.auth.getUser();
  const uid = data.user?.id;
  // 게스트로 사면 폰을 바꾸거나 앱을 지우면 구독을 잃는다: 계정 로그인 뒤에만 결제
  if (!uid || data.user?.is_anonymous) { router.push("/login"); throw new Error("구독하려면 먼저 로그인해 주세요"); }
  if (configuredFor === null) {
    Purchases.configure({ apiKey: API_KEY, appUserID: uid });
  } else if (configuredFor !== uid) {
    await Purchases.logIn(uid);
  }
  configuredFor = uid;
}

// 웹훅이 요금제를 바꿀 때까지 잠깐 기다린다 (보통 몇 초)
async function waitForPlan(ok: (plan: string | undefined) => boolean, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (ok((await getProfile())?.plan)) return true;
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

export async function purchase(plan: "basic" | "plus", period: "month" | "year"): Promise<boolean> {
  await ready();
  const id = PRODUCT_IDS[`${plan}_${period}`];
  const products = await Purchases.getProducts([id], PRODUCT_CATEGORY.SUBSCRIPTION);
  // 구글 플레이는 "상품id:기본요금제id" 로 온다
  const product = products.find((p) => p.identifier === id || p.identifier.startsWith(`${id}:`));
  if (!product) throw new Error("상품 정보를 불러오지 못했어요");
  try {
    await Purchases.purchaseStoreProduct(product);
  } catch (e: any) {
    if (e?.userCancelled || e?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return false;
    throw e;
  }
  await waitForPlan((p) => p === plan);
  return true;
}

export async function restore(): Promise<boolean> {
  await ready();
  const info = await Purchases.restorePurchases();
  if (Object.keys(info.entitlements.active).length === 0 && info.activeSubscriptions.length === 0) {
    throw new Error("복원할 구독이 없어요");
  }
  return waitForPlan((p) => p === "basic" || p === "plus");
}
