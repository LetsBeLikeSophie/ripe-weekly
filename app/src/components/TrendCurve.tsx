// "지금 어디쯤일까" 트렌드 곡선: 0 막 뜨기 시작 → 0.5 정점 → 1 식는 중.
// 곡선 점마다 짧은 키워드를 바로 붙인다 (번호를 목록과 맞춰 볼 필요 없게). 키워드는 빈자리를 골라 안 겹치게
// 아래 목록은 전체 이름을 상태별로 묶어 위에서 아래로: 새로 등장 → 뜨는 중 → 정점 → 식는 중
import { Text, View } from "react-native";
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { color, font, stageColor } from "../theme/tokens";
import { STAGE_LABEL } from "./ui";
import { t } from "../lib/i18n";

const W = 314, H = 170, TOP = 30; // TOP: 꼭대기 점 위 키워드 자리
const P0 = [6, 150], C1 = [70, 150], C2 = [110, 26], P1 = [157, 26], C3 = [204, 26], C4 = [244, 150], P2 = [308, 150];
const D = "M6 150 C 70 150, 110 26, 157 26 C 204 26, 244 150, 308 150";
const MAX = 8;
const R = 7, LH = 18, FS = 11;

function bez(t: number, a: number[], b: number[], c: number[], d: number[]) {
  const u = 1 - t;
  return [0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]);
}
function pointAt(pos: number) {
  const p = Math.min(1, Math.max(0, pos));
  return p <= 0.5 ? bez(p * 2, P0, C1, C2, P1) : bez((p - 0.5) * 2, P1, C3, C4, P2);
}

// 점끼리 안 붙게 곡선을 따라 조금씩 비켜 놓기 (화면 거리 기준)
function spreadDots(pos: number[]) {
  const o = pos.map((p, i) => ({ p: Math.min(0.97, Math.max(0.03, p)), i })).sort((a, b) => a.p - b.p);
  const far = (a: number, b: number) => { const [x1, y1] = pointAt(a), [x2, y2] = pointAt(b); return Math.hypot(x1 - x2, y1 - y2) >= R * 2 + 3; };
  for (let k = 1; k < o.length; k++) while (!far(o[k].p, o[k - 1].p) && o[k].p < 1) o[k].p += 0.004;
  for (let k = o.length - 1; k >= 0; k--) {
    o[k].p = Math.min(o[k].p, 0.99);
    if (k < o.length - 1) while (!far(o[k].p, o[k + 1].p) && o[k].p > 0) o[k].p -= 0.004;
  }
  const out = [...pos];
  for (const x of o) out[x.i] = x.p;
  return out;
}

// 키워드: 괄호 앞까지, 길면 · , 앞까지, 그래도 길면 자르기
function keyword(name: string) {
  let k = name.split(/\s*[(（]/)[0].trim() || name;
  if (textW(k) > 96) k = k.split(/\s*[·,，]/)[0].trim() || k;
  if (textW(k) <= 96) return k;
  const c = [...k];
  while (c.length > 1 && textW(c.join("") + "…") > 96) c.pop();
  return c.join("").trim() + "…";
}
function textW(s: string): number { return [...s].reduce((w, c) => w + (/[\u1100-\uD7FF\u3000-\u9FFF\uF900-\uFFEF]/.test(c) ? FS : c === " " ? 3.5 : /[A-Z0-9mw]/.test(c) ? 7.5 : 6), 0); }

type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

// 점마다 키워드 자리 고르기: 위 → 아래 → 옆 → 더 위·아래 순으로, 다른 키워드·점·축 글자와 안 겹치는 첫 자리
function placeLabels(dots: number[][], words: string[]) {
  const axis: Box[] = [{ x: 0, y: H - 14, w: 80, h: 16 }, { x: 137, y: H - 14, w: 40, h: 16 }, { x: W - 60, y: H - 14, w: 60, h: 16 }];
  const dotBox = dots.map(([x, y]) => ({ x: x - R - 2, y: y - R - 2, w: R * 2 + 4, h: R * 2 + 4 }));
  const placed: Box[] = [];
  const order = dots.map((d, i) => i).sort((a, b) => dots[a][1] - dots[b][1]); // 높은(꼭대기) 점부터: 가장 붐비는 곳
  const out: Box[] = new Array(dots.length);
  for (const i of order) {
    const [x, y] = dots[i];
    const w = textW(words[i]) + 14, h = LH;
    const cand = [[0, -21], [0, 21], [w / 2 + R + 5, 0], [-(w / 2 + R + 5), 0], [0, -41], [0, 41], [w / 2 + 4, -24], [-(w / 2 + 4), -24], [w / 2 + 4, 24], [-(w / 2 + 4), 24], [0, -61], [0, 61]];
    let best: Box | null = null, bestCost = Infinity;
    for (const [dx, dy] of cand) {
      const b = { x: Math.min(W - w, Math.max(0, x + dx - w / 2)), y: y + dy - h / 2, w, h };
      if (b.y < -TOP || b.y + h > H) continue;
      const cost = [...placed, ...axis, ...dotBox].reduce((c, o) => c + overlap(b, o), 0);
      if (cost < bestCost) { best = b; bestCost = cost; }
      if (cost === 0) break;
    }
    out[i] = best ?? { x: Math.min(W - w, Math.max(0, x - w / 2)), y: y - 21 - h / 2, w, h };
    placed.push(out[i]);
  }
  return out;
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
  const at = spreadDots(list.map((i) => i.pos));
  const dots = at.map(pointAt);
  const words = list.map((i) => keyword(i.name));
  const boxes = placeLabels(dots, words);
  const label = t("트렌드 곡선: ") + list.map((i) => `${i.name} ${i.pos < 0.45 ? t("올라가는 중") : i.pos <= 0.55 ? t("꼭대기") : t("내려가는 중")}`).join(", ");
  return (
    <View style={{ gap: 10 }}>
      <Svg width="100%" height={H + TOP} viewBox={`0 ${-TOP} ${W} ${H + TOP}`} accessibilityLabel={label} accessibilityRole="image">
        <Path d={D} fill="none" stroke={color.barIdle} strokeWidth={10} strokeLinecap="round" />
        <Path d={D} fill="none" stroke={color.blue} strokeWidth={3} strokeLinecap="round" />
        {list.map((it, i) => {
          const [x, y] = dots[i], b = boxes[i];
          const cx = Math.min(Math.max(x, b.x), b.x + b.w), cy = Math.min(Math.max(y, b.y), b.y + b.h);
          return Math.hypot(cx - x, cy - y) > R + 6 ? <Line key={`l${i}`} x1={x} y1={y} x2={cx} y2={cy} stroke={(stageColor[it.stage] ?? stageColor.rising)[2]} strokeWidth={1.2} /> : null;
        })}
        {list.map((it, i) => <Circle key={`c${i}`} cx={dots[i][0]} cy={dots[i][1]} r={R} fill={(stageColor[it.stage] ?? stageColor.rising)[2]} stroke={color.white} strokeWidth={2.5} />)}
        {list.map((it, i) => {
          const [bg, ink] = stageColor[it.stage] ?? stageColor.rising, b = boxes[i];
          return [
            <Rect key={`r${i}`} x={b.x} y={b.y} width={b.w} height={b.h} rx={b.h / 2} fill={bg} stroke={color.white} strokeWidth={1.5} />,
            <SvgText key={`t${i}`} x={b.x + b.w / 2} y={b.y + 12.5} textAnchor="middle" fontSize={FS} fontWeight="700" fill={ink} fontFamily={font.bodyBold}>{words[i]}</SvgText>,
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
