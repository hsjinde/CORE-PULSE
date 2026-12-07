import type { EventContext, ChatMessage } from './chat-shared';
import {
  MAX_BODY_BYTES,
  MAX_HISTORY_TURNS,
  DEFAULT_WIKI_TOKEN_BUDGET,
  DEFAULT_LLM_MODEL,
  corsHeaders,
  jsonResponse,
  estimateTokens,
} from './chat-shared';
import { validateMessages } from './chat-sanitizer';
import { enforceRateLimit } from './chat-rate-limit';
import { assembleSystemPrompt } from './chat-prompts';
import { streamOpenAI } from './chat-llm-openai';

// ── GET /api/chat?action=config ──────────────────────────────

export const onRequestGet = async (context: EventContext): Promise<Response> => {
  const { request, env } = context;
  const origin = request.headers.get('Origin');
  const url = new URL(request.url);

  if (url.searchParams.get('action') === 'config') {
    return jsonResponse({
      baseUrl: env.LLM_BASE_URL || 'https://api.openai.com/v1/chat/completions',
      hasKey: !!(env.LLM_API_KEY || env.LLM_API_KEY_TEST),
      model: env.LLM_MODEL || DEFAULT_LLM_MODEL,
    }, 200, corsHeaders(origin));
  }

  return new Response('Not found', { status: 404 });
};

// ── CORS preflight ──────────────────────────────────────────

export const onRequestOptions = async (context: EventContext): Promise<Response> => {
  const origin = context.request.headers.get('Origin');
  return new Response(null, { status: 204, headers: corsHeaders(origin) });
};

// ── POST /api/chat ──────────────────────────────────────────

export const onRequestPost = async (context: EventContext): Promise<Response> => {
  const { request, env } = context;
  const origin = request.headers.get('Origin');

  // 1. Body size
  const contentLength = parseInt(request.headers.get('Content-Length') ?? '0', 10);
  if (contentLength > MAX_BODY_BYTES) {
    return jsonResponse(
      { error: 'payload_too_large' },
      413,
      corsHeaders(origin)
    );
  }

  // 2. Parse + validate body
  let body: { messages?: unknown };
  try {
    body = await request.json() as { messages?: unknown };
  } catch {
    return jsonResponse({ error: 'bad_request' }, 400, corsHeaders(origin));
  }

  const validated = validateMessages(body.messages);
  if (!Array.isArray(validated)) {
    return jsonResponse({ error: validated.error }, 400, corsHeaders(origin));
  }
  const messages = validated as ChatMessage[];

  // 只保留最後 MAX_HISTORY_TURNS * 2 條（6 輪 = 12 條）
  const trimmed = messages.slice(-MAX_HISTORY_TURNS * 2);

  // 3. Rate limit
  if (!env.RATE_LIMIT_SALT) {
    console.error('[chat] RATE_LIMIT_SALT not configured');
    return jsonResponse({ error: 'service_unavailable' }, 503, corsHeaders(origin));
  }
  const rl = await enforceRateLimit(env, request);
  if (!rl.ok) {
    return jsonResponse(
      { error: 'rate_limited', retry_after: rl.retryAfter },
      429,
      corsHeaders(origin)
    );
  }

  // 4. Check LLM_API_KEY
  if (!env.LLM_API_KEY) {
    console.error('[chat] LLM_API_KEY not configured');
    return jsonResponse({ error: 'service_unavailable' }, 503, corsHeaders(origin));
  }

  // 5. Assemble system prompt + token budget check
  const systemPrompt = assembleSystemPrompt();
  const budget = parseInt(env.WIKI_TOKEN_BUDGET ?? '', 10) || DEFAULT_WIKI_TOKEN_BUDGET;
  const estimatedInput = estimateTokens(systemPrompt) + trimmed.reduce(
    (s, m) => s + estimateTokens(m.content), 0
  );
  if (estimatedInput > budget) {
    return jsonResponse({ error: 'payload_too_large' }, 413, corsHeaders(origin));
  }

  const llmMessages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...trimmed,
  ];

  // 6. Stream LLM → SSE
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();

  // 每次寫入都 await:TransformStream 的 write 在 client 讀走之前不會 resolve(背壓),
  // client 斷線時則會 reject —— 這是 Pages Functions 裡最可靠的斷線訊號。
  // (request.signal 要開 enable_request_signal 相容旗標才會在斷線時觸發,本專案沒開;
  //  仍照樣傳下去,旗標日後打開就自動生效。)
  const send = (frame: string) => writer.write(encoder.encode(frame));

  void (async () => {
    const gen = streamOpenAI(env, llmMessages, fetch, request.signal);
    try {
      let usage = null;
      while (true) {
        const r = await gen.next();
        if (r.done) { usage = r.value; break; }
        await send(`event: delta\ndata: ${JSON.stringify({ token: r.value.token })}\n\n`);
      }
      await send(`event: done\ndata: ${JSON.stringify({ usage })}\n\n`);
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      // 只把穩定的錯誤碼回給 client;其他訊息(可能帶內部細節)只進 log
      const msg = /^upstream_(error:\d{3}|timeout)$/.test(raw) ? raw : 'upstream_error';
      if (msg !== raw) console.error(`[chat] stream failed: ${raw || String(err)}`);
      try {
        await send(`event: error\ndata: ${JSON.stringify({ msg })}\n\n`);
      } catch {
        /* 寫不進去代表 client 已經斷線,沒有人收得到錯誤事件 */
      }
    } finally {
      // client 斷線時迴圈停在 send,generator 還掛著:return() 會跑它的 finally,中止上游請求
      try { await gen.return({ prompt_tokens: 0, completion_tokens: 0 }); } catch { /* ignore */ }
      try { await writer.close(); } catch { /* stream 已被取消 */ }
    }
  })();

  return new Response(readable, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      ...corsHeaders(origin),
    },
  });
};
