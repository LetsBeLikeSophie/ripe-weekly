// 의견 보내기: 한 줄 적어 보내면 DB에 저장 (운영자가 주간으로 모아 읽는다)
import { useState } from "react";
import { TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Sheet } from "../components/Sheet";
import { Button, StatusLine, T } from "../components/ui";
import { color, font, radius } from "../theme/tokens";
import { sendAppFeedback } from "../lib/api";
import { t } from "../lib/i18n";

export default function Feedback() {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const send = async () => {
    if (!text.trim()) return;
    setBusy(true); setErr(null);
    try { await sendAppFeedback(text.trim(), from); setDone(true); setTimeout(() => router.back(), 900); }
    catch { setErr(t("보내지 못했어요. 잠시 뒤에 다시 해 주세요")); }
    setBusy(false);
  };

  return (
    <Sheet title={t("의견 보내기")} footer={
      <View style={{ flexDirection: "row" }}><Button label={t("보내기")} onPress={send} loading={busy} disabled={!text.trim() || done} /></View>
    }>
      <TextInput accessibilityLabel={t("의견 적기")} value={text} onChangeText={setText} multiline maxLength={2000} autoFocus
        placeholder={t("불편한 점, 바라는 것 무엇이든")} placeholderTextColor={color.text4}
        style={{ minHeight: 110, borderWidth: 2, borderColor: color.blue, borderRadius: radius.card, padding: 14,
          fontFamily: font.body, fontSize: 16, lineHeight: 24, color: color.ink, backgroundColor: color.white, textAlignVertical: "top" }} />
      {done ? <StatusLine text={t("고마워요. 잘 받았어요")} /> : null}
      {err ? <T v="small" c={color.red}>{err}</T> : null}
    </Sheet>
  );
}
