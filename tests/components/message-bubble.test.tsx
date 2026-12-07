import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import MessageBubble from '../../src/components/Mascot/MessageBubble';
import type { ChatMessage } from '../../src/components/Mascot/mascot.types';

function assistant(content: string, extra: Partial<ChatMessage> = {}): ChatMessage {
  return { id: 'a1', role: 'assistant', content, ts: 0, status: 'done', ...extra };
}

describe('MessageBubble', () => {
  it('Markdown 包在 .ask-prose 裡,已登記語言的 code block 會上色', () => {
    const { container } = render(
      <MessageBubble message={assistant('說明：\n\n```bash\necho "hi"\n```')} />
    );
    expect(container.querySelector('.ask-prose')).not.toBeNull();
    const code = container.querySelector('pre code');
    expect(code?.classList.contains('hljs')).toBe(true);
    expect(container.querySelector('pre code [class^="hljs-"]')).not.toBeNull();
  });

  it('未登記的語言照常顯示純文字,不會 throw', () => {
    const { container } = render(
      <MessageBubble message={assistant('```haskell\nmain = putStrLn "hi"\n```')} />
    );
    expect(container.querySelector('pre code')?.textContent).toContain('putStrLn');
    expect(container.querySelector('pre code [class^="hljs-"]')).toBeNull();
  });

  it('可重試的錯誤顯示繁中提示與重試鈕,點擊回傳訊息 id', () => {
    const onRetry = vi.fn();
    render(<MessageBubble message={assistant('', { status: 'error', errorCode: 'network_error' })} onRetry={onRetry} />);
    expect(screen.getByText(/連線中斷了/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '重試' }));
    expect(onRetry).toHaveBeenCalledWith('a1');
  });

  it('每日額度用完不給重試鈕', () => {
    render(
      <MessageBubble
        message={assistant('', { status: 'error', errorCode: 'rate_limited:2026-12-08' })}
        onRetry={() => {}}
      />
    );
    expect(screen.queryByRole('button', { name: '重試' })).toBeNull();
  });

  it('Markdown 圖片不渲染成 <img>,改成連結文字', () => {
    const { container } = render(
      <MessageBubble message={assistant('看這張 ![追蹤像素](https://evil.example/p.png?ip=1)')} />
    );
    expect(container.querySelector('img')).toBeNull();
    const link = container.querySelector('a[href="https://evil.example/p.png?ip=1"]');
    expect(link?.textContent).toContain('追蹤像素');
    expect(link?.getAttribute('rel')).toContain('noopener');
  });
});
