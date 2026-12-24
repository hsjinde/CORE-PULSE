import React from 'react'
import { describe, it, expect, vi, beforeAll } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Home from '@/pages/Home'

vi.mock('lenis', () => ({
  default: class {
    raf() {}
    destroy() {}
    on() {}
    off() {}
  },
}))
vi.mock('@/components/Hero/SignalField', () => ({ default: () => null }))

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

function renderHome() {
  return render(<MemoryRouter><Home /></MemoryRouter>).container
}

describe('首頁內容', () => {
  it('區塊順序:研究與作品排在技能和經歷前面', () => {
    const ids = [...renderHome().querySelectorAll('section[id], footer[id]')].map((el) => el.id)
    expect(ids).toEqual(['hero', 'about', 'research', 'projects', 'skills', 'work', 'worklog', 'contact'])
  })

  it('導覽列的每個錨點都對得到區塊,順序也一致', () => {
    const home = renderHome()
    const hrefs = [...screen.getByRole('navigation', { name: '主導覽' }).querySelectorAll('a[href^="#"]')]
      .map((a) => a.getAttribute('href')!.slice(1))
    const ids = [...home.querySelectorAll('section[id], footer[id]')].map((el) => el.id)
    expect(hrefs).toEqual(ids.filter((id) => id !== 'hero'))
  })

  it('watchdesk 是第一個作品', () => {
    const titles = [...renderHome().querySelectorAll('#projects .project-card-wrap h3')].map((h) => h.textContent)
    expect(titles[0]).toBe('watchdesk')
  })
})
