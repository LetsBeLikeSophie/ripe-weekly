// B16 지난 리포트 (타임라인)
import { useCallback, useEffect, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import * as Notifications from "expo-notifications";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, NavBar, T, Title } from "../../../components/ui";
import { RipeMark } from "../../../components/RipeMark";
import { Dot, Icon } from "../../../components/Icon";
import { color, radius, space } from "../../../theme/tokens";
import { getTopic, isAnonymous, listReports, Report, Topic } from "../../../lib/api";
import { registerPush } from "../../../lib/push";
import { monthDay, scheduleLabel } from "../../../lib/format";
import { t } from "../../../lib/i18n";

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
  // 만드는 중인 회차는 여기 안 보여 준다(진행률은 홈에서만). 끝나면 바로 목록에 뜨게 5초마다 다시 불러온다
  useFocusEffect(useCallback(() => {
    if (!running) return;
    const iv = setInterval(load, 5000);
    return () => clearInterval(iv);
  }, [running?.id, load]));

  // 다 되면 알림: 로그인 전이면 로그인으로, 앱이면 알림 허용 (만드는 중 화면과 같은 규칙). 웹은 버튼 없음
  const [anon, setAnon] = useState(false);
  const [push, setPush] = useState<"ask" | "on" | "none">("none");
  useEffect(() => { isAnonymous().then(setAnon); }, []);
  useEffect(() => {
    if (Platform.OS === "web") return;
    Notifications.getPermissionsAsync().then((p) => setPush(p.granted ? "on" : "ask")).catch(() => {});
  }, []);
  const askPush = async () => {
    const { granted } = await Notifications.requestPermissionsAsync();
    if (granted) { await registerPush().catch(() => {}); setPush("on"); }
  };

  const meta = (r: Report, i: number) => {
    if (r.status === "failed") return t("못 만든 회차");
    if (i === reports.length - 1) return t("처음 받은 리포트");
    if (r.payload?.quiet) return t("조용한 주");
    const n = r.payload?.items.filter((x) => x.stage === "new" || x.stage === "rising").length ?? 0;
    const c = r.payload?.items.filter((x) => x.stage === "cooling").length ?? 0;
    return [n ? t("새로 {n}개", { n }) : "", c ? t("식는 중 {n}개", { n: c }) : ""].filter(Boolean).join(" · ") || t("변화 정리");
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: inset.top }}>
      <NavBar label={t("받은 리포트로")} right={
        <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/topic/[id]/settings", params: { id } })}
          style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: color.blueSoft }}>
          <Icon name="gear" size={18} stroke={color.blue} />
          <T v="smallBold" c={color.blue}>{t("설정")}</T>
        </Pressable>
      } />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.screenX, paddingTop: 0, paddingBottom: inset.bottom + 24, gap: 16 }}>
        <View style={{ gap: 2 }}>
          <Title style={{ fontSize: 34, lineHeight: 40 }}>{topic?.title ?? ""}</Title>
          <T v="caption" c={color.text4}>{topic ? `${scheduleLabel(topic.cron)} · ${t("지금까지 {n}번 받았어요", { n: reports.length })}` : ""}</T>
        </View>
        {running ? (
          <View style={{ backgroundColor: color.white, borderRadius: 16, padding: 16, gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <RipeMark size={40} speed={1800} />
              <View style={{ flex: 1, gap: 2 }}>
                <T v="bodyBold">{t("리포트 만드는 중이에요")}</T>
                <T v="caption" c={color.text3}>{push === "on" ? t("다 되면 알림으로 알려 드려요") : t("다 되면 여기에 바로 떠요")}</T>
              </View>
            </View>
            {anon ? <View style={{ flexDirection: "row" }}><Button kind="secondary" label={t("다 되면 알려 주세요")} onPress={() => router.push("/login")} /></View>
              : push === "ask" ? <View style={{ flexDirection: "row" }}><Button kind="secondary" label={t("다 되면 알림 받기")} onPress={askPush} /></View> : null}
          </View>
        ) : null}
        <View accessibilityRole="list">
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
                  <T v="microBold" c={color.text4}>{monthDay(r.created_at)}{isNew ? <Text style={{ color: "#E2621B" }}>{"  " + t("새로 왔어요")}</Text> : null}</T>
                  <T v="bodyBold" style={{ fontSize: 16, lineHeight: 22 }}>{r.status === "failed" ? t("이번 회차는 못 만들었어요") : r.title}</T>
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
