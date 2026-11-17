// B13 요금제: 월간/연간, 베이직·플러스, 자동 결제 안내, 약관·구매 복원
import { useState } from "react";
import { Linking, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, IconButton, T, Title } from "../components/ui";
import { color, font, radius, space } from "../theme/tokens";
import { purchase, restore } from "../lib/store";

function FooterLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={{ minHeight: 32, paddingHorizontal: 6, justifyContent: "center" }}>
      <T v="micro" c={color.text3} style={{ fontFamily: font.bodyBold, textDecorationLine: "underline" }}>{label}</T>
    </Pressable>
  );
}

export default function Paywall() {
  const inset = useSafeAreaInsets();
  const params = useLocalSearchParams<{ plan?: string }>();
  const [plan, setPlan] = useState<"basic" | "plus">(params.plan === "plus" ? "plus" : "basic");
  const [Y, setY] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const list = [
    { id: "basic" as const, name: "베이직", price: Y ? "29,000원" : "2,900원", unit: Y ? " /년" : " /월", best: true, feats: ["내 맞춤 리포트 1개 · 매주", "물어보기 월 10번", "카톡·메일로도 알림"] },
    { id: "plus" as const, name: "플러스", price: Y ? "59,000원" : "5,900원", unit: Y ? " /년" : " /월", best: false, feats: ["내 맞춤 리포트 3개 · 매주", "깊게 보는 심층 리포트 월 2번", "물어보기 월 30번"] },
  ];
  const cur = list.find((p) => p.id === plan)!;
  const renew = `${Y ? "매년" : "매월"} ${cur.price}이`;
  const buy = async () => {
    setBusy(true); setErr("");
    try { const ok = await purchase(plan, Y ? "year" : "month"); if (ok) router.replace({ pathname: "/pay-success", params: { plan, period: Y ? "year" : "month" } }); }
    catch (e: any) { setErr(e?.message ?? "결제하지 못했어요"); }
    setBusy(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: inset.top }}>
      <View style={{ paddingHorizontal: 16, minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <IconButton name="close" label="닫기" onPress={() => router.back()} />
        <View accessibilityRole="radiogroup" accessibilityLabel="결제 주기" style={{ flexDirection: "row", backgroundColor: color.muted, borderRadius: radius.pill, padding: 3, marginRight: 6 }}>
          {[["월간", false], ["연간 · 2달 무료", true]].map(([l, y]) => {
            const on = Y === y;
            return (
              <Pressable key={l as string} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setY(y as boolean)}
                style={{ paddingHorizontal: 12, minHeight: 36, justifyContent: "center", borderRadius: radius.pill, backgroundColor: on ? color.white : "transparent",
                  shadowColor: "#000", shadowOpacity: on ? 0.12 : 0, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: on ? 1 : 0 }}>
                <T v="micro" c={on ? color.ink : color.text3} style={{ fontFamily: font.bodyBold }}>{l as string}</T>
              </Pressable>
            );
          })}
        </View>
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.screenX, paddingTop: 8, paddingBottom: 16, gap: 10 }}>
        <Title color={color.ink} style={{ fontSize: 32, lineHeight: 37, marginBottom: 4 }}>{"체험 끝나면\n이걸로 계속 받아요"}</Title>
        <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
          {list.map((p) => {
            const on = plan === p.id;
            return (
              <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setPlan(p.id)}
                style={{ gap: 8, paddingHorizontal: 18, paddingVertical: 16, borderRadius: radius.cardLg, borderWidth: 2, borderColor: on ? color.blue : color.line, backgroundColor: on ? color.blue : color.white }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ fontFamily: font.title, fontSize: 22, lineHeight: 28, color: on ? color.white : color.ink }}>{p.name}</Text>
                    {p.best ? <View style={{ borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2, backgroundColor: on ? color.white : color.blueSoft }}><Text style={{ fontFamily: font.bodyBold, fontSize: 11, color: color.blue }}>추천</Text></View> : null}
                  </View>
                  <Text style={{ color: on ? color.white : color.ink }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 20 }}>{p.price}</Text>
                    <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, opacity: 0.8 }}>{p.unit}</Text>
                  </Text>
                </View>
                <View style={{ gap: 3 }}>
                  {p.feats.map((f) => <T key={f} v="small" c={on ? color.white : color.ink}>· {f}</T>)}
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: space.screenX, paddingTop: 10, paddingBottom: inset.bottom + 22, gap: 6 }}>
        {err ? <T v="caption" c={color.red} style={{ textAlign: "center" }}>{err}</T> : null}
        {Platform.OS === "web" ? (
          <T v="small" c={color.text3} style={{ textAlign: "center" }}>구독은 Ripe Weekly 앱에서 할 수 있어요. 같은 계정으로 로그인하면 웹에서도 그대로 받아요.</T>
        ) : (
          <View style={{ flexDirection: "row" }}><Button label={`${cur.name} 시작하기`} loading={busy} onPress={buy} /></View>
        )}
        <T v="micro" c={color.text3} style={{ textAlign: "center", lineHeight: 19 }}>7일 무료 체험이 끝나면 <Text style={{ fontFamily: font.bodyBold, color: color.ink }}>{renew}</Text> 자동 결제돼요.{"\n"}결제일 24시간 전까지 스토어 구독 관리에서 언제든 해지할 수 있어요.</T>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 4 }}>
          <FooterLink label="이용약관" onPress={() => router.push({ pathname: "/terms", params: { tab: "terms" } })} />
          <FooterLink label="개인정보 처리방침" onPress={() => router.push({ pathname: "/terms", params: { tab: "privacy" } })} />
          <FooterLink label="구매 복원" onPress={async () => { try { if (await restore()) router.replace("/home"); } catch (e: any) { setErr(e?.message ?? ""); } }} />
        </View>
      </View>
    </View>
  );
}
