import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import Lenis from 'lenis'
import { registerLenis } from '@/lib/lenisController'
import Navbar from '@/components/Navbar/Navbar'
import Hero from '@/components/Hero/Hero'
import About from '@/components/About/About'
import Research from '@/components/Research/Research'
import BentoGrid from '@/components/Bento/BentoGrid'
import WorkTimeline from '@/components/WorkTimeline/WorkTimeline'
import Projects from '@/components/Projects/Projects'
import WorkLog from '@/components/WorkLog/WorkLog'
import Footer from '@/components/Footer/Footer'
import SignalField from '@/components/Hero/SignalField'

export default function Home() {
  const { hash } = useLocation()
  const lenisRef = useRef<Lenis | null>(null)

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 2,
    })

    lenisRef.current = lenis
    registerLenis(lenis)

    /* rAF handle 要留著 —— 原本 cleanup 只呼叫 lenis.destroy(),遞迴的 raf 沒被取消,
       於是每次離開首頁都遺留一個永遠跑下去的迴圈(還在對已銷毀的實例呼叫 .raf())。
       首頁 → 文章 → 首頁 來回幾次就疊了好幾層,主執行緒被白吃。 */
    let handle = 0
    function raf(time: number) {
      lenis.raf(time)
      handle = requestAnimationFrame(raf)
    }

    handle = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(handle)
      registerLenis(null)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [])

  /* 一定要排在建立 Lenis 的 effect 之後:effect 依宣告順序執行,這裡才拿得到實例 */
  useEffect(() => {
    if (!hash) return
    const lenis = lenisRef.current
    const target = document.getElementById(hash.slice(1))
    if (!target || typeof lenis?.scrollTo !== 'function') return

    const handle = requestAnimationFrame(() => lenis.scrollTo(target, { immediate: true }))
    return () => cancelAnimationFrame(handle)
  }, [hash])

  return (
    <>
      {/* 鍵盤使用者跳過 Navbar 的七個 tab stop。不靠 #hash 原生跳轉——Home 的捲動歸
          Lenis 管;main 本來就在頁首,要的是「焦點」越過導覽列,不是捲動。 */}
      <a
        href="#main-content"
        className="skip-link"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('main-content')?.focus({ preventScroll: true })
        }}
      >
        跳到主要內容
      </a>
      {/* 全頁唯一的訊號流場背景 —— 原本 Hero / About / BentoGrid / WorkTimeline /
          Projects / Footer 各掛一個 SignalField,6 張全寬 canvas 各自 resize、
          各自 IntersectionObserver,捲動交界處常常兩三張同時在畫。
          改成一張視口大小的 fixed 層:固定成本就是一個視口的像素。
          放在 tree order 最前面、z-index 0:後面那幾個區塊已不再鋪不透明底色
          (body 本來就是同一個 --bg-primary),所以它從區塊底下透出來;
          WorkLog 的 --bg-secondary 底照樣蓋住它,維持原本「看板區沒有流場」。 */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          /* 100lvh 而不是 inset:0 —— 手機網址列收合時視口高度會變,
             跟著變就會觸發 SignalField 重新排線陣、整片跳一下 */
          top: 0,
          left: 0,
          right: 0,
          height: '100lvh',
          zIndex: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
        }}
      >
        <SignalField />
      </div>
      <Navbar />
      <div className="site-frame">
        <main id="main-content" tabIndex={-1} className="skip-target">
          <Hero />
          <About />
          <Research />
          <Projects />
          <BentoGrid />
          <WorkTimeline />
          <WorkLog />
        </main>
        <Footer />
      </div>
    </>
  )
}
