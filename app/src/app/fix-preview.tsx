// S_FixPreview: 말로 고치기 → 바뀌는 내용 미리 보기 → 적용
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Sheet } from "../components/Sheet";
import { ButtonPair, T } from "../components/ui";
import { color, font, radius } from "../theme/tokens";
import { applyFix, FixPreview, previewFix } from "../lib/api";
import { monthDay } from "../lib/format";

// 바뀌는 종류별 이름·색 (목업: 빼요 빨강, 언제 파랑)
const KIND = {
  remove: ["빼요", color.red],
  add: ["넣어요", color.blue],
  keep: ["그대로", color.text3],
} as const;

export default function FixPreviewSheet() {
  const { id, text } = useLocalSearchParams<{ id: string; text: string }>();
  const [p, setP] = useState<(FixPreview & { error?: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { previewFix(id, text).then(setP); }, [id, text]);

  const rows: { k: string; c: string; v: string }[] = p && !p.error ? [
    ...p.changes.map((ch) => ({ k: KIND[ch.kind][0], c: KIND[ch.kind][1], v: ch.text })),
    { k: "언제", c: color.blue, v: p.from_date ? `다음 리포트부터 (${monthDay(p.from_date)})` : "다음 리포트부터" },
  ] : [];

  return (
    <Sheet title="이렇게 고칠게요" footer={
      <ButtonPair label="적용" disabled={!p || !!p.error || busy} onCancel={() => router.back()} onPress={async () => {
        if (!p) return;
        setBusy(true);
        try { await applyFix(id, p.preview_id); router.back(); } catch { setBusy(false); }
      }} />
    }>
      <T v="small" c={color.text3}>"{text}"</T>
      {!p ? <T c={color.text4}>바뀌는 내용을 정리하고 있어요…</T> : p.error ? <T c={color.red}>{p.error}</T> : (
        <View style={{ backgroundColor: color.white, borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 6 }}>
          {rows.map((r, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", paddingVertical: 10, borderBottomWidth: i < rows.length - 1 ? 1 : 0, borderColor: color.divider }}>
              <Text style={{ width: 52, flexShrink: 0, fontFamily: font.bodyBold, fontSize: 15, lineHeight: 22, color: r.c }}>{r.k}</Text>
              <Text style={{ flex: 1, fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.ink }}>{r.v}</Text>
            </View>
          ))}
        </View>
      )}
    </Sheet>
  );
}
