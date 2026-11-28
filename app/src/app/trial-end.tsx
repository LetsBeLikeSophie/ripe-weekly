// S_TrialEnd: 체험 끝 (설정은 남고, 지난 리포트는 계속 볼 수 있다)
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Brand, Button, divider, Group, Hand, IconButton, Screen, T, Title } from "../components/ui";
import { color, font, radius } from "../theme/tokens";
import { PLANS, won } from "../lib/plans";
import { t } from "../lib/i18n";
import { listReports, listTopics, Report, Topic } from "../lib/api";

export default function TrialEnd() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  useEffect(() => { listTopics().then(setTopics); listReports().then((r) => setReports(r.filter((x) => x.status === "succeeded"))); }, []);
  const read = reports.reduce((s, r) => s + (r.docs_read ?? 0), 0);
  const found = reports.reduce((s, r) => s + (r.payload?.items.length ?? 0), 0);
  const stats = [[reports.length, t("리포트")], [read, t("읽은 글")], [found, t("찾은 흐름")]] as const;
  return (
    <Screen scroll top={<Brand right={<View style={{ marginRight: -6 }}><IconButton name="close" label={t("닫기")} onPress={() => router.replace("/home")} /></View>} />} footer={
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row" }}><Button label={t("요금제 보기 · 월 {price}부터", { price: won(PLANS.basic.month) })} onPress={() => router.push("/paywall")} /></View>
        <View style={{ flexDirection: "row" }}><Button kind="secondary" label={t("지난 리포트만 볼게요")} onPress={() => router.replace("/home")} /></View>
      </View>
    }>
      <Title style={{ marginTop: 10 }}>{t("무료 체험이\n끝났어요.")}</Title>
      <View style={{ backgroundColor: color.white, borderRadius: radius.card, padding: 16, gap: 12 }}>
        <Hand>{t("7일 동안 받아 본 것")}</Hand>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {stats.map(([n, l]) => (
            <View key={l} style={{ flex: 1, alignItems: "center", gap: 2 }}>
              <Text style={{ fontFamily: font.title, fontSize: 30, color: color.blue }}>{n}</Text>
              <T v="micro" c={color.text3}>{l}</T>
            </View>
          ))}
        </View>
      </View>
      {topics.length ? (
        <Group>
          {topics.map((tp, i) => (
            <View key={tp.id} style={[{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 52 }, divider(i === topics.length - 1)]}>
              <T v="bodyBold" style={{ flex: 1 }} lines={1}>{tp.title}</T>
              <T v="caption" c={color.text4}>{t("쉬는 중")}</T>
            </View>
          ))}
        </Group>
      ) : null}
      <T v="caption" c={color.text3}>{t("설정은 그대로 남아 있어요. 요금제를 고르면 다음 주부터 바로 다시 와요. 지난 리포트는 계속 볼 수 있어요.")}</T>
    </Screen>
  );
}
