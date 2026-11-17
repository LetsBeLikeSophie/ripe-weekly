// B15 프로필: 요금제, 언어, 알림 받을 곳, 선택 동의, 데이터·약관, 로그아웃·탈퇴
import { ReactNode, useCallback, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { CheckCircle, IconButton, T } from "../components/ui";
import { color, font, radius, space } from "../theme/tokens";
import { getConsents, getProfile, Profile, saveConsents, signOut, updateProfile } from "../lib/api";
import { supabase } from "../lib/supabase";

const LANG: Record<string, string> = { ko: "한국어", en: "English", ja: "日本語" };
const PLAN: Record<string, string> = { basic: "베이직 · 월 2,900원", plus: "플러스 · 월 5,900원", expired: "체험 끝남" };
const CH = [{ id: "app", name: "앱 알림" }, { id: "kakao", name: "카카오톡" }, { id: "email", name: "이메일" }] as const;
const OPT = [
  { id: "personalize_from_activity", title: "읽은 기록으로 맞추기", off: "피드백으로만 맞춰요" },
  { id: "remember_context", title: "내 상황 기억하기", off: "새 리포트마다 다시 물어봐요" },
  { id: "aggregate_quality", title: "이름 없이 통계에 보태기", off: "통계에서 빠져요" },
];

// 목업 값: 흰 묶음 radius 16, 줄 52, 소제목 13 굵게 회색
const box = { backgroundColor: color.white, borderRadius: 16, paddingHorizontal: 16 } as const;
const line = (last: boolean) => ({ borderBottomWidth: last ? 0 : 1, borderColor: color.divider });
function Head({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={{ fontFamily: font.bodyBold, fontSize: 13, lineHeight: 19, color: color.text4 }}>{children}</Text>;
}
function Rows({ rows }: { rows: { label: string; value?: string; onPress: () => void }[] }) {
  return (
    <View style={box}>
      {rows.map((r, i) => (
        <Pressable key={r.label} accessibilityRole="link" onPress={r.onPress}
          style={({ pressed }) => [{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 52, opacity: pressed ? 0.6 : 1 }, line(i === rows.length - 1)]}>
          <T v="bodyBold">{r.label}</T>
          {r.value ? <T v="caption" c={color.text3}>{r.value}</T> : null}
        </Pressable>
      ))}
    </View>
  );
}
// 목업 스위치: 48×28, 손잡이 22
function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={() => onChange(!on)} hitSlop={10}
      style={{ width: 48, height: 28, borderRadius: radius.pill, padding: 3, flexDirection: "row", flexShrink: 0, justifyContent: on ? "flex-end" : "flex-start", backgroundColor: on ? color.blue : "#D5D5CE" }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: color.white, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 2 }} />
    </Pressable>
  );
}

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
      setWho({ name: (u?.user_metadata?.name ?? u?.user_metadata?.full_name ?? "") as string, provider: ids.includes("kakao") ? "카카오" : ids.includes("google") ? "구글" : "", kakao: ids.includes("kakao"), email: !!u?.email });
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
  const toggleOpt = async (id: string, on: boolean) => { setCons({ ...cons, [id]: on }); await saveConsents([{ kind: id, agreed: on }]); };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: inset.top }}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 4, minHeight: 52, justifyContent: "center" }}>
        <IconButton name="back" label="닫기" onPress={() => router.back()} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.screenX, paddingBottom: inset.bottom + 28, gap: 18 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: color.blue, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: font.title, fontSize: 24, color: color.white }}>{(who.name || "R").slice(0, 1)}</Text>
          </View>
          <View>
            <Text style={{ fontFamily: font.title, fontSize: 24, color: color.ink }}>{who.name ? `${who.name}님` : "반가워요"}</Text>
            <T v="caption" c={color.text4}>{who.provider ? `${who.provider}로 로그인` : "로그인 전"}{p?.country ? ` · ${p.country === "KR" ? "한국" : p.country}` : ""}</T>
          </View>
        </View>

        <Rows rows={[
          { label: "요금제", value: p?.plan === "trial" ? `무료 체험 · ${days}일 남음` : PLAN[p?.plan ?? ""] ?? "", onPress: () => router.push("/paywall") },
          { label: "언어", value: LANG[p?.language ?? "ko"] ?? p?.language, onPress: () => router.push("/language") },
        ]} />

        <View style={{ gap: 8 }}>
          <Head>새 리포트 알림 받을 곳</Head>
          <View style={box}>
            {CH.map((c, i) => {
              const on = !!p?.channels.includes(c.id);
              const notLinked = c.id !== "app" && !(c.id === "kakao" ? who.kakao : who.email);
              return (
                <View key={c.id} style={[{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 }, line(i === CH.length - 1)]}>
                  <T v="bodyBold" style={{ flex: 1 }}>{c.name}</T>
                  {notLinked ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={`${c.name} 연결`} onPress={() => router.push({ pathname: "/connect", params: { ch: c.id } })} hitSlop={4}
                      style={({ pressed }) => ({ minHeight: 36, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1.5, borderColor: color.blue, backgroundColor: color.white, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
                      <T v="caption" c={color.blue} style={{ fontFamily: font.bodyBold }}>연결</T>
                    </Pressable>
                  ) : (
                    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${c.name}로 알림 받기`} onPress={() => toggleCh(c.id, !on)} hitSlop={6}>
                      <CheckCircle on={on} size={32} />
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Head>리포트를 더 정확하게 (선택)</Head>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#1F3A72" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <Path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />
              </Svg>
              <T v="micro" c="#1F3A72">광고엔 안 써요</T>
            </View>
          </View>
          <View style={box}>
            {OPT.map((o, i) => {
              const on = !!cons[o.id];
              return (
                <View key={o.id} style={[{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 62 }, line(i === OPT.length - 1)]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T v="bodyBold">{o.title}</T>
                    <T v="micro" c={color.text4}>끄면 · {o.off}</T>
                  </View>
                  <Toggle on={on} onChange={(v) => toggleOpt(o.id, v)} label={o.title} />
                </View>
              );
            })}
          </View>
        </View>

        <Rows rows={[
          { label: "기억하는 내 상황 보기·지우기", onPress: () => router.push("/memory") },
          { label: "내 데이터 보기·내려받기", onPress: () => router.push("/my-data") },
          { label: "약관·개인정보 처리방침", onPress: () => router.push("/terms") },
        ]} />
        <View style={{ flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 4 }}>
          <Pressable accessibilityRole="button" onPress={async () => { await signOut(); router.dismissAll(); router.replace("/welcome"); }} style={{ minHeight: 44, justifyContent: "center" }}>
            <T v="small" c={color.text3}>로그아웃</T>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => router.push("/withdraw")} style={{ minHeight: 44, justifyContent: "center" }}>
            <T v="small" c={color.red}>탈퇴하기</T>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}
