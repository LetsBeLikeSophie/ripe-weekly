// S_Terms: 이용약관 · 개인정보 처리방침 (전문은 법무 검토 후 교체. 지금은 요약본)
import { useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Screen, Segmented, T, TopBar } from "../components/ui";
import { color } from "../theme/tokens";
import { DOC_VERSION } from "../lib/api";
import { getLang, t } from "../lib/i18n";

// 사업자 정보 (전자상거래법 표시 사항). 비어 있으면 안 보인다
// 이름은 그릴 때 화면 언어로 (함수)
const BIZ = (): [string, string][] => [
  [t("상호"), ""], [t("대표자"), ""], [t("사업자등록번호"), ""], [t("통신판매업 신고"), ""], [t("주소"), ""], [t("전화"), ""], [t("메일"), "hello@itssophie.dev"],
];

// 그릴 때 화면 언어로 (함수)
const DOCS = () => ({
  terms: { label: t("이용약관"), body: [
    { h: t("제1조 목적과 서비스"), p: t("Ripe Weekly는 적어 주신 관심 분야의 최근 글을 AI가 정기적으로 읽고 요약해 앱과 웹으로 보내 드리는 구독 서비스예요.") },
    { h: t("제2조 AI가 만든 내용"), p: t("리포트와 답변은 AI가 자동으로 만들어요. 틀리거나 오래된 내용이 있을 수 있어서 항목마다 출처를 붙여요. 투자·법률·의료 조언이 아니에요.") },
    { h: t("제3조 이용 나이"), p: t("만 14세 이상만 가입할 수 있어요.") },
    { h: t("제4조 체험과 구독"), p: t("7일 무료 체험은 카드 없이 시작하고, 끝나도 자동 결제되지 않아요. 구독하면 매월(연간은 매년) 같은 날 자동 결제돼요. 앱에서 한 구독은 구글플레이 구독 관리에서, 웹에서 한 구독은 프로필 → 요금제에서 해지해요. 해지해도 이미 낸 기간이 끝날 때까지 받아요.") },
    { h: t("제5조 청약철회와 환불"), p: t("결제 후 7일 안이고 그 기간에 유료 리포트를 받지 않았다면 전액 환불해요. 앱 결제는 구글플레이에서, 웹 결제는 hello@itssophie.dev 로 요청하면 3영업일 안에 결제한 카드로 취소해 드려요. 쓰던 중에 해지하면 남은 기간을 나눠 돌려 드리지는 않지만, 서비스 장애처럼 우리 잘못으로 못 쓴 기간은 환불해요.") },
  ] },
  privacy: { label: t("개인정보 처리방침"), body: [
    { h: t("모으는 정보"), p: t("로그인 정보(카카오·구글), 리포트 요청 문장과 입장, 받을 요일·시간, 받은 리포트와 질문, 결제 확인 정보예요. 웹 카드 결제는 토스페이먼츠가 처리하고, 우리는 카드 종류·끝 4자리와 결제 기록만 가져요.") },
    { h: t("AI와 국외 이전"), p: t("리포트를 만들 때 요청 문장과 질문만 Anthropic(미국)에 보내요. 이름·메일·로그인 정보는 보내지 않아요.") },
    { h: t("선택 동의"), p: t("읽은 기록으로 맞추기, 내 상황 기억하기, 이름 없이 통계에 보태기는 리포트를 더 정확하게 만드는 데만 써요. 광고에는 쓰지 않아요.") },
    { h: t("보관과 파기"), p: t("탈퇴하면 바로 지워요. 결제 기록만 법에 따라 5년 보관해요.") },
    { h: t("내 권리"), p: t("프로필 → 내 데이터에서 언제든 보기·내려받기·지우기를 할 수 있어요.") },
  ] },
});

export default function Terms() {
  const { tab: t0 } = useLocalSearchParams<{ tab?: "terms" | "privacy" }>();
  const [tab, setTab] = useState<"terms" | "privacy">(t0 === "privacy" ? "privacy" : "terms");
  const docs = DOCS();
  const d = docs[tab];
  const biz = BIZ().filter(([, v]) => v);
  return (
    <Screen scroll top={
      <View>
        <TopBar title={t("약관")} label={t("돌아가기")} />
        <Segmented value={tab} onChange={setTab} style={{ marginTop: 4 }}
          options={(Object.keys(docs) as ("terms" | "privacy")[]).map((k) => ({ value: k, label: docs[k].label }))} />
      </View>
    } style={{ paddingTop: 16 }}>
      <T v="micro" c={color.text4}>{t("버전 {v}", { v: DOC_VERSION })}</T>
      {getLang() !== "ko" ? <T v="micro" c={color.text3}>{t("이 번역은 이해를 돕기 위한 것이며, 한국어 원문이 우선합니다.")}</T> : null}
      {d.body.map((s) => (
        <View key={s.h} style={{ gap: 6 }}>
          <T v="bodyBold" style={{ fontSize: 16 }}>{s.h}</T>
          <T v="small" c={color.text2} style={{ lineHeight: 23 }}>{s.p}</T>
        </View>
      ))}
      {biz.length > 1 ? (
        <View style={{ gap: 2, marginTop: 12 }}>
          {biz.map(([k, v]) => <T key={k} v="micro" c={color.text4}>{k} {v}</T>)}
        </View>
      ) : null}
    </Screen>
  );
}
