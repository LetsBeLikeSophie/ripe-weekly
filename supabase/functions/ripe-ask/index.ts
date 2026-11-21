// 리포트에 물어보기: 이번 리포트를 출발점으로 웹에서 더 찾아 짧게 답한다 (출처 링크 함께). 한 달 횟수 제한 (체험·베이직 10, 플러스 30)
import { callClaude, cors, detectLang, costUsd, extractJson, json, langName, languageOk, MODELS, resolveUser, sql } from "../_shared/shared.ts";

const LIMIT: Record<string, number> = { trial: 10, basic: 10, plus: 30, expired: 0 };

function monthStart(d = new Date()) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); }
function nextMonth(d = new Date()) { return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1)); }

async function remaining(userId: string) {
  const [p] = await sql`select plan from ripe.profiles where user_id = ${userId}`;
  const limit = LIMIT[p?.plan ?? "trial"] ?? 10;
  const [{ n }] = await sql`select count(*)::int as n from ripe.ask_messages where user_id = ${userId} and role = 'user' and created_at >= ${monthStart()}`;
  return { remaining: Math.max(0, limit - n), limit, resets_at: nextMonth().toISOString() };
}

const SYSTEM = (lang: string, remember: boolean) => `You answer a user's follow-up question that starts from ONE weekly trend report.
Rules:
- The report JSON is the starting point, not the limit. Use web search to find newer or deeper information the report does not have (details, examples, numbers, what happened since, related trends). Do not just restate the report.
- If the question is fully answered by the report, you may answer without searching, but add one new angle when useful.
- Answer in ${lang} only (Korean: polite 해요체). 3–6 short sentences, or a short "· " bullet list. Wrap at most one key phrase in **bold**.
- No investment, legal or medical advice. Only numbers you found in sources or the report.
- suggestions: 2 short follow-up questions the user might ask next, in ${lang}.
- memory: ${remember ? "if the user revealed a durable fact about their own situation (job, shop type, region, goal), restate it as one short sentence in " + lang + "; otherwise null." : "always null."}
Final output: exactly one JSON object and nothing else. Start it with "{".
{"answer": "", "suggestions": ["",""], "memory": null}`;

// 검색해서 실제로 인용한 출처 (없으면 읽은 검색 결과 앞쪽)
function answerSources(content: any[]) {
  const seen = new Map<string, string>();
  for (const b of content) for (const c of (b?.citations ?? [])) if (c?.url && !seen.has(c.url)) seen.set(c.url, c.title ?? "");
  if (!seen.size) for (const b of content) if (b?.type === "web_search_tool_result" && Array.isArray(b.content)) for (const x of b.content) if (x?.url && !seen.has(x.url)) seen.set(x.url, x.title ?? "");
  return [...seen].slice(0, 3).map(([url, title]) => ({ title: String(title).slice(0, 120), url }));
}

// JSON 형식이 조금 깨져도 answer·suggestions 는 살린다 (검색을 쓰면 가끔 깨진다)
function salvage(text: string) {
  const m = text.match(/"answer"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (!m) return null;
  const unq = (x: string) => { try { return JSON.parse(`"${x}"`); } catch (_) { return x; } };
  const sm = text.match(/"suggestions"\s*:\s*\[([^\]]*)\]/);
  const suggestions = sm ? [...sm[1].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((x) => unq(x[1])) : [];
  return { answer: unq(m[1]), suggestions, memory: null };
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

    const [r] = await sql`select r.id, r.topic_id, r.title, r.payload, t.title as topic_title from ripe.reports r join ripe.topics t on t.id = r.topic_id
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
      user: JSON.stringify({ report: r.payload, topic: r.topic_title, user_context: mem.map((m: any) => m.text), recent_chat: history.reverse(), question }),
    });
    // JSON 이 아니면 글 자체를 답으로 쓴다 (제안·기억은 건너뜀)
    let out: any;
    try { out = extractJson<any>(res.text); } catch (_) { out = salvage(res.text) ?? { answer: res.text.trim(), suggestions: [], memory: null }; }
    let cost = costUsd(MODELS.fast, res.inputTokens, res.outputTokens, res.searches);
    const sources = answerSources(res.content);
    if (!languageOk(String(out.answer ?? ""), lang)) {
      const fix = await callClaude({ model: MODELS.fast, maxTokens: 1500, system: `Rewrite every string value of this JSON in ${langName(lang)}. Keep keys. JSON only.`, user: JSON.stringify(out) });
      try { out = extractJson<any>(fix.text); } catch (_) { /* 원래 답 유지 */ } cost += costUsd(MODELS.fast, fix.inputTokens, fix.outputTokens, 0);
    }
    const answer = String(out.answer ?? "").slice(0, 2000);
    if (!answer) throw new Error("답을 만들지 못했어요");

    await sql.begin(async (tx: any) => {
      await tx`insert into ripe.ask_messages (user_id, report_id, role, content) values (${userId}, ${reportId}, 'user', ${question})`;
      await tx`insert into ripe.ask_messages (user_id, report_id, role, content, cost_usd, sources) values (${userId}, ${reportId}, 'assistant', ${answer}, ${cost}, ${sources.length ? sql.json(sources) : null})`;
      if (remember && out.memory && typeof out.memory === "string") {
        await tx`insert into ripe.memories (user_id, topic_id, text, source) values (${userId}, ${r.topic_id}, ${out.memory.slice(0, 200)}, ${r.topic_title})`;
      }
    });
    return json({ answer, sources, suggestions: (out.suggestions ?? []).slice(0, 2).map(String), remaining: left.remaining - 1 });
  } catch (e) {
    console.error(e);
    return json({ error: "답을 만들지 못했어요. 잠시 뒤에 다시 해 주세요" }, 500);
  }
});
