// 공통 부품: 화면은 이 파일의 부품만 조립해서 만든다.
import { ComponentRef, ReactNode, Ref } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleProp, Text, TextStyle, View, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { color, font, radius, size, space, stageColor, type, iconTint } from "../theme/tokens";
import { Icon, IconName, KakaoLogo, TOPIC_ICONS } from "./Icon";
import { t } from "../lib/i18n";

// ---------- 화면 틀 ----------
export function Screen({ children, scroll = false, bg = color.bg, padded = true, top, footer, style, scrollRef }: {
  children: ReactNode; scroll?: boolean; bg?: string; padded?: boolean; top?: ReactNode; footer?: ReactNode; style?: StyleProp<ViewStyle>; scrollRef?: Ref<ComponentRef<typeof ScrollView>>;
}) {
  const inset = useSafeAreaInsets();
  const pad: ViewStyle = { paddingHorizontal: padded ? space.screenX : 0, gap: space.gap };
  return (
    <View style={{ flex: 1, backgroundColor: bg, paddingTop: inset.top }}>
      {top ? <View style={{ paddingHorizontal: padded ? space.screenX : 0 }}>{top}</View> : null}
      {scroll ? (
        <ScrollView ref={scrollRef} contentContainerStyle={[pad, { paddingBottom: 24, flexGrow: 1 }, style]} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      ) : (
        <View style={[pad, { flex: 1 }, style]}>{children}</View>
      )}
      {footer ? <View style={{ paddingHorizontal: padded ? space.screenX : 0, paddingBottom: Math.max(inset.bottom, 16) + 8, paddingTop: 8, gap: 8 }}>{footer}</View> : null}
    </View>
  );
}

// 위쪽 바: 왼쪽 뒤로(또는 닫기), 가운데 제목, 오른쪽 자리
export function TopBar({ title, left = "back", onLeft, right, label }: {
  title?: string; left?: "back" | "close" | "none"; onLeft?: () => void; right?: ReactNode; label?: string;
}) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: size.touch, marginHorizontal: -6, marginTop: 8 }}>
      {left === "none" ? <View style={{ width: size.touch }} /> : (
        <IconButton name={left} label={label ?? (left === "back" ? t("뒤로") : t("닫기"))} onPress={onLeft ?? (() => router.back())} />
      )}
      {title ? <Text style={[type.bodyBold, { color: color.ink }]} numberOfLines={1}>{title}</Text> : <View />}
      <View style={{ minWidth: size.touch, alignItems: "flex-end", flexDirection: "row", justifyContent: "flex-end", gap: 6 }}>{right}</View>
    </View>
  );
}

// 상단 작은 로고 줄 (RIPE WEEKLY)
export function Brand({ right }: { right?: ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: size.touch, marginTop: 8 }}>
      <Text style={[type.label, { color: color.ink }]}>RIPE WEEKLY</Text>
      {right}
    </View>
  );
}

export function IconButton({ name, label, onPress, tone = "plain", iconColor }: {
  name: IconName; label: string; onPress?: () => void; tone?: "plain" | "soft" | "solid"; iconColor?: string;
}) {
  const bg = tone === "soft" ? color.blueSoft : tone === "solid" ? color.blue : "transparent";
  const fg = iconColor ?? (tone === "soft" ? color.blue : tone === "solid" ? color.white : color.ink);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => ({ width: size.touch, height: size.touch, borderRadius: radius.pill, backgroundColor: bg, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Icon name={name} size={22} stroke={fg} />
    </Pressable>
  );
}

// ---------- 글자 ----------
export function Title({ children, color: c = color.blue, size: s = "hero", style }: { children: ReactNode; color?: string; size?: "hero" | "h1" | "h2" | "h3" | "sheetTitle"; style?: StyleProp<TextStyle> }) {
  return <Text accessibilityRole="header" style={[type[s], { color: c }, style]}>{children}</Text>;
}
export function Hand({ children, lg, style }: { children: ReactNode; lg?: boolean; style?: StyleProp<TextStyle> }) {
  return <Text style={[lg ? type.handLg : type.hand, { color: color.blue }, style]}>{children}</Text>;
}
export function T({ children, v = "body", c = color.ink, style, lines }: {
  children: ReactNode; v?: keyof typeof type; c?: string; style?: StyleProp<TextStyle>; lines?: number;
}) {
  return <Text numberOfLines={lines} style={[type[v], { color: c }, style]}>{children}</Text>;
}
// 문장 안 굵은 글자 (색을 주면 그 색)
export const B = ({ children, c }: { children: ReactNode; c?: string }) => <Text style={c ? { fontFamily: font.bodyBold, color: c } : { fontFamily: font.bodyBold }}>{children}</Text>;

// 작은 소제목 (13 굵게 회색)
export function SectionLabel({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={[type.captionBold, { color: color.text4 }]}>{children}</Text>;
}

// ---------- 버튼 ----------
type BtnKind = "primary" | "secondary" | "danger" | "kakao" | "google" | "ghost";
export function Button({ label, onPress, kind = "primary", disabled, loading, icon, small }: {
  label: string; onPress?: () => void; kind?: BtnKind; disabled?: boolean; loading?: boolean; icon?: ReactNode; small?: boolean;
}) {
  const s: Record<BtnKind, { bg: string; fg: string; border?: string }> = {
    primary: { bg: color.blue, fg: color.white },
    secondary: { bg: color.white, fg: color.ink, border: color.line },
    danger: { bg: color.red, fg: color.white },
    kakao: { bg: color.kakao, fg: color.kakaoInk },
    google: { bg: color.white, fg: color.ink, border: color.line },
    ghost: { bg: "transparent", fg: color.text3 },
  };
  const st = s[kind];
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled, busy: !!loading }} disabled={disabled || loading} onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center",
        minHeight: small || kind === "secondary" ? size.buttonSm : size.button, borderRadius: radius.pill, paddingHorizontal: 18,
        backgroundColor: st.bg, borderWidth: st.border ? 2 : 0, borderColor: st.border,
        opacity: disabled ? 0.4 : pressed ? 0.85 : 1, flexGrow: 1, flexBasis: 0,
      })}>
      {loading ? <ActivityIndicator color={st.fg} /> : icon}
      <Text style={[type.button, { color: st.fg, fontSize: kind === "secondary" ? 15 : 16 }]}>{label}</Text>
    </Pressable>
  );
}

// 취소 + 주 버튼 (모달·확인 화면 공통)
export function ButtonPair({ cancel, onCancel, label, onPress, danger, disabled }: {
  cancel?: string; onCancel?: () => void; label: string; onPress?: () => void; danger?: boolean; disabled?: boolean;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 8 }}>
      <Button kind="secondary" label={cancel ?? t("취소")} onPress={onCancel ?? (() => router.back())} />
      <Button kind={danger ? "danger" : "primary"} label={label} onPress={onPress} disabled={disabled} />
    </View>
  );
}

export function TextButton({ label, onPress, c = color.text3, align = "center", underline }: {
  label: string; onPress?: () => void; c?: string; align?: "center" | "flex-start"; underline?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ alignSelf: align, minHeight: size.touch, justifyContent: "center" }}>
      <Text style={[type.smallBold, { color: c, textDecorationLine: underline ? "underline" : "none" }]}>{label}</Text>
    </Pressable>
  );
}

// 카카오·구글 로그인 버튼 (목업: 네모 둥근 14, 로고 + 15 굵게. 구글은 검은 테두리)
export function SocialButton({ kind, label, onPress, disabled, loading, disabledOpacity = 0.4 }: {
  kind: "kakao" | "google"; label: string; onPress?: () => void; disabled?: boolean; loading?: boolean; disabledOpacity?: number;
}) {
  const kakao = kind === "kakao";
  const fg = kakao ? color.kakaoInk : color.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled, busy: !!loading }} disabled={disabled || loading} onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: size.button, borderRadius: radius.input,
        backgroundColor: kakao ? color.kakao : color.white, borderWidth: kakao ? 0 : 2, borderColor: color.ink,
        opacity: disabled ? disabledOpacity : pressed ? 0.85 : 1,
      })}>
      {loading ? <ActivityIndicator color={fg} /> : kakao ? <KakaoLogo size={20} /> : (
        <View style={{ width: 20, height: 20, borderRadius: radius.pill, borderWidth: 2, borderColor: color.ink, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 11, lineHeight: 14, color: color.ink }}>G</Text>
        </View>
      )}
      <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: fg }}>{label}</Text>
    </Pressable>
  );
}

// 말로 입력 버튼 (듣는 중이면 파랗게 채움). 크기·모서리는 놓이는 자리에 맞춘다.
export function MicButton({ on, onPress, label, size: s = 48, round = radius.input, disabled, style }: {
  on: boolean; onPress: () => void; label: string; size?: number; round?: number; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={on ? t("말하기 멈추기") : label} accessibilityState={disabled === undefined ? { selected: on } : { selected: on, disabled }}
      disabled={disabled} onPress={onPress}
      style={[{ width: s, height: s, borderRadius: round, alignItems: "center", justifyContent: "center", backgroundColor: on ? color.blue : color.blueSoft }, style]}>
      <Icon name="mic" size={22} stroke={on ? color.white : color.blue} />
    </Pressable>
  );
}

// 회색 트랙 위 흰 칸이 움직이는 고르기 (sm: 위쪽 줄 안 작은 것 · md: 꽉 찬 탭)
export function Segmented<V extends string | boolean>({ options, value, onChange, size: sz = "md", role = "tab", label, style }: {
  options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; size?: "sm" | "md"; role?: "tab" | "radio"; label?: string; style?: StyleProp<ViewStyle>;
}) {
  const sm = sz === "sm";
  return (
    <View accessibilityRole={role === "tab" ? "tablist" : "radiogroup"} accessibilityLabel={label}
      style={[{ flexDirection: "row", gap: sm ? 0 : 6, backgroundColor: color.muted, borderRadius: radius.pill, padding: sm ? 3 : 4 }, style]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.label} accessibilityRole={role} accessibilityState={role === "tab" ? { selected: on } : { checked: on }} onPress={() => onChange(o.value)}
            style={[{ minHeight: sm ? 36 : 40, borderRadius: radius.pill, justifyContent: "center", backgroundColor: on ? color.white : "transparent" },
              sm ? { paddingHorizontal: 12, shadowColor: "#000", shadowOpacity: on ? 0.12 : 0, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: on ? 1 : 0 }
                : { flex: 1, alignItems: "center" }]}>
            <T v={sm ? "microBold" : "smallBold"} c={on ? color.ink : color.text3}>{o.label}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

// 위쪽 줄: 왼쪽 뒤로(또는 닫기) 버튼, 오른쪽 자리 (큰 제목이 본문에 있는 화면들)
export function NavBar({ icon = "back", label, onPress, right, style }: {
  icon?: "back" | "close"; label: string; onPress?: () => void; right?: ReactNode; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ paddingHorizontal: 16, minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }, style]}>
      <IconButton name={icon} label={label} onPress={onPress ?? (() => router.back())} />
      {right}
    </View>
  );
}

// ---------- 묶음 ----------
export function Card({ children, style, tone = "white", onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: "white" | "blue" | "soft" | "red"; onPress?: () => void }) {
  const bg = { white: color.white, blue: color.blue, soft: color.blueSoft, red: color.redSoft }[tone];
  const base: ViewStyle = { backgroundColor: bg, borderRadius: radius.card, padding: 16, gap: 8 };
  if (onPress) return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [base, style, { opacity: pressed ? 0.85 : 1 }]}>{children}</Pressable>;
  return <View style={[base, style]}>{children}</View>;
}

// 흰 묶음 상자 (안에 줄들을 넣는다)
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ backgroundColor: color.white, borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 4 }, style]}>{children}</View>;
}
// 묶음 안 줄 사이 선 (마지막 줄은 없음)
export const divider = (last: boolean): ViewStyle => ({ borderBottomWidth: last ? 0 : 1, borderColor: color.divider });

// 흰 카드 안 "이름 — 값" 줄들
export function InfoRows({ rows }: { rows: { k: string; v: ReactNode; onPress?: () => void }[] }) {
  return (
    <Group>
      {rows.map((r, i) => {
        const inner = (
          <>
            <T v="body" c={color.text3}>{r.k}</T>
            {typeof r.v === "string" ? <T v="bodyBold">{r.v}</T> : r.v}
          </>
        );
        const st: ViewStyle = { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 52, ...divider(i === rows.length - 1) };
        return r.onPress
          ? <Pressable key={r.k} accessibilityRole="button" onPress={r.onPress} style={st}>{inner}</Pressable>
          : <View key={r.k} style={st}>{inner}</View>;
      })}
    </Group>
  );
}

// 링크처럼 생긴 목록 줄 (프로필 등). 오른쪽에 값(회색 작은 글자)이나 화살표.
export function LinkRows({ rows, chevron = true, style }: {
  rows: { label: string; value?: string; onPress: () => void; danger?: boolean }[]; chevron?: boolean; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Group style={style}>
      {rows.map((r, i) => (
        <Pressable key={r.label} accessibilityRole="link" onPress={r.onPress}
          style={({ pressed }) => [{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 52, opacity: pressed ? 0.6 : 1 }, divider(i === rows.length - 1)]}>
          <T v="bodyBold" c={r.danger ? color.red : color.ink}>{r.label}</T>
          {r.value ? <T v="caption" c={color.text3}>{r.value}</T> : null}
          {chevron ? <Icon name="chevronRight" size={18} stroke={color.text4} /> : null}
        </Pressable>
      ))}
    </Group>
  );
}

export function Chip({ label, onPress, on, dashed }: { label: string; onPress?: () => void; on?: boolean; dashed?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={{ minHeight: 40, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: "center",
        borderWidth: on ? 0 : 2, borderStyle: dashed ? "dashed" : "solid", borderColor: color.line, backgroundColor: on ? color.blue : color.white }}>
      <T v="smallBold" c={on ? color.white : color.ink}>{label}</T>
    </Pressable>
  );
}

// 고르는 카드: 고르면 파랗게 채워지고, 아니면 흰 바탕 + 회색 테두리. 안쪽 여백·글자는 화면이 넣는다.
export function ChoiceCard({ on, onPress, role = "radio", style, children }: {
  on: boolean; onPress: () => void; role?: "radio" | "button"; style?: StyleProp<ViewStyle>; children?: ReactNode;
}) {
  return (
    <Pressable accessibilityRole={role} accessibilityState={role === "radio" ? { checked: on } : { selected: on }} onPress={onPress}
      style={[{ borderRadius: 16, borderWidth: 2, borderColor: on ? color.blue : color.line, backgroundColor: on ? color.blue : color.white }, style]}>
      {children}
    </Pressable>
  );
}

// 흰 테두리 칸 버튼 (나란히 놓는 바로가기·공유 칸)
export function Tile({ onPress, label, style, children }: { onPress: () => void; label?: string; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [{ alignItems: "center", justifyContent: "center", borderRadius: 16, borderWidth: 2, borderColor: color.line, backgroundColor: color.white, opacity: pressed ? 0.7 : 1 }, style]}>
      {children}
    </Pressable>
  );
}

// 파란 작은 표시 (예: "지금", "AI가 만드는 리포트예요")
export function Badge({ label, size: sz = "sm", style }: { label: string; size?: "sm" | "md"; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: color.blueSoft, borderRadius: radius.pill, paddingHorizontal: sz === "sm" ? 8 : 10, paddingVertical: sz === "sm" ? 2 : 4 }, style]}>
      <T v="microBold" c={color.blue}>{label}</T>
    </View>
  );
}

// 누른 뒤 아래에 뜨는 파란 확인 한 줄
export function StatusLine({ text }: { text: string }) {
  return (
    <View accessibilityRole="alert" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <Icon name="check" size={16} stroke={color.blue} width={2.6} />
      <T v="captionBold" c={color.blue}>{text}</T>
    </View>
  );
}

// 체크 동그라미 (켜짐/꺼짐)
export function CheckCircle({ on, size: s = 26 }: { on: boolean; size?: number }) {
  return (
    <View style={{ width: s, height: s, borderRadius: s, alignItems: "center", justifyContent: "center",
      backgroundColor: on ? color.blue : "transparent", borderWidth: on ? 0 : 2, borderColor: color.grabber }}>
      {on ? <Icon name="check" size={s * 0.6} stroke={color.white} width={2.6} /> : null}
    </View>
  );
}

// 네모 체크 표시 (기본 26, 둥근 8)
export function CheckSquare({ on, size: s = 26, round = 8, mark = 16 }: { on: boolean; size?: number; round?: number; mark?: number }) {
  return (
    <View style={{ width: s, height: s, borderRadius: round, alignItems: "center", justifyContent: "center", backgroundColor: on ? color.blue : color.white, borderWidth: on ? 0 : 2, borderColor: color.boxLine }}>
      {on ? <Icon name="check" size={mark} stroke={color.white} width={2.6} /> : null}
    </View>
  );
}

// 체크 상자 (동의용). box 로 상자 크기, minHeight·style 로 줄 크기를 맞춘다.
export function CheckBox({ on, label, onPress, children, box, minHeight = 48, style }: {
  on: boolean; label?: string; onPress: () => void; children?: ReactNode;
  box?: { size?: number; round?: number; mark?: number }; minHeight?: number; style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={onPress}
      style={[{ flexDirection: "row", alignItems: "center", gap: 10, minHeight }, style]}>
      <CheckSquare on={on} {...box} />
      {label ? <T v="bodyBold" style={{ flex: 1 }}>{label}</T> : children}
    </Pressable>
  );
}

// 리포트 아이콘 타일 (AI가 고른 아이콘, 없으면 첫 글자)
export function IconTile({ icon, title, size: s = 44, tint }: { icon?: string | null; title: string; size?: number; tint?: string | null }) {
  const [bg, fg] = iconTint[tint ?? "blue"] ?? iconTint.blue;
  return (
    <View style={{ width: s, height: s, borderRadius: 12, backgroundColor: bg, alignItems: "center", justifyContent: "center" }}>
      {icon && TOPIC_ICONS.has(icon)
        ? <Icon name={icon as IconName} size={s * 0.5} stroke={fg} />
        : <Text style={{ fontFamily: font.title, fontSize: s * 0.42, color: fg }}>{title.slice(0, 1)}</Text>}
    </View>
  );
}

// 가로 진행 막대
export function ProgressBar({ value, label }: { value: number; label?: string }) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      style={{ height: 8, borderRadius: radius.pill, backgroundColor: "#E2E8F4", overflow: "hidden" }}>
      <View style={{ width: `${Math.round(value * 100)}%`, height: "100%", backgroundColor: color.blue, borderRadius: radius.pill }} />
    </View>
  );
}

// 4주 막대 (항목이 얼마나 언급됐는지). 마지막 주만 단계 색.
export function WeekBars({ values, stage = "rising", height = 44 }: { values: number[]; stage?: string; height?: number }) {
  const max = Math.max(1, ...values);
  const last = (stageColor[stage] ?? stageColor.rising)[2];
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 5, height }} accessibilityLabel={t("지난 {n}주 언급 흐름: {list}", { n: values.length, list: values.join(", ") })}>
      {values.map((v, i) => (
        <View key={i} style={{ width: 14, height: Math.max(3, Math.round((height * v) / max)), borderTopLeftRadius: 4, borderTopRightRadius: 4, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: i === values.length - 1 ? last : color.barIdle }} />
      ))}
    </View>
  );
}

// 단계 태그 (새로 등장 · 뜨는 중 · 정점 · 식는 중)
// 읽을 때마다 지금 화면 언어로 (getter)
export const STAGE_LABEL: Record<string, string> = {
  get new() { return t("새로 등장"); }, get rising() { return t("뜨는 중"); }, get peak() { return t("정점"); }, get cooling() { return t("식는 중"); },
};
export function StageTag({ stage }: { stage: string }) {
  const [bg, fg] = stageColor[stage] ?? stageColor.rising;
  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: bg, flexShrink: 0 }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: fg }}>{STAGE_LABEL[stage] ?? stage}</Text>
    </View>
  );
}

// 아래 탭 (리포트 · 만들기)
export function BottomNav({ active }: { active: "reports" | "create" }) {
  const inset = useSafeAreaInsets();
  const tab = (key: "reports" | "create", label: string, icon: IconName, href: "/" | "/create") => {
    const on = active === key;
    return (
      <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => !on && router.replace(href === "/" ? "/home" : "/create")}
        style={{ flex: 1, height: 46, borderRadius: radius.pill, backgroundColor: on ? color.blue : "transparent", flexDirection: "row", gap: 6, alignItems: "center", justifyContent: "center" }}>
        <Icon name={icon} size={18} stroke={on ? color.white : color.ink} />
        <T v="smallBold" c={on ? color.white : color.ink}>{label}</T>
      </Pressable>
    );
  };
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 6, marginHorizontal: 16, marginBottom: Math.max(inset.bottom, 12) + 8, padding: 5, borderWidth: 2, borderColor: color.blue, borderRadius: radius.pill, backgroundColor: color.white }}>
      {tab("reports", t("리포트"), "list", "/")}
      {tab("create", t("만들기"), "plus", "/create")}
    </View>
  );
}

export function Spacer() {
  return <View style={{ flexGrow: 1 }} />;
}
