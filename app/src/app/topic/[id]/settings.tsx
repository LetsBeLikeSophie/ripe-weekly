// B11 리포트 설정: 켜기, 받는 날, AI 지시문(읽기 전용·복사), 말로 고치기, 바뀐 내역, 삭제
import { useCallback, useState } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import { IconButton, T, TextButton } from "../../../components/ui";
import { Icon } from "../../../components/Icon";
import { Switch } from "../../../components/Switch";
import { color, font, radius, space } from "../../../theme/tokens";
import { getTopic, listPromptVersions, PromptVersion, revertPrompt, Topic, updateTopic } from "../../../lib/api";
import { DAYS, hourLabel, makeCron, md, parseCron } from "../../../lib/format";

const HOURS = [7, 8, 12, 19];
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // 월~일 순서로 보여 준다 (cron 은 0=일)
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "Menlo, Consolas, monospace" });

// 받는 날 줄 앞 시계 아이콘 (목업 모양, 공용 Icon 에 없어 여기서만 그림)
function Clock() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={color.blue} strokeWidth={2} strokeLinecap="round">
      <Circle cx={12} cy={12} r={9} />
      <Path d="M12 7v5l3 2" />
    </Svg>
  );
}

export default function TopicSettings() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const inset = useSafeAreaInsets();
  const [t, setT] = useState<Topic | null>(null);
  const [log, setLog] = useState<PromptVersion[]>([]);
  const [whenOpen, setWhenOpen] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fix, setFix] = useState("");

  const load = useCallback(() => { getTopic(id).then(setT); listPromptVersions(id).then(setLog); }, [id]);
  useFocusEffect(load);
  if (!t) return <View style={{ flex: 1, backgroundColor: color.bg }} />;

  const c = parseCron(t.cron);
  const save = async (patch: Partial<Topic>) => { setT({ ...t, ...patch }); await updateTopic(id, patch as any); };
  const sel = (on: boolean) => ({ backgroundColor: on ? color.blue : color.white, borderColor: on ? color.blue : color.line });

  return (
    <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: inset.top }}>
      <View style={{ paddingHorizontal: 16, paddingBottom: 4, minHeight: 52, justifyContent: "center" }}>
        <IconButton name="back" label="지난 리포트로" onPress={() => router.back()} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.screenX, paddingTop: 0, paddingBottom: inset.bottom + 28, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.title, fontSize: 34, lineHeight: 38, color: t.enabled ? color.blue : "#9A9A9A", flex: 1 }}>{t.title}</Text>
          <Switch on={t.enabled} onChange={(v) => save({ enabled: v })} label={`${t.title} 리포트 켜기`} />
        </View>

        <View style={{ backgroundColor: color.white, borderRadius: 16 }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: whenOpen }} onPress={() => setWhenOpen(!whenOpen)}
            style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 56, paddingHorizontal: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 }}>
              <Clock />
              <T v="bodyBold">{c.days.length === 7 ? "매일" : `매주 ${WEEK.filter((d) => c.days.includes(d)).map((d) => DAYS[d]).join("·")}`} · {hourLabel(c.hour)}</T>
            </View>
            <View style={{ transform: [{ rotate: whenOpen ? "180deg" : "0deg" }] }}><Icon name="chevronDown" size={18} stroke={color.text4} width={2.2} /></View>
          </Pressable>
          {whenOpen ? (
            <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 8 }}>
              <View style={{ flexDirection: "row", gap: 4 }}>
                {WEEK.map((i) => {
                  const d = DAYS[i];
                  const on = c.days.includes(i);
                  return (
                    <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => {
                      const days = on ? c.days.filter((x) => x !== i) : [...c.days, i];
                      if (days.length) save({ cron: makeCron(days, c.hour, c.minute) });
                    }} style={[{ flex: 1, height: 38, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" }, sel(on)]}>
                      <T v="caption" c={on ? color.white : color.ink} style={{ fontFamily: font.bodyBold }}>{d}</T>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
                {HOURS.map((h) => {
                  const on = c.hour === h;
                  return (
                    <Pressable key={h} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => save({ cron: makeCron(c.days, h, 0) })}
                      style={[{ minHeight: 36, paddingHorizontal: 10, borderRadius: radius.pill, borderWidth: 2, alignItems: "center", justifyContent: "center" }, sel(on)]}>
                      <T v="micro" c={on ? color.white : color.ink} style={{ fontFamily: font.bodyBold }}>{hourLabel(h)}</T>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        <View style={{ backgroundColor: color.muted, borderRadius: 16, paddingTop: 12, paddingRight: 10, paddingBottom: 14, paddingLeft: 16, gap: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icon name="lock" size={16} stroke={color.ink} width={2.2} />
              <T v="bodyBold">AI 지시문</T>
            </View>
            <View style={{ flexDirection: "row", gap: 2 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={promptOpen ? "지시문 접기" : "지시문 펼쳐 보기"} accessibilityState={{ expanded: promptOpen }} onPress={() => setPromptOpen(!promptOpen)}
                style={{ width: 44, height: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: promptOpen ? color.blue : "transparent" }}>
                <View style={{ transform: [{ rotate: promptOpen ? "180deg" : "0deg" }] }}><Icon name="chevronDown" size={20} stroke={promptOpen ? color.white : color.blue} /></View>
              </Pressable>
              <IconButton name={copied ? "check" : "copy"} label={copied ? "복사했어요" : "지시문 복사"} tone={copied ? "solid" : "plain"} iconColor={copied ? color.white : color.blue}
                onPress={async () => { await Clipboard.setStringAsync(t.prompt); setCopied(true); setTimeout(() => setCopied(false), 1600); }} />
            </View>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, paddingRight: 6 }}>
            {t.summary_tags.map((g) => (
              <View key={g} style={{ backgroundColor: color.white, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 }}><T v="caption" style={{ fontFamily: font.bodyBold }}>{g}</T></View>
            ))}
          </View>
          {promptOpen ? (
            <ScrollView nestedScrollEnabled accessibilityLabel="AI 지시문 원문 (읽기 전용)" style={{ marginRight: 6, maxHeight: 160, backgroundColor: color.white, borderRadius: 12 }} contentContainerStyle={{ padding: 12 }}>
              <Text style={{ fontFamily: MONO, fontSize: 12, lineHeight: 19, color: color.text2 }}>{t.prompt}</Text>
            </ScrollView>
          ) : null}
        </View>

        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput accessibilityLabel="말로 고치기" value={fix} onChangeText={setFix} placeholder="말로 고치기 · 예: 음료는 빼 줘" placeholderTextColor={color.text4}
            returnKeyType="send" onSubmitEditing={() => fix.trim() && router.push({ pathname: "/fix-preview", params: { id, text: fix.trim() } })}
            style={{ flex: 1, height: 52, borderWidth: 2, borderColor: color.blue, borderRadius: radius.input, paddingHorizontal: 14, fontFamily: font.body, fontSize: 15, color: color.ink, backgroundColor: color.white }} />
          <Pressable accessibilityRole="button" accessibilityLabel={fix.trim() ? "고치기" : "말로 고치기 (음성)"} onPress={() => fix.trim() && router.push({ pathname: "/fix-preview", params: { id, text: fix.trim() } })}
            style={{ width: 52, height: 52, borderRadius: radius.input, backgroundColor: color.blue, alignItems: "center", justifyContent: "center" }}>
            <Icon name={fix.trim() ? "send" : "mic"} size={22} stroke={color.white} />
          </Pressable>
        </View>

        <View style={{ gap: 8 }}>
          <T v="caption" c={color.text4} style={{ fontFamily: font.bodyBold }}>바뀐 내역</T>
          <View style={{ backgroundColor: color.white, borderRadius: 16, paddingLeft: 16, paddingRight: 8 }}>
            {log.map((l, i) => (
              <View key={l.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, borderBottomWidth: i < log.length - 1 ? 1 : 0, borderColor: color.divider }}>
                <T v="micro" c={color.text4} style={{ width: 40 }}>{md(l.created_at)}</T>
                <T v="smallBold" style={{ flex: 1 }}>{l.summary ?? l.reason}</T>
                {i === 0 ? <View style={{ backgroundColor: color.blueSoft, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}><T v="micro" c={color.blue} style={{ fontFamily: font.bodyBold }}>지금</T></View> : null}
                {i < log.length - 1 ? (
                  <IconButton name="undo" label={`${l.summary ?? l.reason} 되돌리기`} iconColor={color.blue} onPress={async () => { await revertPrompt(id, log[i + 1].id, l.id); load(); }} />
                ) : null}
              </View>
            ))}
          </View>
        </View>

        <TextButton label="리포트 삭제" c={color.red} align="flex-start" onPress={() => router.push({ pathname: "/delete-topic", params: { id, title: t.title } })} />
      </ScrollView>
    </View>
  );
}
