import { describe, it, expect } from 'vitest'
import { formatExperience, CAREER_START } from '@/components/WorkTimeline/experience'

describe('formatExperience', () => {
  it('對齊原本 2026-07 手寫的 2 yrs 8 mos', () => {
    expect(formatExperience(new Date(2026, 6, 15), CAREER_START)).toBe('2 yrs 8 mos')
  })

  it('處理單數與整年邊界', () => {
    expect(formatExperience(new Date(2023, 10, 1), CAREER_START)).toBe('0 mos')
    expect(formatExperience(new Date(2023, 11, 1), CAREER_START)).toBe('1 mo')
    expect(formatExperience(new Date(2024, 10, 1), CAREER_START)).toBe('1 yr')
    expect(formatExperience(new Date(2024, 11, 1), CAREER_START)).toBe('1 yr 1 mo')
    expect(formatExperience(new Date(2026, 11, 7), CAREER_START)).toBe('3 yrs 1 mo')
  })
})
