// B13 요금제: 월간/연간, 베이직·플러스(추천)·프로, 자동 결제 안내, 약관·구매 복원
import { useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { B, Button, ChoiceCard, NavBar, Segmented, T, Title } from "../components/ui";
import { color, font, radius, space } from "../theme/tokens";
import { purchase, restore, storePrices } from "../lib/store";
import { PaidPlan, PAID, PLANS, planName, won } from "../lib/plans";
import { t } from "../lib/i18n";

function FooterLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={{ minHeight: 32, paddingHorizontal: 6, justifyContent: "center" }}>
      <T v="microBold" c={color.text3} style={{ textDecorationLine: "underline" }}>{label}</T>
    </Pressable>
  );
}

export default function Paywall() {
  const inset = useSafeAreaInsets();
  const params = useLocalSearchParams<{ plan?: string; fail?: string }>();
  const [plan, setPlan] = useState<PaidPlan>(PAID.includes(params.plan as PaidPlan) ? (params.plan as PaidPlan) : "plus");
  const [Y, setY] = useState(false);
  const [local, setLocal] = useState<Record<string, string> | null>(null); // 스토어의 그 나라 돈 가격
  useEffect(() => { storePrices().then(setLocal).catch(() => {}); }, []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(params.fail ? t("카드 등록을 마치지 못했어요") : "");
  const FEATS: Record<PaidPlan, string> = { basic: t("한 주에 리포트 1번"), plus: t("한 주에 리포트 3번 · 나눠 받기"), pro: t("한 주에 리포트 7번 · 매일 받기도") };
  const list = PAID.map((id) => ({
    id, name: planName(id), price: local?.[`ripe_${id}_${Y ? "year" : "month"}`] ?? won(Y ? PLANS[id].year : PLANS[id].month), unit: " " + (Y ? t("/년") : t("/월")), best: id === "plus",
    feats: [FEATS[id], t("물어보기 월 {n}번", { n: PLANS[id].ask })],
  }));
  const cur = list.find((p) => p.id === plan)!;
  // 웹 결제(토스)는 키가 있을 때만. 없으면 앱에서 구독하라고 안내
  const canPay = Platform.OS !== "web" || !!process.env.EXPO_PUBLIC_TOSS_CLIENT_KEY;
  const renew = Y ? t("매년 {price}이", { price: cur.price }) : t("매월 {price}이", { price: cur.price });
  const buy = async () => {
    setBusy(true); setErr("");
    try { const ok = await purchase(plan, Y ? "year" : "month"); if (ok) router.replace({ pathname: "/pay-success", params: { plan, period: Y ? "year" : "month" } }); }
    catch (e: any) { setErr(e?.message ?? t("결제하지 못했어요")); }
    setBusy(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: inset.top }}>
      <NavBar icon="close" label={t("닫기")} right={
        <Segmented size="sm" role="radio" label={t("결제 주기")} value={Y} onChange={setY} style={{ marginRight: 6 }}
          options={[{ value: false, label: t("월간") }, { value: true, label: t("연간 · 2달 무료") }]} />
      } />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.screenX, paddingTop: 8, paddingBottom: 16, gap: 10 }}>
        <Title color={color.ink} style={{ fontSize: 32, lineHeight: 37, marginBottom: 4 }}>{t("체험 끝나면\n이걸로 계속 받아요")}</Title>
        <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
          {list.map((p) => {
            const on = plan === p.id;
            return (
              <ChoiceCard key={p.id} on={on} onPress={() => setPlan(p.id)} style={{ gap: 8, paddingHorizontal: 18, paddingVertical: 16, borderRadius: radius.cardLg }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ fontFamily: font.title, fontSize: 22, lineHeight: 28, color: on ? color.white : color.ink }}>{p.name}</Text>
                    {p.best ? <View style={{ borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: on ? color.white : color.blueSoft }}><Text style={{ fontFamily: font.bodyBold, fontSize: 11, color: color.blue }}>{t("추천")}</Text></View> : null}
                  </View>
                  <Text style={{ color: on ? color.white : color.ink }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 20 }}>{p.price}</Text>
                    <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, opacity: 0.8 }}>{p.unit}</Text>
                  </Text>
                </View>
                <View style={{ gap: 3 }}>
                  {p.feats.map((f) => <T key={f} v="small" c={on ? color.white : color.ink}>· {f}</T>)}
                </View>
              </ChoiceCard>
            );
          })}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.screenX, paddingTop: 10, paddingBottom: inset.bottom + 22, gap: 6 }}>
        {err ? <T v="caption" c={color.red} style={{ textAlign: "center" }}>{err}</T> : null}
        {canPay ? (
          <View style={{ flexDirection: "row" }}><Button label={t("{plan} 시작하기", { plan: cur.name })} loading={busy} onPress={buy} /></View>
        ) : (
          <T v="small" c={color.text3} style={{ textAlign: "center" }}>{t("구독은 Ripe Weekly 앱에서 할 수 있어요. 같은 계정으로 로그인하면 웹에서도 그대로 받아요.")}</T>
        )}
        <T v="micro" c={color.text3} style={{ textAlign: "center", lineHeight: 19 }}><B c={color.ink}>{renew}</B>{t(" 자동 결제돼요.")}{"\n"}{Platform.OS === "web" && canPay ? t("다음 결제일 전까지 프로필 → 요금제에서 언제든 해지할 수 있어요.") : t("다음 결제일 24시간 전까지 스토어 구독 관리에서 언제든 해지할 수 있어요.")}</T>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 4 }}>
          <FooterLink label={t("이용약관")} onPress={() => router.push({ pathname: "/terms", params: { tab: "terms" } })} />
          <FooterLink label={t("개인정보 처리방침")} onPress={() => router.push({ pathname: "/terms", params: { tab: "privacy" } })} />
          <FooterLink label={t("구매 복원")} onPress={async () => { try { if (await restore()) router.replace("/home"); } catch (e: any) { setErr(e?.message ?? ""); } }} />
        </View>
      </View>
    </View>
  );
}
