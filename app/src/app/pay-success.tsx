// S_PaySuccess: 결제 완료 (버튼은 "확인" 하나)
import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Button, InfoRows, Screen, T, Title } from "../components/ui";
import { Icon } from "../components/Icon";
import { color } from "../theme/tokens";
import { getProfile } from "../lib/api";
import { monthDay } from "../lib/format";
import { PaidPlan, PLANS, planName, won } from "../lib/plans";
import { t } from "../lib/i18n";

export default function PaySuccess() {
  const { plan = "basic", period = "month" } = useLocalSearchParams<{ plan?: string; period?: string }>();
  const [next, setNext] = useState<string | null>(null);
  useEffect(() => {
    getProfile().then(() => { const d = new Date(); if (period === "year") d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1); setNext(d.toISOString()); });
  }, [period]);
  const id = (plan in PLANS ? plan : "basic") as PaidPlan;
  const P = PLANS[id];
  const price = period === "year" ? t("연 {price}", { price: won(P.year) }) : t("월 {price}", { price: won(P.month) });
  return (
    <Screen footer={<View style={{ flexDirection: "row" }}><Button label={t("확인")} onPress={() => { router.dismissAll(); router.replace("/home"); }} /></View>}>
      <View style={{ alignItems: "flex-start", gap: 16, paddingTop: 40 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: color.blue, alignItems: "center", justifyContent: "center" }}>
          <Icon name="check" size={30} stroke={color.white} width={2.6} />
        </View>
        <Title>{t("이제 매주\n받아요.")}</Title>
      </View>
      <View style={{ marginTop: 2 }}>
        <InfoRows rows={[
          { k: t("요금제"), v: `${planName(id)} · ${price}` },
          { k: t("한 주에 받는 리포트"), v: t("{n}번", { n: P.week }) },
          { k: t("다음 결제"), v: monthDay(next) },
        ]} />
      </View>
      <T v="caption" c={color.text3} style={{ marginTop: 2 }}>{Platform.OS === "web" ? t("해지는 프로필 → 요금제에서 언제든 할 수 있어요.") : t("해지는 구글플레이 구독 관리에서 언제든 할 수 있어요.")}</T>
    </Screen>
  );
}
