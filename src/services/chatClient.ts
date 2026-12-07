import type { ChatMessage } from '@/components/Mascot/mascot.types';

export interface StreamChatOpts {
  messages: ChatMessage[];
  onDelta: (token: string) => void;
  onDone: (usage: { prompt_tokens: number; completion_tokens: number }) => void;
  onError: (msg: string) => void;
  fetchImpl?: typeof fetch;
  signal?: AbortSignal;
}

export interface StreamChatHandle {
  abort: () => void;
  promise: Promise<void>;
}

export function streamChat(opts: StreamChatOpts): StreamChatHandle {
  const controller = new AbortController();
  const fetchImpl = opts.fetchImpl ?? fetch;

  const promise = (async () => {
    try {
      const res = await fetchImpl('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: opts.messages
            // 出錯的回答(含中途斷掉的半截內容)不送回 LLM,避免模型把錯誤字串當成自己說過的話
            .filter(m =>
              (m.role === 'user' || m.role === 'assistant')
              && m.status !== 'error'
              && m.content.trim() !== '')
            .slice(-12)
            .map(m => ({ role: m.role, content: m.content })),
        }),
        signal: opts.signal || controller.signal,
      });

      if (!res.ok) {
        let msg = `http_${res.status}`;
        try {
          const data = await res.json() as { error?: string; retry_after?: string };
          if (data.error) msg = data.retry_after ? `${data.error}:${data.retry_after}` : data.error;
        } catch { /* ignore */ }
        opts.onError(msg);
        return;
      }

      const reader = res.body?.getReader();
      if (!reader) {
        opts.onError('no_reader');
        return;
      }

      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buffer.indexOf('\n\n')) >= 0) {
          const chunk = buffer.slice(0, idx);
          buffer = buffer.slice(idx + 2);
          const lines = chunk.split('\n');
          let event = 'message';
          let data = '';
          for (const line of lines) {
            if (line.startsWith('event: ')) event = line.slice(7);
            else if (line.startsWith('data: ')) data = line.slice(6);
          }
          if (event === 'delta') {
            try {
              const j = JSON.parse(data) as { token: string };
              if (j.token) opts.onDelta(j.token);
            } catch { /* skip */ }
          } else if (event === 'done') {
            try {
              const j = JSON.parse(data) as { usage: { prompt_tokens: number; completion_tokens: number } };
              opts.onDone(j.usage);
            } catch {
              opts.onDone({ prompt_tokens: 0, completion_tokens: 0 });
            }
          } else if (event === 'error') {
            try {
              const j = JSON.parse(data) as { msg: string };
              opts.onError(j.msg);
            } catch {
              opts.onError('unknown_error');
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      // fetch 斷線時各家瀏覽器的訊息都不同(Failed to fetch / Load failed / NetworkError…),
      // 但一律是 TypeError —— 統一成 network_error,前端才對得到友善提示。
      opts.onError(err instanceof TypeError ? 'network_error' : ((err as Error).message || 'network_error'));
    }
  })();

  return {
    abort: () => controller.abort(),
    promise,
  };
}
