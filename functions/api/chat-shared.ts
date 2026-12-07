// 共用型別、常數、CORS helpers 給 chat function 用
// 沿用 functions/api/auth.ts 的 corsHeaders 模式

export interface Env {
  core_pulse_blog: {
    prepare: (query: string) => {
      all: () => Promise<{ results: Record<string, unknown>[] }>;
      bind: (...args: (string | number | boolean | null)[]) => {
        run: () => Promise<unknown>;
        first: () => Promise<Record<string, unknown> | null>;
      };
    };
  };
  // Secrets（透過 wrangler secret put 設定，不進 commit）
  LLM_API_KEY: string;
  LLM_API_KEY_TEST?: string; // 測試環境用備援 key（見 chat.ts / chat-llm-openai.ts）
  RATE_LIMIT_SALT: string;
  // 變數
  LLM_PROVIDER?: string;      // 'openai'（MVP 預設）
  LLM_MODEL?: string;         // 預設見 DEFAULT_LLM_MODEL
  LLM_BASE_URL?: string;      // 自訂 OpenAI-compatible endpoint（預設 https://api.openai.com/v1/chat/completions）
  RATE_LIMIT_DAILY?: string;  // 預設 '30'
  WIKI_TOKEN_BUDGET?: string; // 預設 '16000'
  TURNSTILE_ENABLED?: string; // 預設 'false'
}

export interface EventContext {
  env: Env;
  request: Request;
}

export type ChatRole = 'user' | 'assistant' | 'system';

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface Delta {
  token: string;
}

export interface Usage {
  prompt_tokens: number;
  completion_tokens: number;
}

// ── 常數 ──────────────────────────────────────────────────────

export const MAX_BODY_BYTES = 64 * 1024;       // 64 KB（實際讀取時逐 chunk 計算，不只看 Content-Length）
export const MAX_HISTORY_TURNS = 6;            // session 內 6 輪 = 12 條
export const DEFAULT_RATE_LIMIT_DAILY = 30;
// 必須是上游 proxy `/v1/models` 清單裡的 id，否則上游回 400 model_not_found
export const DEFAULT_LLM_MODEL = 'gpt-5.6-luna';
export const DEFAULT_WIKI_TOKEN_BUDGET = 16000;
/** 上游單次回答的 token 上限（送給上游的 max_tokens）。guardrail 要求 200 字內，1024 綽綽有餘。 */
export const MAX_OUTPUT_TOKENS = 1024;
/** 回給 client 的 token 文字總 byte 上限；超過就中止上游並回 response_too_large。 */
export const MAX_RESPONSE_BYTES = 32 * 1024;
/** 上游整體時限（含串流），與 chat-llm-openai 的閒置逾時並存。 */
export const UPSTREAM_TOTAL_TIMEOUT_MS = 120_000;

/* 正式網域。preview（*.core-pulse.pages.dev）與本機 wrangler（:8788）走「同源」規則放行，
   不需要列在這裡；localhost:5173 已移除 —— 前端一律打相對路徑 /api/chat，
   vite dev server 也沒有設 proxy，跨來源的 localhost 本來就用不到。 */
const ALLOWED_ORIGINS = [
  'https://core-pulse.pages.dev',
  'https://19980803.xyz',
];

// ── Origin / CORS / JSON helpers ──────────────────────────────

/**
 * Origin 是否允許呼叫 /api/chat。
 * - 正式網域白名單；
 * - 或與 request 本身同源（preview 部署、本機 wrangler pages dev）。
 * 缺 Origin 一律拒絕：瀏覽器對 POST 一定會帶 Origin，沒帶的只會是腳本。
 */
export function isAllowedOrigin(origin: string | null, requestUrl: string): boolean {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  try {
    return origin === new URL(requestUrl).origin;
  } catch {
    return false;
  }
}

/**
 * CORS 標頭。只有在 origin 通過 isAllowedOrigin 時才回 Access-Control-Allow-Origin；
 * 不帶 Allow-Credentials —— /api/chat 不用 cookie，沒有理由允許帶憑證的跨來源請求。
 */
export function corsHeaders(origin: string | null, requestUrl: string): HeadersInit {
  const base: Record<string, string> = { 'Vary': 'Origin' };
  if (!origin || !isAllowedOrigin(origin, requestUrl)) return base;
  return {
    ...base,
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
  };
}

/** Content-Type 的 media type 必須是 application/json（允許帶 charset 等參數）。 */
export function isJsonContentType(value: string | null): boolean {
  if (!value) return false;
  return value.split(';')[0].trim().toLowerCase() === 'application/json';
}

export class BodyTooLargeError extends Error {
  constructor() { super('payload_too_large'); }
}

/**
 * 邊讀邊計 byte 的 body 讀取：不信任 Content-Length（chunked 傳輸根本沒有這個標頭），
 * 累積超過 maxBytes 立刻 cancel 並丟 BodyTooLargeError。
 */
export async function readBodyLimited(request: Request, maxBytes: number): Promise<string> {
  const declared = Number(request.headers.get('Content-Length'));
  if (Number.isFinite(declared) && declared > maxBytes) throw new BodyTooLargeError();
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      try { await reader.cancel(); } catch { /* ignore */ }
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) { buf.set(c, offset); offset += c.byteLength; }
  return new TextDecoder().decode(buf);
}

export function jsonResponse(
  body: unknown,
  status: number,
  extraHeaders: HeadersInit = {}
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  });
}

// ── SHA-256 helper（用於 ip_hash）────────────────────────────

export async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// ── token 估算 ────────────────────────────────────────────────
// 原本是 length/4，那是英文的經驗值；中文在 cl100k / o200k 裡大多是 1 字 ≈ 1 token
// （罕用字更多），用 length/4 會把中文的 prompt 低估約 4 倍，token 預算形同虛設。
// 這裡把 CJK（含全形標點、日韓文）每字算 1 token，其餘字元維持 4 字 ≈ 1 token，寧可高估。

const CJK_RE = /[\u2e80-\u2fdf\u3000-\u303f\u3040-\u30ff\u3100-\u31ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/g;

export function estimateTokens(text: string): number {
  if (!text) return 0;
  const cjk = text.match(CJK_RE)?.length ?? 0;
  // 4-byte 字元（emoji、CJK 擴充 B 以後）在 length 裡算 2，留在「其他」那一側，等於 ~0.5 token，可接受
  const other = text.length - cjk;
  return cjk + Math.ceil(other / 4);
}
