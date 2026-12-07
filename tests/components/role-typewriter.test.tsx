import React from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, act } from '@testing-library/react'
import RoleTypewriter from '@/components/Hero/RoleTypewriter'

function mockReducedMotion(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? matches : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
      onchange: null,
    })),
  )
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('RoleTypewriter', () => {
  const roles = ['Security Software Engineer', 'AI Agent Toolsmith'] as const

  it('動畫層標記 aria-hidden，另提供 sr-only 完整職稱', () => {
    mockReducedMotion(false)
    const { container } = render(<RoleTypewriter roles={roles} />)

    const hiddenLayer = container.querySelector('[aria-hidden="true"]')
    const srOnly = container.querySelector('.sr-only')
    expect(hiddenLayer).toBeTruthy()
    expect(srOnly?.textContent).toBe('Security Software Engineer / AI Agent Toolsmith')
  })

  it('prefers-reduced-motion 開啟時直接顯示靜態文字且不啟動計時器', () => {
    vi.useFakeTimers()
    mockReducedMotion(true)
    const { container } = render(<RoleTypewriter roles={roles} />)

    const hiddenLayer = container.querySelector('[aria-hidden="true"]')
    expect(hiddenLayer?.textContent).toContain('Security Software Engineer')
    expect(vi.getTimerCount()).toBe(0)
  })

  it('unmount 時會清掉停頓階段的 setTimeout，不留殘餘計時器', () => {
    vi.useFakeTimers()
    mockReducedMotion(false)
    const { unmount } = render(<RoleTypewriter roles={['AB']} />)

    // 逐字打完 "AB"（2 次 75ms）後會進入 2200ms 停頓計時器
    act(() => {
      vi.advanceTimersByTime(75)
    })
    act(() => {
      vi.advanceTimersByTime(75)
    })
    expect(vi.getTimerCount()).toBeGreaterThan(0)

    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
