// 계정 삭제 안내 (스토어 '계정 삭제 URL'용, 로그인 없이 열림). 약관 화면과 같은 꼴
import { Linking, Text, View } from "react-native";
import { Screen, T, TopBar } from "../components/ui";
import { color, font } from "../theme/tokens";
import { t } from "../lib/i18n";

const MAIL = "hello@itssophie.dev";

// 화면 언어가 바뀔 수 있어 그릴 때 만든다
const body = (): { h: string; p: string }[] => [
  { h: t("앱에서 탈퇴하기"), p: t("프로필 → 탈퇴하기 → 탈퇴. 또는 프로필 → 내 데이터 보기·내려받기 → 탈퇴하고 전부 지우기.") },
  { h: t("바로 지우는 데이터"), p: t("계정, 리포트 설정, 받은 리포트, 물어본 질문과 답, 기억하는 내 상황, 피드백, 동의 기록, 알림 정보를 탈퇴하는 즉시 지워요.") },
  { h: t("남는 데이터와 기간"), p: t("결제 기록만 전자상거래법에 따라 5년 보관한 뒤 지워요. 탈퇴해도 스토어 구독은 자동으로 해지되지 않으니 스토어에서 해지해 주세요.") },
  { h: t("탈퇴 없이 일부만 지우기"), p: t("리포트는 목록에서 왼쪽으로 밀거나 리포트 설정 → 리포트 삭제, 기억은 프로필 → 내 데이터 보기·내려받기 → 기억하는 내 상황에서 지울 수 있어요.") },
];

export default function DeleteAccount() {
  return (
    <Screen scroll top={<TopBar title={t("계정 삭제")} left="none" />} style={{ paddingTop: 16 }}>
      <T v="bodyBold" style={{ fontSize: 16 }}>Ripe Weekly</T>
      {body().map((s) => (
        <View key={s.h} style={{ gap: 6 }}>
          <T v="bodyBold" style={{ fontSize: 16 }}>{s.h}</T>
          <T v="small" c={color.text2} style={{ lineHeight: 23 }}>{s.p}</T>
        </View>
      ))}
      <View style={{ gap: 6 }}>
        <T v="bodyBold" style={{ fontSize: 16 }}>{t("메일로 요청하기")}</T>
        <T v="small" c={color.text2} style={{ lineHeight: 23 }}>
          {t("앱을 쓸 수 없으면 ")}<Text accessibilityRole="link" onPress={() => Linking.openURL(`mailto:${MAIL}?subject=${encodeURIComponent(t("Ripe Weekly 계정 삭제 요청"))}`)}
            style={{ fontFamily: font.bodyBold, color: color.blue, textDecorationLine: "underline" }}>{MAIL}</Text>{t(" 로 가입한 로그인 방법(카카오·구글)과 메일 주소를 적어 보내 주세요. 확인 후 지우고 답장드려요.")}
        </T>
      </View>
    </Screen>
  );
}
