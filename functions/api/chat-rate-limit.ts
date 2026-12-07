import type { Env } from './chat-shared';
import { sha256 } from './chat-shared';
import { DEFAULT_RATE_LIMIT_DAILY } from './chat-shared';

type D1Like = Env['core_pulse_blog'];

// 測試用 hook：允許測試注入 mock D1
let _mockD1: D1Like | null = null;
export function __setMockD1(d1: D1Like | null): void {
  _mockD1 = d1;
}

function getD1(env: Env): D1Like {
  return _mockD1 ?? env.core_pulse_blog;
}

function getDailyLimit(env: Env): number {
  const v = parseInt(env.RATE_LIMIT_DAILY ?? '', 10);
  return isNaN(v) || v <= 0 ? DEFAULT_RATE_LIMIT_DAILY : v;
}

function todayUTC(): string {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

function tomorrowUTC(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export async function getIPHash(env: Env, request: Request): Promise<string> {
  const raw = request.headers.get('CF-Connecting-IP')
    ?? request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim()
    ?? '0.0.0.0';
  return sha256(raw + (env.RATE_LIMIT_SALT ?? 'fallback-salt'));
}

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfter: string };

export async function enforceRateLimit(env: Env, request: Request): Promise<RateLimitResult> {
  const d1 = getD1(env);
  const ipHash = await getIPHash(env, request);
  const date = todayUTC();
  const limit = getDailyLimit(env);

  // 單一原子語句:新的一天插入 count=1;已存在且未達上限才 +1,並 RETURNING 新值。
  // 已達上限時 DO UPDATE 的 WHERE 不成立 → 不寫入、不回傳列 → first() 為 null → 拒絕。
  // 原本是「先 SELECT 再 upsert」兩次往返,同一 IP 併發時兩邊都讀到上限前的值,會一起放行。
  const row = await d1
    .prepare(`
      INSERT INTO chat_rate_limits (ip_hash, date, count, last_ts)
      VALUES (?1, ?2, 1, ?3)
      ON CONFLICT(ip_hash, date) DO UPDATE SET
        count = chat_rate_limits.count + 1,
        last_ts = excluded.last_ts
      WHERE chat_rate_limits.count < ?4
      RETURNING count
    `)
    .bind(ipHash, date, Date.now(), limit)
    .first();

  if (!row || typeof row.count !== 'number') {
    return { ok: false, retryAfter: tomorrowUTC() };
  }
  return { ok: true };
}
