import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { m, useInView } from 'framer-motion'
import {
  Server, Shield, Cpu, Database, Code2, Bot,
} from 'lucide-react'
import TerminalCard from './TerminalCard'
import { NOTES_URL } from '@/lib/notes'

/* ─── Types ──────────────────────────────────────────────────── */
interface BentoCardProps {
  children: React.ReactNode
  className?: string
  style?: React.CSSProperties
  delay?: number
}

/* ─── Bento Card Wrapper ─────────────────────────────────────── */
function BentoCard({ children, className = '', style, delay = 0 }: BentoCardProps) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-50px' })

  return (
    /* 卡片捲動進場只淡入、不位移 —— 卡片一次好幾張,每張都上浮會變成整片在飄;
       位移只留給 Hero 與區塊標題這類單一元素。e2e 的 reduced-motion 對照組
       因此量 About 的 path-label,不量卡片(見 e2e/a11y-contract.spec.ts)。 */
    <m.div
      ref={ref}
      initial={{ opacity: 0 }}
      animate={inView ? { opacity: 1 } : {}}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={`glass-card ${className}`}
      style={{
        padding: '24px',
        position: 'relative',
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
    </m.div>
  )
}

/* ─── Self-hosted services（實際在跑的服務清單）───────────────── */
/* 原本五個服務各配一色＋光暈,顏色不代表任何事。現在每列只有一顆綠點,
   意思是 DESIGN.md 的「狀態正常」——這五個服務都在跑。 */
const SERVICES: {
  name: string
  desc: string
  href?: string
}[] = [
  { name: 'mail',      desc: 'Postfix · Dovecot · DKIM，日常實際在用的信箱',      href: 'https://postfix-manager.19980803.xyz/login/' },
  { name: 'llm-proxy', desc: 'CLIProxyAPI 統一管理各家模型 API，/ask 的大腦' },
  { name: 'notes',     desc: 'Obsidian 筆記庫上網，兼 AI 知識庫',                 href: NOTES_URL },
  { name: 'osaka',     desc: '旅遊儀表板，收藏用 D1 跨裝置同步',                  href: 'https://osaka.19980803.xyz/' },
  { name: 'www',       desc: '本站：React 19 + Pages Functions + D1' },
]

/* 卡片標頭圖示一律跟著文字角色走,不各自上色 */
const CARD_ICON: React.CSSProperties = { color: 'var(--text-tertiary)' }

/* ─── 開源 Claude Code Skills ────────────────────────────────── */
const AGENT_SKILLS: { name: string; desc: string; href: string }[] = [
  { name: 'note-maintain',         desc: 'Obsidian 筆記庫例行維護，一個指令跑完', href: 'https://github.com/hsjinde/note-maintain' },
  { name: 'ui-fix-verify',         desc: 'UI 修改先量測、後截圖，驗證過才准回報完成', href: 'https://github.com/hsjinde/ui-fix-verify' },
  { name: 'cloudflare-use',        desc: '繞開 wrangler，直打 REST API 操作 D1 / R2', href: 'https://github.com/hsjinde/cloudflare-use-skill' },
  { name: 'server-security-audit', desc: 'Docker 伺服器可重複執行的唯讀安全巡檢', href: 'https://github.com/hsjinde/server-security-audit-skills' },
]

/* ─── 技能分組 ───────────────────────────────────────────────── */
/* 還在學的一律在名稱後面寫「學習中」,不要只靠順序或顏色暗示程度 */
const SKILL_GROUPS: {
  id: string
  title: string
  icon: typeof Cpu
  col: string
  desc: string
  items: string[]
}[] = [
  {
    id: 'nlp-llm',
    title: 'NLP 與 LLM',
    icon: Cpu,
    col: 'bento-col-8',
    desc: '論文的模型用 TensorFlow／Keras 訓練，輸入是 GloVe 和 BERT 詞嵌入。現在的 LLM 應用包括 watchdesk 的異常摘要和 my-note-web 的筆記問答，問答目前用關鍵字檢索。',
    items: ['Python', 'RAG', 'embedding', 'prompt 設計', 'LLM API 整合', 'TensorFlow / Keras', '向量檢索（學習中）'],
  },
  {
    id: 'backend-data',
    title: '後端與資料',
    icon: Database,
    col: 'bento-col-6',
    desc: 'Python 是主力語言。Go 正在學，目前在練基礎語法。',
    items: ['Python', 'Go（學習中）', 'C（基礎）', 'SQL', 'SQLite', 'Docker', 'Linux（WSL2）'],
  },
  {
    id: 'frontend',
    title: '前端',
    icon: Code2,
    col: 'bento-col-3',
    desc: '自己的作品需要介面時使用。',
    items: ['React'],
  },
  {
    id: 'security',
    title: '其他',
    icon: Shield,
    col: 'bento-col-3',
    desc: '送進 LLM 前遮蔽敏感資料，過濾角色切換標記。',
    items: ['AI 安全', '資安基礎'],
  },
]

function SkillCard({ group, delay }: { group: (typeof SKILL_GROUPS)[number]; delay: number }) {
  const Icon = group.icon
  return (
    <BentoCard delay={delay} className="h-full">
      <div className="bento-card-head">
        <div className="flex items-center gap-2">
          <Icon size={16} style={CARD_ICON} />
          <span className="path-label">{group.id}</span>
        </div>
      </div>
      <h3 className="text-title" style={{ color: 'var(--text-primary)', marginBottom: 8 }}>{group.title}</h3>
      <p className="text-body" style={{ fontSize: '0.8125rem', marginBottom: 16 }}>{group.desc}</p>
      {/* 技術名稱不是類別,不上色(見 .skill-badge 的註解) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {group.items.map((label) => (
          <span key={label} className="skill-badge skill-badge--lg">{label}</span>
        ))}
      </div>
    </BentoCard>
  )
}

/* ─── Main Component ─────────────────────────────────────────── */
export default function BentoGrid() {
  const titleRef = useRef<HTMLDivElement>(null)
  const titleInView = useInView(titleRef, { once: true, margin: '-80px' })

  return (
    <section
      id="skills"
      className="section-padding"
      style={{
        position: 'relative',
        overflow: 'visible',
      }}
    >
      {/* Section top separator — draws open from centre on scroll-in */}
      <m.div
        aria-hidden="true"
        initial={{ scaleX: 0, opacity: 0 }}
        whileInView={{ scaleX: 1, opacity: 1 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        style={{
          position: 'absolute',
          top: 0,
          left: '50%',
          x: '-50%',
          transformOrigin: 'center',
          width: 'min(800px, 80%)',
          height: 1,
          background: 'linear-gradient(90deg, transparent, var(--sweep-soft), transparent)',
          pointerEvents: 'none',
        }}
      />

      <div className="section-container" style={{ position: 'relative', zIndex: 10 }}>
        {/* Section Header */}
        <m.div
          ref={titleRef}
          initial={{ opacity: 0, y: 28 }}
          animate={titleInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          style={{ marginBottom: 64 }}
        >
          <p className="path-label" style={{ marginBottom: 16 }}>skills</p>
          <h2 className="text-headline">Skills</h2>
          <m.span
            className="headline-accent align-left"
            initial={{ scaleX: 0 }}
            animate={titleInView ? { scaleX: 1 } : {}}
            transition={{ duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          />
        </m.div>

        {/* Bento Grid */}
        <div className="bento-grid">
          {/* ── Card 1: Interactive Terminal (4 cols) ── */}
          <div className="bento-col-4">
            <BentoCard delay={0.05} className="h-full">
              <TerminalCard />
            </BentoCard>
          </div>

          {/* ── 技能分組 ── */}
          {SKILL_GROUPS.map((group, i) => (
            <div key={group.id} className={group.col}>
              <SkillCard group={group} delay={0.1 + i * 0.05} />
            </div>
          ))}

          {/* ── AI 工具 ── */}
          <div className="bento-col-6">
            <BentoCard delay={0.3} className="h-full">
              <div className="bento-card-head">
                <div className="flex items-center gap-2">
                  <Bot size={16} style={CARD_ICON} />
                  <span className="path-label">agent tools</span>
                </div>
                <span className="text-label">{AGENT_SKILLS.length} modules</span>
              </div>
              <h3 className="text-title" style={{ color: 'var(--text-primary)', marginBottom: 8, fontFamily: 'var(--font-heading)' }}>
                開源 Claude Code Skills × 4
              </h3>
              <p className="text-body" style={{ fontSize: '0.8125rem', marginBottom: 16 }}>
                平常用 Claude Code 開發，會把工作分給多個 agent，也用 MCP 連接器接 GitHub、Cloudflare 等服務。重複的流程整理成四個開源 skill。
              </p>
              <div className="bento-rows">
                {AGENT_SKILLS.map(({ name, desc, href }) => (
                  <a key={name} href={href} target="_blank" rel="noopener noreferrer" className="bento-row">
                    <span className="bento-row-name" style={{ color: 'var(--text-primary)' }}>
                      {name} ↗
                    </span>
                    <span className="bento-row-desc">{desc}</span>
                  </a>
                ))}
              </div>
              <a
                href="https://www.skills.sh/hsjinde"
                target="_blank" rel="noopener noreferrer"
                className="bento-text-link"
              >
                skills.sh/hsjinde ↗
              </a>
            </BentoCard>
          </div>

          {/* ── 自架服務 ── */}
          <div className="bento-col-6">
            <BentoCard delay={0.1} className="h-full">
              <div className="bento-card-head">
                <div className="flex items-center gap-2">
                  <Server size={16} style={CARD_ICON} />
                  <span className="path-label">self-hosted</span>
                </div>
                <span className="text-label">{SERVICES.length} services</span>
              </div>
              <h3 className="text-title" style={{ color: 'var(--text-primary)', marginBottom: 8, fontFamily: 'var(--font-heading)' }}>
                一台 VPS＋Cloudflare 邊緣
              </h3>
              <p className="text-body" style={{ fontSize: '0.8125rem', marginBottom: 16, maxWidth: 560 }}>
                八個容器常駐在 VPS 上，前面用 Cloudflare 接邊緣。收信、查筆記、跟 /ask 對話，平常走的都是這幾條。
              </p>
              {/* 整列就是點擊目標(.bento-row):名稱＋說明一起可點,手機上說明換行後
                  整列天生超過 44px,不必替 18px 的名稱硬加 padding。沒有連結的列用 div,
                  排版相同。 */}
              <div className="bento-rows">
                {SERVICES.map(({ name, desc, href }) => {
                  const body = (
                    <>
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: '50%',
                          background: 'var(--accent-green)',
                          flexShrink: 0,
                          alignSelf: 'center',
                        }}
                      />
                      <span className="bento-row-name" style={{ color: 'var(--text-primary)' }}>
                        {href ? `${name} ↗` : name}
                      </span>
                      <span className="bento-row-desc">{desc}</span>
                    </>
                  )
                  return href ? (
                    <a key={name} href={href} target="_blank" rel="noopener noreferrer" className="bento-row">
                      {body}
                    </a>
                  ) : (
                    <div key={name} className="bento-row">{body}</div>
                  )
                })}
              </div>
              <Link to="/telemetry" className="btn-outline bento-scope-link">
                telemetry scope →
              </Link>
            </BentoCard>
          </div>
        </div>
      </div>
    </section>
  )
}
