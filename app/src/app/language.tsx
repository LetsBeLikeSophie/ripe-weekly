// S_Language: 언어 고르기 (앱 화면과 앞으로 오는 리포트 언어)
import { useEffect, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { router } from "expo-router";
import { Sheet } from "../components/Sheet";
import { CheckCircle, divider, T } from "../components/ui";
import { color, radius } from "../theme/tokens";
import { getProfile, updateProfile } from "../lib/api";
import { getLang, locale, setLang, t } from "../lib/i18n";

// name: 그 나라 말 그대로 (한국어 / English / 日本語), sub: 지금 화면 언어로 된 이름 (같으면 영어 이름, 그것도 같으면 숨김)
// name: 그 나라 말 그대로, sub: 지금 화면 언어로 된 이름 (한·영·일은 사전, 나머지는 영어 이름). 같으면 숨김
const LANGS = [
  { id: "ko", name: "한국어", sub: () => t("한국어"), en: "Korean" },
  { id: "en", name: "English", sub: () => t("영어"), en: "English" },
  { id: "ja", name: "日本語", sub: () => t("일본어"), en: "Japanese" },
  { id: "zh", name: "简体中文", en: "Chinese" },
  { id: "es", name: "Español", en: "Spanish" },
  { id: "fr", name: "Français", en: "French" },
  { id: "de", name: "Deutsch", en: "German" },
  { id: "pt", name: "Português", en: "Portuguese" },
  { id: "it", name: "Italiano", en: "Italian" },
  { id: "vi", name: "Tiếng Việt", en: "Vietnamese" },
  { id: "th", name: "ไทย", en: "Thai" },
  { id: "id", name: "Bahasa Indonesia", en: "Indonesian" },
] as { id: string; name: string; sub?: () => string; en: string }[];
// 지금 화면 언어로 된 이름: 기기가 알면 Intl, 아니면 사전(한·영·일) 또는 영어 이름
function shown(l: (typeof LANGS)[number]) {
  try { const n = new (Intl as any).DisplayNames([locale()], { type: "language" }).of(l.id); if (n) return n; } catch { /* 아래 */ }
  return getLang() === "ko" || getLang() === "ja" ? (l.sub?.() ?? l.en) : l.en;
}
const same = (a: string, b: string) => a.toLocaleLowerCase() === b.toLocaleLowerCase();
const subName = (l: (typeof LANGS)[number]) => { const s = shown(l); return !same(s, l.name) ? s : !same(l.en, l.name) ? l.en : ""; };

export default function Language() {
  const [cur, setCur] = useState<string | null>(null);
  useEffect(() => { getProfile().then((p) => setCur(p?.language ?? getLang())); }, []);
  // 시트를 먼저 닫고 언어를 바꾼다 (바꾸는 순간 화면을 다시 그려서, 시트가 열린 채로 남지 않게)
  const pick = (id: string) => { setCur(id); setTimeout(() => { router.back(); setTimeout(() => { setLang(id); updateProfile({ language: id }); }, 250); }, 200); };
  return (
    <Sheet title={t("언어")}>
      <ScrollView style={{ maxHeight: 420, flexGrow: 0 }}>
      <View style={{ backgroundColor: color.white, borderRadius: radius.card, paddingHorizontal: 16 }} accessibilityRole="radiogroup">
        {LANGS.map((l, i) => (
          <Pressable key={l.id} accessibilityRole="radio" accessibilityState={{ checked: cur === l.id }} onPress={() => pick(l.id)}
            style={[{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60 }, divider(i === LANGS.length - 1)]}>
            <View style={{ flex: 1 }}>
              <T v="bodyBold">{l.name}</T>
              {subName(l) ? <T v="caption" c={color.text4}>{subName(l)}</T> : null}
            </View>
            <CheckCircle on={cur === l.id} />
          </Pressable>
        ))}
      </View>
      </ScrollView>
      <T v="caption" c={color.text4}>{t("앱 화면과 앞으로 오는 리포트가 이 언어로 바뀌어요. 받은 리포트는 그대로예요.")}</T>
    </Sheet>
  );
}
