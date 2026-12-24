import { useRef } from 'react'
import { m, useInView } from 'framer-motion'

const PAPER_URL = 'https://doi.org/10.1109/ACCESS.2023.3308691'
const REPO = 'https://github.com/hsjinde'

/* 只列論文 Table 5 的絕對準確率,不寫「提升 N%」:論文裡的增幅是跟同一種詞嵌入的 BR 比,
   跟前作 LP 比又是另一組數字,單獨擺一個百分比會讓人誤會基準是什麼。 */
const ACCURACY = [
  { dataset: 'QALD-7', value: '82.6%' },
  { dataset: 'QALD-8', value: '93.94%' },
  { dataset: 'QALD-9', value: '76.82%' },
  { dataset: 'LC-QuAD', value: '76.1%' },
]

const NOTES = [
  {
    label: 'problem',
    text: '知識圖譜要用 SPARQL 查詢，多數人不會寫。這篇論文讓使用者直接用一般英文問句查 DBpedia。',
  },
  {
    label: 'method',
    text: '把問句轉查詢當成多標籤分類：用 Python（TensorFlow／Keras）訓練 LSTM／Bi-LSTM 分類器，輸入 GloVe、BERT 與詞性嵌入，預測查詢由哪幾種 RDF triple 組成，再用 Ensemble BR 補上標籤之間的關聯。',
  },
  {
    label: 'my-part',
    text: '第一階段的實體標註是和研究所同屆一起做的。第二階段由我完成，包含多標籤模型的訓練，以及用預測結果產生 SPARQL、查詢並篩選答案。',
  },
  {
    label: 'why-it-matters',
    text: 'RAG 也要先弄懂問題、找到對的資料，再組出答案。當時查的是知識圖譜，現在查的是文件。',
  },
]

export default function Research() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })

  return (
    <section id="research" className="section-padding" style={{ position: 'relative' }}>
      <div className="section-container" style={{ position: 'relative', zIndex: 10 }}>
        <m.div
          ref={ref}
          initial={{ opacity: 0, y: 28 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
        >
          <p className="path-label" style={{ marginBottom: 16 }}>research</p>
          <h2 className="text-headline" style={{ marginBottom: 48 }}>Research &amp; Publication</h2>

          <article className="glass-card research-card">
            <p className="text-label" style={{ marginBottom: 12 }}>IEEE Access · 2023 · 共同作者</p>
            <h3 className="text-title" style={{ color: 'var(--text-primary)', marginBottom: 12 }}>
              Enhancing SPARQL Query Performance With Recurrent Neural Networks
            </h3>
            <p className="text-body" style={{ fontSize: '0.875rem', marginBottom: 28 }}>
              由碩士論文《多標籤文檔分類用於自然語言問答系統之研究》發展而來，中興大學資訊管理學系，2020/9 – 2023/1。
            </p>

            <dl className="research-notes">
              {NOTES.map(({ label, text }) => (
                <div key={label}>
                  <dt className="path-label">{label}</dt>
                  <dd className="text-body">{text}</dd>
                </div>
              ))}
            </dl>

            <p className="path-label" style={{ marginBottom: 12 }}>accuracy</p>
            <div className="bento-metrics-row" style={{ marginBottom: 12 }}>
              {ACCURACY.map(({ dataset, value }) => (
                <div key={dataset}>
                  <p className="text-label" style={{ marginBottom: 4 }}>{dataset}</p>
                  <p className="research-value">{value}</p>
                </div>
              ))}
            </div>
            <p className="text-body" style={{ fontSize: '0.8125rem', marginBottom: 24 }}>
              Ensemble BR 在四個公開資料集的查詢結構預測準確率，整組標籤全對才算對；各取 GloVe 與 BERT 中較高的結果。
            </p>

            <div className="flex items-center gap-4 flex-wrap">
              <a href={PAPER_URL} target="_blank" rel="noopener noreferrer" className="btn-ghost" style={{ padding: '8px 16px', fontSize: '0.8125rem' }}>
                Read Paper ↗
              </a>
              <a href={`${REPO}/Traing-phase-Enhancing-SPARQL-Query-Performance-With-Recurrent-Neural-Networks`} target="_blank" rel="noopener noreferrer" className="bento-text-link">
                訓練階段程式碼 ↗
              </a>
              <a href={`${REPO}/Query-phase-Enhancing-SPARQL-Query-Performance-With-Recurrent-Neural-Networks`} target="_blank" rel="noopener noreferrer" className="bento-text-link">
                查詢階段程式碼 ↗
              </a>
            </div>
          </article>
        </m.div>
      </div>
    </section>
  )
}
