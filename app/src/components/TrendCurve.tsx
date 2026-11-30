// "지금 어디쯤일까" 트렌드 곡선: 0 막 뜨기 시작 → 0.5 정점 → 1 식는 중.
// 곡선 위 점에는 번호만, 이름은 아래 목록에 (같은 자리에 몰려도 겹치거나 잘리지 않게)
import { Text, View } from "react-native";
import Svg, { Circle, Path, Text as SvgText } from "react-native-svg";
import { color, font, stageColor } from "../theme/tokens";
import { STAGE_LABEL } from "./ui";
import { t } from "../lib/i18n";

const W = 314, H = 170;
const P0 = [6, 150], C1 = [70, 150], C2 = [110, 26], P1 = [157, 26], C3 = [204, 26], C4 = [244, 150], P2 = [308, 150];
const D = "M6 150 C 70 150, 110 26, 157 26 C 204 26, 244 150, 308 150";
const MAX = 8;
const GAP = 0.07; // 점끼리 최소 간격 (곡선 위치 기준)
const EDGE = 0.04;
const MIN_PX = 23; // 점(지름 20) 사이 최소 거리

function bez(t: number, a: number[], b: number[], c: number[], d: number[]) {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
}
function pointAt(pos: number) {
  const p = Math.min(1, Math.max(0, pos));
  return p <= 0.5 ? bez(p * 2, P0, C1, C2, P1) : bez((p - 0.5) * 2, P1, C3, C4, P2);
}

// 가까운 점들을 곡선을 따라 비켜 놓는다. 몰린 무리는 원래 자리를 가운데로 양옆에 펼친다
function spread(pos: number[]) {
  const order = pos.map((p, i) => ({ p: Math.min(1 - EDGE, Math.max(EDGE, p)), i })).sort((a, b) => a.p - b.p);
  // 1) 가까운 것끼리 무리 짓고, 무리는 평균 자리를 가운데로 펼친다
  const groups: { p: number; i: number }[][] = [];
  for (const o of order) {
    const g = groups[groups.length - 1];
    if (g && o.p - g[g.length - 1].p < GAP) g.push(o); else groups.push([o]);
  }
  const placed: { p: number; i: number }[] = [];
  for (const g of groups) {
    const mid = g.reduce((s, o) => s + o.p, 0) / g.length;
    g.forEach((o, k) => placed.push({ i: o.i, p: mid + (k - (g.length - 1) / 2) * GAP }));
  }
  // 2) 앞에서부터 간격 지키기, 3) 오른쪽 끝을 넘으면 뒤에서부터 당기기
  //    곡선 위치가 아니라 화면 거리로 잰다 (꼭대기 근처는 같은 간격이어도 점이 붙어 보여서)
  const far = (a: number, b: number) => { const [x1, y1] = pointAt(a), [x2, y2] = pointAt(b); return Math.hypot(x1 - x2, y1 - y2) >= MIN_PX; };
  for (let k = 0; k < placed.length; k++) {
    placed[k].p = Math.max(placed[k].p, EDGE);
    if (k) { placed[k].p = Math.max(placed[k].p, placed[k - 1].p); while (!far(placed[k].p, placed[k - 1].p) && placed[k].p < 1) placed[k].p += 0.005; }
  }
  for (let k = placed.length - 1; k >= 0; k--) {
    placed[k].p = Math.min(placed[k].p, 1 - EDGE);
    if (k < placed.length - 1) { placed[k].p = Math.min(placed[k].p, placed[k + 1].p); while (!far(placed[k].p, placed[k + 1].p) && placed[k].p > 0) placed[k].p -= 0.005; }
  }
  const out = [...pos];
  for (const o of placed) out[o.i] = o.p;
  return out;
}

export function TrendCurve({ items }: { items: { name: string; stage: string; pos: number }[] }) {
  // 번호는 곡선 왼쪽(막 뜨기 시작)부터 차례로. 아래 목록도 같은 순서라 1→N 따라 읽으면 된다
  const list = items.slice(0, MAX).map((it, k) => ({ it, k })).sort((a, b) => a.it.pos - b.it.pos || a.k - b.k).map((o) => o.it);
  const at = spread(list.map((i) => i.pos));
  const label = t("트렌드 곡선: ") + list.map((i) => `${i.name} ${i.pos < 0.45 ? t("올라가는 중") : i.pos <= 0.55 ? t("꼭대기") : t("내려가는 중")}`).join(", ");
  return (
    <View style={{ gap: 10 }}>
      <Svg width="100%" height={H + 8} viewBox={`0 -8 ${W} ${H + 8}`} accessibilityLabel={label} accessibilityRole="image">
        <Path d={D} fill="none" stroke={color.barIdle} strokeWidth={10} strokeLinecap="round" />
        <Path d={D} fill="none" stroke={color.blue} strokeWidth={3} strokeLinecap="round" />
        {list.map((it, i) => {
          const [x, y] = pointAt(at[i]);
          const [, , dot] = stageColor[it.stage] ?? stageColor.rising;
          return [
            <Circle key={`c${i}`} cx={x} cy={y} r={10} fill={dot} stroke={color.white} strokeWidth={2.5} />,
            <SvgText key={`n${i}`} x={x} y={y + 4} textAnchor="middle" fontSize={11} fontWeight="700" fill={color.white} fontFamily={font.bodyBold}>{i + 1}</SvgText>,
          ];
        })}
        <SvgText x={6} y={H - 2} fontSize={11} fill={color.text4} fontFamily={font.body}>{t("막 뜨기 시작")}</SvgText>
        <SvgText x={157} y={H - 2} textAnchor="middle" fontSize={11} fill={color.text4} fontFamily={font.body}>{t("정점")}</SvgText>
        <SvgText x={308} y={H - 2} textAnchor="end" fontSize={11} fill={color.text4} fontFamily={font.body}>{t("식는 중")}</SvgText>
      </Svg>
      <View style={{ gap: 8 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {list.map((it, i) => {
          const [, ink, dot] = stageColor[it.stage] ?? stageColor.rising;
          return (
            <View key={i} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: dot, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 11, color: color.white }}>{i + 1}</Text>
              </View>
              <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: color.ink }}>{it.name}</Text>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: ink }}>{t(STAGE_LABEL[it.stage] ?? "")}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}
