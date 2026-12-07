import { describe, it, expect } from 'vitest';
import { assembleWiki, parseFrontmatter, stripFrontmatter, isPublic, WIKI_MD } from '../../functions/api/chat-wiki';
import { WIKI_FILES } from '../../functions/api/_wiki-gen';

const sampleWithFrontmatter = `---
title: 我的身份
category: identity
tags: [about]
sensitivity: public
---

我是 hsjinde。`;

const samplePrivate = `---
title: 私密
category: secret
sensitivity: private
---

不該被 inline 的內容。`;

const sampleNoFrontmatter = `我是純 markdown，沒有 frontmatter。`;

describe('chat-wiki', () => {
  it('parseFrontmatter 解出 title/category/sensitivity', () => {
    const fm = parseFrontmatter(sampleWithFrontmatter);
    expect(fm.title).toBe('我的身份');
    expect(fm.category).toBe('identity');
    expect(fm.sensitivity).toBe('public');
    expect(fm.tags).toEqual(['about']);
  });

  it('parseFrontmatter 在無 frontmatter 時回 null', () => {
    expect(parseFrontmatter(sampleNoFrontmatter)).toBeNull();
  });

  it('stripFrontmatter 移除 frontmatter 段，留下 body', () => {
    expect(stripFrontmatter(sampleWithFrontmatter).trim()).toBe('我是 hsjinde。');
  });

  it('stripFrontmatter 在無 frontmatter 時原樣回傳', () => {
    expect(stripFrontmatter(sampleNoFrontmatter)).toBe(sampleNoFrontmatter);
  });

  it('isPublic 只認 public', () => {
    expect(isPublic(parseFrontmatter(sampleWithFrontmatter))).toBe(true);
    expect(isPublic(parseFrontmatter(samplePrivate))).toBe(false);
    // fail-closed:沒有 frontmatter、或沒標 sensitivity 都不算 public
    expect(isPublic(null)).toBe(false);
    expect(isPublic({ title: 'x' })).toBe(false);
  });

  it('assembleWiki 過濾 sensitivity !== public，並用 === [category] title === 標頭', () => {
    const result = assembleWiki([
      { name: 'identity', md: sampleWithFrontmatter },
      { name: 'secret',   md: samplePrivate },
      { name: 'plain',    md: sampleNoFrontmatter },
    ]);
    expect(result).toContain('=== [identity] 我的身份 ===');
    expect(result).toContain('我是 hsjinde。');
    // 沒有 frontmatter 的文件不收錄(fail-closed)
    expect(result).not.toContain('我是純 markdown');
    expect(result).not.toContain('不該被 inline 的內容');
    expect(result).not.toContain('sensitivity: private');
  });

  it('CRLF 換行的 frontmatter 照樣解析,private 文件不會因格式錯誤被當成 public', () => {
    const crlfPrivate = samplePrivate.replace(/\n/g, '\r\n');
    const crlfPublic = sampleWithFrontmatter.replace(/\n/g, '\r\n');
    expect(parseFrontmatter(crlfPrivate)?.sensitivity).toBe('private');
    expect(stripFrontmatter(crlfPublic).trim()).toBe('我是 hsjinde。');
    const result = assembleWiki([
      { name: 'identity', md: crlfPublic },
      { name: 'secret', md: crlfPrivate },
    ]);
    expect(result).toContain('=== [identity] 我的身份 ===');
    expect(result).not.toContain('不該被 inline 的內容');
    expect(result).not.toContain('\r');
  });

  it('真實的 wiki 文件全部標為 public 且都被收錄', () => {
    expect(WIKI_FILES.length).toBeGreaterThan(0);
    for (const doc of WIKI_FILES) {
      expect(isPublic(parseFrontmatter(doc.md)), doc.name).toBe(true);
    }
    const headers = WIKI_MD.match(/^=== \[/gm) ?? [];
    expect(headers.length).toBe(WIKI_FILES.length);
  });
});
