export const CAREER_START = { year: 2023, month: 11 } as const

/**
 * 從職涯起始年月動態計算年資（例如 "2 yrs 8 mos"、"3 yrs 1 mo"）。
 * 以整月計算，避免在元件中寫死年資隨時間過期。
 */
export function formatExperience(
  now: Date = new Date(),
  start: { year: number; month: number } = CAREER_START,
): string {
  const totalMonths = Math.max(
    0,
    (now.getFullYear() - start.year) * 12 + (now.getMonth() + 1 - start.month),
  )
  const years = Math.floor(totalMonths / 12)
  const months = totalMonths % 12
  const parts: string[] = []
  if (years > 0) parts.push(`${years} ${years === 1 ? 'yr' : 'yrs'}`)
  if (months > 0 || parts.length === 0) {
    parts.push(`${months} ${months === 1 ? 'mo' : 'mos'}`)
  }
  return parts.join(' ')
}
