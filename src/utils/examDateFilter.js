// 列表筛选以北京时间自然日为准；无年份的日期按当前年份判断。
export function isExamDateReached(value, now = new Date()) {
  const text = String(value || '').trim()
  if (!text || /待定|另行通知|暂未|未定|预计|左右|至|到|~|～|—/.test(text)) return false
  const full = [...text.matchAll(/(?<!\d)(\d{4})\s*(?:年|[-/.])\s*(\d{1,2})\s*(?:月|[-/.])\s*(\d{1,2})(?:日|号)?/g)]
  const short = [...text.matchAll(/(?<!\d)(\d{1,2})\s*月\s*(\d{1,2})\s*(?:日|号)/g)]
  if (full.length > 1 || (!full.length && short.length !== 1) || (full.length && short.length > 1)) return false
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now)
  const get = key => Number(parts.find(part => part.type === key)?.value)
  const match = full[0] || short[0]
  const year = full.length ? Number(match[1]) : get('year')
  const month = Number(match[full.length ? 2 : 1])
  const day = Number(match[full.length ? 3 : 2])
  const exam = new Date(Date.UTC(year, month - 1, day))
  if (exam.getUTCFullYear() !== year || exam.getUTCMonth() !== month - 1 || exam.getUTCDate() !== day) return false
  return exam.getTime() <= Date.UTC(get('year'), get('month') - 1, get('day'))
}
