import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useMascotChat } from '../../src/hooks/useMascotChat';

vi.mock('../../src/services/chatClient', () => ({
  streamChat: vi.fn(),
}));

import { streamChat } from '../../src/services/chatClient';

function mockStream(delta: string[]) {
  (streamChat as ReturnType<typeof vi.fn>).mockImplementation((opts: {
    onDelta: (s: string) => void;
    onDone: (u: { prompt_tokens: number; completion_tokens: number }) => void;
  }) => {
    delta.forEach(t => opts.onDelta(t));
    opts.onDone({ prompt_tokens: 0, completion_tokens: delta.length });
    return { abort: vi.fn(), promise: Promise.resolve() };
  });
}

beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
});

describe('useMascotChat', () => {
  it('初始狀態 idle、messages 空', () => {
    const { result } = renderHook(() => useMascotChat());
    expect(result.current.status).toBe('idle');
    expect(result.current.messages).toEqual([]);
    expect(result.current.isOpen).toBe(false);
  });

  it('setOpen 切換 isOpen', () => {
    const { result } = renderHook(() => useMascotChat());
    act(() => result.current.setOpen(true));
    expect(result.current.isOpen).toBe(true);
  });

  it('send 新增 user msg，狀態 thinking → talking → idle，assistant 訊息累加 token', async () => {
    mockStream(['你', '好']);
    const { result } = renderHook(() => useMascotChat());

    await act(async () => {
      await result.current.send('hi');
    });

    expect(result.current.messages.length).toBe(2);
    expect(result.current.messages[0].role).toBe('user');
    expect(result.current.messages[0].content).toBe('hi');
    expect(result.current.messages[1].role).toBe('assistant');
    expect(result.current.messages[1].content).toBe('你好');
    expect(result.current.status).toBe('idle');
  });

  it('sessionStorage 在 send 後被寫入', async () => {
    mockStream(['ok']);
    const { result } = renderHook(() => useMascotChat());
    await act(async () => {
      await result.current.send('hi');
    });
    const stored = JSON.parse(sessionStorage.getItem('mascot:history') ?? '[]');
    expect(stored.length).toBe(2);
    expect(stored[0].content).toBe('hi');
  });

  it('reset 清空 messages 與 sessionStorage', async () => {
    mockStream(['ok']);
    const { result } = renderHook(() => useMascotChat());
    await act(async () => {
      await result.current.send('hi');
    });
    act(() => result.current.reset());
    expect(result.current.messages).toEqual([]);
    expect(sessionStorage.getItem('mascot:history')).toBeNull();
  });

  it('錯誤時把錯誤碼存在 errorCode,不混進 content', async () => {
    (streamChat as ReturnType<typeof vi.fn>).mockImplementation((opts: { onError: (s: string) => void }) => {
      opts.onError('network_error');
      return { abort: vi.fn(), promise: Promise.resolve() };
    });
    const { result } = renderHook(() => useMascotChat());
    await act(async () => {
      await result.current.send('hi');
    });
    const last = result.current.messages[1];
    expect(last.status).toBe('error');
    expect(last.errorCode).toBe('network_error');
    expect(last.content).toBe('');
    expect(result.current.status).toBe('error');
  });

  it('retry 換掉出錯的回答、沿用原本的提問重送', async () => {
    (streamChat as ReturnType<typeof vi.fn>).mockImplementationOnce((opts: { onError: (s: string) => void }) => {
      opts.onError('http_502');
      return { abort: vi.fn(), promise: Promise.resolve() };
    });
    const { result } = renderHook(() => useMascotChat());
    await act(async () => {
      await result.current.send('hi');
    });
    const failedId = result.current.messages[1].id;

    mockStream(['好']);
    await act(async () => {
      await result.current.retry(failedId);
    });

    expect(result.current.messages.map(m => [m.role, m.content, m.status])).toEqual([
      ['user', 'hi', 'done'],
      ['assistant', '好', 'done'],
    ]);
    // 重送的 history 只有那一則提問,不含出錯的回答
    const lastCall = (streamChat as ReturnType<typeof vi.fn>).mock.calls.at(-1)![0];
    expect(lastCall.messages.map((m: { content: string }) => m.content)).toEqual(['hi']);
  });

  it('較早的錯誤不能重試:不會截掉它之後的對話,也不會送出請求', async () => {
    const history = [
      { id: 'u1', role: 'user', content: 'q1', ts: 0, status: 'done' },
      { id: 'a1', role: 'assistant', content: '', ts: 0, status: 'error', errorCode: 'network_error' },
      { id: 'u2', role: 'user', content: 'q2', ts: 0, status: 'done' },
      { id: 'a2', role: 'assistant', content: 'ok', ts: 0, status: 'done' },
    ];
    sessionStorage.setItem('mascot:history', JSON.stringify(history));
    const { result } = renderHook(() => useMascotChat());
    await act(async () => {
      await result.current.retry('a1');
    });
    expect(result.current.messages.map(m => m.id)).toEqual(['u1', 'a1', 'u2', 'a2']);
    expect(streamChat).not.toHaveBeenCalled();
  });

  it('串流途中不寫 sessionStorage,done 時才寫', async () => {
    let captured: { onDelta: (s: string) => void; onDone: (u: unknown) => void } | null = null;
    (streamChat as ReturnType<typeof vi.fn>).mockImplementation((opts: typeof captured) => {
      captured = opts;
      return { abort: vi.fn(), promise: new Promise<void>(() => {}) };
    });
    const { result } = renderHook(() => useMascotChat());
    act(() => { void result.current.send('hi'); });
    act(() => { captured!.onDelta('a'); captured!.onDelta('b'); });
    expect(sessionStorage.getItem('mascot:history')).toBeNull();

    act(() => { captured!.onDone({ prompt_tokens: 0, completion_tokens: 2 }); });
    const stored = JSON.parse(sessionStorage.getItem('mascot:history') ?? '[]');
    expect(stored[1].content).toBe('ab');
    expect(stored[1].status).toBe('done');
  });

  it('重整時殘留的 streaming 訊息視為中斷,可重試', () => {
    sessionStorage.setItem('mascot:history', JSON.stringify([
      { id: 'u', role: 'user', content: 'hi', ts: 0, status: 'done' },
      { id: 'a', role: 'assistant', content: '', ts: 0, status: 'streaming' },
    ]));
    const { result } = renderHook(() => useMascotChat());
    expect(result.current.messages[1].status).toBe('error');
    expect(result.current.messages[1].errorCode).toBe('interrupted');
  });

  it('reset() 會中止正在跑的串流,之後遲到的 token 不會讓訊息回來', async () => {
    let captured: { onDelta: (s: string) => void; onDone: (u: { prompt_tokens: number; completion_tokens: number }) => void } | null = null;
    const abort = vi.fn();
    let resolve!: () => void;
    (streamChat as ReturnType<typeof vi.fn>).mockImplementation((opts: typeof captured) => {
      captured = opts;
      return { abort, promise: new Promise<void>(r => { resolve = r; }) };
    });
    const { result } = renderHook(() => useMascotChat());
    let pending!: Promise<void>;
    act(() => { pending = result.current.send('hi'); });
    expect(result.current.status).toBe('thinking');

    act(() => result.current.reset());
    expect(abort).toHaveBeenCalledTimes(1);
    expect(result.current.messages).toEqual([]);
    expect(result.current.status).toBe('idle');

    act(() => {
      captured!.onDelta('遲到');
      captured!.onDone({ prompt_tokens: 0, completion_tokens: 1 });
    });
    resolve();
    await act(async () => { await pending; });
    expect(result.current.messages).toEqual([]);
    expect(sessionStorage.getItem('mascot:history')).toBeNull();
  });
});
