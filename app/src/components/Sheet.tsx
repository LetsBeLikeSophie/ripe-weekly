// 아래에서 올라오는 시트. 모달 화면은 전부 이 틀을 쓴다: 손잡이, "제목 + 닫기", 본문, 버튼.
// 라우터에서 presentation: "transparentModal" 로 띄우면 뒤에 원래 화면이 보이고 그 위를 어둡게 덮는다.
// - closeX={false}: 제목 줄에 닫기(X) 없음. 바깥을 누르면 닫힌다.
// - variant="prompt": 시안의 질문 시트 (둥근 28, 손잡이 44, 더 진한 배경). 제목 없이 본문을 직접 넣는다.
import { ReactNode, useEffect, useRef } from "react";
import { Animated, Easing, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { color, radius, space } from "../theme/tokens";
import { IconButton, Title } from "./ui";

const LOOK = {
  standard: { round: radius.sheet, top: 12, grab: 40, grabColor: color.grabber, dim: color.dim },
  prompt: { round: radius.sheetLg, top: 14, grab: 44, grabColor: color.grabberDark, dim: color.dimNavy },
} as const;

export function Sheet({ title, children, footer, onClose, closeX = true, variant = "standard", gap = 14, bottomPad = 14, tall = false }: {
  title?: string; children?: ReactNode; footer?: ReactNode; onClose?: () => void;
  closeX?: boolean; variant?: "standard" | "prompt"; gap?: number; bottomPad?: number; tall?: boolean; // tall: 긴 내용 (화면 92%까지, 본문은 안에서 스크롤)
}) {
  const inset = useSafeAreaInsets();
  const y = useRef(new Animated.Value(600)).current;
  useEffect(() => {
    Animated.timing(y, { toValue: 0, duration: 380, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true }).start();
  }, [y]);
  const close = onClose ?? (() => router.back());
  const l = LOOK[variant];
  return (
    <View style={{ flex: 1, justifyContent: "flex-end" }}>
      <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={close} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: l.dim }} />
      <Animated.View accessibilityViewIsModal style={{ maxHeight: tall ? "92%" : undefined, transform: [{ translateY: y }], backgroundColor: color.bg, borderTopLeftRadius: l.round, borderTopRightRadius: l.round,
        paddingHorizontal: space.screenX, paddingTop: l.top, paddingBottom: Math.max(inset.bottom, 16) + bottomPad, gap }}>
        <View style={{ alignSelf: "center", width: l.grab, height: 5, borderRadius: radius.pill, backgroundColor: l.grabColor }} />
        {title ? (
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
            <Title size="h3" color={color.ink} style={{ flex: 1 }}>{title}</Title>
            {closeX ? <View style={{ marginTop: -8, marginRight: -10 }}><IconButton name="close" label="닫기" onPress={close} iconColor={color.text3} /></View> : null}
          </View>
        ) : null}
        {children}
        {footer}
      </Animated.View>
    </View>
  );
}
