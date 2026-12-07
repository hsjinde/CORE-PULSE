import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChatMessage, ChatStatus } from '@/components/Mascot/mascot.types';
import { streamChat } from '@/services/chatClient';

const STORAGE_KEY = 'mascot:history';
const MAX_TURNS = 6; // 6 輪 = 12 條
const STOPPED_SUFFIX = ' [已停止]';

let _idCounter = 0;
function genId(): string {
  _idCounter += 1;
  return `m_${Date.now()}_${_idCounter}`;
}

function loadFromStorage(): ChatMessage[] {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as ChatMessage[];
    if (!Array.isArray(arr)) return [];
    // 舊版會在串流途中寫入,重整後殘留 streaming 狀態就會永遠顯示「思考中…」。
    // 這裡一律當成中斷,讓使用者可以重試。
    return arr.slice(-MAX_TURNS * 2).map(m =>
      m.status === 'streaming' ? { ...m, status: 'error' as const, errorCode: 'interrupted' } : m
    );
  } catch {
    return [];
  }
}

function saveToStorage(messages: ChatMessage[]): void {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-MAX_TURNS * 2)));
  } catch { /* ignore quota */ }
}

function markStopped(messages: ChatMessage[]): ChatMessage[] {
  return messages.map(m =>
    m.status === 'streaming' ? { ...m, status: 'done' as const, content: m.content + STOPPED_SUFFIX } : m
  );
}

/* jsdom 等沒有 rAF 的環境退回 16ms timer;回傳取消函式 */
function scheduleFrame(cb: () => void): () => void {
  if (typeof requestAnimationFrame === 'function') {
    const id = requestAnimationFrame(cb);
    return () => cancelAnimationFrame(id);
  }
  const id = setTimeout(cb, 16);
  return () => clearTimeout(id);
}

export interface UseMascotChat {
  messages: ChatMessage[];
  status: ChatStatus;
  isOpen: boolean;
  setOpen: (v: boolean) => void;
  send: (text: string) => Promise<void>;
  /** 重送某則出錯的 assistant 回答(沿用它前面那則提問)。 */
  retry: (assistantId: string) => Promise<void>;
  stop: () => void;
  reset: () => void;
}

export function useMascotChat(): UseMascotChat {
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadFromStorage());
  const [status, setStatus] = useState<ChatStatus>('idle');
  const [isOpen, setIsOpen] = useState(false);

  const messagesRef = useRef(messages);
  useEffect(() => { messagesRef.current = messages; }, [messages]);

  const abortRef = useRef<(() => void) | null>(null);
  /** 正在串流的 assistant 訊息 id;停止或清除後設為 null,遲到的 callback 一律丟棄。 */
  const activeIdRef = useRef<string | null>(null);
  /** 這一個 frame 內累積、還沒寫進 state 的 token。 */
  const pendingRef = useRef('');
  const cancelFrameRef = useRef<(() => void) | null>(null);

  /** 把累積的 token 一次寫進 state。onDone / onError / stop 前都要先同步呼叫一次。 */
  const flushPending = useCallback(() => {
    cancelFrameRef.current?.();
    cancelFrameRef.current = null;
    const chunk = pendingRef.current;
    const id = activeIdRef.current;
    pendingRef.current = '';
    if (!chunk || !id) return;
    setStatus('talking');
    setMessages(prev => prev.map(m => (m.id === id ? { ...m, content: m.content + chunk } : m)));
  }, []);

  /** history 的最後一則必須是要回答的 user 訊息。 */
  const startStream = useCallback(async (history: ChatMessage[], replaceFromId?: string) => {
    const assistantMsg: ChatMessage = {
      id: genId(),
      role: 'assistant',
      content: '',
      ts: Date.now(),
      status: 'streaming',
    };
    const assistantId = assistantMsg.id;
    activeIdRef.current = assistantId;
    pendingRef.current = '';

    setMessages(prev => {
      if (!replaceFromId) return [...prev, history[history.length - 1], assistantMsg];
      const idx = prev.findIndex(m => m.id === replaceFromId);
      return idx < 0 ? [...prev, assistantMsg] : [...prev.slice(0, idx), assistantMsg];
    });
    setStatus('thinking');

    const handle = streamChat({
      messages: history, // 不含空的 assistant;error 訊息由 chatClient 濾掉
      onDelta: (token) => {
        if (activeIdRef.current !== assistantId) return;
        pendingRef.current += token;
        // 每個 frame 最多 render 一次,而不是每個 token 一次
        if (!cancelFrameRef.current) {
          cancelFrameRef.current = scheduleFrame(() => {
            cancelFrameRef.current = null;
            flushPending();
          });
        }
      },
      onDone: () => {
        if (activeIdRef.current !== assistantId) return;
        flushPending();
        activeIdRef.current = null;
        setMessages(prev => {
          const next = prev.map(m => (m.id === assistantId ? { ...m, status: 'done' as const } : m));
          saveToStorage(next);
          return next;
        });
        setStatus('idle');
      },
      onError: (code) => {
        if (activeIdRef.current !== assistantId) return;
        flushPending();
        activeIdRef.current = null;
        setMessages(prev => {
          const next = prev.map(m =>
            m.id === assistantId ? { ...m, status: 'error' as const, errorCode: code } : m
          );
          saveToStorage(next);
          return next;
        });
        setStatus('error');
      },
    });

    abortRef.current = handle.abort;
    await handle.promise;
    if (activeIdRef.current === null || activeIdRef.current === assistantId) abortRef.current = null;
  }, [flushPending]);

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || activeIdRef.current) return;
    const userMsg: ChatMessage = {
      id: genId(),
      role: 'user',
      content: trimmed,
      ts: Date.now(),
      status: 'done',
    };
    await startStream([...messagesRef.current, userMsg]);
  }, [startStream]);

  const retry = useCallback(async (assistantId: string) => {
    if (activeIdRef.current) return;
    const current = messagesRef.current;
    const idx = current.findIndex(m => m.id === assistantId);
    // 只重試最後一則(否則 slice 會把它之後的對話一起丟掉),且前面必須緊接著它要回答的那則提問
    if (idx < 1 || idx !== current.length - 1) return;
    if (current[idx].status !== 'error' || current[idx - 1].role !== 'user') return;
    await startStream(current.slice(0, idx), assistantId);
  }, [startStream]);

  const stop = useCallback(() => {
    flushPending();
    activeIdRef.current = null;
    abortRef.current?.();
    abortRef.current = null;
    setStatus('idle');
    setMessages(prev => {
      const next = markStopped(prev);
      saveToStorage(next);
      return next;
    });
  }, [flushPending]);

  const reset = useCallback(() => {
    cancelFrameRef.current?.();
    cancelFrameRef.current = null;
    pendingRef.current = '';
    activeIdRef.current = null;
    abortRef.current?.();
    abortRef.current = null;
    try { sessionStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    setMessages([]);
    setStatus('idle');
  }, []);

  /* 離開頁面時還在串流:中止請求,把已收到的部分標成已停止後存起來。
     unmount 之後 setState 的 updater 不會再跑,所以這裡直接用 ref 組出要存的內容。 */
  useEffect(() => () => {
    const id = activeIdRef.current;
    if (!id) return;
    cancelFrameRef.current?.();
    const chunk = pendingRef.current;
    pendingRef.current = '';
    activeIdRef.current = null;
    abortRef.current?.();
    const withChunk = messagesRef.current.map(m => (m.id === id ? { ...m, content: m.content + chunk } : m));
    saveToStorage(markStopped(withChunk));
  }, []);

  return { messages, status, isOpen, setOpen: setIsOpen, send, retry, stop, reset };
}
