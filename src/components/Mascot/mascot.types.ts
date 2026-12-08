export type MascotState = 'idle' | 'thinking' | 'talking';

export type ChatRole = 'user' | 'assistant' | 'system';

export type ChatStatus = 'idle' | 'thinking' | 'talking' | 'error';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  ts: number;
  status?: 'streaming' | 'done' | 'error';
  /** status === 'error' 時的錯誤碼(見 chatErrors.ts);提示文字在顯示時才轉換,不混進 content。 */
  errorCode?: string;
}
