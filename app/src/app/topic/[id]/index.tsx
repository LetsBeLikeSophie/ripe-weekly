// B16 지난 리포트 (타임라인)
import { useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NavBar, ProgressBar, T, Title } from "../../../components/ui";
import { Dot, Icon } from "../../../components/Icon";
import { color, radius, space } from "../../../theme/tokens";
import { getTopic, listReports, Report, Topic } from "../../../lib/api";
import { monthDay, scheduleLabel } from "../../../lib/format";

export default function Archive() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const inset = useSafeAreaInsets();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [running, setRunning] = useState<Report | null>(null);
  const load = useCallback(() => {
    listReports(id).then((r) => {
      setReports(r.filter((x) => x.status === "succeeded" || x.status === "failed"));
      setRunning(r.find((x) => x.status === "running") ?? null);
    });
  }, [id]);
  useFocusEffect(useCallback(() => { getTopic(id).then(setTopic); load(); }, [id, load]));
  // 만드는 중이면 5초마다 다시 불러와 %와 완료를 보여 준다 (홈과 같은 방식)
  useFocusEffect(useCallback(() => {
    if (!running) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [running?.id, load]));
  const pct = running?.started_at ? Math.min(95, Math.round(((Date.now() - +new Date(running.started_at)) / 80000) * 100)) : 0;

  const meta = (r: Report, i: number) => {
    if (r.status === "failed") return "못 만든 회차";
    if (i === reports.length - 1) return "처음 받은 리포트";
    if (r.payload?.quiet) return "조용한 주";
    const n = r.payload?.items.filter((x) => x.stage === "new" || x.stage === "rising").length ?? 0;
    const c = r.payload?.items.filter((x) => x.stage === "cooling").length ?? 0;
    return [n ? `새로 ${n}개` : "", c ? `식는 중 ${c}개` : ""].filter(Boolean).join(" · ") || "변화 정리";
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: inset.top }}>
      <NavBar label="받은 리포트로" right={
        <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/topic/[id]/settings", params: { id } })}
          style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: color.blueSoft }}>
          <Icon name="gear" size={18} stroke={color.blue} />
          <T v="smallBold" c={color.blue}>설정</T>
        </Pressable>
      } />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.screenX, paddingTop: 0, paddingBottom: inset.bottom + 24, gap: 16 }}>
        <View style={{ gap: 2 }}>
          <Title style={{ fontSize: 34, lineHeight: 40 }}>{topic?.title ?? ""}</Title>
          <T v="caption" c={color.text4}>{topic ? `${scheduleLabel(topic.cron)} · 지금까지 ${reports.length}번 받았어요` : ""}</T>
        </View>
        <View accessibilityRole="list">
          {running ? (
            <View style={{ flexDirection: "row", gap: 14 }}>
              <View style={{ alignItems: "center", width: 14 }}>
                <View style={{ marginTop: 20 }}><Dot size={12} /></View>
                <View style={{ width: 2, flexGrow: 1, backgroundColor: reports.length ? color.barIdle : "transparent" }} />
              </View>
              <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/generating", params: { topicId: id } })}
                style={{ flex: 1, gap: 6, backgroundColor: color.white, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 10 }}>
                <T v="microBold" c={color.text4}>{monthDay(running.created_at)}</T>
                <T v="bodyBold" style={{ fontSize: 16, lineHeight: 22 }}>이번 주 리포트</T>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={{ flex: 1, maxWidth: 140 }}><ProgressBar value={pct / 100} label="이번 주 리포트 만드는 중" /></View>
                  <T v="captionBold" c={color.blue}>만드는 중 {pct}%</T>
                </View>
              </Pressable>
            </View>
          ) : null}
          {reports.map((r, i) => {
            const isNew = r.status === "succeeded" && !r.is_read;
            return (
              <View key={r.id} style={{ flexDirection: "row", gap: 14 }}>
                <View style={{ alignItems: "center", width: 14 }}>
                  {isNew ? (
                    <View style={{ width: 20, height: 20, borderRadius: 10, marginTop: 16, marginBottom: -4, backgroundColor: color.barIdle, alignItems: "center", justifyContent: "center" }}>
                      <Dot size={12} />
                    </View>
                  ) : <View style={{ marginTop: 20 }}><Dot size={12} fill={color.blueLine} /></View>}
                  <View style={{ width: 2, flexGrow: 1, backgroundColor: i < reports.length - 1 ? color.barIdle : "transparent" }} />
                </View>
                <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/report/[id]", params: { id: r.id } })}
                  style={{ flex: 1, gap: 3, backgroundColor: color.white, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 10, borderWidth: isNew ? 2 : 0, borderColor: color.blue }}>
                  <T v="microBold" c={color.text4}>{monthDay(r.created_at)}{isNew ? <Text style={{ color: "#E2621B" }}>  새로 왔어요</Text> : null}</T>
                  <T v="bodyBold" style={{ fontSize: 16, lineHeight: 22 }}>{r.status === "failed" ? "이번 회차는 못 만들었어요" : r.title}</T>
                  <T v="micro" c={color.text3}>{meta(r, i)}</T>
                </Pressable>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
