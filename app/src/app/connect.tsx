// B15 안의 시트: 카카오톡·이메일로 알림 받기 연결 (시안: 제목 줄에 닫기 없음)
import { useState } from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Sheet } from "../components/Sheet";
import { SocialButton, T, TextButton } from "../components/ui";
import { color, font, radius, size } from "../theme/tokens";
import { getProfile, updateProfile } from "../lib/api";
import { loginWith } from "../lib/auth";
import { t } from "../lib/i18n";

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
  return (
    <Sheet title={kakao ? t("카카오톡으로 알림 받기") : t("이메일로 알림 받기")} closeX={false} footer={
      <>
        {kakao ? (
          <SocialButton kind="kakao" label={t("카카오 연결하고 동의하기")} disabled={busy} loading={busy} disabledOpacity={0.6} onPress={confirm} />
        ) : (
          // 이메일: 파란 둥근 버튼 (글자 15라 공용 Button(16)과 달라 여기 둔다)
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={confirm}
            style={({ pressed }) => ({ flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center", height: size.button,
              borderRadius: radius.pill, backgroundColor: color.blue, opacity: busy ? 0.6 : pressed ? 0.85 : 1 })}>
            {busy ? <ActivityIndicator color={color.white} /> : null}
            <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: color.white }}>{t("확인 메일 보내기")}</Text>
          </Pressable>
        )}
        <TextButton label={t("나중에")} c={color.text3} onPress={() => router.back()} />
      </>
    }>
      <T v="small" c="#444444" style={{ lineHeight: 22 }}>{kakao
        ? t("새 리포트가 오면 내 카톡 “나와의 채팅”으로 제목과 링크를 보내 드려요.")
        : t("새 리포트가 오면 요약과 링크를 메일로 보내 드려요. 확인 메일 속 버튼을 누르면 시작돼요.")}</T>
    </Sheet>
  );
}
