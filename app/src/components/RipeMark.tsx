// Ripe 마크: 동그라미를 일곱 조각(일주일)으로 나눈 열매. 조각이 하나씩 차오른다(한 주가 익어 감).
import { useEffect, useState } from "react";
import Svg, { G, Path } from "react-native-svg";
import { color } from "../theme/tokens";

const N = 7;
// 위(12시)에서 시계 방향으로 i번째 조각
function wedge(i: number, r = 44, cx = 50, cy = 50) {
  const a0 = ((-90 + (i * 360) / N) * Math.PI) / 180;
  const a1 = ((-90 + ((i + 1) * 360) / N) * Math.PI) / 180;
  const p = (a: number) => `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  return `M${cx} ${cy}L${p(a0)}A${r} ${r} 0 0 1 ${p(a1)}Z`;
}
const WEDGES = Array.from({ length: N }, (_, i) => wedge(i));

// 조각 사이 틈은 바탕색 선으로 (어디서나 같은 굵기)
function Wedges({ filled, tint, empty, gap }: { filled: number; tint: string; empty: number; gap: string }) {
  return (
    <G>
      {WEDGES.map((d, i) => <G key={i}><Path d={d} fill={tint} opacity={i < filled ? 1 : empty} /><Path d={d} fill="none" stroke={gap} strokeWidth={4} strokeLinejoin="round" /></G>)}
    </G>
  );
}

export function RipeMark({ size = 72, speed = 4000, tint = color.blue, still = false, gap = color.bg }: { size?: number; speed?: number; tint?: string; still?: boolean; gap?: string }) {
  // 0→7조각까지 하나씩 차오르고 다시 처음부터. still이면 5조각 고정
  const [filled, setFilled] = useState(still ? 5 : 1);
  useEffect(() => {
    if (still) return;
    const t = setInterval(() => setFilled((f) => (f >= N ? 1 : f + 1)), Math.max(150, speed / N));
    return () => clearInterval(t);
  }, [speed, still]);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Wedges filled={filled} tint={tint} empty={0.22} gap={gap} />
    </Svg>
  );
}

// 알림 아이콘용 작은 흰 마크
export function RipeMarkSolid({ size = 26, tint = color.white, gap = color.blue }: { size?: number; tint?: string; gap?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Wedges filled={5} tint={tint} empty={0.45} gap={gap} />
    </Svg>
  );
}
