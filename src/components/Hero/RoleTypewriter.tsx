import { useEffect, useState } from 'react'

interface RoleTypewriterProps {
  roles: readonly string[]
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

function readReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches
}

/**
 * 獨立的職稱打字機元件：
 * - 將逐字 state 隔離在此元件內，避免每 35–75ms 觸發整個 Hero 重繪。
 * - 每個階段（打字、停頓、刪除）各自回傳 cleanup，不會遺留未清理的 setTimeout。
 * - `prefers-reduced-motion: reduce` 時直接顯示靜態首個職稱，不啟動計時器。
 * - 動畫層標記 aria-hidden，完整職稱由 sr-only 靜態提供，避免螢幕閱讀器反覆朗讀殘缺字元。
 */
export default function RoleTypewriter({ roles }: RoleTypewriterProps) {
  const [reduced, setReduced] = useState(readReducedMotion)
  const [roleIndex, setRoleIndex] = useState(0)
  const [displayText, setDisplayText] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia(REDUCED_MOTION_QUERY)
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    if (reduced || roles.length === 0) return

    const current = roles[roleIndex % roles.length]

    if (!isDeleting && displayText === current) {
      const pauseTimer = setTimeout(() => setIsDeleting(true), 2200)
      return () => clearTimeout(pauseTimer)
    }

    const stepTimer = setTimeout(() => {
      if (!isDeleting) {
        setDisplayText(current.slice(0, displayText.length + 1))
      } else if (displayText.length > 1) {
        setDisplayText(current.slice(0, displayText.length - 1))
      } else {
        setDisplayText('')
        setIsDeleting(false)
        setRoleIndex((i) => (i + 1) % roles.length)
      }
    }, isDeleting ? 35 : 75)

    return () => clearTimeout(stepTimer)
  }, [displayText, isDeleting, roleIndex, reduced, roles])

  const visibleText = reduced ? (roles[0] ?? '') : displayText

  return (
    <>
      <span aria-hidden="true">
        <span
          className="hidden md:inline"
          style={{ color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)', fontSize: '0.9em' }}
        >
          {'// '}
        </span>
        <span style={{ color: 'var(--text-secondary)' }}>{visibleText}</span>
        {!reduced && (
          <span
            style={{
              display: 'inline-block',
              width: 2,
              height: '1.1em',
              background: 'var(--accent-signature)',
              marginLeft: 2,
              verticalAlign: 'middle',
              borderRadius: 1,
              animation: 'glow-pulse 0.8s ease-in-out infinite alternate',
            }}
          />
        )}
      </span>
      <span className="sr-only">{roles.join(' / ')}</span>
    </>
  )
}
