import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { m, useInView } from 'framer-motion'
import { ExternalLink, Code2, ArrowUpRight, Lock, FileCode2 } from 'lucide-react'

interface Project {
  id: string
  glyph: string
  indexLabel: string
  title: string
  subtitle: string
  description: string
  problem: string
  solution: string
  result: string
  tags: string[]
  accentColor: string
  slug: string
  status: string
  sourceUrl?: string
  demoUrl?: string
  demoLabel?: string
  detailPath?: string
  detailLabel?: string
  privateRepo?: boolean
}

const projects: Project[] = [
  {
    id: 'watchdesk',
    glyph: '[◉]',
    indexLabel: '01',
    title: 'watchdesk',
    subtitle: 'Python · LLM · 郵件主機巡檢',
    description: '放在自架郵件主機上的唯讀巡檢工具，每五分鐘跑一次，和上一次的結果比較。規則先判斷有沒有異常，有異常才呼叫 LLM 寫摘要。',
    problem: '郵件主機的 fail2ban 顯示正常、封鎖數字也在增加，實際上卻漏算了大部分登入失敗。只看狀態或儀表板查不出來。',
    solution: '用三種獨立的方式計算登入失敗，數字對不起來就示警。LLM 摘要裡的每一項判斷都要附依據，沒有依據或引用不存在的會刪掉，因果推論只標成假設。IP、信箱和主機名稱在送出前換成代號，再由另一支獨立的檢查確認沒有殘留的 IP、信箱和路徑。',
    result: '用當時的日誌重播，212 筆登入失敗中，有 210 筆是原本的規則看不到的，工具能抓出這個落差。CI 會在 Python 3.10 到 3.13 跑測試，再用 Docker Compose 起容器做整合測試。',
    tags: ['Python', 'SQLite', 'LLM API', 'systemd', 'Docker Compose（測試）', 'GitHub Actions'],
    accentColor: 'var(--accent-purple)',
    slug: 'watchdesk',
    status: 'open source',
    sourceUrl: 'https://github.com/hsjinde/watchdesk',
  },
  {
    id: 'my-note-web',
    glyph: '[▤]',
    indexLabel: '02',
    title: 'my-note-web',
    subtitle: '筆記網站與 AI 問答',
    description: '把 Obsidian 筆記庫變成公開網站，並且能用筆記內容回答問題。',
    problem: '筆記只有自己的電腦看得到。想公開一部分、擋住私有內容，也想直接用問的找筆記。',
    solution: '推上 GitHub 後由 webhook 增量同步到 Cloudflare KV。問答會先用關鍵字比對標題、標籤和摘要，挑出最多四篇筆記，再交給 Workers AI 只根據這些內容回答。目前沒有用 embedding 或向量檢索。問答需要登入，只有我自己使用。',
    result: '已上線，筆記更新後網站會自動同步，網頁上的修改也會寫回筆記庫。私有目錄用白名單隔開。',
    tags: ['TypeScript', 'Cloudflare Workers', 'KV', 'Workers AI', 'RAG（關鍵字檢索）'],
    accentColor: 'var(--accent-orange)',
    slug: 'my-note-web',
    status: 'live · running',
    sourceUrl: 'https://github.com/hsjinde/my-note-web',
    demoUrl: 'https://note.19980803.xyz/',
    demoLabel: 'Open Notes',
  },
  {
    id: 'toeic-flow',
    glyph: '[▦]',
    indexLabel: '03',
    title: 'TOEIC Flow',
    subtitle: '多益每日練習',
    description: '把自己整理的多益筆記做成每天十五分鐘的練習，手機和電腦的進度會同步。',
    problem: '筆記整理了很多，但沒有固定的練習流程，也不知道哪些題目該再複習。',
    solution: 'build 時把 Markdown 筆記解析成靜態題庫。作答紀錄先存在瀏覽器，再同步到 Cloudflare D1（SQLite）；複習時間用間隔重複（SRS）安排。',
    result: '69 章文法筆記，共 1035 題文法題，並有查重工具擋掉重複題目。',
    tags: ['TypeScript', 'React', 'Cloudflare D1', 'SQLite', 'SRS'],
    accentColor: 'var(--accent-blue)',
    slug: 'toeic-flow',
    status: 'in use',
    sourceUrl: 'https://github.com/hsjinde/TOEIC-Flow',
  },
  {
    id: 'discord-agent',
    glyph: '[◇]',
    indexLabel: '04',
    title: 'Discord AI 助理',
    subtitle: '自架 AI agent',
    description: '在自己的 VPS 上部署開源的 Hermes Agent，接到 Discord 使用。',
    problem: '想在 Discord 就能叫 AI 處理雜事，也想讓筆記和行程資料每天自動同步。',
    solution: '部署與設定由我處理，並自己寫每日同步腳本：沒有變更就不發通知，遇到衝突會停下來等人處理。設定檔每天備份，密鑰不進 repo。',
    result: '目前仍在使用，每天自動同步筆記庫和旅遊行程兩個 repo。',
    tags: ['Hermes Agent', 'Docker', 'Shell', 'Discord'],
    accentColor: 'var(--accent-green)',
    slug: 'discord-agent',
    status: 'self-hosted · running',
  },
  {
    id: 'keylogger-server',
    glyph: '[⌘]',
    indexLabel: '05',
    title: 'KeyLogger-Server',
    subtitle: 'Windows C++17 · Winsock2 · Multi-Threading',
    description: '以 ISO C++17 與 Winsock2 打造的 Windows 一對多 Client-Server 通訊與遠端監控研究專案。實作自訂二進位封包協定、多執行緒並行連線管理、Win32 GDI 螢幕截圖分塊傳輸與斷線自動重連；因原始倉庫設為 Private，另以專頁展示架構與關鍵程式碼。',
    problem: '需要深入理解 Windows 底層 TCP Socket 通訊、多執行緒連線狀態管理，以及大型二進位檔案（如 BMP 截圖）在自訂封包協定下的分段傳輸與重組，單靠高階框架無法觸及 Winsock2 與 Win32 API 細節。',
    solution: '基於 PNet 封裝 Winsock2 TCP Socket 與具位元組序轉換（htons / htonl）的 Packet 序列化層；Server 端分離主控選單與 AcceptConnections / HandleClient 執行緒並依 IP 歸檔日誌與 BMP 檔案；Client 端結合 std::thread、std::mutex、Win32 GDI 截圖、5000-byte Base64 分塊傳輸與 5 秒斷線重連機制。',
    result: '完成可同時管理多台 Windows 客戶端的 C++17 雙端系統，支援 7 項互動式指令（連線清單、日誌檢視、檔案下發、遠端目錄查詢與開啟、截圖回傳與伺服器關閉），驗證對 C++ 系統程式設計、Socket 網路與並發同步的實戰能力。',
    tags: ['C++17', 'Winsock2', 'Win32 API', 'Multi-threading', 'TCP Protocol'],
    accentColor: 'var(--accent-teal)',
    slug: 'keylogger-server',
    status: 'c++17 · private repo',
    detailPath: '/projects/keylogger-server',
    detailLabel: 'Inspect Code',
    privateRepo: true,
  },
]

const moreProjects = [
  { name: 'mail-server', desc: '用 Docker Compose 自架的郵件系統，附 Django 管理介面，是我每天在用的信箱', href: 'https://github.com/hsjinde/mail-server' },
  { name: 'osaka-web', desc: '大阪旅遊行程網站，內容來自 Obsidian，收藏狀態存在 D1', href: 'https://github.com/hsjinde/Osaka-web' },
  { name: 'core-pulse', desc: '這個網站，/ask 頁可以用聊天的方式問我的經歷', href: 'https://github.com/hsjinde/CORE-PULSE' },
]

function PSRBlock({ label, text }: { label: string; text: string }) {
  return (
    <div
      style={{
        padding: '16px',
        borderRadius: 'var(--radius-sm)',
        background: 'var(--quote-bg)',
        border: '1px solid var(--border)',
        marginBottom: 8,
      }}
    >
      {/* 路徑文法標籤(~/problem),取代已退役的 uppercase eyebrow。
          不再染專案色 —— 專案色只留在狀態點和 Demo 按鈕。 */}
      <p
        style={{
          fontSize: '0.75rem',
          fontWeight: 500,
          fontFamily: 'var(--font-mono)',
          color: 'var(--text-tertiary)',
          marginBottom: 8,
        }}
      >
        ~/{label}
      </p>
      <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', lineHeight: 1.65, fontFamily: 'var(--font-body)' }}>
        {text}
      </p>
    </div>
  )
}

function ProjectCard({ project, flagship, wide }: { project: Project; flagship: boolean; wide: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })
  /* 漸進揭露:result 恆顯示(成果不該要多點一下才看得到),problem/solution 點擊 ❯ 才展開。
     主打的第一張預設展開。 */
  const [psrOpen, setPsrOpen] = useState(flagship)

  return (
    /* 卡片捲動進場只淡入、不位移(理由見 BentoGrid.tsx 的 BentoCard);
       每張卡各自進入視口時觸發,不需要 index 錯開 */
    <m.div
      ref={ref}
      initial={{ opacity: 0 }}
      animate={inView ? { opacity: 1 } : {}}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className={wide ? 'project-card-wrap project-card-wrap--wide' : 'project-card-wrap'}
    >
      <div
        className="glass-card project-card-surface"
        style={{ overflow: 'hidden', position: 'relative' }}
      >
        {/* Terminal command header — Stitch 編號幾何儀器條 + 語意狀態點 */}
        <div className="project-term-header">
          <span className="project-term-path">
            <span className="project-term-glyph">{project.glyph} {project.indexLabel}</span>
            <span aria-hidden="true" className="project-term-sep">//</span>
            {/* 前綴與 slug 分開:卡片窄的時候先收前綴,專案名留到最後(見 .project-term-header) */}
            <span className="project-term-name">
              <span className="project-term-root">~/projects/</span>{project.slug}
            </span>
          </span>
          <span className="project-term-status">
            <span className="project-term-dot" style={{ background: project.accentColor }} />
            {project.status}
          </span>
        </div>

        <div className="project-card-inner">
          <div className="project-card-body">
            {/* Subtitle */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: project.accentColor,
                  flexShrink: 0,
                }}
              />
              <span className="text-label">{project.subtitle}</span>
            </div>

            <h3
              style={{
                fontFamily: 'var(--font-heading)',
                fontSize: flagship ? 'clamp(1.5rem, 2.5vw, 1.875rem)' : 'clamp(1.25rem, 2vw, 1.5rem)',
                fontWeight: 700,
                letterSpacing: '-0.02em',
                color: 'var(--text-primary)',
                marginBottom: 12,
                lineHeight: 1.2,
              }}
            >
              {project.title}
            </h3>

            <p className="text-body" style={{ fontSize: '0.875rem', marginBottom: 18, maxWidth: flagship ? 760 : undefined }}>
              {project.description}
            </p>

            {/* Tags —— 技術名稱不是類別,灰階(見 .skill-badge) */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
              {project.tags.map((tag) => (
                <span key={tag} className="skill-badge">
                  {tag}
                </span>
              ))}
            </div>

            {/* ── Result + ❯ problem / solution 抽屜 ── */}
            <div className="psr-panel">
              <PSRBlock label="result" text={project.result} />
              <button
                type="button"
                className="psr-toggle"
                aria-expanded={psrOpen}
                onClick={() => setPsrOpen((v) => !v)}
              >
                <span aria-hidden="true" className="psr-caret" data-open={psrOpen}>❯</span>
                <span>{psrOpen ? 'fold' : 'inspect'} ~/problem · ~/solution</span>
              </button>
              <div className="psr-collapsible" data-open={psrOpen}>
                <PSRBlock label="problem"  text={project.problem} />
                <PSRBlock label="solution" text={project.solution} />
              </div>
            </div>
          </div>

          {/* Actions —— 次要按鈕灰階;專案色只留給主要的 Demo 按鈕(.btn-category) */}
          <div className="project-card-actions">
            {project.sourceUrl && (
              <a
                href={project.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-ghost"
                style={{ padding: '8px 16px', fontSize: '0.8125rem', cursor: 'pointer' }}
              >
                <Code2 size={14} />
                Source
              </a>
            )}
            {project.privateRepo && (
              <span
                className="skill-badge"
                style={{
                  padding: '8px 14px',
                  fontSize: '0.8125rem',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--text-tertiary)',
                }}
              >
                <Lock size={13} aria-hidden="true" />
                Private Repo
              </span>
            )}
            {project.detailPath && (
              <Link
                to={project.detailPath}
                className="btn-category"
                style={{ background: project.accentColor, padding: '8px 16px', fontSize: '0.8125rem' }}
              >
                <FileCode2 size={14} aria-hidden="true" />
                {project.detailLabel || 'Inspect Code'}
              </Link>
            )}
            {project.demoUrl && (
              <a
                href={project.demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-category"
                style={{ background: project.accentColor, padding: '8px 16px', fontSize: '0.8125rem' }}
              >
                <ExternalLink size={14} />
                {project.demoLabel || 'Live Demo'}
              </a>
            )}
          </div>
        </div>
      </div>
    </m.div>
  )
}

export default function Projects() {
  const titleRef = useRef<HTMLDivElement>(null)
  const inView   = useInView(titleRef, { once: true, margin: '-80px' })

  return (
    <section
      id="projects"
      className="section-padding"
      style={{
        position: 'relative',
        overflow: 'visible',
      }}
    >

      {/* Ambient top separator — draws open from centre on scroll-in */}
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
          width: 'min(900px, 82%)',
          height: 1,
          background: 'linear-gradient(90deg, transparent, var(--sweep-soft), transparent)',
          pointerEvents: 'none',
        }}
      />

      <div className="section-container" style={{ position: 'relative', zIndex: 10 }}>
        <m.div
          ref={titleRef}
          initial={{ opacity: 0, y: 28 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          style={{ marginBottom: 64 }}
        >
          <p className="path-label" style={{ marginBottom: 16 }}>projects</p>
          <h2 className="text-headline">Projects</h2>
          <m.span
            className="headline-accent align-left"
            initial={{ scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          />
        </m.div>

        <div className="projects-bento-grid">
          {projects.map((project, idx) => (
            <ProjectCard
              key={project.id}
              project={project}
              flagship={idx === 0}
              /* 第一張佔整列;其餘兩張一列,剩單張時也佔整列 */
              wide={idx === 0 || (idx === projects.length - 1 && idx % 2 === 1)}
            />
          ))}
        </div>

        <div style={{ margin: '40px 0 24px' }}>
          <h3 className="path-label" style={{ marginBottom: 12 }}>more-projects</h3>
          <div className="bento-rows">
            {moreProjects.map(({ name, desc, href }) => (
              <a key={name} href={href} target="_blank" rel="noopener noreferrer" className="bento-row">
                <span className="bento-row-name" style={{ color: 'var(--text-primary)' }}>{name} ↗</span>
                <span className="bento-row-desc">{desc}</span>
              </a>
            ))}
          </div>
        </div>

        {/* View more CTA */}
        <m.div
          initial={{ opacity: 0 }}
          animate={inView ? { opacity: 1 } : {}}
          transition={{ delay: 0.5 }}
          style={{ marginTop: 16 }}
        >
          <a
            href="https://github.com/hsjinde"
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              color: 'var(--text-secondary)',
              textDecoration: 'none',
              fontFamily: 'var(--font-mono)',
              fontSize: '0.875rem',
              fontWeight: 500,
              letterSpacing: '-0.01em',
              padding: '12px 20px',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--bg-tertiary)',
              border: '1px solid var(--border)',
              transition: 'color 0.2s var(--ease-out-quint), border-color 0.2s var(--ease-out-quint)',
              cursor: 'pointer',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = 'var(--text-primary)'
              e.currentTarget.style.color = 'var(--text-primary)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = 'var(--border)'
              e.currentTarget.style.color = 'var(--text-secondary)'
            }}
          >
            view all on github
            <ArrowUpRight size={16} />
          </a>
        </m.div>
      </div>
    </section>
  )
}
