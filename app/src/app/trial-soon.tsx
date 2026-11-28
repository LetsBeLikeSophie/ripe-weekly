// S_TrialSoon: 체험 끝나기 전날 안내 (카드 없는 체험이라 자동 결제 없음: 끝나면 리포트가 쉬고, 이어 받으려면 구독)
import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Sheet } from "../components/Sheet";
import { ButtonPair, InfoRows } from "../components/ui";
import { getProfile, Profile } from "../lib/api";
import { monthDay } from "../lib/format";
import { PLANS, planName, won } from "../lib/plans";
import { t } from "../lib/i18n";

export default function TrialSoon() {
  const [p, setP] = useState<Profile | null>(null);
  useEffect(() => { getProfile().then(setP); }, []);
  return (
    <Sheet title={t("내일 체험이 끝나요")} footer={<ButtonPair cancel={t("나중에")} onCancel={() => router.back()} label={t("요금제 보기")} onPress={() => router.replace("/paywall")} />}>
      <InfoRows rows={[{ k: t("끝나는 날"), v: monthDay(p?.trial_ends_at) }, { k: t("이어 받기"), v: `${planName("plus")} · ${t("월 {price}", { price: won(PLANS.plus.month) })}` }, { k: t("자동 결제"), v: t("없음") }]} />
    </Sheet>
  );
}
