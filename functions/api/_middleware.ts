/**
 * /api/* 的共用 middleware —— 安全標頭 + 不快取。
 *
 * 為什麼需要:public/_headers 只套用在靜態資產,Pages Functions 的回應不會經過它,
 * 所以 /api/* 原本拿不到 nosniff / frame-ancestors / no-store 這些標頭。
 *
 * 為什麼放在 functions/api/ 而不是 functions/ 根目錄:
 * 根目錄的 _middleware 會讓自動產生的 _routes.json 變成 `/*`,所有靜態檔請求都得先進
 * Function,這支程式只要 throw 一次就是全站 500(之前的 SEO middleware 就是因此拆掉,
 * 見 CLAUDE.md「SEO / social cards」)。放在 functions/api/ 只涵蓋 /api/*,效果相同、風險小得多。
 *
 * 規則:
 * 1. next() 用 try/catch 包住,未預期的例外只回通用 500 JSON,不把訊息或 stack 給 client。
 * 2. 用 new Response(res.body, res) 複製後改標頭 —— 不讀 body,SSE 串流照常往下流。
 * 3. SSE 回應保留 no-transform,避免中間層緩衝或壓縮整段串流。
 */

interface MiddlewareContext {
  request: Request;
  next: () => Promise<Response>;
}

export const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  // API 只回 JSON / SSE,不該被當成文件載入任何東西
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
  'Cross-Origin-Resource-Policy': 'same-origin',
};

export function withApiHeaders(res: Response): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  const isSse = (out.headers.get('Content-Type') ?? '').startsWith('text/event-stream');
  out.headers.set('Cache-Control', isSse ? 'no-store, no-transform' : 'no-store');
  return out;
}

export const onRequest = async (context: MiddlewareContext): Promise<Response> => {
  let res: Response;
  try {
    res = await context.next();
  } catch (err) {
    console.error(`[api] unhandled: ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
    res = new Response(JSON.stringify({ error: 'internal_error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return withApiHeaders(res);
};
