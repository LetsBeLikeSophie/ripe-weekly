// B07 리포트 탭 (없으면 S_Empty, 연결이 끊기면 S_Offline 알림)
import { useCallback, useEffect, useState } from "react";
import { Image, Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomNav, Button, Chip, divider, Hand, IconTile, ProgressBar, T, Title } from "../components/ui";
import { Dot, Icon } from "../components/Icon";
import { SwipeRow } from "../components/SwipeRow";
import { RipeMarkSolid } from "../components/RipeMark";
import { color, font, radius, space } from "../theme/tokens";
import { getProfile, isAnonymous, listReports, listTopics, Profile, Report, Topic } from "../lib/api";
import { monthDay, scheduleLabel } from "../lib/format";
import { supabase } from "../lib/supabase";
import { clearPending, getPending, Pending } from "../lib/pending";
import { t } from "../lib/i18n";

const popular = () => [t("디저트·카페"), t("잘 팔릴 상품"), t("AI 새 소식"), t("릴스·숏폼")];

let trialSoonShown = false; // 체험 마지막 날 안내: 앱을 켤 때마다 한 번만

export default function Home() {
  const inset = useSafeAreaInsets();
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initial, setInitial] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [anon, setAnon] = useState(false); // 가입 없이 쓰는 중: 매주 받기·체험은 로그인해야 시작
  const [pending, setPendingRow] = useState<Pending | null>(null); // 만들기를 막 눌러 아직 서버에 안 생긴 것

  // 프로필 동그라미: 카카오·구글 프로필 사진 → 없으면 이름 첫 글자 → 없으면 Ripe 마크
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const m = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
      const name = [m.name, m.full_name, m.nickname, m.user_name, m.preferred_username].find((v) => typeof v === "string" && v.trim()) as string | undefined;
      const pic = [m.avatar_url, m.picture].find((v) => typeof v === "string" && /^https:\/\//.test(v)) as string | undefined;
      setInitial(name ? Array.from(name.trim())[0] : null);
      setPhoto(pic ?? null);
    }).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [tp, r, p, pe, an] = await Promise.all([listTopics(), listReports(), getProfile(), getPending(), isAnonymous()]);
      // 임시 칸은 앱이 정한 id로 서버에 생기면 그 리포트로 바뀐다 (응답을 기다리는 몇 초 동안 두 개로 보이지 않게)
      const done = !!pe?.id && tp.some((x) => x.id === pe.id);
      if (done) clearPending();
      setTopics(tp); setReports(r); setProfile(p); setAnon(an); setPendingRow(done ? null : pe); setOffline(false);
    } catch { setOffline(true); setTopics((x) => x ?? []); }
    setLoading(false);
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  // 만드는 중인 리포트가 있으면 5초마다 다시 불러와 %와 완료를 보여 준다
  // 막 만든 것(아직 서버에 없음)은 3초마다 확인해서 생기면 바로 바꿔 보여 준다
  const anyRunning = reports.some((r) => r.status === "running");
  const preparing = !!pending && !pending.clarify;
  useFocusEffect(useCallback(() => {
    if (!anyRunning && !preparing) return;
    const iv = setInterval(load, preparing ? 3000 : 5000);
    return () => clearInterval(iv);
  }, [anyRunning, preparing, load]));

  const unread = reports.filter((r) => r.status === "succeeded" && !r.is_read);
  const latest = (tid: string) => reports.find((r) => r.topic_id === tid);
  const trialDays = !anon && profile?.plan === "trial" && profile.trial_ends_at ? Math.max(0, Math.ceil((+new Date(profile.trial_ends_at) - Date.now()) / 86400000)) : null;
  const expired = profile?.plan === "expired";
  // 체험 마지막 날: 앱을 열 때 한 번 알려 준다
  useEffect(() => { if (trialDays != null && trialDays <= 1 && !trialSoonShown) { trialSoonShown = true; router.push("/trial-soon"); } }, [trialDays]);

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: inset.top }}>
      <View style={{ paddingHorizontal: space.screenX, flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 52 }}>
        <T v="label">RIPE WEEKLY</T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {trialDays != null ? (
            <Pressable accessibilityRole="link" onPress={() => router.push("/paywall")} style={{ borderWidth: 1.5, borderColor: color.blue, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
              <T v="microBold">{t("무료 체험 {n}일 남음", { n: trialDays })}</T>
            </Pressable>
          ) : expired ? (
            <Pressable accessibilityRole="link" onPress={() => router.push("/trial-end")} style={{ borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: color.blue }}>
              <T v="microBold" c={color.white}>{t("체험 끝남 · 이어 받기")}</T>
            </Pressable>
          ) : null}
          <Pressable accessibilityRole="link" accessibilityLabel={t("프로필")} onPress={() => router.push("/profile")} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: color.blue, alignItems: "center", justifyContent: "center" }}>
              {photo ? <Image source={{ uri: photo }} onError={() => setPhoto(null)} style={{ width: 34, height: 34, borderRadius: 17 }} accessibilityIgnoresInvertColors />
                : initial ? <Text style={{ fontFamily: font.title, fontSize: 16, color: color.white }}>{initial}</Text> : <RipeMarkSolid size={18} />}
            </View>
          </Pressable>
        </View>
      </View>

      {offline ? (
        <View accessibilityRole="alert" style={{ marginHorizontal: space.screenX, marginTop: 14, backgroundColor: color.ink, borderRadius: radius.pill, paddingLeft: 16, paddingRight: 4, paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Icon name="wifiOff" size={18} stroke={color.white} />
          <T v="small" c={color.white} style={{ flex: 1 }} lines={1}>{t("인터넷이 끊겼어요")}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={t("다시 연결")} onPress={load} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center", justifyContent: "center" }}>
            <Icon name="refresh" size={18} stroke={color.white} />
          </Pressable>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={{ paddingHorizontal: space.screenX, paddingTop: 10, paddingBottom: 16, gap: 22, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={color.blue} />}>
        {offline ? (
          // ---- 연결 끊김 (S_Offline): 이미 받아 둔 리포트만 ----
          <View style={{ gap: 10, paddingTop: 8 }}>
            <Text accessibilityRole="header" style={{ fontFamily: font.hand, fontSize: 22, lineHeight: 24, color: color.blue }}>{t("받아 둔 리포트")}</Text>
            {reports.filter((r) => r.status === "succeeded").map((r) => {
              const tp = topics?.find((x) => x.id === r.topic_id);
              return (
                <Pressable key={r.id} accessibilityRole="link" onPress={() => router.push({ pathname: "/report/[id]", params: { id: r.id } })}
                  style={{ backgroundColor: color.white, borderRadius: radius.card, paddingVertical: 14, paddingHorizontal: 16, gap: 4 }}>
                  <T v="micro" c={color.text4}>{tp?.title ? `${tp.title} · ` : ""}{monthDay(r.finished_at ?? r.created_at)}</T>
                  <T v="bodyBold" style={{ fontSize: 16 }}>{r.title}</T>
                </Pressable>
              );
            })}
            <T v="caption" c={color.text4}>{t("새 리포트 만들기, 물어보기, 설정 바꾸기는 연결되면 다시 할 수 있어요.")}</T>
          </View>
        ) : topics && topics.length === 0 && !pending ? (
          // ---- 아직 없음 (S_Empty) ----
          <View style={{ gap: 16, paddingTop: 8 }}>
            <Title>{t("아직 받는\n리포트가 없어요.")}</Title>
            <T c={color.text3}>{t("궁금한 걸 한 줄만 적으면, 매주 읽고 정리해 드려요.")}</T>
            <View style={{ flexDirection: "row" }}><Button label={t("첫 리포트 만들기")} icon={<Icon name="plus" size={18} stroke={color.white} width={2.4} />} onPress={() => router.push("/create")} /></View>
            <View style={{ gap: 8, marginTop: 6 }}>
              <Hand>{t("요즘 많이 받는 것")}</Hand>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {popular().map((p) => <Chip key={p} label={p} onPress={() => router.push("/create")} />)}
              </View>
            </View>
          </View>
        ) : (
          <>
            {unread.length ? (
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                  <Text accessibilityRole="header" style={{ fontFamily: font.title, fontSize: 28 }}>{t("안 읽은 리포트")}</Text>
                  <T v="bodyBold" c={color.blue}>{unread.length}</T>
                </View>
                {unread.map((r) => {
                  const tp = topics?.find((x) => x.id === r.topic_id);
                  return (
                    <Pressable key={r.id} accessibilityRole="link" accessibilityLabel={t("안 읽음. {topic}. {title}", { topic: tp?.title, title: r.title })} onPress={() => router.push({ pathname: "/report/[id]", params: { id: r.id } })}
                      style={{ backgroundColor: color.blue, borderRadius: radius.cardLg, paddingVertical: 18, paddingRight: 18, paddingLeft: 34, gap: 6 }}>
                      <View style={{ position: "absolute", left: 16, top: 24 }}><Dot size={9} fill="#FFD8A8" /></View>
                      <T v="captionBold" c={color.white} style={{ opacity: 0.92 }}>{tp?.title} · {monthDay(r.finished_at ?? r.created_at)}</T>
                      <Text style={{ fontFamily: font.title, fontSize: 26, lineHeight: 29, color: color.white }}>{r.title}</Text>
                      <T v="micro" c={color.white} style={{ opacity: 0.9 }}>{t("3분이면 다 봐요")}</T>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <View style={{ gap: 10 }}>
              <T v="bodyBold" c={color.text3}>{t("내 리포트")}</T>
              <View style={{ backgroundColor: color.white, borderRadius: radius.cardLg, overflow: "hidden" }}>
                {pending ? (
                  <Pressable accessibilityRole="link" disabled={!pending.clarify}
                    onPress={() => {
                      const c = pending.clarify!;
                      clearPending();
                      router.push({ pathname: "/clarify", params: { request: pending.request, question: c.question, options: JSON.stringify(c.options), hints: JSON.stringify(c.hints) } });
                    }}
                    style={[{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, paddingHorizontal: 14 }, divider(!topics?.length)]}>
                    <IconTile title={pending.request} size={42} />
                    <View style={{ flex: 1, gap: 5 }}>
                      <T v="bodyBold" style={{ fontSize: 16 }} lines={1}>{pending.request}</T>
                      {pending.clarify
                        ? <T v="captionBold" c={color.blue}>{t("질문이 하나 있어요 · 눌러서 답하기")}</T>
                        : <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                            <View style={{ flex: 1, maxWidth: 140 }}><ProgressBar value={0.03} label={t("리포트 준비하는 중")} /></View>
                            <T v="captionBold" c={color.blue}>{t("준비하는 중")}</T>
                          </View>}
                    </View>
                  </Pressable>
                ) : null}
                {(topics ?? []).map((tp, i) => {
                  const r = latest(tp.id);
                  const running = r?.status === "running";
                  const pct = running && r?.started_at ? Math.min(95, Math.round(((Date.now() - +new Date(r.started_at)) / 80000) * 100)) : 0;
                  return (
                    <SwipeRow key={tp.id} label={tp.title} onDelete={() => router.push({ pathname: "/delete-topic", params: { id: tp.id, title: tp.title } })}>
                      <Pressable accessibilityRole="link" onPress={() => {
                        // 최신 리포트를 바로 연다. 아직 없으면(첫 리포트 만드는 중 등) 주제 화면으로
                        const done = reports.find((x) => x.topic_id === tp.id && x.status === "succeeded");
                        if (done) router.push({ pathname: "/report/[id]", params: { id: done.id } });
                        else router.push({ pathname: "/topic/[id]", params: { id: tp.id } });
                      }}
                        style={[{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 72, paddingHorizontal: 14 }, divider(i >= (topics?.length ?? 0) - 1)]}>
                        <View style={{ opacity: tp.enabled ? 1 : 0.45 }}><IconTile icon={tp.icon} tint={tp.enabled ? tp.icon_color : "gray"} title={tp.title} size={42} /></View>
                        <View style={{ flex: 1, gap: running ? 5 : 2 }}>
                          <T v="bodyBold" c={tp.enabled ? color.ink : "#9A9A9A"} style={{ fontSize: 16 }}>{tp.title}</T>
                          {running ? (
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                              <View style={{ flex: 1, maxWidth: 140 }}><ProgressBar value={pct / 100} label={t("이번 주 리포트 만드는 중")} /></View>
                              <T v="captionBold" c={color.blue}>{t("만드는 중 {pct}%", { pct })}</T>
                            </View>
                          ) : (
                            <T v="caption" c={tp.enabled ? color.text3 : "#9A9A9A"}>{anon ? t("로그인하면 매주 받아요") : tp.enabled ? `${scheduleLabel(tp.cron).split(" · ")[0]} · ${t("다음은 {date}", { date: monthDay(tp.next_run_at) })}` : t("쉬는 중")}</T>
                          )}
                        </View>
                        <Pressable accessibilityRole="link" accessibilityLabel={t("{title} 설정", { title: tp.title })} hitSlop={6}
                          onPress={() => router.push({ pathname: "/topic/[id]/settings", params: { id: tp.id } })}
                          style={{ width: 40, height: 40, marginRight: -8, alignItems: "center", justifyContent: "center" }}>
                          <Icon name="gear" size={18} stroke={color.text4} />
                        </Pressable>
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
