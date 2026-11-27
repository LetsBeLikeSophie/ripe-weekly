// B_Clarify: 엔진이 되물은 질문 하나 (선택지 3~4개)
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Sheet } from "../components/Sheet";
import { Button, ChoiceCard, Hand, T, Title } from "../components/ui";
import { color } from "../theme/tokens";
import { listTopics } from "../lib/api";
import { t } from "../lib/i18n";

type Opt = { label: string; hint?: string };
function parseOptions(raw?: string): Opt[] {
  try {
    const a = JSON.parse(raw || "[]");
    if (!Array.isArray(a)) return [];
    return a.map((o: unknown) => typeof o === "string" ? { label: o }
      : { label: String((o as any)?.label ?? ""), hint: (o as any)?.hint ? String((o as any).hint) : undefined }).filter((o) => o.label);
  } catch { return []; }
}

export default function Clarify() {
  const p = useLocalSearchParams<{ request: string; question: string; options: string; hints?: string }>();
  const hints: unknown[] = (() => { try { const h = JSON.parse(p.hints || "[]"); return Array.isArray(h) ? h : []; } catch { return []; } })();
  const options = parseOptions(p.options).map((o, i) => ({ ...o, hint: o.hint ?? (typeof hints[i] === "string" && hints[i] ? (hints[i] as string) : undefined) }));
  const [pick, setPick] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [first, setFirst] = useState(true);
  useEffect(() => { listTopics().then((ts) => setFirst(ts.length === 0)).catch(() => {}); }, []);

  // 답을 고르면 바로 '만드는 중' 화면으로 (설정은 그 화면에서 만든다)
  const go = (answer: string) => {
    router.dismissAll();
    router.replace({ pathname: "/generating", params: { request: p.request, answer, first: first ? "1" : "0" } });
  };

  // 시안 시트: 둥근 28, 손잡이, 닫기 버튼 없음 (바깥을 누르면 닫힘)
  return (
    <Sheet variant="prompt" gap={18} bottomPad={18}>
      <View style={{ gap: 6 }}>
        <Hand lg style={{ lineHeight: 28 }}>{t("하나만 물어볼게요")}</Hand>
        <Title size="sheetTitle" color={color.ink}>{p.question}</Title>
      </View>
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        {options.map((o, i) => {
          const on = i === pick;
          const fg = on ? color.white : color.ink;
          return (
            <ChoiceCard key={o.label} on={on} onPress={() => setPick(i)} style={{ minHeight: 56, paddingHorizontal: 16, paddingVertical: 10, gap: 2, justifyContent: "center" }}>
              <T v="bodyBold" c={fg} style={{ fontSize: 16 }}>{o.label}</T>
              {o.hint ? <T v="caption" c={fg} style={{ opacity: 0.85 }}>{o.hint}</T> : null}
            </ChoiceCard>
          );
        })}
      </View>
      <View style={{ gap: 10 }}>
        {err ? <T v="small" c={color.red}>{err}</T> : null}
        <View style={{ flexDirection: "row" }}>
          <Button label={first ? t("이걸로 첫 리포트 받기") : t("이걸로 리포트 받기")} loading={busy} onPress={() => go(options[pick]?.label ?? "")} />
        </View>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => go(t("잘 모르겠어요. 받아 보면서 맞출게요"))} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <T v="small" c={color.text3}>{t("건너뛰기 · 받아 보면서 맞출게요")}</T>
        </Pressable>
      </View>
    </Sheet>
  );
}
