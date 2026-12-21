// B09 리포트에 물어보기 (+ S_AskLimit: 이번 달 횟수를 다 쓴 상태)
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, ScrollViewInstance, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { B, Hand, IconButton, MicButton, T } from "../../components/ui";
import { Icon } from "../../components/Icon";
import { color, font, radius } from "../../theme/tokens";
import { ask, askRemaining, AskMessage, getReport, getTopic, listAsk, Report } from "../../lib/api";
import { useVoice } from "../../lib/voice";
import { monthDay } from "../../lib/format";
import { planName, PLANS } from "../../lib/plans";
import { t } from "../../lib/i18n";

// 답 쓰는 중: 점 3개가 차례로 튀어 오른다 (멈춘 것처럼 안 보이게)
function TypingDots() {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(anim, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: Platform.OS !== "web" }));
    loop.start();
    return () => loop.stop();
  }, [anim]);
  return (
    <View accessibilityLabel={t("답변 작성 중")} style={{ alignSelf: "flex-start", flexDirection: "row", gap: 5, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: color.white, borderRadius: radius.pill }}>
      {[0, 1, 2].map((i) => {
        const a = 0.05 + i * 0.2;
        const up = anim.interpolate({ inputRange: [0, a, a + 0.2, a + 0.4, 1], outputRange: [0, 0, -5, 0, 0] });
        const op = anim.interpolate({ inputRange: [0, a, a + 0.2, a + 0.4, 1], outputRange: [0.35, 0.35, 1, 0.35, 0.35] });
        return <Animated.View key={i} style={{ width: 7, height: 7, borderRadius: 7, backgroundColor: color.blue, opacity: op, transform: [{ translateY: up }] }} />;
      })}
    </View>
  );
}

// 예전에 JSON 꼴 그대로 저장된 답도 글만 보이게 한다
function tidy(text: string) {
  let s = text.replace(/<\/?cite[^>]*>/g, "");
  if (s.startsWith("{\"answer\"")) s = s.replace(/^\{"answer":\s*"/, "").replace(/"\s*,\s*"suggestions"[\s\S]*$/, "").replace(/\\n/g, "\n").replace(/\\"/g, '"');
  return s;
}

// 한 줄 안의 **굵게**
function Line({ text, c, bold }: { text: string; c: string; bold?: boolean }) {
  return (
    <Text style={{ flex: 1, fontFamily: bold ? font.bodyBold : font.body, fontSize: 15, lineHeight: 22, color: c }}>
      {text.split(/(\*\*[^*]+\*\*)/g).map((s, i) => s.startsWith("**") ? <B key={i} c={bold ? c : color.blue}>{s.slice(2, -2)}</B> : s)}
    </Text>
  );
}
// 답: 첫 줄은 굵은 한 줄 답, "· " 줄은 점 목록, "→ " 줄은 나에게 뜻하는 것
function Rich({ text, c }: { text: string; c: string }) {
  const lines = tidy(text).split("\n").map((x) => x.trim()).filter(Boolean);
  return (
    <View style={{ gap: 8 }}>
      {lines.map((l, i) => {
        const bullet = /^[·•\-*]\s+/.test(l);
        const arrow = l.startsWith("→");
        const body = l.replace(/^[·•\-*→]\s*/, "");
        if (bullet) return (
          <View key={i} style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ width: 5, height: 5, borderRadius: 5, marginTop: 9, backgroundColor: color.blue }} />
            <Line text={body} c={c} />
          </View>
        );
        if (arrow) return (
          <View key={i} style={{ backgroundColor: color.blueSoft, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }}>
            <Line text={body} c={color.blue} bold />
          </View>
        );
        return <Line key={i} text={l} c={c} bold={i === 0 && lines.length > 1} />;
      })}
    </View>
  );
}

export default function Ask() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const inset = useSafeAreaInsets();
  const [r, setR] = useState<Report | null>(null);
  const [msgs, setMsgs] = useState<AskMessage[]>([]);
  const [left, setLeft] = useState<{ remaining: number; limit: number; resets_at: string } | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [sugg, setSugg] = useState<string[]>([]);
  const [shown, setShown] = useState(false); // 앱: 음성 인식이 아직 없어서 표시만 (create.tsx 와 같음)
  const voice = useVoice(setQ);
  const listening = voice.listening || shown;
  const scroll = useRef<ScrollViewInstance>(null);
  // 입력칸 높이: 한 줄이면 버튼과 같은 48, 길어지면 120까지 늘어난다
  const [inputH, setInputH] = useState(48);
  const [topicTitle, setTopicTitle] = useState<string | null>(null);
  // 웹(아이폰 사파리): 키보드가 뜨면 보이는 높이에 맞춰 화면을 줄여 위쪽 제목이 밀려 올라가지 않게 한다
  const [vh, setVh] = useState<number | null>(null);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const fit = () => { setVh(vv.height); window.scrollTo(0, 0); };
    vv.addEventListener("resize", fit); vv.addEventListener("scroll", fit);
    return () => { vv.removeEventListener("resize", fit); vv.removeEventListener("scroll", fit); };
  }, []);

  useEffect(() => { getReport(id).then((x) => { setR(x); if (x?.topic_id) getTopic(x.topic_id).then((tp) => setTopicTitle(tp?.title ?? null)).catch(() => {}); }); listAsk(id).then(setMsgs); askRemaining().then(setLeft); }, [id]);
  // 제목은 주제 이름 (첫 항목 이름이 아니라)
  const subject = topicTitle ?? r?.title ?? "";
  const out = left != null && left.remaining <= 0;
  const up = left == null ? null : left.limit < PLANS.plus.ask ? "plus" : left.limit < PLANS.pro.ask ? "pro" : null; // 다음 요금제

  const send = async (text: string) => {
    const txt = text.trim(); if (!txt || busy || out) return;
    setQ(""); setBusy(true); setSugg([]);
    setMsgs((m) => [...m, { id: "u" + Date.now(), role: "user", content: txt, created_at: new Date().toISOString() }]);
    const res = await ask(id, txt);
    if (res.code === "limit") setLeft((l) => l && { ...l, remaining: 0 });
    else if (res.error) setMsgs((m) => [...m, { id: "e" + Date.now(), role: "assistant", content: t(res.error!), created_at: "" }]);
    else {
      setMsgs((m) => [...m, { id: "a" + Date.now(), role: "assistant", content: res.answer ?? "", sources: res.sources ?? null, created_at: new Date().toISOString() }]);
      setLeft((l) => l && { ...l, remaining: res.remaining ?? l.remaining });
      setSugg(res.suggestions ?? []);
    }
    setBusy(false);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={[{ flex: 1, backgroundColor: color.bg, paddingTop: inset.top }, vh ? { height: vh, maxHeight: vh } : null]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, paddingBottom: 12, paddingTop: 8, borderBottomWidth: 1, borderColor: color.line }}>
        <IconButton name="back" label={t("리포트로")} onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <T v="bodyBold" lines={1}>{t("{subject} 리포트에 물어보기", { subject })}</T>
          <T v="micro" c={out ? color.red : color.text4}>{left ? t("이번 달 {n}번 남았어요", { n: left.remaining }) : " "}</T>
        </View>
      </View>

      <ScrollView ref={scroll} contentContainerStyle={{ padding: 18, gap: 12 }} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}>
        {msgs.map((m) => m.role === "user" ? (
          <View key={m.id} style={{ alignSelf: "flex-end", maxWidth: "78%", backgroundColor: color.blue, borderRadius: 18, borderBottomRightRadius: 4, paddingHorizontal: 14, paddingVertical: 12 }}>
            <T c={color.white}>{m.content}</T>
          </View>
        ) : (
          <View key={m.id} style={{ alignSelf: "flex-start", maxWidth: "86%", gap: 8 }}>
            <Hand style={{ fontSize: 22, lineHeight: 24 }}>Ripe</Hand>
            <View style={{ backgroundColor: color.white, borderRadius: 18, borderBottomLeftRadius: 4, padding: 14, gap: 8 }}>
              <Rich text={m.content} c={color.ink} />
              {m.sources?.length ? m.sources.map((s) => (
                <Pressable key={s.url} accessibilityRole="link" onPress={() => Linking.openURL(s.url)}>
                  <T v="micro" c={color.text4} lines={1}>{s.title || s.url} <B c={color.blue}>{t("보기 →")}</B></T>
                </Pressable>
              )) : null}
            </View>
          </View>
        ))}
        {busy ? <TypingDots /> : null}
        {out ? (
          <View style={{ marginTop: 8, backgroundColor: color.blueSoft, borderRadius: radius.card, padding: 16, gap: 10 }}>
            <T v="bodyBold" style={{ fontSize: 16 }}>{t("이번 달 물어보기를 다 썼어요")}</T>
            <T v="small" c={color.text2}>{t("{date}에 {n}번이 다시 채워져요.", { date: monthDay(left?.resets_at), n: left?.limit })}{up ? " " + t("{plan}는 한 달에 {n}번까지 물어볼 수 있어요.", { plan: planName(up), n: PLANS[up].ask }) : ""}</T>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/paywall", params: { plan: up ?? "pro" } })}
              style={({ pressed }) => ({ alignSelf: "flex-start", minHeight: 40, justifyContent: "center", paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: color.blue, opacity: pressed ? 0.85 : 1 })}>
              <T v="smallBold" c={color.white}>{t("요금제 보기")}</T>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

      <View style={{ paddingHorizontal: 18, paddingTop: 10, paddingBottom: Math.max(inset.bottom, 12) + 4, gap: 10, borderTopWidth: 1, borderColor: color.line }}>
        {!out && sugg.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {sugg.map((s) => (
              <Pressable key={s} accessibilityRole="button" onPress={() => send(s)}
                style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 14, justifyContent: "center", borderRadius: radius.pill, borderWidth: 1.5, borderColor: color.blueLine, backgroundColor: color.white, opacity: pressed ? 0.7 : 1 })}>
                <T v="captionBold" c={color.blue}>{s}</T>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        <View accessibilityState={{ disabled: out }} style={{ flexDirection: "row", gap: 8, alignItems: "flex-end", opacity: out ? 0.45 : 1 }}>
          <TextInput accessibilityLabel={out ? t("질문 입력 (사용 불가)") : t("질문 입력")} value={q} onChangeText={setQ} editable={!out}
            placeholder={out ? t("{date}에 다시 물어볼 수 있어요", { date: monthDay(left?.resets_at) }) : t("궁금한 걸 물어보세요")} placeholderTextColor={color.text4} multiline
            onContentSizeChange={(e) => setInputH(Math.min(120, Math.max(48, Math.ceil(e.nativeEvent.contentSize.height) + 4)))}
            style={{ flex: 1, height: q ? inputH : 48, minHeight: 48, maxHeight: 120, borderWidth: 2, borderColor: color.line, borderRadius: radius.input, paddingHorizontal: 14, paddingTop: 11, paddingBottom: 11, fontFamily: font.body, fontSize: Platform.OS === "web" ? 16 : 15, lineHeight: 22, color: color.ink, backgroundColor: color.white }} />
          <MicButton on={listening} onPress={() => (voice.supported ? voice.toggle(q) : setShown(!shown))} label={t("말로 물어보기")} disabled={out} />
          {!out ? (
            <Pressable accessibilityRole="button" accessibilityLabel={t("보내기")} disabled={!q.trim() || busy} onPress={() => send(q)}
              style={{ width: 48, height: 48, borderRadius: radius.input, backgroundColor: q.trim() && !busy ? color.blue : color.blueLine, alignItems: "center", justifyContent: "center" }}>
              <View style={{ transform: [{ rotate: "-90deg" }] }}><Icon name="send" size={20} stroke={color.white} /></View>
            </Pressable>
          ) : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
