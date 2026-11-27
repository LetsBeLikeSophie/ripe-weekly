// S_TrialSoon: 체험 끝나기 전날 안내 (카드 없는 체험이라 자동 결제 없음: 끝나면 리포트가 쉬고, 이어 받으려면 구독)
import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Sheet } from "../components/Sheet";
import { ButtonPair, InfoRows } from "../components/ui";
import { getProfile, Profile } from "../lib/api";
import { monthDay } from "../lib/format";
import { PLANS, won } from "../lib/plans";

export default function TrialSoon() {
  const [p, setP] = useState<Profile | null>(null);
  useEffect(() => { getProfile().then(setP); }, []);
  return (
    <Sheet title="내일 체험이 끝나요" footer={<ButtonPair cancel="나중에" onCancel={() => router.back()} label="요금제 보기" onPress={() => router.replace("/paywall")} />}>
      <InfoRows rows={[{ k: "끝나는 날", v: monthDay(p?.trial_ends_at) }, { k: "이어 받기", v: `플러스 · 월 ${won(PLANS.plus.month)}` }, { k: "자동 결제", v: "없음" }]} />
    </Sheet>
  );
}
