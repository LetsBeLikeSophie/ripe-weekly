// B05 로그인 시트: 필수 동의(만 14세 이상 포함) 후 카카오·구글
import { ReactNode, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Easing, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { router } from "expo-router";
import { T } from "../components/ui";
import { Icon } from "../components/Icon";
import { color, font, radius, space } from "../theme/tokens";
import { loginWith } from "../lib/auth";

// 시안 시트: 둥근 28, 손잡이, 제목 줄에 닫기 없음 (바깥을 누르면 닫힘)
function LoginSheet({ children }: { children: ReactNode }) {
  const inset = useSafeAreaInsets();
  const y = useRef(new Animated.Value(600)).current;
  useEffect(() => {
    Animated.timing(y, { toValue: 0, duration: 380, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true }).start();
  }, [y]);
  return (
    <View style={{ flex: 1, justifyContent: "flex-end" }}>
      <Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={() => router.back()} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(20,24,40,0.45)" }} />
      <Animated.View accessibilityViewIsModal style={{ transform: [{ translateY: y }], backgroundColor: color.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28,
        paddingHorizontal: space.screenX, paddingTop: 14, paddingBottom: Math.max(inset.bottom, 16) + 14, gap: 16 }}>
        <View style={{ alignSelf: "center", width: 44, height: 5, borderRadius: radius.pill, backgroundColor: "#CFCFC8" }} />
        {children}
      </Animated.View>
    </View>
  );
}

function Check({ on, s }: { on: boolean; s: number }) {
  return (
    <View style={{ width: s, height: s, borderRadius: 5, alignItems: "center", justifyContent: "center", backgroundColor: on ? color.blue : color.white, borderWidth: on ? 0 : 2, borderColor: "#C9C9C2" }}>
      {on ? <Icon name="check" size={s * 0.65} stroke={color.white} width={2.6} /> : null}
    </View>
  );
}

function LoginButton({ kind, label, disabled, loading, onPress }: { kind: "kakao" | "google"; label: string; disabled: boolean; loading: boolean; onPress: () => void }) {
  const kakao = kind === "kakao";
  const fg = kakao ? color.kakaoInk : color.ink;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled, busy: loading }} disabled={disabled || loading} onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 54, borderRadius: radius.input,
        backgroundColor: kakao ? color.kakao : color.white, borderWidth: kakao ? 0 : 2, borderColor: color.ink,
        opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
      })}>
      {loading ? <ActivityIndicator color={fg} /> : kakao ? (
        <Svg width={20} height={20} viewBox="0 0 24 24"><Path fill={color.kakaoInk} d="M12 4C7 4 3 7.1 3 11c0 2.5 1.7 4.7 4.3 5.9L6.5 20l3.6-2.4c.6.1 1.2.1 1.9.1 5 0 9-3.1 9-6.9S17 4 12 4z" /></Svg>
      ) : (
        <View style={{ width: 20, height: 20, borderRadius: radius.pill, borderWidth: 2, borderColor: color.ink, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 11, lineHeight: 14, color: color.ink }}>G</Text>
        </View>
      )}
      <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: fg }}>{label}</Text>
    </Pressable>
  );
}

export default function Login() {
  const [req, setReq] = useState(false);
  const [improve, setImprove] = useState(true);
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

  return (
    <LoginSheet>
      <View style={{ gap: 6 }}>
        <Text accessibilityRole="header" style={{ fontFamily: font.title, fontSize: 30, lineHeight: 36, color: color.ink }}>매주 받아 볼까요?</Text>
        <T v="small" c={color.text3} style={{ lineHeight: 22 }}>로그인하면 <Text style={{ fontFamily: font.bodyBold, color: color.ink }}>매주 화요일 아침 8시</Text>에 보내 드려요.{"\n"}요일이나 받는 곳은 나중에 설정에서 바꿀 수 있어요.</T>
        <View style={{ alignSelf: "flex-start", backgroundColor: color.blueSoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 }}>
          <T v="micro" c={color.blue} style={{ fontFamily: font.bodyBold }}>AI가 만드는 리포트예요</T>
        </View>
      </View>

      <View style={{ gap: 8 }}>
        <LoginButton kind="kakao" label="카카오로 시작 · 카톡으로도 받기" disabled={!req} loading={busy === "kakao"} onPress={() => go("kakao")} />
        <LoginButton kind="google" label="Google로 시작" disabled={!req} loading={busy === "google"} onPress={() => go("google")} />
      </View>

      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: req }} onPress={() => setReq(!req)} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
            <Check on={req} s={22} />
            <T v="smallBold" style={{ flex: 1 }}>만 14세 이상이고, 필수 약관에 모두 동의</T>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: more }} onPress={() => setMore(!more)} hitSlop={6} style={{ minHeight: 36, justifyContent: "center" }}>
            <T v="micro" c={color.text4} style={{ textDecorationLine: "underline" }}>{more ? "접기" : "자세히"}</T>
          </Pressable>
        </View>
        {more ? (
          <View style={{ paddingLeft: 32, paddingTop: 4, paddingBottom: 8, gap: 6 }}>
            <T v="micro" c={color.text3}>만 14세 이상이에요</T>
            {["이용약관", "개인정보 처리방침", "개인정보 국외 이전 (AI가 리포트를 만들 때 해외 서버를 써요)"].map((x) => (
              <Pressable key={x} accessibilityRole="link" onPress={() => router.push({ pathname: "/terms", params: { tab: x === "이용약관" ? "terms" : "privacy" } })}>
                <T v="micro" c={color.text3}>{x} · <Text style={{ textDecorationLine: "underline" }}>보기</Text></T>
              </Pressable>
            ))}
            <T v="micro" c={color.text3}>리포트는 AI가 웹 글을 읽고 만들어요. 틀린 내용이 있을 수 있어요</T>
          </View>
        ) : null}
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: improve }} onPress={() => setImprove(!improve)} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40 }}>
          <Check on={improve} s={20} />
          <T v="caption" c={color.text2} style={{ flex: 1 }}>(선택) 읽은 기록으로 내 리포트를 더 정확하게 · 광고엔 안 써요</T>
        </Pressable>
      </View>
    </LoginSheet>
  );
}
