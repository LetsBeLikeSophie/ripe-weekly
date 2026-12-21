import { useEffect } from "react";
import { PanResponder, Platform, View } from "react-native";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { FONTS } from "../theme/fonts";
import { color } from "../theme/tokens";
import { loadLang, useLang } from "../lib/i18n";

SplashScreen.preventAutoHideAsync();

// 아래에서 올라오는 시트로 띄울 화면들 (뒤에 원래 화면이 보인다)
const SHEETS = ["clarify", "login", "language", "delete-topic", "fix-preview", "limit", "share", "trial-soon", "login-fail", "connect", "feedback", "topic/[id]/settings"];

// 왼쪽 끝에서 오른쪽으로 밀면 뒤로. 앱(iOS)은 기본으로 되고, 안드로이드는 시스템 뒤로가 있다.
// 웹은 사파리 탭에선 브라우저가 해 주니, 홈 화면에 추가해 앱처럼 열었을 때만 직접 한다
const EDGE_BACK = Platform.OS === "web" && typeof window !== "undefined" &&
  ((window.navigator as any).standalone === true || window.matchMedia?.("(display-mode: standalone)").matches);
const edgeBack = PanResponder.create({
  onMoveShouldSetPanResponderCapture: (_, g) => g.x0 < 24 && g.dx > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
  onPanResponderRelease: (_, g) => { if ((g.dx > 70 || g.vx > 0.6) && router.canGoBack()) router.back(); },
});

// 웹: 한국어는 줄이 바뀔 때 낱말 가운데서 끊지 않는다 (상품 / 이 → 상품이). 너무 긴 낱말만 넘칠 때 끊는다.
// 띄어쓰기가 없는 일본어·중국어·태국어엔 쓰면 안 되어서 화면 언어가 한국어일 때만 켠다
if (Platform.OS === "web" && typeof document !== "undefined" && !document.getElementById("ko-break")) {
  const st = document.createElement("style");
  st.id = "ko-break";
  st.textContent = 'html[lang="ko"] div, html[lang="ko"] textarea, html[lang="ko"] input { word-break: keep-all; overflow-wrap: break-word; }';
  document.head.appendChild(st);
}

export default function RootLayout() {
  const [loaded] = useFonts(FONTS);
  const lang = useLang(); // 화면 언어가 바뀌면 화면들을 다시 그린다
  useEffect(() => { loadLang(); }, []);
  useEffect(() => { if (Platform.OS === "web" && typeof document !== "undefined") document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { if (loaded) SplashScreen.hideAsync(); }, [loaded]);
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
     <View style={{ flex: 1 }} {...(EDGE_BACK ? edgeBack.panHandlers : {})}>
      <StatusBar style="dark" />
      <Stack key={lang} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.bg } }}>
        {SHEETS.map((name) => (
          <Stack.Screen key={name} name={name} options={{ presentation: "transparentModal", animation: "fade", contentStyle: { backgroundColor: "transparent" } }} />
        ))}
      </Stack>
     </View>
    </SafeAreaProvider>
  );
}
