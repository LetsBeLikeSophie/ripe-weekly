// "지금 어디쯤일까" 트렌드 곡선: 0 막 뜨기 시작 → 0.5 정점 → 1 식는 중.
// 곡선은 상태별 개수만, 이름은 아래에 상태별로 묶어 위에서 아래로: 새로 등장 → 뜨는 중 → 정점 → 식는 중
import { Text, View } from "react-native";
import Svg, { Circle, Path, Text as SvgText } from "react-native-svg";
import { color, font, stageColor } from "../theme/tokens";
import { STAGE_LABEL } from "./ui";
import { t } from "../lib/i18n";

const W = 314, H = 170;
const P0 = [6, 150], C1 = [70, 150], C2 = [110, 26], P1 = [157, 26], C3 = [204, 26], C4 = [244, 150], P2 = [308, 150];
const D = "M6 150 C 70 150, 110 26, 157 26 C 204 26, 244 150, 308 150";
const MAX = 8;
// 상태마다 곡선 위 한 자리에 개수만 (항목별 점·번호는 이름과 맞춰 보기 어려워서 뺌)
const ZONE: Record<string, number> = { new: 0.13, rising: 0.3, peak: 0.5, cooling: 0.74 };

function bez(t: number, a: number[], b: number[], c: number[], d: number[]) {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
}
function pointAt(pos: number) {
  const p = Math.min(1, Math.max(0, pos));
  return p <= 0.5 ? bez(p * 2, P0, C1, C2, P1) : bez((p - 0.5) * 2, P1, C3, C4, P2);
}

// 읽는 순서: 아직 덜 뜬 것(쓸모 큰 것)부터. 같은 상태 안에서는 리포트 순서 그대로
export const STAGE_ORDER = ["new", "rising", "peak", "cooling"];
export function byStage<T extends { stage: string }>(items: T[]): T[] {
  const r = (s: string) => { const k = STAGE_ORDER.indexOf(s); return k < 0 ? 1 : k; };
  return items.map((it, k) => ({ it, k })).sort((a, b) => r(a.it.stage) - r(b.it.stage) || a.k - b.k).map((o) => o.it);
}

export function TrendCurve({ items }: { items: { name: string; stage: string; pos: number }[] }) {
  const list = byStage(items.slice(0, MAX));
  const groups = STAGE_ORDER.map((st) => ({ st, names: list.filter((i) => (STAGE_ORDER.includes(i.stage) ? i.stage : "rising") === st).map((i) => i.name) })).filter((g) => g.names.length);
  const label = t("트렌드 곡선: ") + list.map((i) => `${i.name} ${i.pos < 0.45 ? t("올라가는 중") : i.pos <= 0.55 ? t("꼭대기") : t("내려가는 중")}`).join(", ");
  return (
    <View style={{ gap: 10 }}>
      <Svg width="100%" height={H + 8} viewBox={`0 -8 ${W} ${H + 8}`} accessibilityLabel={label} accessibilityRole="image">
        <Path d={D} fill="none" stroke={color.barIdle} strokeWidth={10} strokeLinecap="round" />
        <Path d={D} fill="none" stroke={color.blue} strokeWidth={3} strokeLinecap="round" />
        {groups.map(({ st, names }) => {
          const [x, y] = pointAt(ZONE[st]);
          const [, , dot] = stageColor[st];
          return [
            <Circle key={`c${st}`} cx={x} cy={y} r={13} fill={dot} stroke={color.white} strokeWidth={3} />,
            <SvgText key={`n${st}`} x={x} y={y + 4.5} textAnchor="middle" fontSize={13} fontWeight="700" fill={color.white} fontFamily={font.bodyBold}>{names.length}</SvgText>,
          ];
        })}
        <SvgText x={6} y={H - 2} fontSize={11} fill={color.text4} fontFamily={font.body}>{t("막 뜨기 시작")}</SvgText>
        <SvgText x={157} y={H - 2} textAnchor="middle" fontSize={11} fill={color.text4} fontFamily={font.body}>{t("정점")}</SvgText>
        <SvgText x={308} y={H - 2} textAnchor="end" fontSize={11} fill={color.text4} fontFamily={font.body}>{t("식는 중")}</SvgText>
      </Svg>
      <View style={{ gap: 10 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {groups.map(({ st, names }) => {
          const [, ink, dot] = stageColor[st];
          return (
            <View key={st} style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ minWidth: 72, flexDirection: "row", alignItems: "center", gap: 6, height: 20 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: dot }} />
                <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: ink }}>{t(STAGE_LABEL[st] ?? "")}</Text>
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                {names.map((n) => <Text key={n} numberOfLines={1} style={{ fontFamily: font.bodyBold, fontSize: 14, lineHeight: 20, color: color.ink }}>{n}</Text>)}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}
