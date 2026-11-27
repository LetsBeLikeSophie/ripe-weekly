// S_Language: 언어 고르기 (앱 화면과 앞으로 오는 리포트 언어)
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { router } from "expo-router";
import { Sheet } from "../components/Sheet";
import { CheckCircle, divider, T } from "../components/ui";
import { color, radius } from "../theme/tokens";
import { getProfile, updateProfile } from "../lib/api";
import { t } from "../lib/i18n";

// name: 그 나라 말 그대로 (한국어 / English / 日本語), sub: 지금 화면 언어로 된 이름 (같으면 영어 이름, 그것도 같으면 숨김)
const LANGS = [{ id: "ko", name: "\uD55C\uAD6D\uC5B4", sub: () => t("한국어"), en: "Korean" }, { id: "en", name: "English", sub: () => t("영어"), en: "English" }, { id: "ja", name: "日本語", sub: () => t("일본어"), en: "Japanese" }];
const subName = (l: (typeof LANGS)[number]) => { const s = l.sub(); return s !== l.name ? s : l.en !== l.name ? l.en : ""; };

export default function Language() {
  const [cur, setCur] = useState<string | null>(null);
  useEffect(() => { getProfile().then((p) => setCur(p?.language ?? "ko")); }, []);
  const pick = async (id: string) => { setCur(id); await updateProfile({ language: id }); setTimeout(() => router.back(), 200); };
  return (
    <Sheet title={t("언어")}>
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
      <T v="caption" c={color.text4}>{t("앱 화면과 앞으로 오는 리포트가 이 언어로 바뀌어요. 받은 리포트는 그대로예요.")}</T>
    </Sheet>
  );
}
