import type { EventContext, ChatMessage } from './chat-shared';
import {
  MAX_BODY_BYTES,
  MAX_HISTORY_TURNS,
  MAX_RESPONSE_BYTES,
  DEFAULT_WIKI_TOKEN_BUDGET,
  BodyTooLargeError,
  corsHeaders,
  isAllowedOrigin,
  isJsonContentType,
  jsonResponse,
  estimateTokens,
  readBodyLimited,
} from './chat-shared';
import { validateMessages } from './chat-sanitizer';
import { enforceRateLimit } from './chat-rate-limit';
import { assembleSystemPrompt } from './chat-prompts';
import { streamOpenAI } from './chat-llm-openai';

// GET /api/chat?action=config 已移除:它不需驗證就回傳上游 base URL、模型名稱與 key 是否存在,
// 前端從來沒有用到。GET 一律回 405 —— 不寫這個 handler 的話,Pages 會把 GET 落到 SPA fallback,
// 回一份 200 的 index.html。
export const onRequestGet = async (): Promise<Response> =>
  jsonResponse({ error: 'method_not_allowed' }, 405, { 'Allow': 'POST, OPTIONS' });

/** 可以原樣回給 client 的錯誤碼;其餘一律收斂成 upstream_error,細節只進 log。 */
const CLIENT_SAFE_STREAM_ERROR = /^upstream_(error:\d{3}|timeout)$/;

export function toClientStreamError(err: unknown): string {
  const raw = err instanceof Error ? err.message : '';
  return CLIENT_SAFE_STREAM_ERROR.test(raw) ? raw : 'upstream_error';
}

// ── CORS preflight ──────────────────────────────────────────

export const onRequestOptions = async (context: EventContext): Promise<Response> => {
  const { request } = context;
  const origin = request.headers.get('Origin');
  if (!isAllowedOrigin(origin, request.url)) {
    return new Response(null, { status: 403, headers: { 'Vary': 'Origin' } });
  }
  return new Response(null, { status: 204, headers: corsHeaders(origin, request.url) });
};

// ── POST /api/chat ──────────────────────────────────────────

export const onRequestPost = async (context: EventContext): Promise<Response> => {
  const { request } = context;
  const origin = request.headers.get('Origin');
  const cors = corsHeaders(origin, request.url);
  try {
    return await handlePost(context, cors);
  } catch (err) {
    // 最後一道防線:任何沒預期到的例外都只回通用錯誤碼
    console.error(`[chat] unhandled: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
    return jsonResponse({ error: 'service_unavailable' }, 500, cors);
  }
};

async function handlePost(context: EventContext, cors: HeadersInit): Promise<Response> {
  const { request, env } = context;
  const origin = request.headers.get('Origin');

  // 1. Origin 白名單。瀏覽器的跨站 POST 一定帶 Origin,這裡擋掉別的網站借訪客的瀏覽器打額度。
  if (!isAllowedOrigin(origin, request.url)) {
    return jsonResponse({ error: 'forbidden' }, 403, cors);
  }

  // 2. 強制 application/json:text/plain / form 屬於「simple request」不會觸發 preflight,
  //    不擋的話跨站表單或 fetch(no-cors) 就能繞過 CORS 直接送進來。
  if (!isJsonContentType(request.headers.get('Content-Type'))) {
    return jsonResponse({ error: 'unsupported_media_type' }, 415, cors);
  }

  // 3. Body 大小:邊讀邊計,不只看 Content-Length(chunked 傳輸沒有這個標頭)
  let rawBody: string;
  try {
    rawBody = await readBodyLimited(request, MAX_BODY_BYTES);
  } catch (err) {
    if (err instanceof BodyTooLargeError) {
      return jsonResponse({ error: 'payload_too_large' }, 413, cors);
    }
    return jsonResponse({ error: 'bad_request' }, 400, cors);
  }

  // 4. Parse + validate body
  let body: { messages?: unknown };
  try {
    body = JSON.parse(rawBody) as { messages?: unknown };
  } catch {
    return jsonResponse({ error: 'bad_request' }, 400, cors);
  }
  if (!body || typeof body !== 'object') {
    return jsonResponse({ error: 'bad_request' }, 400, cors);
  }

  const validated = validateMessages(body.messages);
  if (!Array.isArray(validated)) {
    return jsonResponse({ error: validated.error }, 400, cors);
  }
  const messages = validated as ChatMessage[];

  // 只保留最後 MAX_HISTORY_TURNS * 2 條（6 輪 = 12 條）
  const trimmed = messages.slice(-MAX_HISTORY_TURNS * 2);

  // 5. Rate limit
  if (!env.RATE_LIMIT_SALT) {
    console.error('[chat] RATE_LIMIT_SALT not configured');
    return jsonResponse({ error: 'service_unavailable' }, 503, cors);
  }
  const rl = await enforceRateLimit(env, request);
  if (!rl.ok) {
    if (rl.reason === 'unavailable') {
      return jsonResponse({ error: 'service_unavailable' }, 503, cors);
    }
    return jsonResponse({ error: 'rate_limited', retry_after: rl.retryAfter }, 429, cors);
  }

  // 6. Check LLM_API_KEY
  if (!env.LLM_API_KEY) {
    console.error('[chat] LLM_API_KEY not configured');
    return jsonResponse({ error: 'service_unavailable' }, 503, cors);
  }

  // 7. Assemble system prompt + token budget check
  const systemPrompt = assembleSystemPrompt();
  const budget = parseInt(env.WIKI_TOKEN_BUDGET ?? '', 10) || DEFAULT_WIKI_TOKEN_BUDGET;
  const estimatedInput = estimateTokens(systemPrompt) + trimmed.reduce(
    (s, m) => s + estimateTokens(m.content), 0
  );
  if (estimatedInput > budget) {
    return jsonResponse({ error: 'payload_too_large' }, 413, cors);
  }

  const llmMessages: ChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...trimmed,
  ];

  // 8. Stream LLM → SSE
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
      let sentBytes = 0;
      let truncated = false;
      while (true) {
        const r = await gen.next();
        if (r.done) { usage = r.value; break; }
        // 回應總量上限:上游不聽 max_tokens 或被誘導無限輸出時,不讓一次請求無限吐
        sentBytes += encoder.encode(r.value.token).byteLength;
        if (sentBytes > MAX_RESPONSE_BYTES) { truncated = true; break; }
        await send(`event: delta\ndata: ${JSON.stringify({ token: r.value.token })}\n\n`);
      }
      if (truncated) {
        console.error(`[chat] response exceeded ${MAX_RESPONSE_BYTES} bytes, aborted`);
        await send(`event: error\ndata: ${JSON.stringify({ msg: 'response_too_large' })}\n\n`);
      } else {
        await send(`event: done\ndata: ${JSON.stringify({ usage })}\n\n`);
      }
    } catch (err) {
      const msg = toClientStreamError(err);
      if (msg !== (err instanceof Error ? err.message : '')) {
        console.error(`[chat] stream failed: ${err instanceof Error ? err.message : String(err)}`);
      }
      try {
        await send(`event: error\ndata: ${JSON.stringify({ msg })}\n\n`);
      } catch {
        /* 寫不進去代表 client 已經斷線,沒有人收得到錯誤事件 */
      }
    } finally {
      // client 斷線或超量時迴圈提早離開,generator 還掛著:return() 會跑它的 finally,中止上游請求
      try { await gen.return({ prompt_tokens: 0, completion_tokens: 0 }); } catch { /* ignore */ }
      try { await writer.close(); } catch { /* stream 已被取消 */ }
    }
  })();

  return new Response(readable, {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store, no-transform',
      'Connection': 'keep-alive',
      ...cors,
    },
  });
}
