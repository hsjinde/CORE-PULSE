import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Send, Square, RotateCcw } from 'lucide-react';
import { useMascotChat } from '@/hooks/useMascotChat';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import MessageBubble from '@/components/Mascot/MessageBubble';
import './Ask.css';

/** 空狀態的建議提問 —— 點擊即以該問題發問。 */
const askSuggestions = [
  { label: '核心技術棧', query: '你的核心技術棧是什麼？' },
  { label: '資安工作', query: '你在資安這塊做些什麼？' },
  { label: '自架了哪些服務', query: '你的 VPS 上自架了哪些服務？' },
  { label: '怎麼聯絡你', query: '要怎麼跟你聯絡？' },
];

/** 輸入框最多長到幾行,超過就在框內捲動 */
const INPUT_MAX_LINES = 4;
/** 清除紀錄按第一下後,等第二下確認的時間 */
const CLEAR_CONFIRM_MS = 3000;

/**
 * /ask — 完整頁面的 AI 對話（LLM chat bot），由導覽列的 ask 連結進入。
 * 沿用原吉祥物的 useMascotChat → /api/chat 後端與 sessionStorage 歷史。
 * 手機：鍵盤彈出時高度跟著 visualViewport 走，輸入列永遠可見。
 */
export default function Ask() {
  const chat = useMascotChat();
  const isMobile = useMediaQuery('(max-width: 767px)');
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const isBusy = chat.status === 'thinking' || chat.status === 'talking';
  const hasMessages = chat.messages.length > 0;

  /* ── 頁面標題 ─────────────────────────────────── */
  useEffect(() => {
    const prev = document.title;
    document.title = 'ask | CORE PULSE';
    return () => { document.title = prev; };
  }, []);

  /* ── 手機鍵盤：只有鍵盤彈出（vv 高度明顯小於視窗）才覆寫高度，
        其餘一律交給 100dvh 自動跟隨視窗尺寸 ───────── */
  const [vvHeight, setVvHeight] = useState<number | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      setVvHeight(vv.height < window.innerHeight - 1 ? vv.height : null);
    };
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  /* ── 自動捲到底 ───────────────────────────────── */
  useEffect(() => {
    requestAnimationFrame(() => {
      if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    });
  }, [chat.messages, chat.status, vvHeight]);

  /* ── 桌機進頁自動聚焦（手機不聚焦，避免鍵盤直接彈出） ── */
  useEffect(() => {
    if (!isMobile) inputRef.current?.focus();
  }, [isMobile]);

  /* ── 輸入框 1–4 行自動長高 ──────────────────────
        全域是 border-box,所以高度 = scrollHeight(含 padding)+ 上下 border;
        少了 border 那 2px,單行時就會冒出捲軸。手機/桌機字級不同,isMobile 變了也要重算。 */
  useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const cs = getComputedStyle(el);
    const border = parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
    const padding = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const lineHeight = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
    const max = lineHeight * INPUT_MAX_LINES + padding + border;
    el.style.height = 'auto';
    const needed = el.scrollHeight + border;
    el.style.height = `${Math.min(needed, max)}px`;
    el.style.overflowY = needed > max ? 'auto' : 'hidden';
  }, [text, isMobile]);

  /* ── 清除紀錄:按第一下先「上膛」,3 秒內再按一次才真的清 ── */
  const [confirmClear, setConfirmClear] = useState(false);
  useEffect(() => {
    if (!confirmClear) return;
    const t = setTimeout(() => setConfirmClear(false), CLEAR_CONFIRM_MS);
    return () => clearTimeout(t);
  }, [confirmClear]);
  const onClear = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    chat.reset();
    if (!isMobile) inputRef.current?.focus();
  };

  const submit = (raw: string) => {
    const t = raw.trim();
    if (!t || isBusy) return;
    setText('');
    void chat.send(t);
    inputRef.current?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // 中文 / 日文輸入法選字時按的 Enter 是「確認選字」,不是送出。
    // Safari 在確認選字那一下 isComposing 已經是 false,但 keyCode 仍是 229,所以兩個都要看。
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit(text);
    }
  };

  return (
    <div className="ask-page" style={{ height: vvHeight ? `${vvHeight}px` : '100dvh' }}>
      {/* ── Header ──────────────────────────────── */}
      <header className="ask-page-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <Link to="/" className="ask-icon-btn" aria-label="返回首頁">
            <ArrowLeft size={17} />
          </Link>
          <span className="status-dot" style={{ width: 7, height: 7, flexShrink: 0 }} />
          {/* 頁面唯一的標題:用 h1 讓 heading 導覽有落點,外觀由 .ask-panel-title 決定 */}
          <h1 className="ask-panel-title">hsjinde</h1>
          <span className="ask-panel-sub ask-page-sub">// ask me anything</span>
        </div>
        {hasMessages && (
          <button
            type="button"
            className={confirmClear ? 'ask-icon-btn ask-clear is-armed' : 'ask-icon-btn ask-clear'}
            onClick={onClear}
            aria-label={confirmClear ? '再按一次確認清除對話紀錄' : '清除對話紀錄'}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {confirmClear && <span className="ask-clear-label" aria-hidden="true">再按一次清除</span>}
          </button>
        )}
      </header>

      {/* main landmark 包住對話與輸入。它本身也得是 flex column(.ask-page-main),
          否則 .ask-page-log 的 flex:1 + min-height:0 斷鏈,輸入列就不會貼底。 */}
      <main className="ask-page-main">
      {/* ── Messages ────────────────────────────── */}
      <div ref={listRef} className="ask-page-log" role="log" aria-live="polite">
        <div className="ask-page-col">
          {hasMessages ? (
            chat.messages.map((m, i) => (
              <MessageBubble
                key={m.id}
                message={m}
                // 只有最後一則能重試:重試會換掉該則回答,較早的錯誤若也能重試,後面的對話會被一起截掉
                onRetry={i === chat.messages.length - 1 ? chat.retry : undefined}
              />
            ))
          ) : (
            <div className="ask-empty">
              <p className="ask-empty-lead">
                我是 Ethan（<span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)' }}>hsjinde</span>）。
                想知道什麼直接問：技術棧、專案、資安工作、聯絡方式都可以。
              </p>
              <div className="ask-chips">
                {askSuggestions.map((s) => (
                  <button
                    key={s.label}
                    className="ask-chip"
                    onClick={() => submit(s.query)}
                    disabled={isBusy}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Input ───────────────────────────────── */}
      <div className="ask-page-input-wrap">
        <div className="ask-page-input-row">
          <textarea
            ref={inputRef}
            className="ask-textarea"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={onKey}
            placeholder={
              isMobile ? '輸入問題…' : '輸入問題（Enter 送出 / Shift+Enter 換行）'
            }
            rows={1}
            aria-label="輸入問題"
          />
          {isBusy ? (
            <button className="ask-send stop" onClick={chat.stop} aria-label="停止生成">
              <Square size={15} />
            </button>
          ) : (
            <button
              className="ask-send"
              onClick={() => submit(text)}
              disabled={!text.trim()}
              aria-label="送出問題"
            >
              <Send size={15} />
            </button>
          )}
        </div>
      </div>
      </main>
    </div>
  );
}
