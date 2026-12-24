#!/usr/bin/env node
/**
 * 由 docs/career/resume*.html 產生 public/ 下的履歷 PDF。
 * 改完 HTML 後手動跑:node scripts/gen-resume-pdf.mjs
 * 每份限制一頁 A4,超過就失敗,不會覆寫舊檔。
 */
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RESUMES = [
  ['docs/career/resume.html', 'public/resume.pdf'],
  ['docs/career/resume.en.html', 'public/resume-en.pdf'],
];

const browser = await chromium.launch();
try {
  for (const [source, output] of RESUMES) {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.join(ROOT, source)).href);
    const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
    if (pages !== 1) throw new Error(`${source} 產生了 ${pages} 頁,必須是一頁`);
    await writeFile(path.join(ROOT, output), pdf);
    console.log(`Generated ${output}`);
  }
} finally {
  await browser.close();
}
