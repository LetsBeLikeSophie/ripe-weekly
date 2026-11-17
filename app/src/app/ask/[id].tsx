// B09 리포트에 물어보기 (+ S_AskLimit: 이번 달 횟수를 다 쓴 상태)
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, ScrollViewInstance, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Hand, IconButton, T } from "../../components/ui";
import { Icon } from "../../components/Icon";
import { color, font, radius } from "../../theme/tokens";
import { ask, askRemaining, AskMessage, getReport, listAsk, Report } from "../../lib/api";
import { monthDay } from "../../lib/format";

// **굵게** 만 지원하는 아주 작은 표시기 (답변은 서버에서 짧은 문단·목록으로 온다)
function Rich({ text, c }: { text: string; c: string }) {
  return (
    <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 23, color: c }}>
      {text.split(/(\*\*[^*]+\*\*)/g).map((s, i) => s.startsWith("**") ? <Text key={i} style={{ fontFamily: font.bodyBold, color: color.blue }}>{s.slice(2, -2)}</Text> : s)}
    </Text>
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
  const [listening, setListening] = useState(false); // 음성 입력은 아직 표시만 (create.tsx 와 같음)
  const scroll = useRef<ScrollViewInstance>(null);

  useEffect(() => { getReport(id).then(setR); listAsk(id).then(setMsgs); askRemaining().then(setLeft); }, [id]);
  const subject = r?.payload?.items[0]?.name ?? r?.title ?? "";
  const out = left != null && left.remaining <= 0;

  const send = async (text: string) => {
    const t = text.trim(); if (!t || busy || out) return;
    setQ(""); setBusy(true); setSugg([]);
    setMsgs((m) => [...m, { id: "u" + Date.now(), role: "user", content: t, created_at: new Date().toISOString() }]);
    const res = await ask(id, t);
    if (res.code === "limit") setLeft((l) => l && { ...l, remaining: 0 });
    else if (res.error) setMsgs((m) => [...m, { id: "e" + Date.now(), role: "assistant", content: res.error!, created_at: "" }]);
    else {
      setMsgs((m) => [...m, { id: "a" + Date.now(), role: "assistant", content: res.answer ?? "", sources: res.sources ?? null, created_at: new Date().toISOString() }]);
      setLeft((l) => l && { ...l, remaining: res.remaining ?? l.remaining });
      setSugg(res.suggestions ?? []);
    }
    setBusy(false);
    setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: color.bg, paddingTop: inset.top }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 18, paddingBottom: 12, paddingTop: 8, borderBottomWidth: 1, borderColor: color.line }}>
        <IconButton name="back" label="리포트로" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <T v="bodyBold" lines={1}>{subject} 리포트에 물어보기</T>
          <T v="micro" c={out ? color.red : color.text4}>{left ? `이번 달 ${left.remaining}번 남았어요` : " "}</T>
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
                  <T v="micro" c={color.text4} lines={1}>{s.title || s.url} <Text style={{ fontFamily: font.bodyBold, color: color.blue }}>보기 →</Text></T>
                </Pressable>
              )) : m.created_at ? <T v="micro" c={color.text4}>이번 리포트 내용을 바탕으로 답했어요</T> : null}
            </View>
          </View>
        ))}
        {busy ? (
          <View accessibilityLabel="답변 작성 중" style={{ alignSelf: "flex-start", flexDirection: "row", gap: 4, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: color.white, borderRadius: radius.pill }}>
            {[1, 0.6, 0.3].map((o, i) => <View key={i} style={{ width: 7, height: 7, borderRadius: 7, backgroundColor: color.blue, opacity: o }} />)}
          </View>
        ) : null}
        {out ? (
          <View style={{ marginTop: 8, backgroundColor: color.blueSoft, borderRadius: radius.card, padding: 16, gap: 10 }}>
            <T v="bodyBold" style={{ fontSize: 16 }}>이번 달 물어보기를 다 썼어요</T>
            <T v="small" c={color.text2}>{monthDay(left?.resets_at)}에 {left?.limit}번이 다시 채워져요. 플러스는 한 달에 30번까지 물어볼 수 있어요.</T>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/paywall", params: { plan: "plus" } })}
              style={({ pressed }) => ({ alignSelf: "flex-start", minHeight: 40, justifyContent: "center", paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: color.blue, opacity: pressed ? 0.85 : 1 })}>
              <T v="smallBold" c={color.white}>요금제 보기</T>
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
                <T v="caption" c={color.blue} style={{ fontFamily: font.bodyBold }}>{s}</T>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        <View accessibilityState={{ disabled: out }} style={{ flexDirection: "row", gap: 8, alignItems: "flex-end", opacity: out ? 0.45 : 1 }}>
          <TextInput accessibilityLabel={out ? "질문 입력 (사용 불가)" : "질문 입력"} value={q} onChangeText={setQ} editable={!out}
            placeholder={out ? `${monthDay(left?.resets_at)}에 다시 물어볼 수 있어요` : "궁금한 걸 물어보세요"} placeholderTextColor={color.text4} multiline
            style={{ flex: 1, minHeight: 48, maxHeight: 120, borderWidth: 2, borderColor: color.line, borderRadius: radius.input, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 10, fontFamily: font.body, fontSize: 15, color: color.ink, backgroundColor: color.white }} />
          <Pressable accessibilityRole="button" accessibilityLabel={listening ? "말하기 멈추기" : "말로 물어보기"} accessibilityState={{ selected: listening, disabled: out }} disabled={out}
            onPress={() => setListening(!listening)}
            style={{ width: 48, height: 48, borderRadius: radius.input, backgroundColor: listening ? color.blue : color.blueSoft, alignItems: "center", justifyContent: "center" }}>
            <Icon name="mic" size={22} stroke={listening ? color.white : color.blue} />
          </Pressable>
          {!out ? (
            <Pressable accessibilityRole="button" accessibilityLabel="보내기" disabled={!q.trim() || busy} onPress={() => send(q)}
              style={{ width: 48, height: 48, borderRadius: radius.input, backgroundColor: q.trim() && !busy ? color.blue : color.blueLine, alignItems: "center", justifyContent: "center" }}>
              <View style={{ transform: [{ rotate: "-90deg" }] }}><Icon name="send" size={20} stroke={color.white} /></View>
            </Pressable>
          ) : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
