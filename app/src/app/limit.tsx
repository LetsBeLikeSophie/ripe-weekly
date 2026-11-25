// S_Limit: 베이직은 리포트 1개까지 → 플러스로 바꾸기 / 기존 리포트 바꾸기
import { useEffect, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Sheet } from "../components/Sheet";
import { ButtonPair, ChoiceCard, T } from "../components/ui";
import { color, radius } from "../theme/tokens";
import { getProfile, listTopics, Topic } from "../lib/api";

export default function Limit() {
  const { request, answer } = useLocalSearchParams<{ request?: string; answer?: string }>();
  const [pick, setPick] = useState<"plus" | "swap">("plus");
  const [first, setFirst] = useState<Topic | null>(null);
  const [trial, setTrial] = useState(false);
  useEffect(() => { getProfile().then((p) => setTrial(p?.plan === "trial")).catch(() => {}); }, []);
  useEffect(() => { listTopics().then((t) => setFirst(t.find((x) => x.enabled) ?? t[0] ?? null)); }, []);
  const opts = [
    { id: "plus" as const, title: "플러스로 바꾸기", side: "월 7,900원", desc: trial ? "리포트 3개까지 받아요." : "리포트 3개까지 받아요. 차액만 결제돼요." },
    { id: "swap" as const, title: "기존 리포트 바꾸기", side: "무료", desc: `${first?.title ?? "지금 리포트"} 대신 새 리포트를 받아요. 지난 리포트는 남아요.` },
  ];
  return (
    <Sheet title={trial ? "무료 체험은 리포트 1개까지예요" : "베이직은 리포트 1개까지예요"} footer={
      <ButtonPair label="확인" onCancel={() => router.back()} onPress={() => {
        if (pick === "plus") router.replace({ pathname: "/paywall", params: { plan: "plus" } });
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
