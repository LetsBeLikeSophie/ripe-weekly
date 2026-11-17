// S_TrialEnd: 체험 끝 (설정은 남고, 지난 리포트는 계속 볼 수 있다)
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router } from "expo-router";
import { Brand, Button, Hand, IconButton, Screen, T, Title } from "../components/ui";
import { color, font, radius } from "../theme/tokens";
import { listReports, listTopics, Report, Topic } from "../lib/api";

export default function TrialEnd() {
  const [topics, setTopics] = useState<Topic[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  useEffect(() => { listTopics().then(setTopics); listReports().then((r) => setReports(r.filter((x) => x.status === "succeeded"))); }, []);
  const read = reports.reduce((s, r) => s + (r.docs_read ?? 0), 0);
  const found = reports.reduce((s, r) => s + (r.payload?.items.length ?? 0), 0);
  const stats = [[reports.length, "리포트"], [read, "읽은 글"], [found, "찾은 흐름"]] as const;
  return (
    <Screen scroll top={<Brand right={<View style={{ marginRight: -6 }}><IconButton name="close" label="닫기" onPress={() => router.replace("/home")} /></View>} />} footer={
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row" }}><Button label="요금제 보기 · 월 2,900원부터" onPress={() => router.push("/paywall")} /></View>
        <View style={{ flexDirection: "row" }}><Button kind="secondary" label="지난 리포트만 볼게요" onPress={() => router.replace("/home")} /></View>
      </View>
    }>
      <Title style={{ marginTop: 10 }}>{"무료 체험이\n끝났어요."}</Title>
      <View style={{ backgroundColor: color.white, borderRadius: radius.card, padding: 16, gap: 12 }}>
        <Hand>7일 동안 받아 본 것</Hand>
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
        <View style={{ backgroundColor: color.white, borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 4 }}>
          {topics.map((t, i) => (
            <View key={t.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 52, borderBottomWidth: i < topics.length - 1 ? 1 : 0, borderColor: color.divider }}>
              <T v="bodyBold" style={{ flex: 1 }} lines={1}>{t.title}</T>
              <T v="caption" c={color.text4}>쉬는 중</T>
            </View>
          ))}
        </View>
      ) : null}
      <T v="caption" c={color.text3}>설정은 그대로 남아 있어요. 요금제를 고르면 다음 주부터 바로 다시 와요. 지난 리포트는 계속 볼 수 있어요.</T>
    </Screen>
  );
}
