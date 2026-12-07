import { describe, it, expect, beforeEach, vi } from 'vitest';
import { enforceRateLimit, getIPHash, __setMockD1 } from '../../functions/api/chat-rate-limit';
import type { Env } from '../../functions/api/chat-shared';

// 一個最小可用的 D1 stub —— 模擬 enforceRateLimit 的單一原子 upsert:
// 新列插入 count=1;既有列只在 count < limit(?4)時 +1 並 RETURNING,否則回 null。
function makeMockD1() {
  const store = new Map<string, { count: number; last_ts: number }>();
  const queries: string[] = [];
  return {
    queries,
    prepare: (query: string) => {
      queries.push(query);
      return {
        bind: (...args: (string | number | boolean | null)[]) => ({
          first: async () => {
            const [ipHash, date, lastTs, limit] = args as [string, string, number, number];
            const key = `${ipHash}|${date}`;
            const existing = store.get(key);
            if (!existing) {
              store.set(key, { count: 1, last_ts: lastTs });
              return { count: 1 };
            }
            if (existing.count >= limit) return null;
            existing.count += 1;
            existing.last_ts = lastTs;
            return { count: existing.count };
          },
        }),
      };
    },
  };
}

function makeRequest(ip: string): Request {
  return new Request('https://example.com/api/chat', {
    headers: { 'CF-Connecting-IP': ip },
  });
}

function makeEnv(d1: ReturnType<typeof makeMockD1>) {
  return {
    core_pulse_blog: d1,
    RATE_LIMIT_SALT: 'test-salt',
    RATE_LIMIT_DAILY: '3',
  } as unknown as Env;
}

describe('chat-rate-limit', () => {
  beforeEach(() => {
    __setMockD1(makeMockD1());
  });

  it('getIPHash 是 SHA-256 hex 64 字元', async () => {
    const env = makeEnv(makeMockD1());
    const hash = await getIPHash(env, makeRequest('1.2.3.4'));
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it('前 3 次允許，第 4 次拒絕', async () => {
    const env = makeEnv(makeMockD1());
    const req = makeRequest('1.2.3.4');
    expect((await enforceRateLimit(env, req)).ok).toBe(true);
    expect((await enforceRateLimit(env, req)).ok).toBe(true);
    expect((await enforceRateLimit(env, req)).ok).toBe(true);
    const r = await enforceRateLimit(env, req);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.reason).toBe('limited');
    if (!r.ok && r.reason === 'limited') expect(r.retryAfter).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('不同 IP 各自計算', async () => {
    const env = makeEnv(makeMockD1());
    const reqA = makeRequest('1.1.1.1');
    const reqB = makeRequest('2.2.2.2');
    for (let i = 0; i < 3; i++) await enforceRateLimit(env, reqA);
    expect((await enforceRateLimit(env, reqB)).ok).toBe(true);
  });

  it('RATE_LIMIT_DAILY 未設時用預設 30', async () => {
    const env = {
      core_pulse_blog: makeMockD1(),
      RATE_LIMIT_SALT: 's',
    } as unknown as Env;
    const req = makeRequest('3.3.3.3');
    for (let i = 0; i < 30; i++) {
      expect((await enforceRateLimit(env, req)).ok).toBe(true);
    }
    expect((await enforceRateLimit(env, req)).ok).toBe(false);
  });

  it('每次請求只打一條 SQL(INSERT … ON CONFLICT … RETURNING),沒有先 SELECT', async () => {
    const d1 = makeMockD1();
    __setMockD1(d1); // getD1 優先用注入的 mock,所以要換成這一個才看得到 query
    const env = makeEnv(d1);
    await enforceRateLimit(env, makeRequest('4.4.4.4'));
    expect(d1.queries).toHaveLength(1);
    expect(d1.queries[0]).toMatch(/INSERT INTO chat_rate_limits/);
    expect(d1.queries[0]).toMatch(/ON CONFLICT\(ip_hash, date\) DO UPDATE/);
    expect(d1.queries[0]).toMatch(/WHERE chat_rate_limits\.count < \?4/);
    expect(d1.queries[0]).toMatch(/RETURNING count/);
    expect(d1.queries[0]).not.toMatch(/^\s*SELECT/);
  });

  it('同一 IP 併發請求不會超發:上限 3 時 10 個併發只放行 3 個', async () => {
    const env = makeEnv(makeMockD1());
    const req = makeRequest('5.5.5.5');
    const results = await Promise.all(Array.from({ length: 10 }, () => enforceRateLimit(env, req)));
    expect(results.filter(r => r.ok)).toHaveLength(3);
  });

  it('不信任 X-Forwarded-For:只換 XFF 不會拿到新的額度桶', async () => {
    const env = makeEnv(makeMockD1());
    const withXff = (xff: string) => new Request('https://example.com/api/chat', {
      headers: { 'X-Forwarded-For': xff },
    });
    expect(await getIPHash(env, withXff('9.9.9.1'))).toBe(await getIPHash(env, withXff('9.9.9.2')));
    expect(await getIPHash(env, withXff('9.9.9.1')))
      .toBe(await getIPHash(env, new Request('https://example.com/api/chat')));
    for (let i = 0; i < 3; i++) await enforceRateLimit(env, withXff(`10.0.0.${i}`));
    const r = await enforceRateLimit(env, withXff('10.0.0.99'));
    expect(r.ok).toBe(false);
  });

  it('CF-Connecting-IP 存在時以它為準,XFF 被忽略', async () => {
    const env = makeEnv(makeMockD1());
    const a = new Request('https://example.com/api/chat', {
      headers: { 'CF-Connecting-IP': '1.2.3.4', 'X-Forwarded-For': '6.6.6.6' },
    });
    expect(await getIPHash(env, a)).toBe(await getIPHash(env, makeRequest('1.2.3.4')));
  });

  it('D1 丟錯時 fail-closed 回 unavailable,不放行', async () => {
    const throwing = {
      prepare: () => ({
        bind: () => ({
          first: async () => { throw new Error('D1_ERROR: internal detail'); },
          run: async () => undefined,
        }),
      }),
    };
    __setMockD1(throwing as unknown as Parameters<typeof __setMockD1>[0]);
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await enforceRateLimit(makeEnv(makeMockD1()), makeRequest('1.2.3.4'));
    expect(r).toEqual({ ok: false, reason: 'unavailable' });
    errSpy.mockRestore();
    __setMockD1(null);
  });
});
