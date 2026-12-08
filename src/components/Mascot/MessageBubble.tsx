import { memo } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { RotateCcw } from 'lucide-react';
import rehypeHighlightLite from './highlight';
import { describeChatError } from './chatErrors';
import type { ChatMessage } from './mascot.types';

/* plugin 陣列放模組層級:每次 render 都新建陣列會讓 react-markdown 重建處理器 */
const REMARK_PLUGINS = [remarkGfm];
const REHYPE_PLUGINS = [rehypeHighlightLite];

/* 程式碼區塊與表格在窄螢幕會橫向捲動;可捲動的區塊必須能用鍵盤聚焦,
   否則鍵盤使用者捲不到被截掉的部分(axe: scrollable-region-focusable)。
   `node` 是 react-markdown 附帶的 hast 節點,不能落到 DOM 上。 */
function withoutNode<T extends { node?: unknown }>(props: T): Omit<T, 'node'> {
  const { node, ...rest } = props;
  void node;
  return rest;
}

const MD_COMPONENTS: Components = {
  pre: (props) => <pre tabIndex={0} {...withoutNode(props)} />,
  table: (props) => (
    <div className="ask-table-scroll" tabIndex={0}>
      <table {...withoutNode(props)} />
    </div>
  ),
  /* 不渲染 <img>:LLM 的輸出可能被 prompt injection 塞進外部圖片,
     一載入就會把訪客的 IP / Referer 送到第三方(CSP img-src 也已收緊成 'self' data:)。
     改成顯示連結文字,要看圖的人自己點。 */
  img: ({ src, alt }) => {
    const href = typeof src === 'string' ? src : '';
    const label = alt || href || '圖片';
    return href ? (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow">[圖片] {label}</a>
    ) : (
      <span>[圖片] {label}</span>
    );
  },
};

interface Props {
  message: ChatMessage;
  /** 只有可重試的錯誤訊息才會用到;Ask 頁傳入穩定的參照,memo 才不會被它打破。 */
  onRetry?: (id: string) => void;
}

function MessageBubble({ message, onRetry }: Props) {
  const isUser = message.role === 'user';
  const isError = message.status === 'error';
  const isStreaming = message.status === 'streaming';
  const errorInfo = isError ? describeChatError(message.errorCode) : null;

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        marginBottom: 10,
      }}
    >
      <div
        aria-busy={isStreaming}
        style={{
          maxWidth: '85%',
          minWidth: 0,
          padding: '10px 14px',
          borderRadius: isUser ? '10px 10px 3px 10px' : '10px 10px 10px 3px',
          background: isUser
            ? 'var(--accent-blue)'
            : isError
              ? 'color-mix(in srgb, var(--accent-red) 10%, transparent)'
              : 'var(--glass-3)',
          /* 彩底上的文字用 signature 的對比色,不是寫死白字 ——
             白字在深色主題的 #2997ff 上只有 3.02:1(未達 AA);
             改用此 token 後深色 6.76:1、淺色 6.04:1,兩邊都過。 */
          color: isUser ? 'var(--accent-signature-on)' : 'var(--text-primary)',
          border: isUser
            ? 'none'
            : `1px solid ${isError ? 'color-mix(in srgb, var(--accent-red) 40%, transparent)' : 'var(--border)'}`,
          fontFamily: 'var(--font-body)',
          fontSize: '0.9rem',
          lineHeight: 1.6,
          wordBreak: 'break-word',
        }}
      >
        {isUser ? (
          <span style={{ whiteSpace: 'pre-wrap' }}>{message.content}</span>
        ) : (
          <>
            {message.content && (
              <div className="ask-prose">
                <ReactMarkdown remarkPlugins={REMARK_PLUGINS} rehypePlugins={REHYPE_PLUGINS} components={MD_COMPONENTS}>
                  {message.content}
                </ReactMarkdown>
              </div>
            )}
            {isStreaming && !message.content && (
              <span style={{ color: 'var(--text-tertiary)', fontSize: '0.8rem' }}>思考中…</span>
            )}
            {isStreaming && message.content && (
              <span className="mascot-cursor" style={{
                display: 'inline-block',
                width: 6, height: 14,
                background: 'var(--accent-signature)',
                marginLeft: 2,
                verticalAlign: 'text-bottom',
                animation: 'mascot-blink 1s steps(2) infinite',
              }} />
            )}
            {errorInfo && (
              <div className={message.content ? 'ask-error ask-error--after' : 'ask-error'}>
                <span>{errorInfo.text}</span>
                {errorInfo.retryable && onRetry && (
                  <button type="button" className="ask-retry" onClick={() => onRetry(message.id)}>
                    <RotateCcw size={13} aria-hidden="true" />
                    重試
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* 串流時只有最後一則在變;其他訊息物件在 prev.map 中原封不動,淺比較就能跳過重繪 */
export default memo(MessageBubble);
