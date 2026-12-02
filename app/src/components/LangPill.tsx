// 언어 버튼: 지구본 + 지금 언어 이름, 누르면 언어 고르기 (시작·만들기 화면 공통)
import { Pressable } from "react-native";
import { router } from "expo-router";
import { Icon } from "./Icon";
import { T } from "./ui";
import { color, font, radius } from "../theme/tokens";
import { getLang, LANG_NATIVE, t, useLang } from "../lib/i18n";

export function LangPill({ height = 36 }: { height?: number }) {
  useLang();
  const name = LANG_NATIVE[getLang()] ?? getLang();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t("언어") + ": " + name} onPress={() => router.push("/language")} hitSlop={6}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, height, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: color.white, borderWidth: 1, borderColor: color.blueLine, opacity: pressed ? 0.6 : 1, flexShrink: 0 })}>
      <Icon name="globe" size={18} stroke={color.blue} />
      <T v="caption" lines={1} c={color.blue} style={{ fontFamily: font.bodyBold }}>{name}</T>
    </Pressable>
  );
}
