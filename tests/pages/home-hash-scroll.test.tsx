import React, { StrictMode, useEffect } from 'react'
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { act, render } from '@testing-library/react'
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router-dom'
import Home from '@/pages/Home'

const { instances } = vi.hoisted(() => ({
  instances: [] as { destroyed: boolean; scrollTo: ReturnType<typeof vi.fn> }[],
}))

vi.mock('lenis', () => ({
  default: class {
    destroyed = false
    scrollTo = vi.fn()
    constructor() {
      instances.push(this)
    }
    raf() {}
    destroy() {
      this.destroyed = true
    }
    on() {}
    off() {}
  },
}))
vi.mock('@/components/Hero/SignalField', () => ({ default: () => null }))

/* rAF 改成手動佇列,才能控制「捲動還沒執行就離開」的時間點 */
const frames = new Map<number, FrameRequestCallback>()
let nextFrame = 0
let rafSpies: { mockRestore: () => void }[] = []

/** 只跑呼叫當下排著的那一批 —— Lenis 的迴圈會一直排下一幀 */
function flushFrame() {
  act(() => {
    for (const [id, cb] of [...frames]) {
      if (frames.delete(id)) cb(0)
    }
  })
}

beforeAll(() => {
  vi.stubGlobal('__BUILD_TIME__', '2026-01-01T00:00:00Z')
  vi.stubGlobal('IntersectionObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  vi.stubGlobal('matchMedia', vi.fn().mockImplementation((query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
  })))
})

beforeEach(() => {
  instances.length = 0
  frames.clear()
  rafSpies = [
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      frames.set(++nextFrame, cb)
      return nextFrame
    }),
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      frames.delete(id)
    }),
  ]
})

/* 只還原這兩個 spy —— restoreAllMocks 會連 matchMedia 的 stub 一起清掉 */
afterEach(() => {
  rafSpies.forEach((spy) => spy.mockRestore())
})

let navigate: NavigateFunction
function CaptureNavigate() {
  const nav = useNavigate()
  useEffect(() => {
    navigate = nav
  }, [nav])
  return null
}

function renderHome(entry: string, strict = false) {
  const tree = (
    <MemoryRouter initialEntries={[entry]}>
      <CaptureNavigate />
      <Home />
    </MemoryRouter>
  )
  return render(strict ? <StrictMode>{tree}</StrictMode> : tree)
}

describe('首頁 hash 捲動', () => {
  it('帶 hash 進站會捲到目標區塊', () => {
    const { container } = renderHome('/#projects')
    flushFrame()

    expect(instances[0].scrollTo).toHaveBeenCalledWith(container.querySelector('#projects'), { immediate: true })
  })

  it('hash 改變時沿用同一個 Lenis', () => {
    const { container } = renderHome('/#projects')
    flushFrame()
    act(() => navigate('/#work'))
    flushFrame()

    expect(instances).toHaveLength(1)
    expect(instances[0].destroyed).toBe(false)
    expect(instances[0].scrollTo).toHaveBeenLastCalledWith(container.querySelector('#work'), { immediate: true })
  })

  it('捲動執行前就卸載,不會再呼叫 scrollTo', () => {
    const { unmount } = renderHome('/#projects')
    unmount()
    flushFrame()

    expect(instances.flatMap((l) => l.scrollTo.mock.calls)).toEqual([])
  })

  it('StrictMode 下只有存活的 Lenis 捲動一次', () => {
    const { container } = renderHome('/#projects', true)
    flushFrame()

    const destroyed = instances.filter((l) => l.destroyed)
    const alive = instances.filter((l) => !l.destroyed)
    expect(destroyed.flatMap((l) => l.scrollTo.mock.calls)).toEqual([])
    expect(alive).toHaveLength(1)
    expect(alive[0].scrollTo.mock.calls).toEqual([[container.querySelector('#projects'), { immediate: true }]])
  })
})
