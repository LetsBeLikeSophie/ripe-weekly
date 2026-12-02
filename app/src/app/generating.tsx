// B03 만드는 중: 리포트를 돌리고 끝날 때까지 기다린다 (앱을 닫아도 서버에서 계속 만든다)
import { useEffect, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import * as Notifications from "expo-notifications";
import { router, useLocalSearchParams } from "expo-router";
import { Brand, Button, Hand, IconButton, Screen, Spacer, T, Title } from "../components/ui";
import { RipeMark } from "../components/RipeMark";
import { Icon } from "../components/Icon";
import { color, font, radius } from "../theme/tokens";
import { createTopic, getReport, isAnonymous, runTopic } from "../lib/api";
import { registerPush } from "../lib/push";
import { clearPending, newId, setPending } from "../lib/pending";
import { t } from "../lib/i18n";

const EXPECT_MS = 80_000; // 첫 조사 평균 시간
const FILL = "#C9D7F2"; // 진행 채움 (목업 값)
const INK = color.blueInk; // 진행 상자 글자 (목업 값)
const STEPS = () => [t("국내 뉴스·SNS 찾아보기"), t("해외에서 넘어오는 것 확인하기"), t("3분 분량으로 정리하기")];

export default function Generating() {
  // 만들기 버튼을 누르면 바로 이 화면으로 온다: request 가 있으면 여기서 리포트 설정부터 만든다
  const params = useLocalSearchParams<{ topicId?: string; first?: string; request?: string; answer?: string }>();
  const { first } = params;
  const [topicId, setTopicId] = useState<string | null>(params.topicId ?? null);
  const [progress, setProgress] = useState(0.04);
  const [reportId, setReportId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [anon, setAnon] = useState(false);
  const [docs, setDocs] = useState(0);
  const started = useRef(Date.now());

  // 알림: 웹은 없음. 앱은 아직 허용 안 했을 때만 받기 버튼을 보여 준다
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

  useEffect(() => {
    if (topicId || !params.request) return;
    let alive = true;
    (async () => {
      const id = newId();
      setPending({ id, request: params.request!, at: Date.now() });
      const res = await createTopic(params.request!, params.answer || undefined, id);
      // 화면을 떠났어도 질문이 필요하면 홈에서 이어서 답할 수 있게 남긴다
      if (res.clarify && !alive) setPending({ request: params.request!, at: Date.now(), clarify: { question: res.clarify.question, options: res.clarify.options, hints: res.clarify.hints ?? [] } });
      else clearPending();
      if (!alive) return;
      if (res.code === "limit") return router.replace({ pathname: "/limit", params: { request: params.request!, answer: params.answer ?? "" } });
      if (res.code === "week_full") return router.replace({ pathname: "/limit", params: { week: "1" } });
      if (res.code === "trial_expired") return router.replace("/trial-end");
      if (res.code === "login") return router.replace("/login");
      if (res.error) return setErr(t(res.error));
      if (res.clarify) return router.replace({ pathname: "/clarify", params: { request: params.request!, question: res.clarify.question, options: JSON.stringify(res.clarify.options), hints: JSON.stringify(res.clarify.hints ?? []) } });
      if (res.topic) setTopicId(res.topic.id);
    })();
    return () => { alive = false; };
  }, [topicId, params.request, params.answer]);

  useEffect(() => {
    if (!topicId) return;
    let alive = true;
    (async () => {
      const r = await runTopic(topicId);
      if (!alive) return;
      if (r.code === "trial_expired") return router.replace("/trial-end");
      if (r.code === "login") return router.replace("/login");
      if (r.code === "week_full") return router.replace({ pathname: "/limit", params: { week: "1" } });
      if (!r.report_id) return setErr(r.error ? t(r.error) : t("리포트를 시작하지 못했어요"));
      started.current = Date.now();
      setReportId(r.report_id);
    })();
    return () => { alive = false; };
  }, [topicId]);

  useEffect(() => {
    if (!reportId) return;
    const iv = setInterval(async () => {
      const elapsed = Date.now() - started.current;
      setProgress(Math.min(0.95, 0.04 + 0.91 * (1 - Math.exp(-elapsed / (EXPECT_MS / 2)))));
      const rep = await getReport(reportId);
      if (rep?.docs_read) setDocs(rep.docs_read);
      if (rep && (rep.status === "succeeded" || rep.status === "failed")) {
        clearInterval(iv);
        setProgress(1);
        router.replace({ pathname: "/report/[id]", params: { id: reportId, first: first ?? "0" } });
      }
    }, 3000);
    return () => clearInterval(iv);
  }, [reportId, first]);

  const step = progress < 0.4 ? 0 : progress < 0.8 ? 1 : 2;
  const pct = Math.round(progress * 100);

  return (
    <Screen>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginLeft: -6 }}>
        <IconButton name="back" label={t("홈으로 (계속 만들어요)")} onPress={() => router.replace("/home")} />
        <View style={{ flex: 1, marginTop: -8 }}><Brand /></View>
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 8 }}>
        <Title>{first === "1" ? t("첫 리포트\n만드는 중") : t("리포트\n만드는 중")}</Title>
        <RipeMark size={76} speed={1800} />
      </View>

      <View accessibilityRole="progressbar" accessibilityLabel={t("리포트 만드는 중")} accessibilityValue={{ min: 0, max: 100, now: pct }}
        style={{ overflow: "hidden", borderRadius: radius.cardLg, backgroundColor: color.blueSoft, borderWidth: 2, borderColor: color.blue, paddingVertical: 16, paddingHorizontal: 18, gap: 4 }}>
        <View style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${pct}%`, backgroundColor: FILL }} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <T v="bodyBold" c={INK}>{docs > 0 ? t("글 {n}개 읽었어요", { n: docs }) : t("읽고 정리하는 중")}</T>
          <Text style={{ fontFamily: font.title, fontSize: 30, color: color.blue }}>{pct}%</Text>
        </View>
        <T v="caption" c={INK}>{push === "on" ? t("다 되면 알림으로 알려 드려요 · 홈으로 가도 계속 만들어요") : t("홈으로 가도 계속 만들어요")}</T>
      </View>

      <View style={{ backgroundColor: color.white, borderRadius: radius.card, padding: 18, gap: 16 }}>
        {STEPS().map((s, i) => (
          <View key={s} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: i < step ? color.blue : "transparent", borderWidth: i < step ? 0 : i === step ? 3 : 2, borderColor: i === step ? color.blue : color.grabberDark }}>
              {i < step ? <Icon name="check" size={14} stroke={color.white} width={3} /> : null}
            </View>
            <T v={i === step ? "bodyBold" : "body"} c={i > step ? color.text4 : color.ink}>{i === step ? `${s}…` : s}</T>
          </View>
        ))}
      </View>

      <View style={{ borderWidth: 2, borderStyle: "dashed", borderColor: color.blue, borderRadius: radius.card, padding: 16, gap: 10 }}>
        <Hand style={{ fontSize: 24, lineHeight: 26 }}>{t("기다리는 동안")}</Hand>
        <T v="body" style={{ lineHeight: 24 }}>{t("리포트가 오면 항목마다 출처 링크가 붙어 있어요. 궁금한 건 리포트 아래에서 바로 물어볼 수 있어요.")}</T>
        {/* 알림: 로그인 전이면 로그인으로, 앱이면 알림 허용. 웹은 보낼 알림이 아직 없어서 버튼 없음 */}
        {anon ? <View style={{ flexDirection: "row" }}><Button kind="secondary" label={t("다 되면 알려 주세요")} onPress={() => router.push("/login")} /></View>
          : push === "ask" ? <View style={{ flexDirection: "row" }}><Button kind="secondary" label={t("다 되면 알림 받기")} onPress={askPush} /></View> : null}
      </View>

      {err ? (
        <View style={{ gap: 8 }}>
          <T v="small" c={color.red}>{err}</T>
          <View style={{ flexDirection: "row" }}><Button kind="secondary" label={topicId ? t("리포트로 가기") : t("다시 적기")} onPress={() => topicId ? router.replace("/home") : router.canGoBack() ? router.back() : router.replace("/create")} /></View>
        </View>
      ) : null}
      <Spacer />
    </Screen>
  );
}
