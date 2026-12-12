// 招聘信息公告名称优先；未提供年份时，以北京时间生成当年的年份。
export function resolveImaGuideTitleYear(announcementName, now = new Date()) {
  const match = String(announcementName || '').match(/(?<!\d)(?:19|20)\d{2}(?!\d)/)
  return match?.[0] || new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Shanghai', year: 'numeric' }).format(now)
}

export function normalizeImaGuideTitleYear(title, year) {
  return String(title || '').replace(/(?<!\d)(?:19|20)\d{2}(?!\d)/g, String(year))
}
