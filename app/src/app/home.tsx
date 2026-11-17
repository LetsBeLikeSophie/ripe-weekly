// B07 리포트 탭 (없으면 S_Empty, 연결이 끊기면 S_Offline 알림)
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomNav, Button, Chip, Hand, IconTile, ProgressBar, StageTag, T, Title } from "../components/ui";
import { Icon } from "../components/Icon";
import { SwipeRow } from "../components/SwipeRow";
import { color, font, radius, space } from "../theme/tokens";
import { getProfile, listReports, listTopics, Profile, Report, Topic } from "../lib/api";
import { monthDay, scheduleLabel } from "../lib/format";

const POPULAR = ["디저트·카페", "잘 팔릴 상품", "AI 새 소식", "릴스·숏폼"];
const NTH = ["첫째", "둘째", "셋째", "넷째", "다섯째"];
const weekLabel = (d = new Date()) => `${d.getMonth() + 1}월 ${NTH[Math.ceil(d.getDate() / 7) - 1]} 주`;
// 단계 배지는 겹치지 않게 3개까지
const stagesOf = (r: Report) => [...new Set((r.payload?.items ?? []).map((it) => it.stage).filter(Boolean))].slice(0, 3);

export default function Home() {
  const inset = useSafeAreaInsets();
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [t, r, p] = await Promise.all([listTopics(), listReports(), getProfile()]);
      setTopics(t); setReports(r); setProfile(p); setOffline(false);
    } catch { setOffline(true); setTopics((x) => x ?? []); }
    setLoading(false);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  // 만드는 중인 리포트가 있으면 5초마다 다시 불러와 %와 완료를 보여 준다
  const anyRunning = reports.some((r) => r.status === "running");
  useFocusEffect(useCallback(() => {
    if (!anyRunning) return;
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [anyRunning, load]));

  const unread = reports.filter((r) => r.status === "succeeded" && !r.is_read);
  const latest = (tid: string) => reports.find((r) => r.topic_id === tid);
  const trialDays = profile?.plan === "trial" && profile.trial_ends_at ? Math.max(0, Math.ceil((+new Date(profile.trial_ends_at) - Date.now()) / 86400000)) : null;

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: inset.top }}>
      <View style={{ paddingHorizontal: space.screenX, flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 52 }}>
        <T v="label">RIPE WEEKLY</T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {trialDays != null ? (
            <Pressable accessibilityRole="link" onPress={() => router.push("/paywall")} style={{ borderWidth: 1.5, borderColor: color.blue, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
              <T v="micro" style={{ fontFamily: font.bodyBold }}>무료 체험 {trialDays}일 남음</T>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="link" accessibilityLabel="프로필" onPress={() => router.push("/profile")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: color.blue, alignItems: "center", justifyContent: "center" }}>
              <Icon name="sparkle" size={16} stroke={color.white} />
            </View>
          </Pressable>
        </View>
      </View>

      {offline ? (
        <View accessibilityRole="alert" style={{ marginHorizontal: space.screenX, marginTop: 6, backgroundColor: color.ink, borderRadius: radius.pill, paddingLeft: 16, paddingRight: 4, paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Icon name="wifiOff" size={18} stroke={color.white} />
          <T v="small" c={color.white} style={{ flex: 1 }} lines={1}>인터넷이 끊겼어요</T>
          <Pressable accessibilityRole="button" accessibilityLabel="다시 연결" onPress={load} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}>
            <Icon name="refresh" size={18} stroke={color.white} />
          </Pressable>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={{ paddingHorizontal: space.screenX, paddingTop: 10, paddingBottom: 16, gap: 22, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={color.blue} />}>
        {topics && topics.length === 0 && !offline ? (
          // ---- 아직 없음 (S_Empty) ----
          <View style={{ gap: 16, paddingTop: 8 }}>
            <Title>{"아직 받는\n리포트가 없어요."}</Title>
            <T c={color.text3}>궁금한 걸 한 줄만 적으면, 매주 읽고 정리해 드려요.</T>
            <View style={{ flexDirection: "row" }}><Button label="첫 리포트 만들기" icon={<Icon name="plus" size={18} stroke={color.white} width={2.4} />} onPress={() => router.push("/create")} /></View>
            <View style={{ gap: 8, marginTop: 6 }}>
              <Hand>요즘 많이 받는 것</Hand>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {POPULAR.map((p) => <Chip key={p} label={p} onPress={() => router.push("/create")} />)}
              </View>
            </View>
          </View>
        ) : (
          <>
            {/* 이번 주: 만들기 화면과 같은 손글씨 + 큰 제목, 가장 최근 리포트를 크게 */}
            {topics ? <View style={{ gap: 6 }}>
              <Hand lg>{weekLabel()}</Hand>
              <Title size="h1" color={color.ink}>{unread.length ? `새 리포트\n${unread.length}개 도착` : anyRunning ? "새 리포트\n만드는 중" : "이번 주 건\n다 읽었어요"}</Title>
            </View> : null}
            {(() => {
              const f = unread[0] ?? reports.find((r) => r.status === "succeeded");
              if (!f) return null;
              const t = topics?.find((x) => x.id === f.topic_id);
              const fresh = !f.is_read;
              const fg = fresh ? color.white : color.ink;
              return (
                <View style={{ gap: 10 }}>
                  <Pressable accessibilityRole="link" accessibilityLabel={`${fresh ? "안 읽음. " : ""}${t?.title}. ${f.title}`} onPress={() => router.push({ pathname: "/report/[id]", params: { id: f.id } })}
                    style={{ backgroundColor: fresh ? color.blue : color.white, borderRadius: radius.cardLg, padding: 20, gap: 12, borderWidth: fresh ? 0 : 2, borderColor: color.blue }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      {fresh ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: "#FFD8A8" }} /> : null}
                      <T v="caption" c={fg} style={{ fontFamily: font.bodyBold, opacity: 0.92, flex: 1 }} lines={1}>{t?.title} · {monthDay(f.finished_at ?? f.created_at)}</T>
                    </View>
                    <Text numberOfLines={3} style={{ fontFamily: font.title, fontSize: 26, lineHeight: 30, color: fresh ? color.white : color.blue }}>{f.title ?? f.payload?.headline}</Text>
                    {stagesOf(f).length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{stagesOf(f).map((st) => <StageTag key={st} stage={st} />)}</View> : null}
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                      <T v="micro" c={fg} style={{ opacity: 0.9 }}>{fresh ? "3분이면 다 봐요" : "다시 보기"}</T>
                      <Icon name="chevronRight" size={18} stroke={fresh ? color.white : color.blue} />
                    </View>
                  </Pressable>
                  {unread.slice(1).map((r) => {
                    const tt = topics?.find((x) => x.id === r.topic_id);
                    return (
                      <Pressable key={r.id} accessibilityRole="link" accessibilityLabel={`안 읽음. ${tt?.title}. ${r.title}`} onPress={() => router.push({ pathname: "/report/[id]", params: { id: r.id } })}
                        style={{ backgroundColor: color.white, borderRadius: radius.card, padding: 14, flexDirection: "row", alignItems: "center", gap: 12 }}>
                        <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color.blue }} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <T v="caption" c={color.text3} lines={1}>{tt?.title} · {monthDay(r.finished_at ?? r.created_at)}</T>
                          <T v="bodyBold" lines={2}>{r.title ?? r.payload?.headline}</T>
                        </View>
                        <Icon name="chevronRight" size={18} stroke={color.text4} />
                      </Pressable>
                    );
                  })}
                </View>
              );
            })()}

            <View style={{ gap: 10 }}>
              <T v="bodyBold" c={color.text3}>내 리포트</T>
              <View style={{ backgroundColor: color.white, borderRadius: radius.cardLg, overflow: "hidden" }}>
                {(topics ?? []).map((t, i) => {
                  const r = latest(t.id);
                  const running = r?.status === "running";
                  const pct = running && r?.started_at ? Math.min(95, Math.round(((Date.now() - +new Date(r.started_at)) / 80000) * 100)) : 0;
                  return (
                    <SwipeRow key={t.id} label={t.title} onDelete={() => router.push({ pathname: "/delete-topic", params: { id: t.id, title: t.title } })}>
                      <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: "/topic/[id]", params: { id: t.id } })}
                        style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, paddingHorizontal: 14, borderBottomWidth: i < (topics?.length ?? 0) - 1 ? 1 : 0, borderColor: color.divider }}>
                        <View style={{ opacity: t.enabled ? 1 : 0.6 }}><IconTile icon={t.icon} title={t.title} size={42} /></View>
                        <View style={{ flex: 1, gap: running ? 5 : 2 }}>
                          <T v="bodyBold" c={t.enabled ? color.ink : color.text3} style={{ fontSize: 16 }}>{t.title}</T>
                          {running ? (
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                              <View style={{ flex: 1, maxWidth: 140 }}><ProgressBar value={pct / 100} label="이번 주 리포트 만드는 중" /></View>
                              <T v="caption" c={color.blue} style={{ fontFamily: font.bodyBold }}>만드는 중 {pct}%</T>
                            </View>
                          ) : (
                            <T v="caption" c={t.enabled ? color.text3 : color.text4}>{t.enabled ? `${scheduleLabel(t.cron).split(" · ")[0]} · 다음은 ${monthDay(t.next_run_at)}` : "쉬는 중"}</T>
                          )}
                        </View>
                        <Icon name="chevronRight" size={18} stroke={color.text4} />
                      </Pressable>
                    </SwipeRow>
                  );
                })}
              </View>
            </View>
          </>
        )}
      </ScrollView>
      <BottomNav active="reports" />
    </View>
  );
}
