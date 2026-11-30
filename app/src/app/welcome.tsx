// B01 시작 화면
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, T, TextButton } from "../components/ui";
import { RipeMark } from "../components/RipeMark";
import { color, font, space } from "../theme/tokens";
import { getLang, t } from "../lib/i18n";

export default function Welcome() {
  const inset = useSafeAreaInsets();
  // 화면이 짧으면(긴 제목 언어·브라우저 주소창) 주황 칸을 낮춰 소개 문장이 가리지 않게. 큰 화면은 그대로 330
  const [screenH, setScreenH] = useState(0);
  const [textEnd, setTextEnd] = useState(0);
  const full = 330, least = 210; // least: 손글씨 로고와 버튼이 겹치지 않는 최소
  const band = screenH && textEnd ? Math.max(least, Math.min(full, screenH - inset.bottom - textEnd - 16)) : full;
  const logoBottom = Math.max(128, 170 - (full - band));
  return (
    <View style={{ flex: 1, backgroundColor: color.bg, overflow: "hidden" }} onLayout={(e) => setScreenH(e.nativeEvent.layout.height)}>
      <View style={{ paddingTop: inset.top + 12, paddingHorizontal: space.screenX, flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <T v="label" lines={1} style={{ flexShrink: 0 }}>RIPE WEEKLY</T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 }}>
          <T v="label" lines={1} style={{ flexShrink: 1 }}>{t("매주 3분 트렌드 리포트")}</T>
          {/* 로그인 전에도 화면 언어 고르기 */}
          <Pressable accessibilityRole="button" accessibilityLabel={t("언어")} hitSlop={10} onPress={() => router.push("/language")}
            style={{ borderWidth: 1, borderColor: color.text2, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
            <T v="label">{getLang().toUpperCase()}</T>
          </Pressable>
        </View>
      </View>
      <Text accessibilityRole="header" style={{ marginTop: 22, paddingHorizontal: space.screenX, fontFamily: font.title, fontSize: 62, lineHeight: 64, letterSpacing: -1, color: color.blue }}>
        {t("트렌드,\n이제 훑기만\n하세요.")}
      </Text>
      <View onLayout={(e) => setTextEnd(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
        <T v="small" c={color.text2} style={{ marginTop: 16, marginHorizontal: space.screenX, width: 260, lineHeight: 23 }}>
          {t("비싼 AI 구독 없이도 괜찮아요. 내 분야에서 지금 뜨는 것만 골라 매주 3분짜리 리포트로 보내 드려요.")}
        </T>
      </View>
      <View style={{ position: "absolute", right: 24, top: inset.top + 256 }}><RipeMark size={84} /></View>

      {/* 대표 사진 자리: 사진이 정해지면 Image 로 바꾼다 */}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: band + inset.bottom, backgroundColor: "#C9935C" }} />
      <Text style={{ position: "absolute", left: 24, bottom: logoBottom + inset.bottom, fontFamily: font.logo, fontSize: 48, lineHeight: 52, color: color.white, transform: [{ rotate: "-6deg" }] }}>Ripe Weekly</Text>

      <View style={{ position: "absolute", left: space.screenX, right: space.screenX, bottom: inset.bottom + 20, gap: 6 }}>
        <View style={{ flexDirection: "row" }}><Button label={t("로그인 없이 바로 써 보기")} onPress={() => router.push("/create")} /></View>
        <TextButton label={t("이미 계정이 있어요")} c="#2A1608" onPress={() => router.push("/login")} />
      </View>
    </View>
  );
}
