// S_MyData: 내 데이터 보기·내려받기
import { useEffect, useState } from "react";
import { Pressable, Share, View } from "react-native";
import { router } from "expo-router";
import { Button, Screen, Spacer, T, TextButton, TopBar } from "../components/ui";
import { color, radius } from "../theme/tokens";
import { exportMyData, myDataCounts } from "../lib/api";
import { db, supabase } from "../lib/supabase";

const DL = "전부 내려받기 (JSON)";

export default function MyData() {
  const [c, setC] = useState<{ topics: number; reports: number; asks: number; memories: number } | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [consents, setConsents] = useState<number | null>(null);
  const [label, setLabel] = useState(DL);
  useEffect(() => {
    myDataCounts().then(setC);
    // 계정: 로그인 방법 + 메일 앞부분
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user; if (!u || u.is_anonymous) return;
      const ids = u.identities?.map((i) => i.provider) ?? [];
      const how = ids.includes("kakao") ? "카카오" : ids.includes("google") ? "구글" : "";
      const mail = u.email ? `${u.email.split("@")[0]}@…` : "";
      const v = [how, mail].filter(Boolean).join(" · ");
      if (v) setAccount(v);
    }).catch(() => {});
    // 동의 기록 건수 (읽기만)
    db().from("consents").select("id", { count: "exact", head: true }).then(({ count, error }) => { if (!error && count != null) setConsents(count); });
  }, []);
  const rows: { k: string; v: string; onPress?: () => void }[] = [
    ...(account ? [{ k: "계정", v: account }] : []),
    { k: "리포트 설정", v: c ? `${c.topics}개` : "" },
    { k: "받은 리포트", v: c ? `${c.reports}편` : "" },
    { k: "물어본 질문", v: c ? `${c.asks}개` : "" },
    { k: "기억하는 내 상황", v: c ? `${c.memories}개` : "", onPress: () => router.push("/memory") },
    ...(consents != null ? [{ k: "동의 기록", v: `${consents}건` }] : []),
  ];
  return (
    <Screen scroll style={{ paddingTop: 8 }} top={<TopBar title="내 데이터" label="프로필로" />}>
      <T v="small" c={color.text3}>Ripe Weekly가 가진 내 정보예요. 전부 내려받거나 지울 수 있어요.</T>
      <View style={{ backgroundColor: color.white, borderRadius: radius.card, paddingHorizontal: 16, paddingVertical: 4 }}>
        {rows.map((r, i) => (
          <Pressable key={r.k} accessibilityRole={r.onPress ? "link" : undefined} disabled={!r.onPress} onPress={r.onPress}
            style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, minHeight: 50, borderBottomWidth: i < rows.length - 1 ? 1 : 0, borderColor: color.divider }}>
            <T>{r.k}</T>
            <T v="bodyBold" lines={1} style={{ flexShrink: 1, textAlign: "right" }}>{r.v}</T>
          </Pressable>
        ))}
      </View>
      <T v="micro" c={color.text4}>리포트를 만들 때 AI에는 요청 문장과 질문만 보내요. 이름·메일은 보내지 않아요.</T>
      <View style={{ flexDirection: "row" }}><Button label={label} onPress={async () => {
        setLabel("만드는 중…");
        try { await Share.share({ message: await exportMyData(), title: "ripe-weekly-my-data.json" }); setLabel(DL); }
        catch { setLabel("다시 시도"); }
      }} /></View>
      <Spacer />
      <TextButton label="탈퇴하고 전부 지우기" c={color.red} onPress={() => router.push("/withdraw")} />
    </Screen>
  );
}
