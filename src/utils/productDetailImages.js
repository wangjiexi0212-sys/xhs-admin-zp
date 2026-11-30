import { getToken } from '@/api/request'

export const PRODUCT_DETAIL_IMAGE_CONFIG = {
  exam: { title: '资料目录', filename: '资料目录' },
  history: { title: '历年真题（回忆版）', filename: '历年真题（回忆版）' },
  mock: { title: '模拟题', filename: '模拟题' },
  interview: { title: '面试资料', filename: '面试资料' },
}

export function isCommunityProduct(product) {
  return String(product?.job_type_name || '').trim() === '社区工作者'
}

// 社区工作者的两张商品图读取目录原始条目，不应用真题/模拟题过滤。
export async function generateCommunityProductDetailImages(product, loadFiles, onProgress = () => {}) {
  const results = []
  const failures = []
  const targets = [
    { title: '珍题+模拟题6套+省情市情+三色笔记', paths: [product.baidu_path_history] },
    { title: '全套备考资料', paths: [product.baidu_path_exam, product.baidu_path_history] },
  ]
  const cache = new Map()
  const load = async path => {
    if (!path) throw new Error('尚未配置所需的百度网盘目录')
    if (!cache.has(path)) cache.set(path, loadFiles(path).then(result => {
      const files = result?.files || []
      if (!files.length) throw new Error('目录为空')
      return files.slice().sort((a, b) => Number(b?.isdir || 0) - Number(a?.isdir || 0))
    }))
    return cache.get(path)
  }
  for (const target of targets) {
    try {
      const columns = await Promise.all(target.paths.map(load))
      results.push({ title: target.title, canvas: drawCommunityDetailImage(target.title, columns) })
    } catch (error) {
      failures.push(`${target.title}：${error?.message || '生成失败'}`)
    } finally { onProgress() }
  }
  return { results, failures }
}

function drawCommunityDetailImage(title, columns) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  const width = 1080, header = 240, padding = 48, gap = 28
  const columnWidth = (width - padding * 2 - gap * (columns.length - 1)) / columns.length
  const font = '500 25px "PingFang SC", "Microsoft YaHei", sans-serif'
  const wrap = (text, maxWidth) => {
    ctx.font = font
    const lines = []
    let line = ''
    for (const char of String(text || '未命名文件')) {
      if (line && ctx.measureText(line + char).width > maxWidth) { lines.push(line); line = '' }
      line += char
    }
    if (line) lines.push(line)
    return lines
  }
  const rows = columns.map(files => files.map(file => ({ file, lines: wrap(file.name, columnWidth - 60) })))
  const columnHeights = rows.map(items => items.reduce((height, item) => height + Math.max(62, item.lines.length * 34 + 24), 0))
  const height = Math.max(590, header + 72 + Math.max(...columnHeights) + 25)
  canvas.width = width
  canvas.height = height
  ctx.fillStyle = '#fac817'; ctx.fillRect(0, 0, width, header)
  ctx.fillStyle = '#cf130d'; ctx.fillRect(0, header, width, height - header)
  ctx.fillStyle = '#fff'; ctx.fillRect(20, header + 20, width - 40, height - header - 40)
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'
  const titleLines = title.length > 12 ? ['珍题+模拟题6套+', '省情市情+三色笔记'] : [title]
  let size = titleLines.length > 1 ? 68 : 112
  ctx.font = `900 ${size}px "PingFang SC", "Microsoft YaHei", sans-serif`
  while (titleLines.some(line => ctx.measureText(line).width > width - 100) && size > 40) {
    size -= 2; ctx.font = `900 ${size}px "PingFang SC", "Microsoft YaHei", sans-serif`
  }
  ctx.lineWidth = 12; ctx.strokeStyle = '#090909'; ctx.fillStyle = '#fff'
  titleLines.forEach((line, index) => {
    const y = header / 2 + (index - (titleLines.length - 1) / 2) * (size + 12)
    ctx.strokeText(line, width / 2, y); ctx.fillText(line, width / 2, y)
  })
  rows.forEach((items, column) => {
    const x = padding + column * (columnWidth + gap)
    let y = header + 54
    items.forEach(({ file, lines }) => {
      if (Number(file?.isdir) === 1) drawDirectoryFolderIcon(ctx, x, y + 2, 34)
      else drawDirectoryPdfIcon(ctx, x + 2, y + 2, 34)
      ctx.font = font; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = '#252525'
      lines.forEach((line, index) => ctx.fillText(line, x + 52, y + index * 34))
      y += Math.max(62, lines.length * 34 + 24)
    })
  })
  return canvas
}

function truncateDirectoryFileName(ctx, name, maxWidth) {
  const text = String(name || '未命名文件')
  if (ctx.measureText(text).width <= maxWidth) return text
  const suffix = '…'
  let result = ''
  for (const char of text) {
    if (ctx.measureText(result + char + suffix).width > maxWidth) break
    result += char
  }
  return `${result}${suffix}`
}

function drawDirectoryFolderIcon(ctx, x, y, size) {
  ctx.fillStyle = '#ffc627'
  ctx.beginPath()
  ctx.roundRect(x, y + size * 0.19, size, size * 0.67, size * 0.08)
  ctx.fill()
  ctx.fillStyle = '#ffd85b'
  ctx.beginPath()
  ctx.roundRect(x + size * 0.08, y, size * 0.42, size * 0.28, size * 0.06)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,.35)'
  ctx.fillRect(x + size * 0.1, y + size * 0.28, size * 0.8, size * 0.1)
}

function drawDirectoryPdfIcon(ctx, x, y, size) {
  ctx.fillStyle = '#ff7180'
  ctx.beginPath()
  ctx.roundRect(x, y, size * 0.74, size, size * 0.1)
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.font = `700 ${Math.round(size * 0.25)}px Arial, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('PDF', x + size * 0.37, y + size * 0.56)
}

export function drawProductDetailDirectoryImage(type, files) {
  const config = PRODUCT_DETAIL_IMAGE_CONFIG[type]
  const W = 1080
  const headerHeight = 240
  // 商品详情图必须完整展示该目录，不做条目上限截断；例如“时政”目录
  // 即使排在后面也要保留。这里也不调用目录图的敏感词遮盖逻辑。
  const displayFiles = files || []
  const rowStartY = headerHeight + 72
  const rowGap = 82
  // 高度随条目数量变化：给最后一行保留图标和底部红框所需的安全边距，
  // 避免 3～4 条资料仍生成一张大面积留白的长图。
  const lastRowY = rowStartY + Math.max(0, displayFiles.length - 1) * rowGap
  const H = Math.max(590, Math.ceil(lastRowY + 112))
  const red = '#cf130d'
  const yellow = '#fac817'
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  // 标题保持纯黄底；红框仅包住下方的目录内容区。
  ctx.fillStyle = yellow
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = red
  ctx.fillRect(0, headerHeight, W, H - headerHeight)
  ctx.fillStyle = '#fff'
  ctx.fillRect(22, headerHeight + 20, W - 44, H - headerHeight - 42)

  // 参考图的白字黑描边大标题；历史真题标题较长时自动缩放，保持一行优先。
  let titleFontSize = config.title.length > 8 ? 94 : 124
  ctx.font = `900 ${titleFontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`
  while (ctx.measureText(config.title).width > W - 80 && titleFontSize > 46) {
    titleFontSize -= 2
    ctx.font = `900 ${titleFontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`
  }
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 17
  ctx.strokeStyle = '#090909'
  ctx.strokeText(config.title, W / 2, headerHeight / 2 + 2)
  ctx.fillStyle = '#fff'
  ctx.fillText(config.title, W / 2, headerHeight / 2 + 2)

  const iconSize = 38
  const textX = 116
  const maxTextWidth = W - textX - 54
  const fontSize = displayFiles.length > 8 ? 24 : 28

  ctx.font = `500 ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  displayFiles.forEach((file, index) => {
    const y = rowStartY + index * rowGap
    if (Number(file?.isdir) === 1) drawDirectoryFolderIcon(ctx, 54, y - iconSize / 2, iconSize)
    else drawDirectoryPdfIcon(ctx, 56, y - iconSize / 2, iconSize)
    // PDF 图标会临时调整画布字体，绘制文件名之前必须恢复统一字号。
    ctx.font = `500 ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#252525'
    ctx.fillText(truncateDirectoryFileName(ctx, file?.name, maxTextWidth), textX, y + 1)
  })

  return canvas
}

async function renderBaiduPdfFirstPageToCanvas(file, ensurePdfjs) {
  const lib = await ensurePdfjs()
  const pdf = await lib.getDocument({
    url: `/api/baidu/proxy-pdf?path=${encodeURIComponent(file.path)}`,
    httpHeaders: { Authorization: `Bearer ${getToken()}` },
  }).promise
  const page = await pdf.getPage(1)
  const viewport = page.getViewport({ scale: 1.6 })
  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise
  return canvas
}

export async function drawInterviewProductDetailImage(files, questionPdf, ensurePdfjs) {
  const W = 1080
  const headerHeight = 240
  const rowStartY = headerHeight + 68
  const rowGap = 72
  const leftPanelW = 628
  const list = files || []
  const lastRowY = rowStartY + Math.max(0, list.length - 1) * rowGap
  const pdfSource = await renderBaiduPdfFirstPageToCanvas(questionPdf, ensurePdfjs)
  const pdfX = 474
  const pdfY = Math.max(headerHeight + 190, Math.min(lastRowY - 175, 500))
  const pdfW = 572
  const pdfH = Math.round(pdfW * (pdfSource.height / pdfSource.width))
  const H = Math.max(1110, lastRowY + 100, pdfY + pdfH + 42)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#fac817'
  ctx.fillRect(0, 0, W, headerHeight)
  ctx.fillStyle = '#cf130d'
  ctx.fillRect(0, headerHeight, W, H - headerHeight)

  ctx.font = '900 124px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = 17
  ctx.strokeStyle = '#090909'
  ctx.strokeText('面试资料', W / 2, headerHeight / 2 + 2)
  ctx.fillStyle = '#fff'
  ctx.fillText('面试资料', W / 2, headerHeight / 2 + 2)

  // 左侧为原始网盘目录，完整保留所有文件和文件夹。
  ctx.fillStyle = '#fff'
  ctx.fillRect(22, headerHeight + 20, leftPanelW, H - headerHeight - 42)
  const iconSize = 34
  const textX = 108
  ctx.font = '500 22px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  list.forEach((file, index) => {
    const y = rowStartY + index * rowGap
    if (Number(file?.isdir) === 1) drawDirectoryFolderIcon(ctx, 48, y - iconSize / 2, iconSize)
    else drawDirectoryPdfIcon(ctx, 50, y - iconSize / 2, iconSize)
    ctx.font = '500 22px "PingFang SC", "Microsoft YaHei", sans-serif'
    // PDF 图标绘制会修改 textAlign；面试资料目录必须恢复正常的左对齐全文字。
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = '#252525'
    // 不截断、不加省略号。右下的 PDF 首页会自然覆盖其重叠部分。
    ctx.fillText(String(file?.name || '未命名文件'), textX, y + 1)
  })

  // 与参考样式一致，在右下角叠放指定“50道高频题”PDF 的第一页。
  ctx.fillStyle = '#fff'
  ctx.fillRect(pdfX - 10, pdfY - 10, pdfW + 20, pdfH + 20)
  ctx.drawImage(pdfSource, pdfX, pdfY, pdfW, pdfH)
  return canvas
}

