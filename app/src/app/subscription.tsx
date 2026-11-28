// S_Subscription (웹): 웹에서 결제한 구독 보기·해지·해지 취소. 앱에서 산 구독은 스토어에서 관리
import { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { Button, ButtonPair, InfoRows, Screen, T, TopBar } from "../components/ui";
import { color } from "../theme/tokens";
import { monthDay } from "../lib/format";
import { planName, won } from "../lib/plans";
import { t } from "../lib/i18n";
import { cancelWebSub, getWebSub, resumeWebSub, WebSub } from "../lib/webpay";

export default function Subscription() {
  const [s, setS] = useState<WebSub | null | undefined>(undefined);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  useEffect(() => { getWebSub().then(setS).catch((e) => { setS(null); setErr(e?.message ?? ""); }); }, []);
  const run = (fn: () => Promise<WebSub>) => async () => {
    setBusy(true); setErr("");
    try { setS(await fn()); setAsk(false); } catch (e: any) { setErr(e?.message ?? t("바꾸지 못했어요")); }
    setBusy(false);
  };
  const live = s && s.status !== "ended";
  const footer = !live ? <View style={{ flexDirection: "row" }}><Button label={t("요금제 보기")} onPress={() => router.push("/paywall")} /></View>
    : ask ? <ButtonPair cancel={t("그대로 두기")} onCancel={() => setAsk(false)} label={t("해지하기")} danger onPress={run(cancelWebSub)} disabled={busy} />
    : s!.status === "canceled" ? <View style={{ flexDirection: "row" }}><Button label={t("해지 취소")} loading={busy} onPress={run(resumeWebSub)} /></View>
    : <View style={{ flexDirection: "row" }}><Button label={t("해지하기")} kind="secondary" onPress={() => setAsk(true)} /></View>;
  return (
    <Screen top={<TopBar title={t("내 구독")} label={t("돌아가기")} />} footer={s === undefined ? undefined : footer}>
      {live ? (
        <InfoRows rows={[
          { k: t("요금제"), v: `${planName(s!.plan === "pro" ? "pro" : s!.plan === "plus" ? "plus" : "basic")} · ${s!.period === "year" ? t("연 {price}", { price: won(s!.amount) }) : t("월 {price}", { price: won(s!.amount) })}` },
          { k: s!.status === "canceled" ? t("끝나는 날") : t("다음 결제"), v: monthDay(s!.current_period_end) },
          ...(s!.card_label ? [{ k: t("카드"), v: s!.card_label }] : []),
        ]} />
      ) : s === null ? <T v="small" c={color.text3}>{t("웹 구독 없음 · 앱에서 한 구독은 구글플레이에서 관리")}</T> : null}
      {ask ? <T v="small" c={color.text2}>{t("{date}까지 받고 끝나요", { date: monthDay(s!.current_period_end) })}</T> : null}
      {err ? <T v="caption" c={color.red}>{err}</T> : null}
    </Screen>
  );
}
