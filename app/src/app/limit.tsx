// S_Limit: 한 주에 받는 리포트 수가 다 찼을 때 → 다음 요금제로 바꾸기 / 기존 리포트 바꾸기
//  week=1: 최근 7일에 이미 다 받음 → 바꿔도 지금 받을 수 없으니 요금제 올리기만
import { useEffect, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Sheet } from "../components/Sheet";
import { ButtonPair, ChoiceCard, T } from "../components/ui";
import { color, radius } from "../theme/tokens";
import { getProfile, listTopics, Topic } from "../lib/api";
import { nextPlan, PaidPlan, PLANS, planName, weekLimit, won } from "../lib/plans";
import { t } from "../lib/i18n";

// 제목: 요금제마다 통째로 (다른 언어에서 자연스럽게)
function limitTitle(plan: string, n: number) {
  if (plan === "basic") return t("베이직은 한 주에 {n}번까지예요", { n });
  if (plan === "plus") return t("플러스는 한 주에 {n}번까지예요", { n });
  if (plan === "pro") return t("프로는 한 주에 {n}번까지예요", { n });
  return t("무료 체험은 한 주에 {n}번까지예요", { n });
}

export default function Limit() {
  const { request, answer, week } = useLocalSearchParams<{ request?: string; answer?: string; week?: string }>();
  const [plan, setPlan] = useState<string | null>(null);
  const [pick, setPick] = useState<"up" | "swap">("up");
  const [first, setFirst] = useState<Topic | null>(null);
  useEffect(() => { getProfile().then((p) => { setPlan(p?.plan ?? "trial"); if (p?.plan === "pro") setPick("swap"); }).catch(() => {}); }, []);
  useEffect(() => { listTopics().then((list) => setFirst(list.find((x) => x.enabled) ?? list[0] ?? null)); }, []);
  const up: PaidPlan | null = plan ? nextPlan(plan) : null;
  const paid = plan === "basic" || plan === "plus";
  const opts = [
    ...(up ? [{ id: "up" as const, title: t("{plan}로 바꾸기", { plan: planName(up) }), side: t("월 {price}", { price: won(PLANS[up].month) }), desc: t("한 주에 리포트 {n}번 받아요.", { n: PLANS[up].week }) + (paid ? t(" 차액만 결제돼요.") : "") }] : []),
    ...(week ? [] : [{ id: "swap" as const, title: t("기존 리포트 바꾸기"), side: t("무료"), desc: t("{title} 대신 새 리포트를 받아요. 지난 리포트는 남아요.", { title: first?.title ?? t("지금 리포트") }) }]),
  ];
  return (
    <Sheet title={plan ? limitTitle(plan, weekLimit(plan)) : " "} footer={
      <ButtonPair label={t("확인")} onCancel={() => router.back()} onPress={() => {
        if (pick === "up" && up) router.replace({ pathname: "/paywall", params: { plan: up } });
        else if (week) router.back();
        // 설정에서 "끄거나 삭제" 말풍선을 띄우고, 끄면 만들던 리포트를 이어서 만든다
        else if (first) router.replace({ pathname: "/topic/[id]/settings", params: { id: first.id, swap: "1", request: request ?? "", answer: answer ?? "" } });
      }} />
    }>
      <View style={{ gap: 10 }} accessibilityRole="radiogroup">
        {opts.map((o) => {
          const on = pick === o.id;
          return (
            <ChoiceCard key={o.id} on={on} onPress={() => setPick(o.id)} style={{ gap: 4, padding: 16, paddingVertical: 14, borderRadius: radius.card }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                <T v="bodyBold" c={on ? color.white : color.ink} style={{ fontSize: 16 }}>{o.title}</T>
                <T v="captionBold" c={on ? color.white : color.ink}>{o.side}</T>
              </View>
              <T v="caption" c={on ? color.white : color.ink} style={{ opacity: 0.88, lineHeight: 19 }}>{o.desc}</T>
            </ChoiceCard>
          );
        })}
      </View>
    </Sheet>
  );
}
