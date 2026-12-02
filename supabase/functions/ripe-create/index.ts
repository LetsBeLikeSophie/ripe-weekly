// ripe-create: 사용자가 한 말 → 리포트 설정(지시문 포함) 만들기. 부족하면 질문 하나 돌려줌.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { anonUsedUp, detectLang, hasStrayScript, callClaude, cors, costUsd, extractJson, json, langName, languageOk, MODELS, nextRun, parseOrRepair, resolveUser, sql } from "../_shared/shared.ts";

const ICONS = ["cake", "coffee", "music", "house", "chart", "shopping-bag", "flask", "chip", "shirt", "sparkle", "plane", "book", "leaf", "game", "camera", "heart", "megaphone", "briefcase"];

// 지시문의 공통 규칙은 서버가 붙인다 (AI는 사람마다 다른 부분만 짧게 쓴다 → 빠르고 토큰 적게)
const TONE: Record<string, Record<string, string>> = {
  ko: { easy: "쉽고 친절하게, 처음 보는 사람도 알 수 있게", practitioner: "실무자 눈높이로, 바로 쓸 수 있게", expert: "전문가 눈높이로, 핵심만 정확하게" },
  en: { easy: "simple and friendly, for a newcomer", practitioner: "practical, for someone who works in the field", expert: "precise, for an expert" },
};
function buildPrompt(lang: string, f: { reader: string; decision: string; scope: string; extras?: string }, depth: string) {
  const tone = TONE[lang][depth] ?? TONE[lang].easy;
  if (lang === "ko") return [
    `독자: ${f.reader}`,
    `이 리포트로 하는 일: ${f.decision}`,
    `범위·지역: ${f.scope}`,
    f.extras ? `따로 원하는 것: ${f.extras}` : "",
    "",
    "규칙",
    "- 지난번 이후 새로 나왔거나 크게 바뀐 것만 다룹니다. 새로운 게 없으면 억지로 채우지 말고 없다고 적습니다.",
    "- 항목마다: 무엇인지 1~2문장, 단계(새로 등장 / 뜨는 중 / 정점 / 식는 중), 이 독자에게 주는 의미 한 줄, 출처 링크.",
    "- 한 항목은 서로 다른 출처 2곳 이상으로 확인합니다. 한 브랜드 제품은 더 넓은 흐름의 예시로만 씁니다.",
    "- 다른 나라 소식은 어느 나라 이야기인지 밝힙니다.",
    "- 숫자는 출처가 있을 때만 씁니다. 전문 용어는 본문에 쓴 것만 짧게 풀어 줍니다.",
    `- 어조: ${tone}. 읽는 데 약 3분. 모두 한국어로 씁니다.`,
  ].filter((x, i) => x !== "" || i === 4).join("\n");
  return [
    `Reader: ${f.reader}`,
    `What they use it for: ${f.decision}`,
    `Scope and regions: ${f.scope}`,
    f.extras ? `Also wanted: ${f.extras}` : "",
    "",
    "Rules",
    "- Only items that are new or changed a lot since last time. If nothing is new, say so instead of filling space.",
    "- Per item: what it is in 1-2 sentences, stage (new / rising / peak / cooling), one line on what it means for this reader, a source link.",
    "- Each item needs at least two independent sources. A single brand's product is only an example of a wider trend.",
    "- For news from other countries, say which country it is from.",
    "- Numbers only with a source. Explain a technical term only if it is used in the text.",
    `- Tone: ${tone}. About 3 minutes to read. Write everything in English.`,
  ].filter((x, i) => x !== "" || i === 4).join("\n");
}

const SYSTEM = (lang: string, short: boolean) => `You design a recurring weekly trend report for the app "Ripe Weekly" from one user request.
Output exactly one JSON object and nothing else. Every user-facing string is in ${lang} only (proper nouns may keep their spelling; no Chinese characters or kana in Korean).

1. A report needs the field and the user's standpoint (preparing a shop, running a shop, online seller, marketer or creator, researcher or student, just curious).
   If one is missing AND it would change the report a lot (and no clarification_answer is given), output ONLY:
   {"needs_clarification": true, "question": "<one short polite question>", "options": ["3-4 short options"], "hints": ["one short line per option: what the report will focus on"]}
2. Otherwise output:
   {"needs_clarification": false, "title": "", "kind": "trend", "depth": "easy", "regions": [], "research_key": "", "icon": "", "cron": "0 8 * * 2", "summary_tags": [], ${short
    ? `"reader": "", "decision": "", "scope": "", "extras": ""}
   - reader: who reads it, one sentence. decision: what they decide with it, one sentence. scope: topics and regions covered, 1-2 sentences. extras: anything else the user asked for (exclusions, focus), or "".`
    : `"prompt": ""}
   - prompt: the weekly research instruction (the user can read it), about 8 short lines: who it is for and what they decide; scope and regions; only new or much-changed items, say so if nothing is new; per item what it is, stage (new / rising / peak / cooling), meaning for this user, source link; two independent sources per item; say which country an overseas item is from; numbers only with sources; tone for the depth; about 3 minutes; written in ${lang}.`}
   - title: 2-12 characters/words from the user's own words. kind: trend|news|research|release|policy|market. depth: easy|practitioner|expert (from the standpoint, default easy).
   - regions: ISO codes. Default ["GLOBAL", <user_country>]: sources from anywhere in the world, plus the user's country searched in its own language. Only when the user explicitly limits the countries (e.g. "only in Korea", "한국 내에서만"), use exactly those country codes and no GLOBAL. research_key: short English slug "<field>|KR+GLOBAL", no personal details.
   - icon: one of ${ICONS.join(", ")}. cron: "minute hour * * weekday" (0=Sunday), default "0 8 * * 2".
   - summary_tags: 3-4 very short tags about THIS report (standpoint, regions, reading time, extras).`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const userId = await resolveUser(req, body);
    if (!userId) return json({ error: "로그인이 필요해요" }, 401);
    const request = String(body.request ?? "").trim().slice(0, 1000);
    const answer = body.clarification_answer ? String(body.clarification_answer).slice(0, 300) : null;
    if (!request) return json({ error: "궁금한 걸 한 줄이라도 적어 주세요" }, 400);
    // 앱이 미리 정한 리포트 id. 같은 id로 이미 만들었으면(다시 보낸 요청) 새로 만들지 않고 그걸 돌려준다
    const clientId = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(body.client_id ?? "")) ? String(body.client_id) : null;
    if (clientId) {
      const [had] = await sql`select id, title, icon, summary_tags, cron, timezone from ripe.topics where id = ${clientId} and user_id = ${userId}`;
      if (had) {
        const [rep] = await sql`select id from ripe.reports where topic_id = ${clientId} order by created_at desc limit 1`;
        const { timezone, ...topic } = had;
        return json({ topic, next_run_at: nextRun(had.cron, timezone).toISOString(), report_id: rep?.id ?? null, code: null });
      }
    }

    const [profile] = await sql`select country, language, timezone, plan from ripe.profiles where user_id = ${userId}`;
    // 요금제: 체험이 끝났으면 못 만든다. 한 주에 받는 리포트 수(체험·플러스 3, 베이직 1, 프로 7)가 다 찼으면 — AI 부르기 전에 막는다
    if (profile?.plan === "expired") return json({ code: "trial_expired", error: "체험이 끝났어요" });
    // 가입 없이(익명)는 리포트 1개까지. 브라우저를 지우면 익명 계정이 새로 생기므로 두 번째부터는 로그인
    if (await anonUsedUp(userId)) return json({ code: "login", error: "로그인하면 계속 받을 수 있어요" });
    const [{ full }] = await sql`select ripe.week_used(${userId}, null) >= ripe.week_limit(${profile?.plan ?? "trial"}) as full`;
    if (full) return json({ code: "limit", error: "리포트를 더 만들 수 없어요" });
    // 최근 7일에 받은 리포트 수도 본다 (끄고 새로 만들어 첫 리포트를 또 받는 것 막기)
    const [{ got }] = await sql`select ripe.week_received(${userId}) >= ripe.week_limit(${profile?.plan ?? "trial"}) as got`;
    if (got) return json({ code: "week_full", error: "이번 주에 받을 리포트를 다 받았어요" });
    // 리포트 언어는 사용자가 적은 글을 먼저 따른다 (폰이 영어여도 한글로 적으면 한국어). 다르면 프로필도 맞춘다
    const written = detectLang(request);
    const language = written ?? profile?.language ?? "ko";
    if (written && profile && written !== profile.language) {
      await sql`update ripe.profiles set language = ${written}, country = coalesce(country, ${written === "ko" ? "KR" : null}) where user_id = ${userId}`;
    }
    const country = profile?.country ?? "KR";
    const tz = profile?.timezone ?? "Asia/Seoul";

    const short = language in TONE;
    const r = await callClaude({
      model: MODELS.fast,
      system: SYSTEM(langName(language), short),
      maxTokens: 1500,
      user: JSON.stringify({ user_request: request, clarification_answer: answer, user_country: country }),
    });
    // 형식이 깨지면 싼 모델로 형식만 고쳐 받는다 (원인 확인용으로 끝부분을 남긴다)
    let cost = costUsd(MODELS.fast, r.inputTokens, r.outputTokens, 0);
    let spec: any;
    try { spec = extractJson<any>(r.text); } catch (_) {
      console.error("ripe-create bad json", r.stopReason, r.outputTokens, r.text.slice(-400));
      const fixed = await parseOrRepair<any>(r.text, "{needs_clarification, question, options, hints, title, kind, depth, regions, research_key, icon, cron, summary_tags, reader, decision, scope, extras, prompt}");
      spec = fixed.value; cost += costUsd(MODELS.fast, fixed.inTok, fixed.outTok, 0);
    }
    // 화면에 보이는 짧은 글에 다른 언어·문자가 섞였으면 그 글만 다시 쓴다 (긴 지시문은 안 보냄)
    const SHORT_KEYS = ["question", "options", "hints", "title", "summary_tags", "reader", "decision", "scope", "extras"];
    const visible = SHORT_KEYS.flatMap((k) => spec[k] ?? []).concat(spec.prompt ?? []).join(" ");
    if (!languageOk(visible, language) || hasStrayScript(visible, language)) {
      const part = Object.fromEntries(SHORT_KEYS.filter((k) => spec[k]).map((k) => [k, spec[k]]));
      if (!short && spec.prompt) part.prompt = spec.prompt;
      const fix = await callClaude({
        model: MODELS.fast, maxTokens: 1500,
        system: `Rewrite every string value of this JSON in ${langName(language)} only (no characters from other scripts, e.g. no Chinese characters in Korean). Keep keys and meaning. Output the JSON only.`,
        user: JSON.stringify(part),
      });
      try { spec = { ...spec, ...extractJson<any>(fix.text) }; } catch (_) { /* 원래 것 유지 */ }
      cost += costUsd(MODELS.fast, fix.inputTokens, fix.outputTokens, 0);
    }
    if (short && !spec.needs_clarification && spec.reader) spec.prompt = buildPrompt(language, spec, spec.depth);

    if (spec.needs_clarification && !answer) {
      await sql`insert into ripe.events (user_id, event, props) values (${userId}, 'clarify_shown', ${sql.json({ request, question: spec.question, cost_usd: cost })})`;
      return json({ clarify: { question: spec.question, options: (spec.options ?? []).slice(0, 4), hints: (spec.hints ?? []).slice(0, 4).map(String) } });
    }

    const icon = ICONS.includes(spec.icon) ? spec.icon : null;
    const cron = /^\d{1,2} \d{1,2} \* \* [\d,*]+$/.test(spec.cron ?? "") ? spec.cron : "0 8 * * 2"; // 요일 수 상한은 DB 트리거가 맞춘다
    const userRequest = answer ? `${request}\n(답: ${answer})` : request;
    spec.kind = ["trend", "news", "research", "release", "policy", "market"].includes(spec.kind) ? spec.kind : "trend";
    spec.depth = ["easy", "practitioner", "expert"].includes(spec.depth) ? spec.depth : "easy";
    if (!spec.prompt || !spec.title) throw new Error("리포트 설정을 만들지 못했어요");
    // 검색 범위: 기본은 전 세계 + 사용자 나라. 사용자가 나라를 정한 경우만 그 나라들
    const regions = (Array.isArray(spec.regions) ? spec.regions : []).map((x: unknown) => String(x).trim().toUpperCase()).filter((x: string) => /^([A-Z]{2}|GLOBAL)$/.test(x));
    spec.regions = regions.length ? [...new Set(regions)] : ["GLOBAL", country];

    const topic = await sql.begin(async (tx) => {
      const [t] = await tx`
        insert into ripe.topics (id, user_id, title, user_request, prompt, cron, timezone, enabled, next_run_at,
          prompt_source, kind, depth, regions, output_language, research_key, icon, icon_source, summary_tags)
        values (${clientId ?? crypto.randomUUID()}, ${userId}, ${String(spec.title).slice(0, 60)}, ${userRequest}, ${spec.prompt}, ${cron}, ${tz}, true, now(),
          'generated', ${spec.kind ?? "trend"}, ${spec.depth ?? "easy"}, ${spec.regions ?? [country]}, ${language},
          ${spec.research_key ?? null}, ${icon}, ${icon ? "ai" : "fallback"}, ${(spec.summary_tags ?? []).slice(0, 4)})
        returning id, title, icon, summary_tags, cron`;
      await tx`insert into ripe.prompt_versions (topic_id, user_id, prompt, reason, summary, summary_tags)
        values (${t.id}, ${userId}, ${spec.prompt}, ${answer ? "clarified" : "created"}, '처음 만듦', ${t.summary_tags})`;
      await tx`insert into ripe.events (user_id, event, props) values (${userId}, 'topic_created', ${sql.json({ topic_id: t.id, cost_usd: cost })})`;
      return t;
    });

    // 설정을 만들면 서버가 바로 첫 리포트를 시작한다 (만드는 중 화면을 떠나도 끝까지 만든다)
    let run: { report_id?: string; code?: string } = {};
    try {
      const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/ripe-run`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: req.headers.get("Authorization") ?? "" },
        body: JSON.stringify({ topic_id: topic.id }),
      });
      run = await r.json().catch(() => ({}));
    } catch (e) { console.error("start run", e); }

    return json({ topic, next_run_at: nextRun(topic.cron, tz).toISOString(), report_id: run.report_id ?? null, code: run.code ?? null });
  } catch (e) {
    console.error(e);
    return json({ error: "리포트 설정을 만들지 못했어요. 한 번 더 눌러 주세요" }, 500);
  }
});
