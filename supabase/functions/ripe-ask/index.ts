// 리포트에 물어보기: 질문 자체에 답한다 (내 상황 + 리포트는 배경만, 필요하면 웹 검색) (출처 링크 함께). 한 달 횟수 제한 (베이직 10, 체험·플러스 30, 프로 100)
import { callClaude, cors, detectLang, costUsd, extractJson, json, langName, languageOk, MODELS, resolveUser, sql } from "../_shared/shared.ts";

const LIMIT: Record<string, number> = { trial: 30, basic: 10, plus: 30, pro: 100, expired: 0 };

function monthStart(d = new Date()) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); }
function nextMonth(d = new Date()) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)); }

async function remaining(userId: string) {
  const [p] = await sql`select plan from ripe.profiles where user_id = ${userId}`;
  const limit = LIMIT[p?.plan ?? "trial"] ?? 10;
  const [{ n }] = await sql`select count(*)::int as n from ripe.ask_messages where user_id = ${userId} and role = 'user' and created_at >= ${monthStart()}`;
  return { remaining: Math.max(0, limit - n), limit, resets_at: nextMonth().toISOString() };
}

const SYSTEM = (lang: string, remember: boolean) => `You are Ripe, a helpful assistant. The user is reading one of their weekly trend reports and asks a question.
Answer the QUESTION itself, like a smart friend who knows the user's situation. The report is only background, not the boundary.
- "situation" tells you who the user is and why they follow this topic (their own words + things they told you before). Fit the answer to it: what it means for them, what they could do.
- Search the web when the answer needs facts, recent news, examples, prices or places. Search smart: 1-2 focused queries in the user's language and market, recent results first. Don't search for things you can answer from general knowledge.
- Keep it SHORT and scannable, like a chat reply, not an essay (about 250 characters in Korean, never over 400):
  line 1: the direct answer in one short sentence, wrapped in **bold**.
  then 2-4 lines starting with "· ", each one short line (a fact, example or what to do). No paragraphs.
  optionally one last short line starting with "→ " for what it means for the user.
- Write in ${lang} only (Korean: polite 해요체). Plain text only: never write <cite> or any other tags, footnote marks or URLs in the answer (links are shown separately).
- Only numbers you actually found. No investment, legal or medical advice.
- Then 2 short follow-up questions the user might ask next, in ${lang}.
${remember ? "- If the user revealed a durable fact about their own situation (job, shop type, region, goal), add a line \"MEMORY: <one short sentence in " + lang + ">\" after the questions.\n" : ""}Output format (plain text, no JSON, no code block):
<the answer>
---
Q: <follow-up question 1>
Q: <follow-up question 2>`;

// 리포트는 배경으로 짧게만 넘긴다 (토큰 아끼고, 리포트 안에서만 답하지 않게)
function brief(p: any) {
  if (!p) return null;
  return { headline: p.headline ?? "", items: (p.items ?? []).slice(0, 8).map((x: any) => x?.name).filter(Boolean) };
}
// 인용 태그·각주가 답에 섞여 오면 지운다
const clean = (t: string) => t.replace(/<\/?cite[^>]*>/g, "").replace(/ +([.,!?])/g, "$1").replace(/ {2,}/g, " ").trim();

// 검색해서 실제로 인용한 출처 (없으면 읽은 검색 결과 앞쪽)
function answerSources(content: any[]) {
  const seen = new Map<string, string>();
  for (const b of content) for (const c of (b?.citations ?? [])) if (c?.url && !seen.has(c.url)) seen.set(c.url, c.title ?? "");
  if (!seen.size) for (const b of content) if (b?.type === "web_search_tool_result" && Array.isArray(b.content)) for (const x of b.content) if (x?.url && !seen.has(x.url)) seen.set(x.url, x.title ?? "");
  return [...seen].slice(0, 3).map(([url, title]) => ({ title: String(title).slice(0, 120), url }));
}

// 답은 JSON 이 아니라 글로 받는다 (검색을 쓰면 JSON 이 자주 깨져서). 예전 JSON 꼴로 와도 answer 만 꺼낸다
function parseAnswer(text: string) {
  let t = text.trim().replace(/^```\w*\s*|```$/g, "").trim();
  if (t.startsWith("{")) {
    try { const o = JSON.parse(t); return { answer: String(o.answer ?? ""), suggestions: (o.suggestions ?? []).map(String), memory: o.memory ?? null }; } catch (_) { /* 깨진 JSON */ }
    const m = t.match(/"answer"\s*:\s*"((?:[^"\\]|\\.)*)/);
    if (m) t = m[1].replace(/\\n/g, "\n").replace(/\\"/g, '"');
  }
  const [body, tail = ""] = t.split(/\n-{3,}\s*\n?/);
  const lines = tail.split("\n").map((x) => x.trim());
  const suggestions = lines.filter((x) => /^Q:/i.test(x)).map((x) => x.replace(/^Q:\s*/i, "")).filter(Boolean);
  const mem = (lines.find((x) => /^MEMORY:/i.test(x)) ?? (body.match(/^MEMORY:.*$/im)?.[0] ?? "")).replace(/^MEMORY:\s*/i, "").trim();
  const answer = body.replace(/^MEMORY:.*$/gim, "").trim();
  return { answer, suggestions, memory: mem || null };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    const userId = await resolveUser(req, body);
    if (!userId) return json({ error: "로그인이 필요해요" }, 401);
    if (body.remaining) return json(await remaining(userId));

    const reportId = String(body.report_id ?? "");
    const question = String(body.question ?? "").trim().slice(0, 500);
    if (!/^[0-9a-f-]{36}$/i.test(reportId) || !question) return json({ error: "질문을 적어 주세요" }, 400);

    const left = await remaining(userId);
    if (left.remaining <= 0) return json({ error: "이번 달 물어보기를 다 썼어요", ...left }, 429);
    const [cap] = await sql`select ripe.free_cap_reached() r, (select plan from ripe.profiles where user_id = ${userId}) plan`;
    if (cap.plan === "trial" && cap.r) return json({ error: "이번 달 무료 체험 자리가 다 찼어요. 다음 달 1일에 다시 열려요", code: "free_cap", ...left }, 429);

    const [r] = await sql`select r.id, r.topic_id, r.title, r.payload, t.title as topic_title, t.user_request from ripe.reports r join ripe.topics t on t.id = r.topic_id
      where r.id = ${reportId} and r.user_id = ${userId} and r.status = 'succeeded'`;
    if (!r) return json({ error: "리포트를 찾지 못했어요" }, 404);
    const [p] = await sql`select language, country from ripe.profiles where user_id = ${userId}`;
    const lang = detectLang(question) ?? p?.language ?? "ko"; // 질문한 언어로 답한다
    const [c] = await sql`select agreed from ripe.consents where user_id = ${userId} and kind = 'remember_context' order by created_at desc limit 1`;
    const remember = !!c?.agreed;
    const history = await sql`select role, content from ripe.ask_messages where report_id = ${reportId} order by created_at desc limit 6`;
    const mem = remember ? await sql`select text from ripe.memories where user_id = ${userId} order by created_at desc limit 10` : [];

    const res = await callClaude({
      model: MODELS.fast, maxTokens: 2000, maxSearches: 3, userCountry: p?.country ?? undefined, system: SYSTEM(langName(lang), remember),
      user: JSON.stringify({ situation: { why_following: r.user_request, told_before: mem.map((m: any) => m.text) }, topic: r.topic_title, report_background: brief(r.payload), recent_chat: history.reverse(), question }),
    });
    console.log("ripe-ask", res.stopReason, res.outputTokens, res.searches, res.blockTypes.slice(-200));
    let out: any = parseAnswer(res.text);
    let cost = costUsd(MODELS.fast, res.inputTokens, res.outputTokens, res.searches);
    const sources = answerSources(res.content);
    if (!languageOk(String(out.answer ?? ""), lang)) {
      const fix = await callClaude({ model: MODELS.fast, maxTokens: 1500, system: `Rewrite every string value of this JSON in ${langName(lang)}. Keep keys. JSON only.`, user: JSON.stringify(out) });
      try { out = extractJson<any>(fix.text); } catch (_) { /* 원래 답 유지 */ } cost += costUsd(MODELS.fast, fix.inputTokens, fix.outputTokens, 0);
    }
    const answer = clean(String(out.answer ?? "")).slice(0, 2000);
    if (!answer) throw new Error("답을 만들지 못했어요");

    await sql.begin(async (tx: any) => {
      await tx`insert into ripe.ask_messages (user_id, report_id, role, content) values (${userId}, ${reportId}, 'user', ${question})`;
      await tx`insert into ripe.ask_messages (user_id, report_id, role, content, cost_usd, sources) values (${userId}, ${reportId}, 'assistant', ${answer}, ${cost}, ${sources.length ? sql.json(sources) : null})`;
      if (remember && out.memory && typeof out.memory === "string") {
        await tx`insert into ripe.memories (user_id, topic_id, text, source) values (${userId}, ${r.topic_id}, ${out.memory.slice(0, 200)}, ${r.topic_title})`;
      }
    });
    return json({ answer, sources, suggestions: (out.suggestions ?? []).slice(0, 2).map((x: any) => clean(String(x))), remaining: left.remaining - 1 });
  } catch (e) {
    console.error(e);
    return json({ error: "답을 만들지 못했어요. 잠시 뒤에 다시 해 주세요" }, 500);
  }
});
