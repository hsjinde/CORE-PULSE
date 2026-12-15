import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { m, useInView } from 'framer-motion'
import {
  Server, Shield, Cpu, Activity, Globe, Code2,
  GitBranch, Bot, Flag,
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
  { name: 'www',       desc: '本站：React 19 + Pages Functions + D1 / R2' },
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

/* ─── Core Stack ─────────────────────────────────────────────── */
const STACK = [
  'Python', 'TypeScript', 'C / Java', 'React 19', 'Django · SQLite', 'Docker',
  'GitHub Actions', 'GitLab CI', 'Cloudflare', 'PyTorch · TensorFlow', 'LLM · RAG',
]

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
          <h2 className="text-headline">Skills &amp; Infrastructure</h2>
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

          {/* ── Card 2: Self-Hosted Infrastructure — 主角 (8 cols) ── */}
          <div className="bento-col-8">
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
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {['Pages', 'Functions', 'D1', 'R2', 'Tunnel', 'Zero Trust'].map((cf) => (
                  <span
                    key={cf}
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.6875rem',
                      color: 'var(--text-tertiary)',
                      border: '1px solid var(--chip-border)',
                      borderRadius: 'var(--radius-xs)',
                      padding: '4px 8px',
                    }}
                  >
                    CF {cf}
                  </span>
                ))}
              </div>
            </BentoCard>
          </div>

          {/* ── Card 3: Research — IEEE Access (5 cols) ── */}
          <div className="bento-col-5">
            <BentoCard delay={0.15} className="h-full" style={{ minHeight: 210 }}>
              <div className="bento-card-head">
                <div className="flex items-center gap-2">
                  <Cpu size={16} style={CARD_ICON} />
                  <span className="path-label">research</span>
                </div>
                <span className="text-label">IEEE Access · 2023</span>
              </div>
              <h3 className="text-title" style={{ color: 'var(--text-primary)', marginBottom: 8, fontFamily: 'var(--font-heading)' }}>
                IEEE Access 2023 · RNN × SPARQL
              </h3>
              <p className="text-body" style={{ fontSize: '0.8125rem', marginBottom: 16 }}>
                碩論解的問題：不會寫 SPARQL 的人也能查知識圖譜。把查詢生成轉化為多標籤分類，再以 Ensemble BR 學習 RDF triple 間的關聯，複雜問句也能精準生成查詢。
              </p>
              {/* 四個 benchmark 原本四種顏色,像彩虹卻不代表什麼。改成一個重點:
                  LC-QuAD 是複雜問句占 72% 的那組、提升最多,用主文字色;其餘退一階。 */}
              <div className="bento-metrics-row" style={{ marginBottom: 16 }}>
                {[
                  { metric: 'QALD-7',  value: '+4.34%', lead: false },
                  { metric: 'QALD-8',  value: '+3.03%', lead: false },
                  { metric: 'QALD-9',  value: '+4.87%', lead: false },
                  { metric: 'LC-QuAD', value: '+12%',   lead: true  },
                ].map(({ metric, value, lead }) => (
                  <div key={metric}>
                    <p className="text-label" style={{ marginBottom: 4 }}>{metric}</p>
                    <p
                      style={{
                        color: lead ? 'var(--text-primary)' : 'var(--text-secondary)',
                        fontFamily: 'var(--font-mono)',
                        fontSize: '1.25rem',
                        fontWeight: lead ? 600 : 500,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {value}
                    </p>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-4">
                <a
                  href="https://ieeexplore.ieee.org/document/10230082"
                  target="_blank" rel="noopener noreferrer"
                  className="btn-ghost"
                  style={{
                    padding: '8px 16px',
                    fontSize: '0.8125rem',
                    cursor: 'pointer',
                    textDecoration: 'none',
                  }}
                >
                  Read Paper ↗
                </a>
                <a
                  href="https://github.com/hsjinde/Traing-phase-Enhancing-SPARQL-Query-Performance-With-Recurrent-Neural-Networks"
                  target="_blank" rel="noopener noreferrer"
                  className="bento-text-link"
                >
                  Train ↗
                </a>
                <a
                  href="https://github.com/hsjinde/Query-phase-Enhancing-SPARQL-Query-Performance-With-Recurrent-Neural-Networks"
                  target="_blank" rel="noopener noreferrer"
                  className="bento-text-link"
                >
                  Query ↗
                </a>
              </div>
            </BentoCard>
          </div>

          {/* ── Card 4: Security（量化但隱諱）(4 cols) ── */}
          <div className="bento-col-4">
            <BentoCard delay={0.2} className="h-full relative overflow-hidden">
              {/* Static CRT scanline texture only — a flat terminal identity with no animated
                  shader shimmering behind the readout, so the security list stays crisp. */}
              <div
                className="scanlines absolute inset-0 z-0 pointer-events-none"
                style={{ opacity: 'calc(0.06 * var(--texture-strength))' }}
              />

              <div className="relative z-10 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center gap-2" style={{ marginBottom: 20 }}>
                    <Shield size={16} style={CARD_ICON} />
                    <h3 className="path-label">security</h3>
                  </div>
                  {/* 原本四列各配一色的圖示框＋彩色小標(CVE 還用了錯誤紅),這裡沒有任何
                      一列是狀態,所以全回灰階:圖示 tertiary、數值是安靜的 mono 文字。 */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {[
                      { icon: Shield,   label: 'CVE 復現研究',  status: '6+'   },
                      { icon: Activity, label: '防毒引擎開發',  status: '本業' },
                      { icon: Flag,     label: 'CTF 參賽',      status: '2025' },
                      { icon: Globe,    label: 'Zero Trust 防護', status: '全站' },
                    ].map(({ icon: Icon, label, status }) => (
                      <div key={label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 'var(--radius-xs)',
                              border: '1px solid var(--border)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <Icon size={14} style={CARD_ICON} />
                          </div>
                          <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>{label}</span>
                        </div>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-primary)',
                            fontWeight: 500,
                            fontFamily: 'var(--font-mono)',
                            fontVariantNumeric: 'tabular-nums',
                          }}
                        >
                          {status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ marginTop: 20, display: 'flex', justifyContent: 'flex-end' }}>
                  <Link
                    to="/telemetry"
                    className="btn-outline bento-scope-link"
                  >
                    telemetry scope →
                  </Link>
                </div>
              </div>
            </BentoCard>
          </div>

          {/* ── Card 5: CI/CD — 真實 pipeline (3 cols) ── */}
          <div className="bento-col-3">
            <BentoCard delay={0.25} className="h-full">
              <div className="bento-card-head" style={{ marginBottom: 20 }}>
                <div className="flex items-center gap-2">
                  <GitBranch size={16} style={CARD_ICON} />
                  <h3 className="path-label">ci-cd</h3>
                </div>
                <span className="text-label">auto</span>
              </div>
              {/* ✓ 是「通過」,綠色有意義所以留著;拿掉的是圓形色塊(50% 圓角已退役)。
                  manual steps 的 0 是數量不是狀態,用主文字色。 */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[
                  { step: 'git push',          mark: '✓', pass: true  },
                  { step: 'type-check',        mark: '✓', pass: true  },
                  { step: 'build',             mark: '✓', pass: true  },
                  { step: 'deploy · CF Pages', mark: '✓', pass: true  },
                  { step: 'manual steps',      mark: '0', pass: false },
                ].map(({ step, mark, pass }) => (
                  <div key={step} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>{step}</span>
                    <span
                      style={{
                        fontSize: '0.8125rem',
                        fontWeight: 500,
                        color: pass ? 'var(--accent-green)' : 'var(--text-primary)',
                        flexShrink: 0,
                        fontFamily: 'var(--font-mono)',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {mark}
                    </span>
                  </div>
                ))}
              </div>
            </BentoCard>
          </div>

          {/* ── Card 6: 開源 Claude Code Skills (6 cols) ── */}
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
                寫給 AI agent 用的工具，四個都開源、上架 skills.sh。當初都是自己工作流程上卡住才動手寫的，現在每天都還在跑。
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

          {/* ── Card 7: Core Stack (6 cols) ── */}
          <div className="bento-col-6">
            <BentoCard delay={0.35} className="h-full">
              <div className="bento-card-head" style={{ marginBottom: 20 }}>
                <div className="flex items-center gap-2">
                  <Code2 size={16} style={CARD_ICON} />
                  <h3 className="path-label">stack</h3>
                </div>
                <span className="text-label">{STACK.length} entries</span>
              </div>
              {/* 技術名稱不是類別,不上色(見 .skill-badge 的註解) */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {STACK.map((label) => (
                  <span key={label} className="skill-badge skill-badge--lg">
                    {label}
                  </span>
                ))}
              </div>
            </BentoCard>
          </div>
        </div>
      </div>
    </section>
  )
}
