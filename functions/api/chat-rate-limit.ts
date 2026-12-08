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

/* 只信 CF-Connecting-IP:那是 Cloudflare 邊緣自己填的,client 改不掉。
   X-Forwarded-For 是 client 可以任意帶的標頭,拿它當 fallback 等於讓人每次換一個值就換一個額度桶。
   沒有 CF-Connecting-IP(只會發生在本機 wrangler 或測試)時,全部共用 '0.0.0.0' 這個桶 ——
   寧可大家一起被限,也不要變成沒有上限。 */
export async function getIPHash(env: Env, request: Request): Promise<string> {
  const raw = request.headers.get('CF-Connecting-IP')?.trim() || '0.0.0.0';
  return sha256(raw + (env.RATE_LIMIT_SALT ?? 'fallback-salt'));
}

export type RateLimitResult =
  | { ok: true }
  | { ok: false; reason: 'limited'; retryAfter: string }
  | { ok: false; reason: 'unavailable' };

export async function enforceRateLimit(env: Env, request: Request): Promise<RateLimitResult> {
  const d1 = getD1(env);
  const ipHash = await getIPHash(env, request);
  const date = todayUTC();
  const limit = getDailyLimit(env);

  // 單一原子語句:新的一天插入 count=1;已存在且未達上限才 +1,並 RETURNING 新值。
  // 已達上限時 DO UPDATE 的 WHERE 不成立 → 不寫入、不回傳列 → first() 為 null → 拒絕。
  // 原本是「先 SELECT 再 upsert」兩次往返,同一 IP 併發時兩邊都讀到上限前的值,會一起放行。
  // D1 出錯時 fail-closed(回 unavailable → 503):限流是 /api/chat 唯一的成本閘門,
  // 後面接的是付費 LLM key。D1 故障時放行等於在故障期間取消每日額度,任何人都能把額度打爆;
  // 而這只是個人網站的聊天展示,暫時無法使用的代價遠小於額度被刷光。錯誤細節只進 log。
  let row: Record<string, unknown> | null;
  try {
    row = await d1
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
  } catch (err) {
    console.error(`[chat] rate-limit D1 error: ${err instanceof Error ? err.message : String(err)}`);
    return { ok: false, reason: 'unavailable' };
  }

  if (!row || typeof row.count !== 'number') {
    return { ok: false, reason: 'limited', retryAfter: tomorrowUTC() };
  }
  return { ok: true };
}
