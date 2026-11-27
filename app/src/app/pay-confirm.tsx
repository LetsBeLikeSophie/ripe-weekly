// S_PayConfirm (웹): 토스 카드 등록 창에서 돌아오면 서버가 카드 등록·첫 결제를 마무리한다
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Button, Screen, T, Title } from "../components/ui";
import { color } from "../theme/tokens";
import { confirmCard } from "../lib/webpay";
import { t } from "../lib/i18n";

export default function PayConfirm() {
  const { authKey, customerKey, plan = "basic", period = "month" } = useLocalSearchParams<{ authKey?: string; customerKey?: string; plan?: string; period?: string }>();
  const [err, setErr] = useState("");
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    if (!authKey || !customerKey) { setErr(t("카드 정보를 받지 못했어요")); return; }
    confirmCard(authKey, customerKey, plan, period)
      .then(() => router.replace({ pathname: "/pay-success", params: { plan, period } }))
      .catch((e) => setErr(e?.message ?? t("결제하지 못했어요")));
  }, [authKey, customerKey, plan, period]);
  return (
    <Screen footer={err ? <View style={{ flexDirection: "row" }}><Button label={t("요금제로 돌아가기")} onPress={() => router.replace({ pathname: "/paywall", params: { plan } })} /></View> : undefined}>
      <View style={{ gap: 16, paddingTop: 40 }}>
        {err ? <Title>{t("결제하지\n못했어요")}</Title> : <><ActivityIndicator color={color.blue} size="large" style={{ alignSelf: "flex-start" }} /><Title>{t("결제하는\n중이에요")}</Title></>}
        {err ? <T v="small" c={color.red}>{err}</T> : null}
      </View>
    </Screen>
  );
}
