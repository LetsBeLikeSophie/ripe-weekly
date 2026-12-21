// B05 로그인 시트: 필수 동의(만 14세 이상 포함) 후 카카오·구글
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Sheet } from "../components/Sheet";
import { B, Badge, CheckBox, SocialButton, T, Title } from "../components/ui";
import { color } from "../theme/tokens";
import { loginWith } from "../lib/auth";
import { t } from "../lib/i18n";

export default function Login() {
  // more=1: 가입 없이 1개를 다 쓰고 두 번째를 만들려고 할 때
  const { more: moreReports } = useLocalSearchParams<{ more?: string }>();
  const [req, setReq] = useState(false);
  const [improve, setImprove] = useState(false); // 선택 동의는 직접 체크해야 한다
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState<"kakao" | "google" | null>(null);

  const go = async (p: "kakao" | "google") => {
    setBusy(p);
    try {
      const r = await loginWith(p, { improve });
      if (r === "ok") { router.dismissAll(); router.replace("/push"); }
      else if (r === "cancelled") router.replace("/login-fail");
    } catch {
      router.replace("/login-fail");
    } finally { setBusy(null); }
  };

  // 시안 시트: 둥근 28, 손잡이, 제목 줄에 닫기 없음 (바깥을 누르면 닫힘)
  return (
    <Sheet variant="prompt" gap={16}>
      <View style={{ gap: 6 }}>
        {moreReports ? (<>
          <Title size="sheetTitle" color={color.ink}>{t("리포트를 더 만들어 볼까요?")}</Title>
          <T v="small" c={color.text3} style={{ lineHeight: 22 }}>{t("로그인하면 리포트를 더 만들고, 매주 받아 볼 수 있어요.")}</T>
        </>) : (<>
          <Title size="sheetTitle" color={color.ink}>{t("매주 받아 볼까요?")}</Title>
          <T v="small" c={color.text3} style={{ lineHeight: 22 }}>{t("로그인하면 ")}<B c={color.ink}>{t("매주 화요일 아침 8시")}</B>{t("에 보내 드려요.")}{"\n"}{t("요일이나 받는 곳은 나중에 설정에서 바꿀 수 있어요.")}</T>
        </>)}
        <Badge size="md" label={t("AI가 만드는 리포트예요")} style={{ alignSelf: "flex-start" }} />
      </View>

      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
          <CheckBox on={req} onPress={() => setReq(!req)} box={{ size: 22, round: 5, mark: 22 * 0.65 }} minHeight={44} style={{ flex: 1 }}>
            <T v="smallBold" style={{ flex: 1 }}>{t("만 14세 이상이고, 필수 약관에 모두 동의")}</T>
          </CheckBox>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: more }} onPress={() => setMore(!more)} hitSlop={6} style={{ minHeight: 36, justifyContent: "center" }}>
            <T v="micro" c={color.text4} style={{ textDecorationLine: "underline" }}>{more ? t("접기") : t("자세히")}</T>
          </Pressable>
        </View>
        {more ? (
          <View style={{ paddingLeft: 32, paddingTop: 4, paddingBottom: 8, gap: 6 }}>
            <T v="micro" c={color.text3}>{t("만 14세 이상이에요")}</T>
            {([["terms", t("이용약관")], ["privacy", t("개인정보 처리방침")], ["privacy", t("개인정보 국외 이전 (AI가 리포트를 만들 때 해외 서버를 써요)")]] as const).map(([tab, x]) => (
              <Pressable key={x} accessibilityRole="link" onPress={() => router.push({ pathname: "/terms", params: { tab } })}>
                <T v="micro" c={color.text3}>{x} · <Text style={{ textDecorationLine: "underline" }}>{t("보기")}</Text></T>
              </Pressable>
            ))}
            <T v="micro" c={color.text3}>{t("리포트는 AI가 웹 글을 읽고 만들어요. 틀린 내용이 있을 수 있어요")}</T>
          </View>
        ) : null}
        <CheckBox on={improve} onPress={() => setImprove(!improve)} box={{ size: 20, round: 5, mark: 20 * 0.65 }} minHeight={40}>
          <T v="caption" c={color.text2} style={{ flex: 1 }}>{t("(선택) 읽은 기록으로 내 리포트를 더 정확하게 · 광고엔 안 써요")}</T>
        </CheckBox>
      </View>

      {/* 동의를 먼저 보이게: 체크하면 바로 아래 버튼이 켜진다 */}
      <View style={{ gap: 8 }}>
        <SocialButton kind="kakao" label={t("카카오로 시작")} disabled={!req} loading={busy === "kakao"} onPress={() => go("kakao")} />
        <SocialButton kind="google" label={t("Google로 시작")} disabled={!req} loading={busy === "google"} onPress={() => go("google")} />
      </View>
    </Sheet>
  );
}
