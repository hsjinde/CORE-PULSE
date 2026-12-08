// @vitest-environment node
import { describe, it, expect, vi } from 'vitest';
import { onRequest, SECURITY_HEADERS } from '../../functions/api/_middleware';

describe('functions/api/_middleware', () => {
  it('JSON 回應補上安全標頭與 Cache-Control: no-store', async () => {
    const res = await onRequest({
      request: new Request('https://x/api/health'),
      next: async () => new Response('{"ok":1}', { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=60' } }),
    });
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) expect(res.headers.get(k)).toBe(v);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await res.text()).toBe('{"ok":1}');
  });

  it('SSE 保留 no-transform,且 body 照常串流', async () => {
    const res = await onRequest({
      request: new Request('https://x/api/chat'),
      next: async () => new Response('event: done\ndata: {}\n\n', { headers: { 'Content-Type': 'text/event-stream' } }),
    });
    expect(res.headers.get('Cache-Control')).toBe('no-store, no-transform');
    expect(await res.text()).toContain('event: done');
  });

  it('下游丟例外時只回通用 500,不洩漏訊息', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await onRequest({
      request: new Request('https://x/api/chat'),
      next: async () => { throw new Error('secret internal detail'); },
    });
    expect(res.status).toBe(500);
    const body = await res.text();
    expect(body).not.toContain('secret');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    spy.mockRestore();
  });
});
