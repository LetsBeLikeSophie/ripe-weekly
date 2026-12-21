// B11 리포트 설정 (목록 톱니에서 시트로): 이름·아이콘·색, 켜기, 받는 날, AI 지시문(읽기 전용·복사), 말로 고치기, 바뀐 내역, 삭제
import { useCallback, useState } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Sheet } from "../../../components/Sheet";
import * as Clipboard from "expo-clipboard";
import { Badge, ChoiceCard, divider, IconButton, IconTile, SectionLabel, T, TextButton } from "../../../components/ui";
import { Icon, IconName, TOPIC_ICONS } from "../../../components/Icon";
import { Switch } from "../../../components/Switch";
import { useVoice } from "../../../lib/voice";
import { color, font, iconTint, radius } from "../../../theme/tokens";
import { getProfile, getTopic, isAnonymous, listPromptVersions, listTopics, listWaitingFeedback, PromptVersion, removeFeedbackById, revertPrompt, Topic, updateTopic } from "../../../lib/api";
import { cronDays, nextPlan, planName, weekLimit } from "../../../lib/plans";
import { getLang, t } from "../../../lib/i18n";
import { DAYS, daySep, hourLabel, makeCron, md, parseCron } from "../../../lib/format";

const HOURS = [7, 8, 12, 19];
const WEEK = [1, 2, 3, 4, 5, 6, 0]; // 월~일 순서로 보여 준다 (cron 은 0=일)
const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "Menlo, Consolas, monospace" });

// 리포트 피드백 칩 이름 (리포트 화면과 같은 글)
const FEEDBACK_LABEL = (): Record<string, string> => ({
  too_long: t("너무 길어요"), too_hard: t("너무 어려워요"), deeper: t("더 깊게 보고 싶어요"), known: t("이미 아는 거예요"),
  not_me: t("나랑 안 맞아요"), names_original: t("원어도 같이 보기"), "suggest:wide": t("범위 넓히기"), "suggest:abroad": t("해외 먼저 보기"),
});

// 읽는 시간 태그: 리포트는 늘 3분으로 보여 주므로 AI가 붙인 다른 분량 태그(5분 읽기 등)는 숨긴다
const READ_TAG = /\d+\s*(분|min|分|phút|นาที|menit)/i;

export default function TopicSettings() {
  const { id, swap, request, answer } = useLocalSearchParams<{ id: string; swap?: string; request?: string; answer?: string }>();
  const [tp, setTp] = useState<Topic | null>(null);
  const [log, setLog] = useState<PromptVersion[]>([]);
  const [waiting, setWaiting] = useState<{ id: string; value: string; created_at: string }[]>([]);
  const [whenOpen, setWhenOpen] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fix, setFix] = useState("");
  const voice = useVoice(setFix);
  const [look, setLook] = useState(false); // 아이콘·색 고르기 펼침
  const [name, setName] = useState<string | null>(null); // 이름 고치는 중
  const [anon, setAnon] = useState(false); // 로그인 전: 매주 받지 않으므로 켜기·받는 날 대신 로그인 안내

  // 한 주에 받는 리포트 수 (요금제 한도) 안에서 나눠 쓴다: 다른 켜 둔 리포트가 쓰는 만큼 빼고 남은 게 이 리포트 몫 (서버도 같게 막는다)
  const [limit, setLimit] = useState(1);
  const [plan, setPlan] = useState<string | null>(null);
  const [others, setOthers] = useState(0);
  const load = useCallback(() => {
    isAnonymous().then(setAnon).catch(() => {});
    getTopic(id).then(setTp); listPromptVersions(id).then(setLog); listWaitingFeedback(id).then(setWaiting).catch(() => {});
    getProfile().then((p) => { setPlan(p?.plan ?? null); setLimit(weekLimit(p?.plan)); });
    listTopics().then((all) => setOthers(all.filter((x) => x.enabled && x.id !== id).reduce((s, x) => s + cronDays(x.cron), 0)));
  }, [id]);
  useFocusEffect(load);
  if (!tp) return <Sheet tall closeX={false}><View style={{ height: 240 }} /></Sheet>;

  const c = parseCron(tp.cron);
  const max = Math.max(1, limit - others); // 이 리포트가 고를 수 있는 요일 수
  const up = nextPlan(plan);
  const save = async (patch: Partial<Topic> & { icon_source?: string }) => { setTp({ ...tp, ...patch }); await updateTopic(id, patch as any); };
  const saveName = () => {
    const v = (name ?? "").trim().slice(0, 60);
    setName(null);
    if (v && v !== tp.title) save({ title: v });
  };

  return (
    <Sheet tall closeX={false} gap={10}>
      <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ paddingTop: 6, paddingBottom: 8, gap: 16 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t("아이콘·색 바꾸기")} accessibilityState={{ expanded: look }} onPress={() => setLook(!look)}>
            <IconTile icon={tp.icon} tint={tp.icon_color} title={tp.title} size={52} />
            <View style={{ position: "absolute", right: -4, bottom: -4, width: 22, height: 22, borderRadius: 11, backgroundColor: color.white, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: color.line }}>
              <Icon name="pencil" size={12} stroke={color.text3} width={2.2} />
            </View>
          </Pressable>
          {name != null ? (
            <TextInput accessibilityLabel={t("리포트 이름")} value={name} onChangeText={setName} autoFocus maxLength={60} returnKeyType="done" onSubmitEditing={saveName} onBlur={saveName}
              style={{ flex: 1, minWidth: 0, fontFamily: font.title, fontSize: 28, lineHeight: 34, color: color.blue, borderBottomWidth: 2, borderColor: color.blue, paddingVertical: 2 }} />
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={t("이름 바꾸기: {title}", { title: tp.title })} onPress={() => setName(tp.title)} style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={{ fontFamily: font.title, fontSize: 28, lineHeight: 34, color: tp.enabled ? color.blue : "#9A9A9A" }}>{tp.title}</Text>
            </Pressable>
          )}
          {/* 켜 둔 리포트 수가 요금제 상한이면 서버가 막는다 → 상한 안내로 */}
          {anon ? null : <Switch on={tp.enabled} onChange={(v) => save({ enabled: v }).catch(() => { load(); router.push("/limit"); })} label={t("{title} 리포트 켜기", { title: tp.title })} />}
        </View>

        {/* 상한 안내에서 "기존 리포트 바꾸기"로 왔을 때: 토글을 가리키는 말풍선 */}
        {swap === "1" ? (
          <View style={{ alignItems: "flex-end", marginTop: -6 }} accessibilityLiveRegion="polite">
            <View style={{ width: 12, height: 12, backgroundColor: color.ink, transform: [{ rotate: "45deg" }], marginRight: 18, marginBottom: -6 }} />
            <View style={{ backgroundColor: color.ink, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 14, gap: 8, maxWidth: 300 }}>
              <T v="smallBold" c={color.white}>{tp.enabled ? t("끄거나 삭제해 보세요") : t("꺼졌어요")}</T>
              {!tp.enabled && request ? (
                <Pressable accessibilityRole="button" onPress={() => router.replace({ pathname: "/generating", params: { request, answer: answer || undefined } })}
                  style={({ pressed }) => ({ alignSelf: "flex-start", minHeight: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: color.white, justifyContent: "center", opacity: pressed ? 0.7 : 1 })}>
                  <T v="microBold" c={color.ink}>{t("새 리포트 이어서 만들기")}</T>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        {look ? (
          <View style={{ backgroundColor: color.white, borderRadius: 16, padding: 14, gap: 14 }}>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {Object.entries(iconTint).map(([k, [, fg]]) => {
                const on = (tp.icon_color ?? "blue") === k;
                return (
                  <Pressable key={k} accessibilityRole="radio" accessibilityLabel={t("색 {name}", { name: k })} accessibilityState={{ selected: on }} onPress={() => save({ icon_color: k })}
                    style={{ width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", borderWidth: on ? 2 : 0, borderColor: color.ink }}>
                    <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: fg }} />
                  </Pressable>
                );
              })}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {[...TOPIC_ICONS].map((ic) => {
                const on = tp.icon === ic;
                const [bg, fg] = iconTint[tp.icon_color ?? "blue"] ?? iconTint.blue;
                return (
                  <Pressable key={ic} accessibilityRole="radio" accessibilityLabel={t("아이콘 {name}", { name: ic })} accessibilityState={{ selected: on }} onPress={() => save({ icon: ic, icon_source: "user" })}
                    style={{ width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: on ? fg : bg }}>
                    <Icon name={ic as IconName} size={22} stroke={on ? color.white : fg} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {anon ? (
          <Pressable accessibilityRole="link" onPress={() => router.push("/login")}
            style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 56, paddingHorizontal: 16, backgroundColor: color.white, borderRadius: 16, gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 }}>
              <Icon name="clock" size={18} stroke={color.blue} />
              <T v="bodyBold">{t("로그인하면 매주 받아요")}</T>
            </View>
            <T v="smallBold" c={color.blue}>{t("로그인")}</T>
          </Pressable>
        ) : <View style={{ backgroundColor: color.white, borderRadius: 16 }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: whenOpen }} onPress={() => setWhenOpen(!whenOpen)}
            style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 56, paddingHorizontal: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 }}>
              <Icon name="clock" size={18} stroke={color.blue} />
              <T v="bodyBold">{c.days.length === 7 ? t("매일") : t("매주 {days}", { days: WEEK.filter((d) => c.days.includes(d)).map((d) => DAYS[d]).join(daySep()) })} · {hourLabel(c.hour)}</T>
            </View>
            <View style={{ transform: [{ rotate: whenOpen ? "180deg" : "0deg" }] }}><Icon name="chevronDown" size={18} stroke={color.text4} width={2.2} /></View>
          </Pressable>
          {whenOpen ? (
            <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 8 }}>
              <View style={{ flexDirection: "row", gap: 4 }}>
                {WEEK.map((i) => {
                  const d = DAYS[i];
                  const on = c.days.includes(i);
                  const full = !on && max > 1 && c.days.length >= max; // 몫을 다 골랐으면 나머지는 흐리게
                  return (
                    <ChoiceCard key={d} role="button" on={on} onPress={() => {
                      if (full) return;
                      // 한 번만 받는 요금제는 다른 날을 누르면 그날로 바뀐다
                      let days = on ? c.days.filter((x) => x !== i) : max === 1 ? [i] : [...c.days, i];
                      if (days.length > max) days = [i]; // 예전에 여러 날 골라 둔 것: 누른 날만 남긴다
                      if (days.length) save({ cron: makeCron(days, c.hour, c.minute) }).catch(load);
                    }} style={{ flex: 1, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center", opacity: full ? 0.4 : 1 }}>
                      <T v="captionBold" c={on ? color.white : color.ink}>{d}</T>
                    </ChoiceCard>
                  );
                })}
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <T v="microBold" c={color.text3}>{t("한 주 {used}/{limit}번", { used: (tp.enabled ? others : 0) + c.days.length, limit })}</T>
                {up && c.days.length >= max ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={t("{plan}로 더 받기", { plan: planName(up) })} onPress={() => router.push({ pathname: "/paywall", params: { plan: up } })}
                    style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: color.blueSoft, opacity: pressed ? 0.7 : 1 })}>
                    <Icon name="lock" size={14} stroke={color.blue} width={2.2} />
                    <T v="microBold" c={color.blue}>{t("더 받기 · {plan}", { plan: planName(up) })}</T>
                  </Pressable>
                ) : null}
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
                {HOURS.map((h) => {
                  const on = c.hour === h;
                  return (
                    <ChoiceCard key={h} role="button" on={on} onPress={() => save({ cron: makeCron(c.days, h, 0) })}
                      style={{ minHeight: 36, paddingHorizontal: 10, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" }}>
                      <T v="microBold" c={on ? color.white : color.ink}>{hourLabel(h)}</T>
                    </ChoiceCard>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>}

        <View style={{ backgroundColor: color.muted, borderRadius: 16, paddingTop: 12, paddingRight: 10, paddingBottom: 14, paddingLeft: 16, gap: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icon name="lock" size={16} stroke={color.ink} width={2.2} />
              <T v="bodyBold">{t("AI 지시문")}</T>
            </View>
            <View style={{ flexDirection: "row", gap: 2 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={promptOpen ? t("지시문 접기") : t("지시문 펼쳐 보기")} accessibilityState={{ expanded: promptOpen }} onPress={() => setPromptOpen(!promptOpen)}
                style={{ width: 44, height: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: promptOpen ? color.blue : "transparent" }}>
                <View style={{ transform: [{ rotate: promptOpen ? "180deg" : "0deg" }] }}><Icon name="chevronDown" size={20} stroke={promptOpen ? color.white : color.blue} /></View>
              </Pressable>
              <IconButton name={copied ? "check" : "copy"} label={copied ? t("복사했어요") : t("지시문 복사")} tone={copied ? "solid" : "plain"} iconColor={copied ? color.white : color.blue}
                onPress={async () => { await Clipboard.setStringAsync(tp.prompt); setCopied(true); setTimeout(() => setCopied(false), 1600); }} />
            </View>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, paddingRight: 6 }}>
            {tp.summary_tags.filter((g) => !READ_TAG.test(g)).map((g) => (
              <View key={g} style={{ backgroundColor: color.white, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 5 }}><T v="captionBold">{g}</T></View>
            ))}
          </View>
          {promptOpen ? (
            <ScrollView nestedScrollEnabled accessibilityLabel={t("AI 지시문 원문 (읽기 전용)")} style={{ marginRight: 6, maxHeight: 160, backgroundColor: color.white, borderRadius: 12 }} contentContainerStyle={{ padding: 12 }}>
              <Text style={{ fontFamily: MONO, fontSize: 12, lineHeight: 19, color: color.text2 }}>{tp.prompt}</Text>
            </ScrollView>
          ) : null}
        </View>

        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput accessibilityLabel={t("말로 고치기")} value={fix} onChangeText={setFix} placeholder={t("말로 고치기 · 예: 음료는 빼 줘")} placeholderTextColor={color.text4}
            returnKeyType="send" onSubmitEditing={() => fix.trim() && router.push({ pathname: "/fix-preview", params: { id, text: fix.trim() } })}
            style={{ flex: 1, minWidth: 0, height: 52, borderWidth: 2, borderColor: color.blue, borderRadius: radius.input, paddingHorizontal: 14, fontFamily: font.body, fontSize: 15, color: color.ink, backgroundColor: color.white }} />
          {/* 글이 있으면 보내기. 비었으면 말로 입력 (웹 음성 인식). 음성이 안 되는 곳(앱)은 빈 칸일 때 흐린 보내기 */}
          <Pressable accessibilityRole="button" accessibilityLabel={fix.trim() ? t("고치기") : voice.listening ? t("그만 듣기") : t("말로 고치기 (음성)")}
            accessibilityState={{ disabled: !fix.trim() && !voice.supported }}
            onPress={() => fix.trim() && !voice.listening ? router.push({ pathname: "/fix-preview", params: { id, text: fix.trim() } }) : voice.supported ? voice.toggle(fix) : undefined}
            style={{ width: 52, height: 52, borderRadius: radius.input, backgroundColor: voice.listening ? color.blueDark : color.blue, opacity: !fix.trim() && !voice.supported ? 0.4 : 1, alignItems: "center", justifyContent: "center" }}>
            <Icon name={fix.trim() && !voice.listening ? "send" : voice.supported ? "mic" : "send"} size={22} stroke={color.white} />
          </Pressable>
        </View>

        <View style={{ gap: 8 }}>
          <SectionLabel>{t("바뀐 내역")}</SectionLabel>
          <View style={{ backgroundColor: color.white, borderRadius: 16, paddingLeft: 16, paddingRight: 8 }}>
            {/* 리포트에서 누른 피드백: 다음 리포트 직전에 반영되고 그때 아래 내역으로 옮겨 간다 */}
            {waiting.filter((w) => FEEDBACK_LABEL()[w.value]).map((w) => (
              <View key={w.id} style={[{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 }, divider(false)]}>
                <T v="micro" c={color.text4} style={{ width: 40 }}>{md(w.created_at)}</T>
                <T v="smallBold" style={{ flex: 1 }}>{t("피드백: {name}", { name: FEEDBACK_LABEL()[w.value] })}</T>
                <Badge label={t("다음 리포트부터")} />
                <IconButton name="undo" label={t("{name} 되돌리기", { name: FEEDBACK_LABEL()[w.value] })} iconColor={color.blue}
                  onPress={async () => { await removeFeedbackById(w.id); load(); }} />
              </View>
            ))}
            {log.map((l, i) => (
              <View key={l.id} style={[{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 }, divider(i === log.length - 1)]}>
                <T v="micro" c={color.text4} style={{ width: 40 }}>{md(l.created_at)}</T>
                <T v="smallBold" style={{ flex: 1 }}>{l.summary ?? l.reason}</T>
                {i === 0 ? <Badge label={t("지금")} /> : null}
                {i < log.length - 1 ? (
                  <IconButton name="undo" label={t("{name} 되돌리기", { name: l.summary ?? l.reason })} iconColor={color.blue} onPress={async () => { await revertPrompt(id, log[i + 1].id, l.id); load(); }} />
                ) : null}
              </View>
            ))}
          </View>
        </View>

        <TextButton label={t("리포트 삭제")} c={color.red} align="flex-start" onPress={() => router.push({ pathname: "/delete-topic", params: { id, title: tp.title } })} />
      </ScrollView>
    </Sheet>
  );
}
