import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { m, AnimatePresence } from 'framer-motion'
import { Terminal, Code2, X, AlignRight, Sun, Moon } from 'lucide-react'
import { useTheme } from '@/hooks/useTheme'

const MOBILE_DRAWER_ID = 'mobile-nav-drawer'

const navLinks: { href: string; label: string; external?: boolean; route?: boolean }[] = [
  { href: '#about',    label: 'About'    },
  { href: '#research', label: 'Research' },
  { href: '#projects', label: 'Projects' },
  { href: '#skills',   label: 'Skills'   },
  { href: '#work',     label: 'Work'     },
  { href: '#worklog',  label: 'Worklog'  },
  { href: '#contact',  label: 'Contact'  },
  { href: '/ask',      label: 'Ask', route: true },
]

/* 主題切換鈕 —— 桌機與行動版共用。
   圖示顯示的是「按下去會變成什麼」,不是目前狀態:深色時顯示太陽(=去淺色)。
   這比顯示現況直覺,因為使用者按它是為了改變,不是為了確認。 */
function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const goingTo = theme === 'dark' ? '淺色' : '深色'

  return (
    <button
      onClick={toggle}
      aria-label={`切換到${goingTo}模式`}
      title={`切換到${goingTo}模式`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 44,
        height: 44,
        padding: 0,
        background: 'transparent',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-xs)',
        color: 'var(--text-secondary)',
        cursor: 'pointer',
        transition: 'border-color 0.2s ease, color 0.2s ease',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--border-hover)'
        e.currentTarget.style.color = 'var(--text-primary)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--border)'
        e.currentTarget.style.color = 'var(--text-secondary)'
      }}
    >
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}

export default function Navbar() {
  const [scrolled,    setScrolled]    = useState(false)
  const [mobileOpen,  setMobileOpen]  = useState(false)
  const [activeHash,  setActiveHash]  = useState('')
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  const closeMobileAndFocusMenu = useCallback(() => {
    setMobileOpen(false)
    menuButtonRef.current?.focus()
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!mobileOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeMobileAndFocusMenu()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileOpen, closeMobileAndFocusMenu])

  /* Track active section */
  useEffect(() => {
    /* 中線判定:區塊跨越視口 40%–45% 帶即視為 active。
       固定比例 threshold 對超過一屏高的長區塊(如 #projects)永遠不會觸發。 */
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => { if (e.isIntersecting) setActiveHash('#' + e.target.id) })
      },
      { threshold: 0, rootMargin: '-40% 0px -55% 0px' }
    )
    document.querySelectorAll('section[id], footer[id]').forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [])

  return (
    <>
      <m.header
      initial={{ y: -80, opacity: 0 }}
      animate={{ y: 0,   opacity: 1 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 200,
        transition: 'background 0.4s ease, border-color 0.4s ease, backdrop-filter 0.4s ease',
        ...(scrolled ? {
          background:     'var(--nav-bg)',
          backdropFilter: 'var(--blur-xl)',
          WebkitBackdropFilter: 'var(--blur-xl)',
          borderBottom:   '1px solid var(--border)',
        } : {
          background:     'transparent',
          backdropFilter: 'none',
          borderBottom:   '1px solid transparent',
        }),
      }}
    >
      <div
        className="section-container"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          height: 64,
        }}
      >
        {/* ── Logo ─────────────────────────────────── */}
        <Link
          to="/"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            minHeight: 44, /* 字只有 24px 高;導覽列本身 64px,撐到 44 不影響版面 */
            textDecoration: 'none',
            color: 'var(--text-primary)',
          }}
        >
          <Terminal size={16} color="var(--text-tertiary)" strokeWidth={2} />
          <span
            style={{
              fontFamily: 'var(--font-mono)',
              fontWeight: 500,
              fontSize: '1rem',
              letterSpacing: '-0.01em',
            }}
          >
            core_pulse
            <span
              aria-hidden="true"
              style={{
                display: 'inline-block',
                width: '0.5em',
                marginLeft: 2,
                animation: 'cursor-blink 1.1s steps(2) infinite',
              }}
            >
              _
            </span>
          </span>
        </Link>

        {/* ── Desktop Nav ───────────────────────────── */}
        <nav
          aria-label="主導覽"
          className="hidden md:flex"
          style={{
            alignItems: 'center',
            gap: 'clamp(14px, 2.2vw, 28px)',
          }}
        >
          {navLinks.map(({ href, label, external, route }) => {
            const isActive = !external && !route && activeHash === href
            const linkStyle: React.CSSProperties = {
              position: 'relative',
              padding: '4px 0',
              fontSize: '0.8125rem',
              fontFamily: 'var(--font-mono)',
              fontWeight: 500,
              letterSpacing: '-0.01em',
              whiteSpace: 'nowrap',
              color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
              textDecoration: 'none',
              borderBottom: isActive ? '1px solid var(--text-primary)' : '1px solid transparent',
              transition: 'color 0.2s ease, border-color 0.2s ease',
            }
            const hoverHandlers = {
              onMouseEnter: (e: React.MouseEvent<HTMLAnchorElement>) => {
                if (!isActive) e.currentTarget.style.color = 'var(--text-primary)'
              },
              onMouseLeave: (e: React.MouseEvent<HTMLAnchorElement>) => {
                if (!isActive) e.currentTarget.style.color = 'var(--text-secondary)'
              },
            }
            return route ? (
              <Link key={label} to={href} className="nav-link" style={linkStyle} {...hoverHandlers}>
                {label.toLowerCase()}
              </Link>
            ) : (
              <a
                key={label}
                href={href}
                className="nav-link"
                {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                style={linkStyle}
                {...hoverHandlers}
              >
                {label.toLowerCase()}
              </a>
            )
          })}
        </nav>

        {/* ── GitHub CTA + 主題切換 ─────────────────── */}
        <div className="hidden md:flex" style={{ alignItems: 'center', gap: 12 }}>
          <ThemeToggle />
          {/* 平板寬度放不下八個連結加這顆按鈕;Hero 與 footer 都還有 GitHub 連結 */}
          <span className="hidden lg:block">
            <a href="https://github.com/hsjinde" target="_blank" rel="noopener noreferrer" className="btn-outline" style={{ padding: '9px 14px' }}>
              <Code2 size={14} />
              github
              <span aria-hidden="true" style={{ color: 'var(--text-tertiary)' }}>↗</span>
            </a>
          </span>
        </div>

        {/* ── Mobile：主題切換 + 漢堡 ───────────────── */}
        <div className="flex md:hidden" style={{ alignItems: 'center', gap: 8 }}>
          <ThemeToggle />
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-label={mobileOpen ? '關閉導覽選單' : '開啟導覽選單'}
            aria-expanded={mobileOpen}
            aria-controls={MOBILE_DRAWER_ID}
            style={{
              display: 'inline-flex',
              background: 'transparent',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-xs)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
              width: 44,
              height: 44,
              padding: 0,
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'border-color 0.2s ease',
            }}
          >
            {mobileOpen ? <X size={18} /> : <AlignRight size={18} />}
          </button>
        </div>
      </div>
      </m.header>

      {/* ── Mobile Drawer + Backdrop ──────────────────
          刻意放在 <m.header> 之外：header 捲動時帶 backdrop-filter，
          會為內層 position: fixed 建立新 containing block，導致遮罩被裁在 64px 導覽列內。 */}
      <AnimatePresence>
        {mobileOpen && (
          <m.div
            key="mobile-drawer-backdrop"
            aria-hidden="true"
            className="md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeMobileAndFocusMenu}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 190,
              background: 'rgba(0, 0, 0, 0.45)',
            }}
          />
        )}
        {mobileOpen && (
          <m.nav
            key="mobile-drawer-nav"
            id={MOBILE_DRAWER_ID}
            aria-label="行動導覽"
            className="md:hidden"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{    opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{
              position: 'fixed',
              top: 72,
              left: 16,
              right: 16,
              zIndex: 195,
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border)',
              overflow: 'hidden',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <div style={{ padding: '8px 8px' }}>
              {navLinks.map(({ href, label, external, route }) => {
                const itemStyle: React.CSSProperties = {
                  display: 'block',
                  padding: '13px 20px',
                  fontSize: '0.9375rem',
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 500,
                  color: 'var(--text-secondary)',
                  textDecoration: 'none',
                  borderRadius: 'var(--radius-xs)',
                  transition: 'all 0.15s ease',
                }
                const itemHover = {
                  onMouseEnter: (e: React.MouseEvent<HTMLAnchorElement>) => {
                    e.currentTarget.style.background = 'var(--glass-2)'
                    e.currentTarget.style.color = 'var(--text-primary)'
                  },
                  onMouseLeave: (e: React.MouseEvent<HTMLAnchorElement>) => {
                    e.currentTarget.style.background = 'transparent'
                    e.currentTarget.style.color = 'var(--text-secondary)'
                  },
                }
                return route ? (
                  <Link
                    key={label}
                    to={href}
                    onClick={() => setMobileOpen(false)}
                    style={itemStyle}
                    {...itemHover}
                  >
                    {label.toLowerCase()}
                  </Link>
                ) : (
                  <a
                    key={label}
                    href={href}
                    {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                    onClick={() => setMobileOpen(false)}
                    style={itemStyle}
                    {...itemHover}
                  >
                    {label.toLowerCase()}
                  </a>
                )
              })}
            </div>
          </m.nav>
        )}
      </AnimatePresence>
    </>
  )
}
