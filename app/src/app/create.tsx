// B02 만들기: 한 줄 입력 + 예시, 막히면 많이 받는 주제
import { ComponentRef, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { router } from "expo-router";
import { BottomNav, Button, Hand, IconButton, MicButton, Screen, Spacer, T, TextButton, Title } from "../components/ui";
import { Icon } from "../components/Icon";
import { color, font, radius } from "../theme/tokens";
import { listTopics } from "../lib/api";
import { useVoice } from "../lib/voice";
import { supabase } from "../lib/supabase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLang, LANG_NATIVE, t, useLang } from "../lib/i18n";

const DRAFT = "ripe.createDraft"; // 다른 화면에 갔다 와도 적던 글을 그대로

const EXAMPLES = () => [
  t("카페 창업 준비 중, 디저트·음료 트렌드"),
  t("쿠팡에서 생활용품 파는데, 요즘 뜰 만한 상품 아이디어"),
  t("대학원생, 배터리 소재 쪽 새 논문을 쉽게"),
];
// "뭘 써야 할지 모르겠어요": 먼저 쓰는 요령, 그다음 많이 받는 주제
const TIPS = (): [string, string][] => [
  [t("나는 누구"), t("카페 사장, 대학원생, 쇼핑몰 운영")],
  [t("궁금한 것"), t("잘 팔릴 상품, 새 논문, 신메뉴")],
  [t("어디 기준"), t("국내만, 해외까지")],
  [t("뺄 것"), t("음료는 빼고, 광고성 글 빼고")],
];
const POPULAR = () => [t("디저트·카페"), t("잘 팔릴 상품"), t("AI 새 소식"), t("과학·연구"), t("릴스·숏폼"), t("부동산")];

export default function Create() {
  useLang(); // 언어를 바꾸고 돌아오면 다시 그린다
  const [text, setText] = useState("");
  const [lost, setLost] = useState(false);
  const [shown, setShown] = useState(false); // 앱: 음성 인식이 아직 없어서 표시만
  const voice = useVoice(setText);
  const listening = voice.listening || shown;
  const mic = () => (voice.supported ? voice.toggle(text) : setShown(!shown));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [hasTopics, setHasTopics] = useState(false);
  // 예시·주제를 누르면 입력칸에 넣고 맨 위로 올려서 들어간 걸 바로 보이게
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const pick = (v: string) => { setText(v); scroller.current?.scrollTo({ y: 0, animated: true }); };

  // 적던 글: 열 때 불러오고, 바뀔 때마다 저장. 만들기를 누르면 지운다
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { AsyncStorage.getItem(DRAFT).then((d) => { if (d) setText((cur) => cur || d); }).finally(() => setLoaded(true)); }, []);
  useEffect(() => { if (loaded) AsyncStorage.setItem(DRAFT, text).catch(() => {}); }, [text, loaded]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { if (data.session) listTopics().then((ts) => setHasTopics(ts.length > 0)).catch(() => {}); });
  }, []);

  // 누르면 바로 '만드는 중' 화면으로 간다 (설정 만들기·질문 하나는 그 화면에서)
  const submit = () => {
    if (!text.trim()) return;
    setErr(null);
    AsyncStorage.removeItem(DRAFT).catch(() => {});
    router.push({ pathname: "/generating", params: { request: text.trim(), first: hasTopics ? "0" : "1" } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      {/* 아래 탭이 있을 땐 버튼을 띄우지 않고 입력칸 바로 아래에 둔다 (글을 가리지 않게) */}
      <Screen scroll scrollRef={scroller} style={{ gap: 20 }} footer={hasTopics ? undefined :
        <>
          <View style={{ flexDirection: "row" }}><Button label={t("첫 리포트 받아 보기")} onPress={submit} loading={busy} disabled={!text.trim()} /></View>
          <T v="caption" c={color.text3} style={{ textAlign: "center" }}>{t("무료로 1번 받아 볼 수 있어요")}</T>
        </>
      }>
        <View style={{ marginTop: 8, marginLeft: -10, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          {hasTopics ? <View style={{ height: 44 }} /> : <IconButton name="back" label={t("뒤로")} onPress={() => router.back()} />}
          {/* 리포트 언어: 지금 언어를 보여 주고 누르면 바꾸기 */}
          <Pressable accessibilityRole="button" accessibilityLabel={t("언어") + ": " + (LANG_NATIVE[getLang()] ?? getLang())} onPress={() => router.push("/language")} hitSlop={6}
            style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: color.white, borderWidth: 1, borderColor: color.blueLine, opacity: pressed ? 0.6 : 1 })}>
            <Icon name="globe" size={18} stroke={color.blue} />
            <T v="caption" c={color.blue} style={{ fontFamily: font.bodyBold }}>{LANG_NATIVE[getLang()] ?? getLang()}</T>
          </Pressable>
        </View>
        <View style={{ gap: 6 }}>
          <Hand lg>{t("편하게 한 줄이면 돼요")}</Hand>
          <Title size="h1" color={color.ink}>{t("어떤 트렌드가\n궁금하세요?")}</Title>
        </View>

        <View style={{ gap: 10 }}>
          <View>
            <TextInput accessibilityLabel={t("어떤 트렌드가 궁금한지 적기")} value={text} onChangeText={setText} multiline
              placeholder={t("예: 카페 창업 준비 중인데 디저트랑 음료 트렌드가 궁금해요")} placeholderTextColor={color.text4}
              style={{ minHeight: 100, borderWidth: 2, borderColor: color.blue, borderRadius: radius.card, paddingTop: 14, paddingBottom: 14, paddingLeft: 16, paddingRight: 64,
                fontFamily: font.body, fontSize: 16, lineHeight: 24, color: color.ink, backgroundColor: color.white, textAlignVertical: "top" }} />
            {/* 음성 입력: 웹은 브라우저 받아쓰기. 앱은 음성 인식 모듈을 붙이기 전까지 표시만 */}
            <MicButton on={listening} onPress={mic} label={t("말로 입력하기")} size={46} round={radius.pill} style={{ position: "absolute", right: 10, bottom: 12 }} />
          </View>
          {listening ? (
            <View accessibilityRole="text" style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: color.blue, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 }}>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flexDirection: "row", alignItems: "center", gap: 3, height: 22 }}>
                {[0.55, 0.9, 1, 0.75, 0.5].map((h, i) => <View key={i} style={{ width: 4, height: `${h * 100}%`, borderRadius: 2, backgroundColor: color.white }} />)}
              </View>
              <T v="smallBold" c={color.white}>{t("듣고 있어요… 편하게 말해 주세요")}</T>
            </View>
          ) : null}
          {hasTopics ? <View style={{ flexDirection: "row" }}><Button label={t("리포트 만들기")} onPress={submit} loading={busy} disabled={!text.trim()} /></View> : null}
        </View>

        <View style={{ gap: 10 }}>
          <T v="smallBold">{t("이렇게 써 보세요")}</T>
          {EXAMPLES().map((e) => (
            <Pressable key={e} accessibilityRole="button" onPress={() => pick(e)}
              style={{ minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: color.blueLine, justifyContent: "center" }}>
              <T v="small">“{e}”</T>
            </Pressable>
          ))}
        </View>

        {!lost ? <TextButton label={t("뭘 써야 할지 모르겠어요")} c={color.blue} align="flex-start" underline onPress={() => setLost(true)} /> : (
          <View style={{ gap: 10 }}>
            <T v="smallBold">{t("이것만 넣으면 돼요")}</T>
            <View style={{ backgroundColor: color.white, borderRadius: radius.card, padding: 14, gap: 10 }}>
              {TIPS().map(([k, ex]) => (
                <View key={k} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                  <Icon name="check" size={18} stroke={color.blue} />
                  <T v="small" style={{ flex: 1 }}><T v="smallBold">{k}</T>  <T v="small" c={color.text3}>{ex}</T></T>
                </View>
              ))}
            </View>
            <T v="smallBold" style={{ marginTop: 6 }}>{t("요즘 많이 받아 보는 주제예요")}</T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {/* 예시처럼 파란 점선 + "+": 누르면 입력칸에 들어가는 것. 고른 건 파랗게 채운다 */}
              {POPULAR().map((p) => {
                const on = text === p;
                return (
                  <Pressable key={p} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => pick(p)}
                    style={({ pressed }) => ({ flexBasis: "30%", flexGrow: 1, minHeight: 48, borderRadius: 14, paddingHorizontal: 6, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4,
                      borderWidth: 1.5, borderStyle: on ? "solid" : "dashed", borderColor: on ? color.blue : color.blueLine, backgroundColor: on ? color.blue : color.white, opacity: pressed ? 0.7 : 1 })}>
                    <Icon name={on ? "check" : "plus"} size={14} stroke={on ? color.white : color.blue} />
                    <T v="smallBold" c={on ? color.white : color.blue} style={{ textAlign: "center", flexShrink: 1 }}>{p}</T>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}
        {err ? <T v="small" c={color.red}>{err}</T> : null}
        <Spacer />
      </Screen>
      {hasTopics ? <BottomNav active="create" /> : null}
    </View>
  );
}
