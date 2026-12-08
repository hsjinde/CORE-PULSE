import React from 'react'
import { describe, it, expect, beforeAll, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Navbar from '@/components/Navbar/Navbar'

beforeAll(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
      onchange: null,
    })),
  )
})

describe('Navbar 導覽與行動抽屜無障礙', () => {
  it('導覽列包含 #about 與 #work 連結', () => {
    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    )
    const desktopNav = screen.getByRole('navigation', { name: '主導覽' })
    expect(desktopNav.querySelector('a[href="#about"]')).toBeTruthy()
    expect(desktopNav.querySelector('a[href="#work"]')).toBeTruthy()
  })

  it('漢堡按鈕帶 aria-controls，開啟後渲染 <nav>，按 Esc 關閉並還原焦點', () => {
    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    )
    const menuBtn = screen.getByRole('button', { name: '開啟導覽選單' })
    expect(menuBtn).toHaveAttribute('aria-expanded', 'false')
    expect(menuBtn).toHaveAttribute('aria-controls', 'mobile-nav-drawer')

    fireEvent.click(menuBtn)
    expect(menuBtn).toHaveAttribute('aria-expanded', 'true')
    const drawer = screen.getByRole('navigation', { name: '行動導覽' })
    expect(drawer).toHaveAttribute('id', 'mobile-nav-drawer')

    // 焦點先移到抽屜內連結，確認按 Esc 後回到漢堡按鈕
    const firstLink = drawer.querySelector('a') as HTMLAnchorElement
    firstLink.focus()
    expect(document.activeElement).toBe(firstLink)

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(menuBtn).toHaveAttribute('aria-expanded', 'false')
    expect(document.activeElement).toBe(menuBtn)
  })

  it('點擊遮罩關閉行動抽屜並將焦點還原到漢堡按鈕', () => {
    const { container } = render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    )
    const menuBtn = screen.getByRole('button', { name: '開啟導覽選單' })
    fireEvent.click(menuBtn)

    const backdrop = container.querySelector('[aria-hidden="true"][style*="z-index: 190"]') as HTMLElement
    expect(backdrop).toBeTruthy()
    fireEvent.click(backdrop)

    expect(menuBtn).toHaveAttribute('aria-expanded', 'false')
    expect(document.activeElement).toBe(menuBtn)
  })
})
