// 켜기·끄기 스위치 (목업 모양: 기본 54×32, 작은 것 48×28 · 손잡이 그림자). 파란 트랙
import { Pressable, View } from "react-native";
import { color, radius } from "../theme/tokens";

const SIZES = {
  md: { w: 54, h: 32, knob: 26, hit: 8, shadow: false },
  sm: { w: 48, h: 28, knob: 22, hit: 10, shadow: true },
} as const;

export function Switch({ on, onChange, label, size = "md" }: { on: boolean; onChange: (v: boolean) => void; label: string; size?: "md" | "sm" }) {
  const s = SIZES[size];
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={() => onChange(!on)} hitSlop={s.hit}
      style={{ width: s.w, height: s.h, borderRadius: radius.pill, padding: 3, flexDirection: "row", flexShrink: 0, justifyContent: on ? "flex-end" : "flex-start", backgroundColor: on ? color.blue : color.grabber }}>
      <View style={[{ width: s.knob, height: s.knob, borderRadius: s.knob / 2, backgroundColor: color.white },
        s.shadow ? { shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 } : null]} />
    </Pressable>
  );
}
