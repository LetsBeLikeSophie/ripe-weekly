// B15 프로필: 요금제, 언어, 알림 받을 곳, 선택 동의, 데이터·약관, 로그아웃·탈퇴
import { useCallback, useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCircle, divider, Group, LinkRows, NavBar, SectionLabel, T } from "../components/ui";
import { Icon } from "../components/Icon";
import { Switch } from "../components/Switch";
import { color, font, radius, space } from "../theme/tokens";
import { getConsents, getProfile, Profile, saveConsents, signOut, updateProfile } from "../lib/api";
import { supabase } from "../lib/supabase";
import { PAID, PaidPlan, planName, PLANS, won } from "../lib/plans";
import { t } from "../lib/i18n";

// 언어 이름은 그 나라 말 그대로 (한국어 / English / 日本語)
const LANG: Record<string, string> = { ko: "\uD55C\uAD6D\uC5B4", en: "English", ja: "日本語", zh: "简体中文", es: "Español", fr: "Français", de: "Deutsch", pt: "Português", it: "Italiano", vi: "Tiếng Việt", th: "ไทย", id: "Bahasa Indonesia" };
const planLabel = (k?: string | null) => k === "expired" ? t("체험 끝남") : PAID.includes(k as PaidPlan) ? `${planName(k as PaidPlan)} · ${t("월 {price}", { price: won(PLANS[k as PaidPlan].month) })}` : "";
// 글자는 화면 언어가 바뀔 수 있어 그릴 때 만든다
// 카카오톡·메일은 서버에서 보내는 기능이 생기면 다시 넣는다 (지금은 앱 알림만 실제로 간다)
const channels = (): { id: "app" | "kakao" | "email"; name: string }[] => [{ id: "app", name: t("앱 알림") }];
const options = () => [
  { id: "personalize_from_activity", title: t("읽은 기록으로 맞추기"), off: t("피드백으로만 맞춰요") },
  { id: "remember_context", title: t("내 상황 기억하기"), off: t("새 리포트마다 다시 물어봐요") },
  { id: "aggregate_quality", title: t("이름 없이 통계에 보태기"), off: t("통계에서 빠져요") },
];
const PROVIDER = { kakao: () => t("카카오"), google: () => t("구글") } as const;

// 목업 값: 흰 묶음 radius 16 (위아래 여백 없음), 줄 52
const box = { borderRadius: 16, paddingVertical: 0 } as const;

export default function ProfileScreen() {
  const inset = useSafeAreaInsets();
  const [p, setP] = useState<Profile | null>(null);
  const [cons, setCons] = useState<Record<string, boolean>>({});
  const [who, setWho] = useState({ name: "", provider: "", kakao: false, email: false });

  useFocusEffect(useCallback(() => {
    getProfile().then(setP);
    getConsents().then(setCons);
    supabase.auth.getUser().then(({ data }) => {
      const u = data.user; const ids = u?.identities?.map((i) => i.provider) ?? [];
      setWho({ name: (u?.user_metadata?.name ?? u?.user_metadata?.full_name ?? "") as string, provider: ids.includes("kakao") ? "kakao" : ids.includes("google") ? "google" : "", kakao: ids.includes("kakao"), email: !!u?.email });
    });
  }, []));

  const days = p?.plan === "trial" && p.trial_ends_at ? Math.max(0, Math.ceil((+new Date(p.trial_ends_at) - Date.now()) / 86400000)) : 0;
  const toggleCh = async (id: string, on: boolean) => {
    if (!p) return;
    const linked = id === "app" || (id === "kakao" ? who.kakao && cons.kakao_message : who.email && p.channels.includes("email"));
    if (on && id !== "app" && !linked) return router.push({ pathname: "/connect", params: { ch: id } });
    const channels = on ? [...new Set([...p.channels, id])] : p.channels.filter((c) => c !== id);
    setP({ ...p, channels }); await updateProfile({ channels });
  };
  const CH = channels(), OPT = options();
  const toggleOpt = async (id: string, on: boolean) => { setCons({ ...cons, [id]: on }); await saveConsents([{ kind: id, agreed: on }]); };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: inset.top }}>
      <NavBar label={t("닫기")} style={{ paddingBottom: 4 }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.screenX, paddingBottom: inset.bottom + 28, gap: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: color.blue, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: font.title, fontSize: 24, color: color.white }}>{(who.name || "R").slice(0, 1)}</Text>
          </View>
          <View>
            <Text style={{ fontFamily: font.title, fontSize: 24, color: color.ink }}>{who.name ? t("{name}님", { name: who.name }) : t("반가워요")}</Text>
            <T v="caption" c={color.text4}>{who.provider ? t("{provider}로 로그인", { provider: PROVIDER[who.provider as keyof typeof PROVIDER]?.() ?? who.provider }) : t("로그인 전")}{p?.country ? ` · ${p.country === "KR" ? t("한국") : p.country}` : ""}</T>
          </View>
        </View>

        <LinkRows chevron={false} style={box} rows={[
          { label: t("요금제"), value: p?.plan === "trial" ? t("무료 체험 · {n}일 남음", { n: days }) : planLabel(p?.plan), onPress: () => router.push(Platform.OS === "web" && (p?.plan === "basic" || p?.plan === "plus" || p?.plan === "pro") ? "/subscription" : "/paywall") },
          { label: t("언어"), value: LANG[p?.language ?? "ko"] ?? p?.language, onPress: () => router.push("/language") },
        ]} />

        <View style={{ gap: 8 }}>
          <SectionLabel>{t("새 리포트 알림 받을 곳")}</SectionLabel>
          <Group style={box}>
            {CH.map((c, i) => {
              const on = !!p?.channels.includes(c.id);
              const notLinked = c.id !== "app" && !(c.id === "kakao" ? who.kakao : who.email);
              return (
                <View key={c.id} style={[{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 }, divider(i === CH.length - 1)]}>
                  <T v="bodyBold" style={{ flex: 1 }}>{c.name}</T>
                  {notLinked ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={t("{name} 연결", { name: c.name })} onPress={() => router.push({ pathname: "/connect", params: { ch: c.id } })} hitSlop={4}
                      style={({ pressed }) => ({ minHeight: 36, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1.5, borderColor: color.blue, backgroundColor: color.white, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
                      <T v="captionBold" c={color.blue}>{t("연결")}</T>
                    </Pressable>
                  ) : (
                    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={t("{name}로 알림 받기", { name: c.name })} onPress={() => toggleCh(c.id, !on)} hitSlop={6}>
                      <CheckCircle on={on} size={32} />
                    </Pressable>
                  )}
                </View>
              );
            })}
          </Group>
        </View>

        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <SectionLabel>{t("리포트를 더 정확하게 (선택)")}</SectionLabel>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Icon name="shield" size={14} stroke={color.blueInk} width={2.2} />
              <T v="micro" c={color.blueInk}>{t("광고엔 안 써요")}</T>
            </View>
          </View>
          <Group style={box}>
            {OPT.map((o, i) => {
              const on = !!cons[o.id];
              return (
                <View key={o.id} style={[{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62 }, divider(i === OPT.length - 1)]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="bodyBold">{o.title}</T>
                    <T v="micro" c={color.text4}>{t("끄면 · {off}", { off: o.off })}</T>
                  </View>
                  <Switch size="sm" on={on} onChange={(v) => toggleOpt(o.id, v)} label={o.title} />
                </View>
              );
            })}
          </Group>
        </View>

        <LinkRows chevron={false} style={box} rows={[
          { label: t("기억하는 내 상황 보기·지우기"), onPress: () => router.push("/memory") },
          { label: t("내 데이터 보기·내려받기"), onPress: () => router.push("/my-data") },
          { label: t("의견 보내기"), onPress: () => router.push({ pathname: "/feedback", params: { from: "profile" } }) },
          { label: t("약관·개인정보 처리방침"), onPress: () => router.push("/terms") },
        ]} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4 }}>
          {/* 로그인 전 계정은 로그아웃하면 만든 리포트를 다시 찾을 수 없다 → 로그아웃 대신 로그인 */}
          {who.provider ? (
            <Pressable accessibilityRole="button" onPress={async () => { await signOut(); router.dismissAll(); router.replace("/welcome"); }} style={{ minHeight: 44, justifyContent: "center" }}>
              <T v="small" c={color.text3}>{t("로그아웃")}</T>
            </Pressable>
          ) : (
            <Pressable accessibilityRole="link" onPress={() => router.push("/login")} style={{ minHeight: 44, justifyContent: "center" }}>
              <T v="smallBold" c={color.blue}>{t("로그인")}</T>
            </Pressable>
          )}
          <Pressable accessibilityRole="link" onPress={() => router.push("/withdraw")} style={{ minHeight: 44, justifyContent: "center" }}>
            <T v="small" c={color.red}>{t("탈퇴하기")}</T>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
