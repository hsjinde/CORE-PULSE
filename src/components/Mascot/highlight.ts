import type { Element, ElementContent, Root, RootContent } from 'hast';
import { createLowlight } from 'lowlight';
import bash from 'highlight.js/lib/languages/bash';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import javascript from 'highlight.js/lib/languages/javascript';
import json from 'highlight.js/lib/languages/json';
import python from 'highlight.js/lib/languages/python';
import sql from 'highlight.js/lib/languages/sql';
import typescript from 'highlight.js/lib/languages/typescript';
import yaml from 'highlight.js/lib/languages/yaml';

/*
 * /ask 回答用的精簡版語法高亮。
 *
 * 為什麼不直接用 rehype-highlight:它內部寫的是 `settings.languages || common`,
 * 就算傳入 languages,`common`(37 種語言)仍被引用、無法 tree-shake,整包都進 Ask chunk。
 * 這裡只登記 SRE / AI 回答實際會出現的 8 種語言,其他語言的 code block 照常顯示、只是不著色。
 *
 * lowlight 在模組層級只建一次 —— react-markdown 每次 render 都會重跑 plugin attacher,
 * 原本的寫法等於每個串流 token 都重建一次 lowlight。
 */
const lowlight = createLowlight({ bash, dockerfile, javascript, json, python, sql, typescript, yaml });
lowlight.registerAlias({
  bash: ['sh', 'shell', 'zsh', 'console'],
  javascript: ['js', 'jsx', 'mjs', 'cjs'],
  typescript: ['ts', 'tsx'],
  yaml: ['yml'],
  dockerfile: ['docker'],
  python: ['py'],
});

function textOf(node: ElementContent | RootContent): string {
  if (node.type === 'text') return node.value;
  if (node.type === 'element') return node.children.map(textOf).join('');
  return '';
}

function languageOf(code: Element): string | null {
  const cls = code.properties.className;
  if (!Array.isArray(cls)) return null;
  for (const c of cls) {
    const s = String(c);
    if (s === 'no-highlight' || s === 'nohighlight') return null;
    if (s.startsWith('language-')) return s.slice(9).toLowerCase();
    if (s.startsWith('lang-')) return s.slice(5).toLowerCase();
  }
  return null;
}

function highlightCode(code: Element): void {
  const lang = languageOf(code);
  // 未登記的語言直接跳過 —— lowlight.highlight 遇到未知語言會 throw,
  // 在 render 裡 throw 會讓整頁掛掉。
  if (!lang || !lowlight.registered(lang)) return;
  try {
    const tree = lowlight.highlight(lang, code.children.map(textOf).join(''));
    const cls = Array.isArray(code.properties.className) ? code.properties.className : [];
    code.properties.className = ['hljs', ...cls];
    code.children = tree.children as ElementContent[];
  } catch {
    /* 高亮失敗就保留純文字 */
  }
}

function walk(node: Root | Element): void {
  for (const child of node.children) {
    if (child.type !== 'element') continue;
    if (child.tagName === 'pre') {
      for (const inner of child.children) {
        if (inner.type === 'element' && inner.tagName === 'code') highlightCode(inner);
      }
      continue;
    }
    walk(child);
  }
}

/** rehype plugin:只處理 `pre > code.language-*`,不做語言自動偵測(同 rehype-highlight 預設)。 */
export default function rehypeHighlightLite() {
  return (tree: Root) => {
    walk(tree);
  };
}
