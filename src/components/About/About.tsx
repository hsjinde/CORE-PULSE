import { useRef } from 'react'
import { m, useInView, type Variants } from 'framer-motion'
import portraitImg from '../../assets/portrait.webp'

/* 捲動進場編排 —— 子元素依序淡入(cascade),而非整塊一次出現 */
const group: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.1, delayChildren: 0.05 } },
}
const item: Variants = {
  hidden: { opacity: 0, y: 22 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } },
}

export default function About() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })

  return (
    <section
      id="about"
      className="section-padding"
      style={{ position: 'relative', overflow: 'visible' }}
    >
      <div className="section-container" style={{ position: 'relative', zIndex: 10 }}>
        <m.div
          ref={ref}
          variants={group}
          initial="hidden"
          animate={inView ? 'show' : 'hidden'}
          className="about-grid"
        >
          <div>
            <m.p variants={item} className="path-label" style={{ marginBottom: 20 }}>about</m.p>
            {/* 這句就是本段的標題——用 h2 讓 heading 導覽列得到 about,與其他 section 一致 */}
            <m.h2
              variants={item}
              style={{
                fontSize: 'clamp(1.5rem, 2.8vw, 2.125rem)',
                fontWeight: 500,
                lineHeight: 1.38,
                letterSpacing: '-0.02em',
                color: 'var(--text-primary)',
                marginBottom: 24,
                fontFamily: 'var(--font-heading)',
              }}
            >
              我是 Ethan，碩士做自然語言處理，現在用 Python 做 LLM 應用。
            </m.h2>
            <m.p variants={item} className="text-body" style={{ maxWidth: 560 }}>
              研究所在中興大學資管所，研究怎麼把一般問句轉成知識圖譜的查詢語法。現在也在學 Go。我有資安背景，資料送進 LLM 前會先想好哪些要遮蔽。
            </m.p>
          </div>

          <m.div variants={item} className="about-portrait">
            {/* 灰階 + contrast 已烘進 WebP(原本是 CSS filter,每次合成都要重算);
                width/height 是原圖像素,只用來給瀏覽器長寬比、避免 CLS,
                實際尺寸仍由 .about-portrait-img 的 100% 決定。 */}
            <div className="about-portrait-frame">
              <img
                src={portraitImg}
                alt="Ethan"
                width={689}
                height={689}
                loading="lazy"
                decoding="async"
                className="about-portrait-img"
              />
            </div>
            <div className="about-portrait-meta">
              <span>ethan.lin // tpe</span>
            </div>
          </m.div>
        </m.div>
      </div>
    </section>
  )
}
