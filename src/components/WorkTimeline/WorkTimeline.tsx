import { useRef } from 'react'
import { m, useInView } from 'framer-motion'
import { formatExperience } from './experience'

const jobs = [
  { year: 'Now',  company: '國防部',                duration: '2023/11 – 現在',  role: '資安軟體工程師 — 軍用軟體開發、CVE 弱點研究、防毒相關開發' },
  { year: '2023', company: '國立中興大學 資訊管理學系', duration: '2020/9 – 2023/1', role: '碩士 — 論文發表於 IEEE Access（RNN × SPARQL）' },
]

export default function WorkTimeline() {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })

  return (
    <section
      id="work"
      className="section-padding"
      style={{ position: 'relative', overflow: 'visible' }}
    >
      <div className="section-container" style={{ position: 'relative', zIndex: 10 }}>
        <m.div
          ref={ref}
          initial={{ opacity: 0, y: 28 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.7 }}
          style={{ marginBottom: 56 }}
        >
          <p className="path-label" style={{ marginBottom: 16 }}>work</p>
          <h2 className="text-headline">Career Timeline</h2>
        </m.div>

        <div className="timeline">
          {jobs.map((job, i) => (
            <m.div
              key={`${job.company}-${i}`}
              initial={{ opacity: 0, x: -12 }}
              animate={inView ? { opacity: 1, x: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="timeline-job"
            >
              <div className="timeline-year">
                <span
                  aria-hidden="true"
                  className="timeline-dot"
                  data-current={i === 0 ? 'true' : 'false'}
                />
                <span>{job.year}</span>
              </div>
              <div className="timeline-body">
                <div className="timeline-head">
                  <h3>{job.company}</h3>
                  <p className="timeline-dur">{job.duration}</p>
                </div>
                <p className="timeline-role">{job.role}</p>
              </div>
            </m.div>
          ))}
          <div className="timeline-total">
            <span className="k">total experience</span>
            <span className="v">{formatExperience()}</span>
          </div>
        </div>
      </div>
    </section>
  )
}
