// S_Memory: 기억하는 내 상황 (하나씩 또는 전부 지우기)
import { useCallback, useState } from "react";
import { View } from "react-native";
import { useFocusEffect } from "expo-router";
import { IconButton, Screen, T, TextButton, TopBar } from "../components/ui";
import { color, radius } from "../theme/tokens";
import { deleteMemory, listMemories, Memory } from "../lib/api";
import { md } from "../lib/format";
import { t } from "../lib/i18n";

export default function MemoryScreen() {
  const [list, setList] = useState<Memory[] | null>(null);
  const load = useCallback(() => { listMemories().then(setList); }, []);
  useFocusEffect(load);
  return (
    <Screen scroll style={{ gap: 12, paddingTop: 8 }} top={<TopBar title={t("기억하는 내 상황")} label={t("프로필로")} />}
      footer={list?.length ? <TextButton label={t("전부 지우기")} c={color.red} onPress={async () => { await deleteMemory(); load(); }} /> : undefined}>
      <T v="small" c={color.text3}>{t("물어보기에서 말씀하신 내용 중 리포트를 맞추는 데 쓰는 것들이에요.")}</T>
      <View style={{ gap: 12 }}>
        {list && !list.length ? <T v="small" c={color.text4} style={{ textAlign: "center", paddingVertical: 24 }}>{t("기억하는 내용이 없어요.")}</T> : null}
        {(list ?? []).map((m) => (
          <View key={m.id} style={{ backgroundColor: color.white, borderRadius: radius.card, paddingVertical: 12, paddingLeft: 16, paddingRight: 8, flexDirection: "row", alignItems: "center", gap: 8 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bodyBold" style={{ lineHeight: 21 }}>{m.text}</T>
              <T v="micro" c={color.text4}>{md(m.created_at)}{m.source ? ` · ${m.source}` : ""}</T>
            </View>
            <IconButton name="trash" label={t("{text} 지우기", { text: m.text })} iconColor={color.text4} onPress={async () => { await deleteMemory(m.id); load(); }} />
          </View>
        ))}
      </View>
    </Screen>
  );
}
