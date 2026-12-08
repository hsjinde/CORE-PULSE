import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

/* App.tsx 以 <LazyMotion features={domAnimation} strict> 包住全站:
   strict 之下只要 render 到任何一個 motion.* 元件,framer 會直接 throw,
   首頁整頁白掉。單元測試都是單獨 render 元件、不在 LazyMotion 底下,抓不到;
   e2e 又不擋 deploy(見 CLAUDE.md「Deploy」)。所以在這裡靜態把關:
   src 底下一律用 m.*,不准再出現 motion 元件。 */

const SRC = join(__dirname, '..', '..', 'src')

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return walk(p)
    return /\.(tsx|ts)$/.test(name) ? [p] : []
  })
}

describe('LazyMotion 契約', () => {
  it('src 底下沒有任何 motion.* 元件或 motion 匯入(一律用 m.*)', () => {
    const offenders: string[] = []
    for (const file of walk(SRC)) {
      const text = readFileSync(file, 'utf8')
      text.split(/\r?\n/).forEach((line, i) => {
        if (
          /<\/?motion\./.test(line) ||
          /\bmotion\.(div|span|button|a|p|h[1-6]|section|ul|li|svg|path|create)\b/.test(line) ||
          /import\s*\{[^}]*\bmotion\b[^}]*\}\s*from\s*['"]framer-motion['"]/.test(line) ||
          /^\s*motion,\s*$/.test(line)
        ) {
          offenders.push(`${relative(SRC, file)}:${i + 1}  ${line.trim()}`)
        }
      })
    }
    expect(offenders, offenders.join('\n')).toEqual([])
  })
})
