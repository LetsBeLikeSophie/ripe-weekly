// B_Clarify: 엔진이 되물은 질문 하나 (선택지 3~4개)
import { ReactNode, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Hand, T } from "../components/ui";
import { color, font, radius, space } from "../theme/tokens";
import { listTopics } from "../lib/api";

// 시안 시트: 둥근 28, 손잡이, 닫기 버튼 없음 (바깥을 누르면 닫힘)
function ClarifySheet({ children }: { children: ReactNode }) {
  const inset = useSafeAreaInsets();
  const y = useRef(new Animated.Value(600)).current;
  useEffect(() => {
    Animated.timing(y, { toValue: 0, duration: 380, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true }).start();
  }, [y]);
  return (
    <View style={{ flex: 1, justifyContent: "flex-end" }}>
      <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={() => router.back()} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(20,24,40,0.45)" }} />
      <Animated.View accessibilityViewIsModal style={{ transform: [{ translateY: y }], backgroundColor: color.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28,
        paddingHorizontal: space.screenX, paddingTop: 14, paddingBottom: Math.max(inset.bottom, 16) + 18, gap: 18 }}>
        <View style={{ alignSelf: "center", width: 44, height: 5, borderRadius: radius.pill, backgroundColor: "#CFCFC8" }} />
        {children}
      </Animated.View>
    </View>
  );
}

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
  useEffect(() => { listTopics().then((t) => setFirst(t.length === 0)).catch(() => {}); }, []);

  // 답을 고르면 바로 '만드는 중' 화면으로 (설정은 그 화면에서 만든다)
  const go = (answer: string) => {
    router.dismissAll();
    router.replace({ pathname: "/generating", params: { request: p.request, answer, first: first ? "1" : "0" } });
  };

  return (
    <ClarifySheet>
      <View style={{ gap: 6 }}>
        <Hand lg style={{ lineHeight: 28 }}>하나만 물어볼게요</Hand>
        <Text accessibilityRole="header" style={{ fontFamily: font.title, fontSize: 30, lineHeight: 36, color: color.ink }}>{p.question}</Text>
      </View>
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        {options.map((o, i) => {
          const on = i === pick;
          return (
            <Pressable key={o.label} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setPick(i)}
              style={{ minHeight: 56, paddingHorizontal: 16, paddingVertical: 10, gap: 2, borderRadius: 16, justifyContent: "center", borderWidth: 2, borderColor: on ? color.blue : color.line, backgroundColor: on ? color.blue : color.white }}>
              <T v="bodyBold" c={on ? color.white : color.ink} style={{ fontSize: 16 }}>{o.label}</T>
              {o.hint ? <T v="caption" c={on ? color.white : color.ink} style={{ opacity: 0.85 }}>{o.hint}</T> : null}
            </Pressable>
          );
        })}
      </View>
      <View style={{ gap: 10 }}>
        {err ? <T v="small" c={color.red}>{err}</T> : null}
        <Pressable accessibilityRole="button" accessibilityState={{ busy }} disabled={busy} onPress={() => go(options[pick]?.label ?? "")}
          style={({ pressed }) => ({ height: 54, borderRadius: radius.pill, backgroundColor: color.blue, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.85 : 1 })}>
          {busy ? <ActivityIndicator color={color.white} /> : <T v="button" c={color.white}>{first ? "이걸로 첫 리포트 받기" : "이걸로 리포트 받기"}</T>}
        </Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => go("잘 모르겠어요. 받아 보면서 맞출게요")} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <T v="small" c={color.text3}>건너뛰기 · 받아 보면서 맞출게요</T>
        </Pressable>
      </View>
    </ClarifySheet>
  );
}
