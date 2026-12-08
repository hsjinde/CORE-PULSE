import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from '@testing-library/react';
import { ShaderComponent } from '../../src/components/ui/waves-shader';

/* 最小的假 WebGL context:每個方法都回傳可用的值,讓元件走完整條初始化與 cleanup 路徑 */
function fakeGl() {
  const loseContext = vi.fn();
  const gl = new Proxy({} as Record<string, unknown>, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      if (prop === 'getShaderParameter' || prop === 'getProgramParameter') return () => true;
      if (prop === 'getExtension') return () => ({ loseContext });
      if (/^[A-Z_]+$/.test(prop)) return 1;
      return () => ({});
    },
  });
  return { gl, loseContext };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('waves-shader ShaderComponent', () => {
  it('不支援 WebGL 時 mount / unmount 不會 throw', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { unmount } = render(<ShaderComponent />);
    expect(() => unmount()).not.toThrow();
  });

  /* 原本 three 版的 cleanup 在 unmount 時讀 containerRef.current(那時可能已是 null)。
     原生 WebGL 版在 effect 開頭就把 canvas 存進閉包,cleanup 不再讀 ref;這裡鎖住這個行為。 */
  it('有 WebGL 時 unmount 會釋放 context、停掉 rAF,不會 throw', () => {
    const { gl, loseContext } = fakeGl();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(gl as never);
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    const { unmount } = render(<ShaderComponent />);
    expect(() => unmount()).not.toThrow();
    expect(loseContext).toHaveBeenCalled();
    expect(cancelAnimationFrame).toHaveBeenCalled();
  });
});
