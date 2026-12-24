import React from 'react'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { LazyMotion, domAnimation } from 'framer-motion'
import Projects from '@/components/Projects/Projects'
import KeyLoggerServer from '@/pages/KeyLoggerServer'

beforeEach(() => {
  window.scrollTo = vi.fn()
  if (!window.matchMedia) {
    window.matchMedia = ((q: string) => ({
      matches: false,
      media: q,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia
  }
  if (!window.IntersectionObserver) {
    window.IntersectionObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver
  }
})

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <LazyMotion features={domAnimation} strict>
      <MemoryRouter>{ui}</MemoryRouter>
    </LazyMotion>,
  )
}

describe('KeyLogger-Server 專案整合', () => {
  it('Projects 區塊包含 KeyLogger-Server 並導向專屬介紹頁', () => {
    renderWithProviders(<Projects />)
    expect(screen.getByRole('heading', { name: 'KeyLogger-Server' })).toBeInTheDocument()
    const inspectLink = screen.getByRole('link', { name: /Inspect Code/i })
    expect(inspectLink).toHaveAttribute('href', '/projects/keylogger-server')
  })

  it('KeyLogger-Server 專屬頁面顯示架構、封包表與關鍵 C++ 程式碼', () => {
    renderWithProviders(<KeyLoggerServer />)
    expect(screen.getByRole('heading', { level: 1, name: 'KeyLogger-Server' })).toBeInTheDocument()
    expect(screen.getByText('PT_BMPFile')).toBeInTheDocument()
    expect(screen.getByText('PT_BMPSave')).toBeInTheDocument()
    expect(screen.getByText(/自訂二進位封包序列化與位元組序處理/)).toBeInTheDocument()
    expect(screen.getByText(/Win32 GDI 螢幕擷取與 BMP 二進位組裝/)).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: /projects/i })[0]).toHaveAttribute('href', '/#projects')
  })
})
