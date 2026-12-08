import { describe, it, expect, vi } from 'vitest';
import { streamOpenAI } from '../../functions/api/chat-llm-openai';
import type { Env, ChatMessage } from '../../functions/api/chat-shared';
import { MAX_OUTPUT_TOKENS } from '../../functions/api/chat-shared';

function makeOpenAIStreamBody(): ReadableStream<Uint8Array> {
  const chunks = [
    `data: {"choices":[{"delta":{"content":"你"}}]}\n\n`,
    `data: {"choices":[{"delta":{"content":"好"}}]}\n\n`,
    `data: {"choices":[{"delta":{"content":"！"}}]}\n\n`,
    `data: [DONE]\n\n`,
  ];
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      chunks.forEach(c => controller.enqueue(encoder.encode(c)));
      controller.close();
    },
  });
}

function makeEnv(): Env {
  return {
    core_pulse_blog: {} as Env['core_pulse_blog'],
    LLM_API_KEY: 'sk-test',
    LLM_MODEL: 'gpt-4o-mini',
  } as unknown as Env;
}

describe('chat-llm-openai', () => {
  it('streamOpenAI 吐 token 序列', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(makeOpenAIStreamBody(), { status: 200 })
    );
    const env = makeEnv();
    const messages: ChatMessage[] = [{ role: 'user', content: 'hi' }];

    const gen = streamOpenAI(env, messages, fetchMock as unknown as typeof fetch);
    const tokens: string[] = [];
    for await (const delta of gen) {
      tokens.push(delta.token);
    }

    expect(tokens.join('')).toBe('你好！');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect(init.method).toBe('POST');
    expect(init.headers.Authorization).toBe('Bearer sk-test');
    const body = JSON.parse(init.body as string);
    expect(body.model).toBe('gpt-4o-mini');
    expect(body.stream).toBe(true);
    expect(body.messages[0].role).toBe('user');
  });

  it('streamOpenAI 在 HTTP 非 2xx 時拋 upstream_error', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('{"error":"rate limited"}', { status: 429 })
    );
    const env = makeEnv();
    const gen = streamOpenAI(env, [], fetchMock as unknown as typeof fetch);
    await expect(gen.next()).rejects.toThrow(/upstream_error/);
  });

  it('upstream 非 2xx 時把回應 body 記進 log，但錯誤訊息只帶狀態碼', async () => {
    const upstreamBody = '{"error":{"message":"unknown provider for model x","code":"model_not_found"}}';
    const fetchMock = vi.fn().mockResolvedValue(new Response(upstreamBody, { status: 400 }));
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gen = streamOpenAI(makeEnv(), [], fetchMock as unknown as typeof fetch);
    await expect(gen.next()).rejects.toThrow(/^upstream_error:400$/);
    expect(errSpy).toHaveBeenCalledWith(expect.stringContaining('model_not_found'));
    errSpy.mockRestore();
  });

  it('把 signal 傳給上游 fetch;呼叫端取消時中止上游並拋 client_aborted', async () => {
    const fetchMock = vi.fn().mockImplementation((_url: string, init: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init.signal?.addEventListener('abort', () => {
          const err = new Error('aborted');
          err.name = 'AbortError';
          reject(err);
        });
      })
    );
    const caller = new AbortController();
    const gen = streamOpenAI(makeEnv(), [], fetchMock as unknown as typeof fetch, caller.signal);
    const pending = gen.next();
    caller.abort();
    await expect(pending).rejects.toThrow(/^client_aborted$/);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });

  it('上游閒置超過逾時 → 拋 upstream_timeout', async () => {
    const encoder = new TextEncoder();
    // 先吐一個 token,之後就掛著不動
    const fetchMock = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode(`data: {"choices":[{"delta":{"content":"嗨"}}]}\n\n`));
          init.signal?.addEventListener('abort', () => {
            const err = new Error('aborted');
            err.name = 'AbortError';
            controller.error(err);
          });
        },
      });
      return Promise.resolve(new Response(body, { status: 200 }));
    });
    const gen = streamOpenAI(makeEnv(), [], fetchMock as unknown as typeof fetch, undefined, { idleTimeoutMs: 20 });
    expect((await gen.next()).value).toEqual({ token: '嗨' });
    await expect(gen.next()).rejects.toThrow(/^upstream_timeout$/);
  });

  it('中途 return()(client 斷線)會中止上游連線', async () => {
    let upstreamSignal: AbortSignal | undefined;
    const encoder = new TextEncoder();
    const fetchMock = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      upstreamSignal = init.signal ?? undefined;
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode(`data: {"choices":[{"delta":{"content":"a"}}]}\n\n`));
        },
      });
      return Promise.resolve(new Response(body, { status: 200 }));
    });
    const gen = streamOpenAI(makeEnv(), [], fetchMock as unknown as typeof fetch);
    await gen.next();
    await gen.return({ prompt_tokens: 0, completion_tokens: 0 });
    expect(upstreamSignal?.aborted).toBe(true);
  });

  it('送給上游的 body 帶 max_tokens', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(makeOpenAIStreamBody(), { status: 200 }));
    const gen = streamOpenAI(makeEnv(), [], fetchMock as unknown as typeof fetch);
    while (!(await gen.next()).done) { /* drain */ }
    const sent = JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);
    expect(sent.max_tokens).toBe(MAX_OUTPUT_TOKENS);
    expect(sent.stream).toBe(true);
  });

  it('整體時限:上游一直慢慢吐(不觸發閒置逾時)也會在總時限到時中止', async () => {
    const encoder = new TextEncoder();
    const fetchMock = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      let timer: ReturnType<typeof setInterval>;
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          timer = setInterval(() => {
            controller.enqueue(encoder.encode(`data: {"choices":[{"delta":{"content":"."}}]}\n\n`));
          }, 5);
          init.signal?.addEventListener('abort', () => {
            clearInterval(timer);
            const err = new Error('aborted');
            err.name = 'AbortError';
            controller.error(err);
          });
        },
      });
      return Promise.resolve(new Response(body, { status: 200 }));
    });
    const gen = streamOpenAI(makeEnv(), [], fetchMock as unknown as typeof fetch, undefined, {
      idleTimeoutMs: 1000,
      totalTimeoutMs: 60,
    });
    await expect((async () => { while (!(await gen.next()).done) { /* drain */ } })())
      .rejects.toThrow(/^upstream_timeout$/);
  });

  it('上游一直不送事件分隔符時,緩衝超過上限就放棄', async () => {
    const encoder = new TextEncoder();
    const big = 'x'.repeat(64 * 1024);
    const fetchMock = vi.fn().mockImplementation(() => {
      let n = 0;
      const body = new ReadableStream<Uint8Array>({
        pull(controller) {
          if (n++ > 10) { controller.close(); return; }
          controller.enqueue(encoder.encode(big));
        },
      });
      return Promise.resolve(new Response(body, { status: 200 }));
    });
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const gen = streamOpenAI(makeEnv(), [], fetchMock as unknown as typeof fetch);
    await expect(gen.next()).rejects.toThrow(/^upstream_error$/);
    errSpy.mockRestore();
  });
});
