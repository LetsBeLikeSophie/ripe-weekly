// B15 안의 시트: 카카오톡·이메일로 알림 받기 연결
import { useState } from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import Svg, { Path } from "react-native-svg";
import { Sheet } from "../components/Sheet";
import { T, TextButton } from "../components/ui";
import { color, font, radius, size } from "../theme/tokens";
import { getProfile, updateProfile } from "../lib/api";
import { loginWith } from "../lib/auth";

export default function Connect() {
  const { ch } = useLocalSearchParams<{ ch: "kakao" | "email" }>();
  const [busy, setBusy] = useState(false);
  const kakao = ch === "kakao";
  const enable = async () => {
    const p = await getProfile();
    const set = new Set(p?.channels ?? []); set.add(ch);
    await updateProfile({ channels: [...set] });
  };
  const confirm = async () => {
    setBusy(true);
    try {
      if (kakao) { const r = await loginWith("kakao", { improve: true }); if (r !== "ok") return router.replace("/login-fail"); }
      await enable(); router.back();
    } finally { setBusy(false); }
  };
  const fg = kakao ? color.kakaoInk : color.white;
  return (
    <Sheet title={kakao ? "카카오톡으로 알림 받기" : "이메일로 알림 받기"} footer={
      <>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={confirm}
          style={({ pressed }) => ({ flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", height: size.button,
            borderRadius: kakao ? radius.input : radius.pill, backgroundColor: kakao ? color.kakao : color.blue, opacity: busy ? 0.6 : pressed ? 0.85 : 1 })}>
          {busy ? <ActivityIndicator color={fg} /> : kakao ? (
            <Svg width={20} height={20} viewBox="0 0 24 24" fill={color.kakaoInk}>
              <Path d="M12 4C7 4 3 7.1 3 11c0 2.5 1.7 4.7 4.3 5.9L6.5 20l3.6-2.4c.6.1 1.2.1 1.9.1 5 0 9-3.1 9-6.9S17 4 12 4z" />
            </Svg>
          ) : null}
          <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: fg }}>{kakao ? "카카오 연결하고 동의하기" : "확인 메일 보내기"}</Text>
        </Pressable>
        <TextButton label="나중에" c={color.text3} onPress={() => router.back()} />
      </>
    }>
      <T v="small" c="#444444" style={{ lineHeight: 22 }}>{kakao
        ? "새 리포트가 오면 내 카톡 “나와의 채팅”으로 제목과 링크를 보내 드려요."
        : "새 리포트가 오면 요약과 링크를 메일로 보내 드려요. 확인 메일 속 버튼을 누르면 시작돼요."}</T>
    </Sheet>
  );
}
