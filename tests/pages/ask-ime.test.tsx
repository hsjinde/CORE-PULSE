import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const send = vi.fn();
vi.mock('../../src/hooks/useMascotChat', () => ({
  useMascotChat: () => ({
    messages: [],
    status: 'idle',
    isOpen: false,
    setOpen: vi.fn(),
    send,
    retry: vi.fn(),
    stop: vi.fn(),
    reset: vi.fn(),
  }),
}));

import Ask from '../../src/pages/Ask';

function setup() {
  if (!window.matchMedia) {
    window.matchMedia = ((q: string) => ({
      matches: false, media: q, onchange: null,
      addEventListener: () => {}, removeEventListener: () => {},
      addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
  }
  render(<MemoryRouter><Ask /></MemoryRouter>);
  const input = screen.getByLabelText('輸入問題') as HTMLTextAreaElement;
  fireEvent.change(input, { target: { value: '你好' } });
  return input;
}

describe('Ask 輸入框與中文輸入法', () => {
  beforeEach(() => send.mockClear());

  it('選字中(isComposing)按 Enter 不送出', () => {
    const input = setup();
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true });
    expect(send).not.toHaveBeenCalled();
  });

  it('Safari 確認選字的 Enter(keyCode 229)不送出', () => {
    const input = setup();
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(send).not.toHaveBeenCalled();
  });

  it('一般 Enter 送出;Shift+Enter 不送出', () => {
    const input = setup();
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true, keyCode: 13 });
    expect(send).not.toHaveBeenCalled();
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 13 });
    expect(send).toHaveBeenCalledWith('你好');
  });
});
