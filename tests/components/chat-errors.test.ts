import { describe, it, expect } from 'vitest';
import { describeChatError } from '../../src/components/Mascot/chatErrors';

describe('describeChatError', () => {
  it('每日額度用完(429 rate_limited)→ 帶日期、不給重試', () => {
    const info = describeChatError('rate_limited:2026-12-08');
    expect(info.text).toContain('2026-12-08');
    expect(info.retryable).toBe(false);
  });

  it('上游暫時 429 → 可重試(和每日額度分開)', () => {
    expect(describeChatError('upstream_error:429').retryable).toBe(true);
    expect(describeChatError('http_429').retryable).toBe(true);
  });

  it('network_error → 連線提示、可重試', () => {
    const info = describeChatError('network_error');
    expect(info.text).toMatch(/連線/);
    expect(info.retryable).toBe(true);
  });

  it.each(['http_500', 'http_503', 'upstream_error:502', 'service_unavailable', 'upstream_error'])(
    '%s → 服務暫時無法回應、可重試',
    (code) => {
      const info = describeChatError(code);
      expect(info.retryable).toBe(true);
      expect(info.text).toMatch(/服務暫時無法回應/);
    },
  );

  it('payload_too_large → 提示清除紀錄、不給重試', () => {
    const info = describeChatError('payload_too_large');
    expect(info.text).toMatch(/清除紀錄/);
    expect(info.retryable).toBe(false);
  });

  it('提示文字不外露英文錯誤碼(已知錯誤碼)', () => {
    for (const code of ['network_error', 'http_500', 'rate_limited:2026-12-08', 'upstream_timeout']) {
      expect(describeChatError(code).text).not.toMatch(/[a-z]+_[a-z]+/);
    }
  });

  it('新的後端錯誤碼有對應的繁中提示', () => {
    expect(describeChatError('response_too_large')).toEqual({ text: expect.stringContaining('太長'), retryable: true });
    expect(describeChatError('forbidden').retryable).toBe(false);
    expect(describeChatError('unsupported_media_type').retryable).toBe(false);
  });
});
