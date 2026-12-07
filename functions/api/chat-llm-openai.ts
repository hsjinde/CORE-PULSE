import type { Env, ChatMessage, Delta, Usage } from './chat-shared';
import { DEFAULT_LLM_MODEL, MAX_OUTPUT_TOKENS, UPSTREAM_TOTAL_TIMEOUT_MS } from './chat-shared';

const DEFAULT_OPENAI_URL = 'https://api.openai.com/v1/chat/completions';

/**
 * 上游閒置逾時:連續這麼久沒有收到任何 bytes(含等回應標頭)就放棄。
 * 刻意做成「每收到一個 chunk 就重設」而不是總時限 —— 長回答本來就會串很久,不該被截斷;
 * 會卡住的是上游掛著不吐東西的情況。
 */
export const UPSTREAM_IDLE_TIMEOUT_MS = 45_000;

/** 上游還沒切出完整 SSE 事件的緩衝上限;超過代表上游格式異常或惡意,直接放棄,不讓 buffer 無限長。 */
export const MAX_UPSTREAM_BUFFER_BYTES = 256 * 1024;

export interface StreamOptions {
  idleTimeoutMs?: number;
  /** 整體時限(含等回應與整段串流);閒置逾時防「卡住」,這個防「一直慢慢吐」。 */
  totalTimeoutMs?: number;
  maxTokens?: number;
}

export async function* streamOpenAI(
  env: Env,
  messages: ChatMessage[],
  fetchImpl: typeof fetch = fetch,
  /** 呼叫端的取消訊號(通常是 request.signal);觸發時一併中止上游請求 */
  signal?: AbortSignal,
  opts: StreamOptions = {},
): AsyncGenerator<Delta, Usage, void> {
  const idleTimeoutMs = opts.idleTimeoutMs ?? UPSTREAM_IDLE_TIMEOUT_MS;
  const totalTimeoutMs = opts.totalTimeoutMs ?? UPSTREAM_TOTAL_TIMEOUT_MS;
  const maxTokens = opts.maxTokens ?? MAX_OUTPUT_TOKENS;
  const model = env.LLM_MODEL || DEFAULT_LLM_MODEL;
  const url = env.LLM_BASE_URL || DEFAULT_OPENAI_URL;

  // 一個 controller 合併「呼叫端取消」與「閒置逾時」兩種中止來源
  const controller = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const totalTimer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, totalTimeoutMs);
  const armIdleTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, idleTimeoutMs);
  };
  const onCallerAbort = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', onCallerAbort, { once: true });

  try {
    armIdleTimer();
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.LLM_API_KEY || env.LLM_API_KEY_TEST || ''}`,
        'User-Agent': 'core-pulse-mascot/1.0',
      },
      body: JSON.stringify({
        model,
        stream: true,
        max_tokens: maxTokens,
        messages,
      }),
      signal: controller.signal,
    });

    if (!res.ok || !res.body) {
      // 上游的錯誤原因（如 model_not_found）只進 Workers log，不回給 client
      const detail = await res.text().catch(() => '');
      console.error(`[chat] upstream ${res.status} model=${model}: ${detail.slice(0, 500)}`);
      throw new Error(`upstream_error:${res.status}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let promptTokens = 0;
    let completionTokens = 0;

    while (true) {
      armIdleTimer();
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      if (buffer.length > MAX_UPSTREAM_BUFFER_BYTES) {
        console.error('[chat] upstream SSE buffer overflow');
        throw new Error('upstream_error');
      }
      let idx: number;
      while ((idx = buffer.indexOf('\n\n')) >= 0) {
        const chunk = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        const line = chunk.trim();
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6);
        if (data === '[DONE]') continue;
        let json;
        try {
          json = JSON.parse(data);
        } catch {
          continue; // skip malformed chunk
        }
        const token = json.choices?.[0]?.delta?.content;
        if (typeof token === 'string' && token.length > 0) {
          completionTokens += 1; // 粗估
          yield { token };
        }
        if (json.usage) {
          promptTokens = json.usage.prompt_tokens ?? promptTokens;
          completionTokens = json.usage.completion_tokens ?? completionTokens;
        }
      }
    }

    return { prompt_tokens: promptTokens, completion_tokens: completionTokens };
  } catch (err) {
    if (timedOut) throw new Error('upstream_timeout', { cause: err });
    if (signal?.aborted) throw new Error('client_aborted', { cause: err });
    throw err;
  } finally {
    clearTimeout(timer);
    clearTimeout(totalTimer);
    signal?.removeEventListener('abort', onCallerAbort);
    // 正常結束時是 no-op;中途被 return()(client 斷線)或出錯時,確保上游連線一起收掉
    controller.abort();
  }
}
