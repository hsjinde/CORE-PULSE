import { useEffect, useState } from 'react'
import { ArrowUp } from 'lucide-react'
import {
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  useMotionValueEvent,
  useReducedMotion,
  type MotionValue,
} from 'framer-motion'
import { subscribeLenisProgress, scrollToTop } from '@/lib/lenisController'

/* 右下角遙測讀數 —— 抽成獨立子元件，讓每 1% 的 state 更新只重繪這顆按鈕，
   不牽動掛在 App 根層的 ScrollProgress（進度線與前緣節點全程由 MotionValue 驅動）。
   首頁在 375px 下有 12 個螢幕高,原本沒有任何返回頂端的捷徑;
   這顆讀數本來就錨在拇指可及的右下角、也本來就隨捲動淡入,
   與其另外疊一顆 back-to-top,不如讓這個既有的儀表真的可按——
   讀數是誠實的,操作也是。捲到頂時它淡出,同時退出 tab 序列
   與無障礙樹,不會留下看不見卻聚焦得到的按鈕。 */
function ScrollReadout({
  scaleX,
  reduced,
}: {
  scaleX: MotionValue<number>
  reduced: boolean
}) {
  const [pct, setPct] = useState(0)
  const [active, setActive] = useState(false)

  useMotionValueEvent(scaleX, 'change', (v) => {
    const next = Math.round(Math.min(1, Math.max(0, v)) * 100)
    setPct((prev) => (prev === next ? prev : next))
    setActive(v > 0.015)
  })

  return (
    <motion.button
      type="button"
      aria-hidden={!active}
      tabIndex={active ? 0 : -1}
      aria-label={`回到頁首(目前已讀 ${pct}%)`}
      onClick={() => scrollToTop(reduced)}
      className="scroll-readout"
      initial={false}
      animate={{ opacity: active ? 1 : 0, y: active ? 0 : 6 }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      style={{ pointerEvents: active ? 'auto' : 'none' }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 5,
          height: 5,
          borderRadius: '50%',
          background: 'var(--accent-signature)',
          boxShadow: '0 0 6px var(--accent-signature-glow)',
        }}
      />
      <span style={{ color: 'var(--text-secondary)', fontVariantNumeric: 'tabular-nums' }}>
        {String(pct).padStart(2, '0')}%
      </span>
      <span>read</span>
      <ArrowUp size={11} aria-hidden="true" strokeWidth={2.4} />
    </motion.button>
  )
}

/* 招牌捲動特效 —— 頂部細捲動進度條 + 前緣游標節點 + 右下角遙測讀數。
   2px 白色訊號線像儀表游標隨閱讀進度推進;線頭有一顆發光節點,
   角落顯示 mono 百分比(scroll 後淡入),整體是「儀器導覽」的語彙。
   進度來源:
   - Home 有 Lenis 攔截原生捲動,改訂閱 Lenis 的 progress(0–1);
   - Telemetry / Ask 等無 Lenis 的路由,退回原生 scroll 計算。
   輸入驅動,非自主動畫;reduced-motion 下移除 spring 阻尼但仍精準對應。 */
export default function ScrollProgress() {
  const reduced = !!useReducedMotion()
  const progress = useMotionValue(0)
  const scaleX = useSpring(
    progress,
    reduced
      ? { stiffness: 1000, damping: 100, mass: 0.1 }
      : { stiffness: 140, damping: 30, mass: 0.35 },
  )

  // 前緣節點改用 transform 驅動，避免每幀動畫 left 觸發 layout
  const nodeTransform = useTransform(
    scaleX,
    (v) => `translate3d(calc(${Math.min(1, Math.max(0, v)) * 100}vw - 50%), -50%, 0)`,
  )

  useEffect(() => {
    const unsub = subscribeLenisProgress((p) => progress.set(p))

    // 無 Lenis 路由的退路:直接讀原生捲動位置
    const onScroll = () => {
      const el = document.scrollingElement || document.documentElement
      const max = el.scrollHeight - el.clientHeight
      progress.set(max > 0 ? Math.min(1, Math.max(0, el.scrollTop / max)) : 0)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()

    return () => {
      unsub()
      window.removeEventListener('scroll', onScroll)
    }
    // progress 為穩定的 motion value,無需列入依賴
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <>
      {/* 進度線 */}
      <motion.div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 2,
          transformOrigin: '0 50%',
          scaleX,
          background: 'var(--accent-signature)',
          boxShadow: '0 0 8px var(--accent-signature-glow)',
          zIndex: 300,
          pointerEvents: 'none',
          willChange: 'transform',
        }}
      />

      {/* 前緣游標節點 */}
      <motion.div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 1,
          left: 0,
          width: 7,
          height: 7,
          transform: nodeTransform,
          borderRadius: '50%',
          background: 'var(--accent-signature)',
          boxShadow: '0 0 10px 1px var(--accent-signature-glow)',
          zIndex: 301,
          pointerEvents: 'none',
          willChange: 'transform',
        }}
      />

      <ScrollReadout scaleX={scaleX} reduced={reduced} />
    </>
  )
}
