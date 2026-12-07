// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as chatModule from '../../functions/api/chat';
import { onRequestPost, onRequestOptions, toClientStreamError } from '../../functions/api/chat';
import { __setMockD1 } from '../../functions/api/chat-rate-limit';
import {
  MAX_BODY_BYTES,
  MAX_RESPONSE_BYTES,
  corsHeaders,
  estimateTokens,
  isAllowedOrigin,
  isJsonContentType,
  readBodyLimited,
  BodyTooLargeError,
} from '../../functions/api/chat-shared';
import type { Env } from '../../functions/api/chat-shared';

const ORIGIN = 'https://19980803.xyz';
const URL_ = 'https://19980803.xyz/api/chat';

function okD1() {
  return {
    prepare: () => ({
      bind: () => ({ first: async () => ({ count: 1 }), run: async () => undefined }),
    }),
  };
}

function makeEnv(): Env {
  return {
    core_pulse_blog: okD1(),
    LLM_API_KEY: 'sk-test',
    RATE_LIMIT_SALT: 'salt',
  } as unknown as Env;
}

const goodBody = JSON.stringify({ messages: [{ role: 'user', content: '你好' }] });

function post(init: { origin?: string | null; type?: string | null; body?: BodyInit; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { ...(init.headers ?? {}) };
  if (init.origin !== null) headers['Origin'] = init.origin ?? ORIGIN;
  if (init.type !== null) headers['Content-Type'] = init.type ?? 'application/json';
  return new Request(URL_, {
    method: 'POST',
    headers,
    body: init.body ?? goodBody,
    // Node 的 Request 帶 ReadableStream body 時必須宣告 half-duplex
    ...(init.body instanceof ReadableStream ? { duplex: 'half' } : {}),
  } as RequestInit);
}

function sseUpstream(chunks: string[]): Response {
  const enc = new TextEncoder();
  return new Response(new ReadableStream({
    start(c) {
      chunks.forEach(x => c.enqueue(enc.encode(x)));
      c.close();
    },
  }), { status: 200 });
}

beforeEach(() => {
  __setMockD1(null);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('GET /api/chat?action=config 已移除', () => {
  it('GET(含 ?action=config)一律 405,不回任何設定', async () => {
    const res = await chatModule.onRequestGet();
    expect(res.status).toBe(405);
    expect(res.headers.get('Allow')).toBe('POST, OPTIONS');
    const text = await res.text();
    expect(text).not.toMatch(/baseUrl|hasKey|model/);
  });
});

describe('Origin / CORS', () => {
  it('正式網域與同源放行,其他(含 localhost:5173、缺 Origin)拒絕', () => {
    expect(isAllowedOrigin('https://19980803.xyz', URL_)).toBe(true);
    expect(isAllowedOrigin('https://core-pulse.pages.dev', URL_)).toBe(true);
    expect(isAllowedOrigin('https://abc123.core-pulse.pages.dev', 'https://abc123.core-pulse.pages.dev/api/chat')).toBe(true);
    expect(isAllowedOrigin('http://localhost:8788', 'http://localhost:8788/api/chat')).toBe(true);
    expect(isAllowedOrigin('http://localhost:5173', URL_)).toBe(false);
    expect(isAllowedOrigin('https://evil.example', URL_)).toBe(false);
    expect(isAllowedOrigin(null, URL_)).toBe(false);
  });

  it('CORS 標頭不帶 Allow-Credentials,不允許的 origin 不回 ACAO', () => {
    const ok = new Headers(corsHeaders(ORIGIN, URL_));
    expect(ok.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(ok.get('Access-Control-Allow-Credentials')).toBeNull();
    const bad = new Headers(corsHeaders('https://evil.example', URL_));
    expect(bad.get('Access-Control-Allow-Origin')).toBeNull();
    expect(bad.get('Access-Control-Allow-Credentials')).toBeNull();
  });

  it('POST 來自不允許的 Origin → 403', async () => {
    const res = await onRequestPost({ env: makeEnv(), request: post({ origin: 'https://evil.example' }) });
    expect(res.status).toBe(403);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('POST 沒帶 Origin → 403', async () => {
    const res = await onRequestPost({ env: makeEnv(), request: post({ origin: null }) });
    expect(res.status).toBe(403);
  });

  it('preflight:不允許的 Origin → 403;允許的 → 204', async () => {
    const bad = await onRequestOptions({ env: makeEnv(), request: new Request(URL_, { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } }) });
    expect(bad.status).toBe(403);
    const good = await onRequestOptions({ env: makeEnv(), request: new Request(URL_, { method: 'OPTIONS', headers: { Origin: ORIGIN } }) });
    expect(good.status).toBe(204);
  });
});

describe('Content-Type', () => {
  it('isJsonContentType 接受帶參數的 application/json', () => {
    expect(isJsonContentType('application/json')).toBe(true);
    expect(isJsonContentType('Application/JSON; charset=utf-8')).toBe(true);
    expect(isJsonContentType('text/plain')).toBe(false);
    expect(isJsonContentType('application/x-www-form-urlencoded')).toBe(false);
    expect(isJsonContentType(null)).toBe(false);
  });

  it('text/plain(繞過 preflight 的 simple request)→ 415', async () => {
    const res = await onRequestPost({ env: makeEnv(), request: post({ type: 'text/plain;charset=UTF-8' }) });
    expect(res.status).toBe(415);
  });
});

describe('body 大小', () => {
  it('Content-Length 宣告超量 → 413', async () => {
    const res = await onRequestPost({
      env: makeEnv(),
      request: post({ body: 'x'.repeat(MAX_BODY_BYTES + 1) }),
    });
    expect(res.status).toBe(413);
  });

  it('chunked(沒有 Content-Length)超量也會被擋 → 413,且讀到上限就停', async () => {
    const enc = new TextEncoder();
    let pulled = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        pulled += 1;
        if (pulled > 1000) { c.close(); return; }
        c.enqueue(enc.encode('a'.repeat(8 * 1024)));
      },
    });
    const req = post({ body: stream });
    expect(req.headers.get('Content-Length')).toBeNull();
    const res = await onRequestPost({ env: makeEnv(), request: req });
    expect(res.status).toBe(413);
    // 64KB / 8KB = 8 個 chunk 就超過,不會把 1000 個 chunk 全讀完
    expect(pulled).toBeLessThan(20);
  });

  it('readBodyLimited 在上限內正常回傳字串', async () => {
    const text = await readBodyLimited(post(), MAX_BODY_BYTES);
    expect(text).toBe(goodBody);
    await expect(readBodyLimited(post({ body: 'x'.repeat(11) }), 10)).rejects.toBeInstanceOf(BodyTooLargeError);
  });
});

describe('estimateTokens', () => {
  it('中文每字約 1 token,英文約 4 字元 1 token', () => {
    expect(estimateTokens('')).toBe(0);
    expect(estimateTokens('abcd'.repeat(10))).toBe(10);
    expect(estimateTokens('你好世界')).toBe(4);
    // 舊的 length/4 只會算出 1
    expect(estimateTokens('資安軟體工程師')).toBe(7);
    expect(estimateTokens('我用 React 19')).toBe(2 + Math.ceil(' React 19'.length / 4));
  });
});

describe('rate limit 的 D1 錯誤', () => {
  it('D1 丟錯 → 503 service_unavailable(fail-closed),不呼叫上游', async () => {
    __setMockD1({
      prepare: () => ({ bind: () => ({ first: async () => { throw new Error('D1 down'); }, run: async () => undefined }) }),
    } as never);
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const res = await onRequestPost({ env: makeEnv(), request: post() });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'service_unavailable' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('串流錯誤收斂', () => {
  it('toClientStreamError 只放行穩定錯誤碼', () => {
    expect(toClientStreamError(new Error('upstream_error:502'))).toBe('upstream_error:502');
    expect(toClientStreamError(new Error('upstream_timeout'))).toBe('upstream_timeout');
    expect(toClientStreamError(new Error('connect ECONNREFUSED 10.0.0.1:443 sk-secret'))).toBe('upstream_error');
    expect(toClientStreamError('weird')).toBe('upstream_error');
  });

  it('上游 fetch 丟出帶內部細節的錯誤,SSE 只回 upstream_error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('getaddrinfo ENOTFOUND internal-llm.lan')));
    const res = await onRequestPost({ env: makeEnv(), request: post() });
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain('event: error');
    expect(text).toContain('"msg":"upstream_error"');
    expect(text).not.toContain('internal-llm');
  });

  it('正常串流:delta → done', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(sseUpstream([
      'data: {"choices":[{"delta":{"content":"嗨"}}]}\n\n',
      'data: [DONE]\n\n',
    ])));
    const res = await onRequestPost({ env: makeEnv(), request: post() });
    expect(res.headers.get('Content-Type')).toBe('text/event-stream');
    const text = await res.text();
    expect(text).toContain('event: delta');
    expect(text).toContain('event: done');
  });

  it('回應總 byte 超過上限 → 截斷並送 response_too_large,中止上游', async () => {
    let upstreamSignal: AbortSignal | undefined;
    const enc = new TextEncoder();
    const token = 'x'.repeat(1024);
    vi.stubGlobal('fetch', vi.fn().mockImplementation((_u: string, init: RequestInit) => {
      upstreamSignal = init.signal ?? undefined;
      return Promise.resolve(new Response(new ReadableStream({
        pull(c) {
          c.enqueue(enc.encode(`data: {"choices":[{"delta":{"content":"${token}"}}]}\n\n`));
        },
      }), { status: 200 }));
    }));
    const res = await onRequestPost({ env: makeEnv(), request: post() });
    const text = await res.text();
    expect(text).toContain('"msg":"response_too_large"');
    expect(text).not.toContain('event: done');
    const deltaBytes = (text.match(/event: delta/g) ?? []).length * token.length;
    expect(deltaBytes).toBeLessThanOrEqual(MAX_RESPONSE_BYTES);
    expect(upstreamSignal?.aborted).toBe(true);
  });
});
