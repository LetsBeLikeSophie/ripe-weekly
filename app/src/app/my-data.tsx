// S_MyData: 내 데이터 보기·내려받기
import { useEffect, useState } from "react";
import { Pressable, Share, View } from "react-native";
import { router } from "expo-router";
import { Button, divider, Group, Screen, Spacer, T, TextButton, TopBar } from "../components/ui";
import { color } from "../theme/tokens";
import { exportMyData, myDataCounts } from "../lib/api";
import { db, supabase } from "../lib/supabase";
import { t } from "../lib/i18n";

// 버튼 글자 (화면 언어가 바뀔 수 있어 그릴 때 옮긴다)
const LABEL = { dl: () => t("전부 내려받기 (JSON)"), making: () => t("만드는 중…"), retry: () => t("다시 시도") };
const DL = "dl" as keyof typeof LABEL;

export default function MyData() {
  const [c, setC] = useState<{ topics: number; reports: number; asks: number; memories: number } | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [consents, setConsents] = useState<number | null>(null);
  const [label, setLabel] = useState<keyof typeof LABEL>(DL);
  useEffect(() => {
    myDataCounts().then(setC);
    // 계정: 로그인 방법 + 메일 앞부분
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user; if (!u || u.is_anonymous) return;
      const ids = u.identities?.map((i) => i.provider) ?? [];
      const how = ids.includes("kakao") ? t("카카오") : ids.includes("google") ? t("구글") : "";
      const mail = u.email ? `${u.email.split("@")[0]}@…` : "";
      const v = [how, mail].filter(Boolean).join(" · ");
      if (v) setAccount(v);
    }).catch(() => {});
    // 동의 기록 건수 (읽기만)
    db().from("consents").select("id", { count: "exact", head: true }).then(({ count, error }) => { if (!error && count != null) setConsents(count); });
  }, []);
  const rows: { k: string; v: string; onPress?: () => void }[] = [
    ...(account ? [{ k: t("계정"), v: account }] : []),
    { k: t("리포트 설정"), v: c ? t("{n}개", { n: c.topics }) : "" },
    { k: t("받은 리포트"), v: c ? t("{n}편", { n: c.reports }) : "" },
    { k: t("물어본 질문"), v: c ? t("{n}개", { n: c.asks }) : "" },
    { k: t("기억하는 내 상황"), v: c ? t("{n}개", { n: c.memories }) : "", onPress: () => router.push("/memory") },
    ...(consents != null ? [{ k: t("동의 기록"), v: t("{n}건", { n: consents }) }] : []),
  ];
  return (
    <Screen scroll style={{ paddingTop: 8 }} top={<TopBar title={t("내 데이터")} label={t("프로필로")} />}>
      <T v="small" c={color.text3}>{t("Ripe Weekly가 가진 내 정보예요. 전부 내려받거나 지울 수 있어요.")}</T>
      <Group>
        {rows.map((r, i) => (
          <Pressable key={r.k} accessibilityRole={r.onPress ? "link" : undefined} disabled={!r.onPress} onPress={r.onPress}
            style={[{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, minHeight: 50 }, divider(i === rows.length - 1)]}>
            <T>{r.k}</T>
            <T v="bodyBold" lines={1} style={{ flexShrink: 1, textAlign: "right" }}>{r.v}</T>
          </Pressable>
        ))}
      </Group>
      <T v="micro" c={color.text4}>{t("리포트를 만들 때 AI에는 요청 문장과 질문만 보내요. 이름·메일은 보내지 않아요.")}</T>
      <View style={{ flexDirection: "row" }}><Button label={LABEL[label]()} onPress={async () => {
        setLabel("making");
        try { await Share.share({ message: await exportMyData(), title: "ripe-weekly-my-data.json" }); setLabel(DL); }
        catch { setLabel("retry"); }
      }} /></View>
      <Spacer />
      <TextButton label={t("탈퇴하고 전부 지우기")} c={color.red} onPress={() => router.push("/withdraw")} />
    </Screen>
  );
}
