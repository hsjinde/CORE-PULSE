/**
 * 把 /api/chat 與 chatClient 回報的錯誤碼轉成給訪客看的繁中提示。
 *
 * 錯誤碼的實際形狀(見 functions/api/chat.ts、src/services/chatClient.ts):
 *   rate_limited:YYYY-MM-DD   每日額度用完(429,後端帶 retry_after)
 *   http_<status>             非 2xx 且 body 沒有 error 欄位
 *   upstream_error[:<status>] 上游 LLM 回非 2xx 或串流中途失敗(走 SSE error 事件)
 *   upstream_timeout          上游太久沒有吐任何 chunk
 *   service_unavailable       後端缺 secret(503)
 *   payload_too_large         對話超過 token 預算(413)
 *   bad_request               body 驗證失敗(400)
 *   network_error             fetch 本身失敗(斷網、DNS、CORS)
 *   interrupted               上次重整時這則還在串流,沒拿到結尾
 *   response_too_large        回答超過後端的總長度上限,被中途截斷(SSE error 事件)
 *   forbidden                 Origin 不在白名單(403)
 *   unsupported_media_type    Content-Type 不是 application/json(415)
 */
export interface ChatErrorInfo {
  text: string;
  /** 重試有沒有意義 —— 額度用完、對話過長這類重送也一樣會失敗,就不給重試鈕。 */
  retryable: boolean;
}

function statusOf(code: string): number | null {
  const m = /^(?:http_|upstream_error:)(\d{3})$/.exec(code);
  return m ? Number(m[1]) : null;
}

export function describeChatError(code: string | undefined): ChatErrorInfo {
  const c = code ?? '';

  if (c.startsWith('rate_limited')) {
    const date = c.split(':')[1];
    return {
      text: date
        ? `今天的提問額度用完了，UTC ${date} 之後可以再來問。`
        : '今天的提問額度用完了，明天可以再來問。',
      retryable: false,
    };
  }
  if (c === 'payload_too_large') {
    return { text: '這段對話累積得太長了，先清除紀錄再問一次。', retryable: false };
  }
  if (c === 'bad_request') {
    return { text: '這則訊息的格式沒通過檢查，換個說法再問一次。', retryable: false };
  }
  if (c === 'network_error') {
    return { text: '連線中斷了，確認網路之後再試一次。', retryable: true };
  }
  if (c === 'upstream_timeout') {
    return { text: '回應等了太久都沒有動靜，再試一次看看。', retryable: true };
  }
  if (c === 'response_too_large') {
    return { text: '這則回答太長，被截斷了。換個比較具體的問法再試一次。', retryable: true };
  }
  if (c === 'forbidden' || c === 'unsupported_media_type') {
    return { text: '這個請求沒有通過檢查，重新整理頁面後再試一次。', retryable: false };
  }
  if (c === 'interrupted') {
    return { text: '這則回答在載入途中中斷了。', retryable: true };
  }

  const status = statusOf(c);
  if (status === 429) {
    return { text: '現在問的人有點多，等幾秒再試一次。', retryable: true };
  }
  if ((status !== null && status >= 500) || c === 'service_unavailable' || c === 'upstream_error' || c === 'no_reader') {
    return { text: '服務暫時無法回應，稍後再試一次。', retryable: true };
  }

  return { text: `發生未預期的錯誤${c ? `（${c}）` : ''}，再試一次看看。`, retryable: true };
}
