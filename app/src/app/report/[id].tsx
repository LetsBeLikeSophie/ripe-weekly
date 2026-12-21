// B08 리포트 (새 항목이 없으면 B12 조용한 주, 실패하면 S_Fail)
import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { B, Button, Card, CheckBox, ChoiceCard, Chip, Hand, IconButton, STAGE_LABEL, StageTag, StatusLine, T, TextButton, Title, WeekBars } from "../../components/ui";
import { Icon } from "../../components/Icon";
import { byStage, TrendCurve } from "../../components/TrendCurve";
import { color, font, radius, space } from "../../theme/tokens";
import { getReport, getTopic, isAnonymous, ItemTrend, itemTrends, listFeedback, listReports, markRead, removeFeedback, Report, runTopic, sendFeedback, Topic } from "../../lib/api";
import { md } from "../../lib/format";
import { t } from "../../lib/i18n";

// 언어가 바뀔 수 있어서 그릴 때마다 만든다
const CHIPS = () => [
  ["good", t("딱 좋아요")], ["too_long", t("너무 길어요")], ["too_hard", t("너무 어려워요")],
  ["deeper", t("더 깊게 보고 싶어요")], ["known", t("이미 아는 거예요")], ["not_me", t("나랑 안 맞아요")],
] as const;

// 출처 제목 다듬기: "기사 제목 < 유통 < 경제 < 기사본문 - 남도일보" → "기사 제목 · 남도일보"
function cleanTitle(raw: string) {
  let s = (raw ?? "").trim();
  let site = "";
  const m = s.match(/\s[-|–—]\s([^-|–—<]{1,24})$/);
  if (m) { site = m[1].trim(); s = s.slice(0, m.index).trim(); }
  s = s.split(" < ")[0].trim();
  return site && site !== s ? `${s} · ${site}` : s;
}
const SUGGEST = () => [
  ["new", t("새로 찾은 것 받아 보기"), t("요즘 새로 늘고 있는 얘기를 새 리포트로 받아 볼까요?"), t("새로 찾은 것을 새 리포트로 만들게요")],
  ["wide", t("범위 넓히기"), t("지금 주제 옆 분야까지 같이 봐요"), t("다음 리포트부터 범위를 넓혀 볼게요")],
  ["abroad", t("해외 먼저 보기"), t("해외에서 뜨는 걸 국내보다 먼저 알려 드려요"), t("다음 리포트부터 해외도 먼저 볼게요")],
  ["slow", t("2주에 한 번으로 줄이기"), t("조용한 분야라면 덜 자주, 더 꽉 차게 받아요"), t("2주에 한 번으로 바꿀게요")],
] as const;

export default function ReportScreen() {
  const { id, first } = useLocalSearchParams<{ id: string; first?: string }>();
  const inset = useSafeAreaInsets();
  const [rep, setRep] = useState<Report | null>(null);
  const [topic, setTopic] = useState<Topic | null>(null);
  const [trends, setTrends] = useState<Record<string, ItemTrend>>({});
  const [chips, setChips] = useState<Record<string, boolean>>({});
  const [sug, setSug] = useState<string | null>(null);
  const [anon, setAnon] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [past, setPast] = useState<Report[]>([]);
  const [srcOpen, setSrcOpen] = useState<Record<string, boolean>>({}); // 출처 여러 곳 펼침

  useEffect(() => {
    (async () => {
      const r = await getReport(id);
      setRep(r);
      if (!r) return;
      markRead(id);
      // 전에 고른 피드백 칩·바꿔 보기 그대로 보이게
      listFeedback(id).then((fb) => {
        setChips(Object.fromEntries(fb.filter((f) => f.kind === "chip").map((f) => [f.value, true])));
        const s = fb.find((f) => f.value.startsWith("suggest:"));
        setSug(s ? s.value.slice(8) : null);
      }).catch(() => {});
      const [tp, tr, a] = await Promise.all([getTopic(r.topic_id), itemTrends(r.topic_id), isAnonymous()]);
      setTopic(tp); setTrends(tr); setAnon(a);
      if (r.payload?.quiet) {
        // 같은 주제의 지난 리포트 (최근 4주 읽은 양, 몇 주째 조용한지)
        const all = await listReports(r.topic_id).catch(() => [] as Report[]);
        setPast(all.filter((x) => x.status === "succeeded" && x.created_at <= r.created_at));
      }
    })();
  }, [id]);

  if (!rep) return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  const p = rep.payload;
  // 곡선 목록과 본문 모두 상태순 (새로 등장 → 뜨는 중 → 정점 → 식는 중)
  const items = byStage(p?.items ?? []);
  // 몇 주째 조용한지 (최근 리포트부터 연속으로 quiet), 최근 4주 읽은 글 수
  let quietWeeks = 0;
  for (const x of past) { if (x.payload?.quiet) quietWeeks++; else break; }
  const readBars = past.slice(0, 4).reverse().map((x) => x.docs_read ?? 0);
  const head = `${topic?.title ?? ""} · ${md(rep.created_at)} · ${t("{n}분", { n: items.length ? 3 : 1 })}`;

  const header = (
    <View style={{ paddingTop: inset.top + 4, paddingHorizontal: 16, paddingBottom: 6, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <IconButton name="back" label={t("받은 리포트로")} onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))} />
      <T v="label" style={{ flexShrink: 1, textAlign: "center" }} lines={1}>{head}</T>
      {p?.quiet ? <View style={{ width: 44 }} /> : <View style={{ flexDirection: "row", gap: 6 }}>
        {rep.status === "succeeded" ? <IconButton name="share" label={t("이 리포트 공유하기")} onPress={() => router.push({ pathname: "/share", params: { id } })} /> : null}
        {rep.status === "succeeded" ? <IconButton name="chat" tone="soft" label={t("이 리포트에 물어보기")} onPress={() => router.push({ pathname: "/ask/[id]", params: { id } })} /> : <View style={{ width: 44 }} />}
      </View>}
    </View>
  );

  // ---- 못 만들었을 때 (S_Fail) ----
  if (rep.status === "failed") {
    const retry = async () => {
      setRetrying(true);
      const r = await runTopic(rep.topic_id);
      if (r.report_id) router.replace({ pathname: "/generating", params: { topicId: rep.topic_id } });
      else { setRetrying(false); if (r.code === "week_full") router.push({ pathname: "/limit", params: { week: "1" } }); else if (r.code === "login") router.push("/login"); }
    };
    return (
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        {header}
        <View style={{ flex: 1, paddingHorizontal: space.screenX, gap: 14, paddingBottom: inset.bottom + 24 }}>
          <Title>{t("이번 리포트를\n못 만들었어요.")}</Title>
          <Card>
            <T>{t("글을 모으다가 연결이 끊겼어요. ")}<B>{t("1시간 뒤에 알아서 다시")}</B>{t(" 해 볼게요.")}</T>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icon name="check" size={16} stroke={color.text3} width={2.6} />
              <T v="caption" c={color.text3}>{t("못 만든 회차는 횟수에 안 세요")}</T>
            </View>
          </Card>
          <View style={{ flexGrow: 1 }} />
          <View style={{ flexDirection: "row" }}><Button label={t("지금 다시 해 보기")} icon={<Icon name="refresh" size={18} stroke={color.white} />} loading={retrying} onPress={retry} /></View>
          <View style={{ flexDirection: "row" }}><Button kind="secondary" label={t("지난 리포트 보기")} onPress={() => router.replace({ pathname: "/topic/[id]", params: { id: rep.topic_id } })} /></View>
        </View>
      </View>
    );
  }

  const feedback = (key: string) => {
    const on = !chips[key];
    setChips({ ...chips, [key]: on });
    if (on) sendFeedback(id, key); else removeFeedback(id, key);
  };
  const suggest = (k: string) => {
    if (sug) removeFeedback(id, `suggest:${sug}`);
    if (sug === k) { setSug(null); return; }
    setSug(k); sendFeedback(id, `suggest:${k}`, "text");
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      {header}
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.screenX, paddingTop: 6, paddingBottom: inset.bottom + 40, gap: 16 }}>
        {p?.quiet ? (
          // ---- 조용한 주 (B12) ----
          <>
            <Title>{quietWeeks > 1 ? t("{n}주째\n조용해요.", { n: quietWeeks }) : t("이번 주는\n조용해요.")}</Title>
            <Card style={{ gap: 10, paddingVertical: 14 }}>
              <T v="small">{t("그래도 이번 주 ")}<B c={color.blue}>{t("글 {n}개", { n: rep.docs_read ?? 0 })}</B>, <B c={color.blue}>{t("출처 {n}곳", { n: rep.sources_count ?? 0 })}</B>{t("을 다 읽었어요. 새로 뜬 건 없었어요.")}</T>
              {readBars.length > 1 ? (
                <View accessibilityLabel={t("최근 {n}주 읽은 글 수: {list}", { n: readBars.length, list: readBars.join(", ") })} style={{ flexDirection: "row", alignItems: "flex-end", gap: 6, height: 36 }}>
                  {readBars.map((v, i) => (
                    <View key={i} style={{ width: 22, height: Math.max(3, Math.round((36 * v) / Math.max(1, ...readBars))), borderRadius: 4, backgroundColor: i === readBars.length - 1 ? color.blue : color.barIdle }} />
                  ))}
                  <T v="micro" c={color.text4} style={{ marginLeft: 6 }}>{t("최근 {n}주 읽은 양", { n: readBars.length })}</T>
                </View>
              ) : null}
              {items.length ? (
                <View style={{ gap: 4, borderTopWidth: 1, borderColor: color.divider, paddingTop: 10 }}>
                  {items.slice(0, 3).map((it) => (
                    <T key={it.name} v="caption" c={it.stage === "cooling" ? color.text3 : color.ink}><B>{it.name}</B> · {t(STAGE_LABEL[it.stage] ?? it.stage)}</T>
                  ))}
                </View>
              ) : null}
              {p.tldr ? <T v="caption" c={color.text2}>{p.tldr}</T> : null}
            </Card>
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", gap: 8, alignItems: "baseline" }}>
                <Text accessibilityRole="header" style={{ fontFamily: font.title, fontSize: 22, color: color.ink }}>{t("이렇게 바꿔 볼까요?")}</Text>
                <Hand style={{ fontSize: 20 }}>{t("눌러서 고르기")}</Hand>
              </View>
              {SUGGEST().map(([k, title, desc]) => {
                const on = sug === k;
                return (
                  <ChoiceCard key={k} role="button" on={on} onPress={() => suggest(k)}
                    style={{ paddingVertical: 12, paddingHorizontal: 14, gap: 2 }}>
                    <T v="bodyBold" c={on ? color.white : color.ink}>{title}</T>
                    <T v="caption" c={on ? color.white : color.ink} style={{ opacity: 0.85 }}>{desc}</T>
                  </ChoiceCard>
                );
              })}
              {sug ? <StatusLine text={SUGGEST().find((s) => s[0] === sug)![3]} /> : null}
            </View>
          </>
        ) : (
          <>
            <Text accessibilityRole="header" style={{ fontFamily: font.title, fontSize: 48, lineHeight: 51, color: color.blue }}>{p?.headline}</Text>

            <View style={{ backgroundColor: color.white, borderRadius: radius.card, padding: 16, borderWidth: 2, borderColor: color.blue, gap: 6 }}>
              <Hand style={{ fontSize: 24 }}>{t("바쁘면 이것만")}</Hand>
              <T v="bodyBold" style={{ fontSize: 16, lineHeight: 26 }}>{p?.tldr}</T>
            </View>

            <ReadVolume rep={rep} />

            {items.some((it) => trends[it.name]?.pos != null) ? (
              <Card style={{ gap: 6 }}>
                <T v="bodyBold">{t("지금 어디쯤일까")}</T>
                <TrendCurve items={items.filter((it) => trends[it.name]?.pos != null).map((it) => ({ name: it.name, stage: it.stage, pos: trends[it.name]!.pos! }))} />
              </Card>
            ) : null}

            {items.map((it) => {
              const bars = trends[it.name]?.mentions ?? [];
              return (
                <View key={it.name} style={{ backgroundColor: color.white, borderRadius: radius.card, padding: 16, gap: 10 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                    <Text accessibilityRole="header" style={{ fontFamily: font.title, fontSize: 22, flexShrink: 1 }}>{it.name}</Text>
                    <StageTag stage={it.stage} />
                  </View>
                  {bars.length > 1 ? (
                    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 12 }}>
                      <WeekBars values={bars} stage={it.stage} />
                      <T v="micro" c={color.text4}>{t("지난 {n}주\n언급 흐름", { n: bars.length })}</T>
                    </View>
                  ) : null}
                  <T v="small" c={color.text2} style={{ lineHeight: 22 }}>{it.desc}</T>
                  {it.angle || it.term ? (
                    <View style={{ backgroundColor: color.bg, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, gap: 4 }}>
                      {it.angle ? <T v="caption">{it.angle}</T> : null}
                      {it.term ? <T v="caption"><B>{it.term.word}</B> = {it.term.meaning}</T> : null}
                    </View>
                  ) : null}
                  {/* 출처: 한 곳이면 바로 열기, 여러 곳이면 눌러서 전부 펼치기 */}
                  {it.sources.length > 1 ? (
                    <View style={{ gap: 6 }}>
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: !!srcOpen[it.name] }} onPress={() => setSrcOpen({ ...srcOpen, [it.name]: !srcOpen[it.name] })}
                        style={{ flexDirection: "row", alignItems: "center", gap: 4, minHeight: 28 }}>
                        <T v="microBold" c={color.blue}>{t("출처 {n}곳", { n: it.sources.length })}</T>
                        <View style={{ transform: [{ rotate: srcOpen[it.name] ? "180deg" : "0deg" }] }}><Icon name="chevronDown" size={14} stroke={color.blue} width={2.4} /></View>
                      </Pressable>
                      {srcOpen[it.name] ? it.sources.map((sr, k) => (
                        <Pressable key={`${sr.url}${k}`} accessibilityRole="link" onPress={() => sr.url && Linking.openURL(sr.url)}>
                          <T v="micro" c={color.text3} lines={2}>{cleanTitle(sr.title)} <B c={color.blue}>{t("보기 →")}</B></T>
                        </Pressable>
                      )) : null}
                    </View>
                  ) : it.link || it.sources[0]?.url ? (
                    <Pressable accessibilityRole="link" onPress={() => Linking.openURL((it.link || it.sources[0]?.url)!)}>
                      <T v="micro" c={color.text4} lines={2}>{t("출처 {n}곳", { n: Math.max(1, it.sources.length) })} · {cleanTitle(it.sources[0]?.title ?? "")} <B c={color.blue}>{t("보기 →")}</B></T>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}

            {p?.watch_next ? (
              <View style={{ borderWidth: 2, borderStyle: "dashed", borderColor: color.blue, borderRadius: radius.card, padding: 16, gap: 6 }}>
                <Hand style={{ fontSize: 24 }}>{t("다음에 지켜볼 것")}</Hand>
                <T v="small" style={{ lineHeight: 22 }}>{p.watch_next}</T>
              </View>
            ) : null}
          </>
        )}

        {p?.quiet ? null : <>
        <T v="micro" c={color.text4} style={{ lineHeight: 19 }}>{t("AI가 공개된 자료를 읽고 정리한 리포트예요. 틀린 내용이 있을 수 있어요. 투자·창업 조언이 아니에요.")}</T>

        <View style={{ borderTopWidth: 2, borderColor: color.ink, paddingTop: 18, gap: 10 }}>
          <Text style={{ fontFamily: font.title, fontSize: 22 }}>{t("이번 리포트 어땠어요?")}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {CHIPS().map(([k, label]) => <Chip key={k} label={label} on={!!chips[k]} onPress={() => feedback(k)} />)}
          </View>
          {/* 로그인 전엔 다음 리포트가 없으니 매주 받기를 시작하면 반영된다고 말한다 */}
          {CHIPS().some(([k]) => chips[k]) ? <StatusLine text={anon ? t("매주 받기를 시작하면 반영할게요") : t("다음 리포트부터 반영할게요")} /> : null}
          {/* 보기 설정: 용어를 원어도 같이 (피드백 칩과 따로) */}
          <CheckBox on={!!chips.names_original} onPress={() => feedback("names_original")} box={{ size: 20, round: 5, mark: 13 }} minHeight={40}>
            <T v="caption" c={color.text2} style={{ flex: 1 }}>{t("원어도 같이 보기")}</T>
          </CheckBox>
        </View>

        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/ask/[id]", params: { id } })}
          style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: color.white, borderRadius: radius.card, padding: 16 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: color.blueSoft, alignItems: "center", justifyContent: "center" }}><Icon name="chat" size={20} stroke={color.blue} /></View>
          <View style={{ flex: 1 }}>
            <T v="bodyBold">{t("더 궁금한 게 있어요")}</T>
            <T v="caption" c={color.text3}>{t("예: 우리 가게에 맞을까?")}</T>
          </View>
        </Pressable>
        </>}

        {anon || first === "1" ? (
          <View style={{ backgroundColor: color.blue, borderRadius: 22, padding: 20, gap: 10 }}>
            <Text style={{ fontFamily: font.title, fontSize: 24, lineHeight: 29, color: color.white }}>{t("이 주제, 매주\n새로 받아 볼까요?")}</Text>
            <T v="small" c={color.white} style={{ lineHeight: 22 }}>{t("매주 다시 읽고 지난주와 비교해서 보내 드려요. 7일 동안 무료고, 결제는 체험이 끝날 때 정하면 돼요.")}</T>
            <Pressable accessibilityRole="button" onPress={() => router.push("/login")}
              style={{ marginTop: 4, height: 52, borderRadius: radius.pill, backgroundColor: color.white, alignItems: "center", justifyContent: "center" }}>
              <T v="bodyBold" c={color.blue} style={{ fontSize: 16 }}>{t("매주 받기 시작")}</T>
            </Pressable>
          </View>
        ) : null}

        {/* 홈에서 바로 최신 리포트가 열리므로, 지난 리포트 목록(설정 포함)은 여기서 들어간다 */}
        {!anon ? <TextButton label={t("지난 리포트")} underline onPress={() => router.push({ pathname: "/topic/[id]", params: { id: rep.topic_id } })} /> : null}
      </ScrollView>
    </View>
  );
}

// "이번에 글 N개, 출처 N곳을 읽었어요" + 출처 종류 막대
function ReadVolume({ rep }: { rep: Report }) {
  const b = rep.source_breakdown ?? {};
  const parts = [["news", t("뉴스"), color.blue], ["sns", "SNS", "#7FA0DC"], ["overseas", t("해외"), "#C9935C"], ["other", t("기타"), "#C9C9C2"]]
    .map(([k, label, c]) => ({ label, c, n: Number(b[k] ?? 0) })).filter((x) => x.n > 0);
  const total = parts.reduce((a, x) => a + x.n, 0);
  return (
    <Card style={{ gap: 10 }}>
      <T>{t("이번에 ")}<B c={color.blue}>{t("글 {n}개", { n: rep.docs_read ?? 0 })}</B>, <B c={color.blue}>{t("출처 {n}곳", { n: rep.sources_count ?? 0 })}</B>{t("을 읽었어요")}</T>
      {total > 0 ? (
        <>
          <View accessibilityLabel={parts.map((x) => `${x.label} ${Math.round((x.n / total) * 100)}%`).join(", ")} style={{ flexDirection: "row", height: 14, borderRadius: radius.pill, overflow: "hidden", gap: 2 }}>
            {parts.map((x) => <View key={x.label} style={{ flex: x.n, backgroundColor: x.c }} />)}
          </View>
          <View style={{ flexDirection: "row", gap: 14 }}>
            {parts.map((x) => (
              <View key={x.label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <View style={{ width: 9, height: 9, borderRadius: 3, backgroundColor: x.c }} />
                <T v="micro" c="#444444">{x.label}</T>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </Card>
  );
}
