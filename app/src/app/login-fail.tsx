// S_LoginFail
import { router } from "expo-router";
import { Sheet } from "../components/Sheet";
import { ButtonPair, T } from "../components/ui";
import { color } from "../theme/tokens";
import { t } from "../lib/i18n";

// 취소: 이 시트는 로그인 시트 자리(또는 웹 /auth)를 대신한 화면이라 뒤로 가기가 엉뚱한 곳으로 갈 수 있다.
// 쌓인 화면을 닫고 처음(/)으로 보낸다 → 리포트가 있으면 홈, 없으면 시작 화면
function leave() {
  if (router.canDismiss()) router.dismissAll();
  router.replace("/");
}

export default function LoginFail() {
  return (
    <Sheet title={t("로그인하지 못했어요")} onClose={leave} footer={<ButtonPair label={t("다시 시도")} onCancel={leave} onPress={() => router.replace("/login")} />}>
      <T c={color.text3}>{t("로그인이 취소됐거나 연결이 끊겼어요. 다시 시도하거나 다른 방법으로 로그인해 주세요.")}</T>
    </Sheet>
  );
}
