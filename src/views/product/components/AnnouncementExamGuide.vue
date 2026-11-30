<template>
  <div>
    <a-alert :type="announcement ? 'success' : 'warning'" show-icon :message="announcement ? '已读取商品公文内容' : '未填写招聘公告，将仅使用商品现有信息'" style="margin-bottom:16px" />
    <a-collapse v-if="announcement" style="margin-bottom:16px"><a-collapse-panel key="source" header="查看本次使用的招聘公告"><div class="source-text">{{ announcement }}</div></a-collapse-panel></a-collapse>
    <a-card size="small" title="第一步：提取公告信息" style="margin-bottom:16px">
      <a-alert type="info" show-icon message="请核对提取结果，尤其是考试时间、科目、比例和分数；未明确的信息不要补写为事实。" style="margin-bottom:12px" />
      <a-button type="primary" :loading="extracting" :disabled="generating" @click="extractFacts">{{ facts.length ? '重新提取公告信息' : '分析公告信息' }}</a-button>
      <div v-for="(fact, index) in facts" :key="index" class="fact-edit">
        <a-input v-model:value="fact.label" placeholder="信息项" style="width:160px" />
        <a-textarea v-model:value="fact.value" :auto-size="{ minRows:1, maxRows:4 }" placeholder="未明确可留空或填写公告未明确" />
        <a-button danger @click="facts.splice(index, 1)">删除</a-button>
      </div>
      <a-space v-if="facts.length" style="margin-top:12px"><a-button @click="facts.push({ label:'', value:'' })">增加信息项</a-button><a-button type="primary" :loading="generating" @click="generate">确认信息并生成攻略</a-button></a-space>
    </a-card>
    <a-card v-if="guide.sections.length" size="small" title="第二步：编辑攻略" style="margin-bottom:16px">
      <a-form layout="vertical">
        <a-form-item label="主标题"><a-input v-model:value="guide.title" /></a-form-item>
        <a-form-item label="副标题"><a-input v-model:value="guide.subtitle" /></a-form-item>
        <a-form-item label="开篇重点"><a-textarea v-model:value="guide.intro" :auto-size="{ minRows:3, maxRows:8 }" /></a-form-item>
        <a-card v-for="(section, index) in guide.sections" :key="index" size="small" style="margin-bottom:12px">
          <template #title>模块 {{ index + 1 }}</template>
          <template #extra><a-space><a-button size="small" :disabled="index === 0" @click="moveSection(index, -1)">上移</a-button><a-button size="small" :disabled="index === guide.sections.length - 1" @click="moveSection(index, 1)">下移</a-button><a-button size="small" danger @click="guide.sections.splice(index, 1)">删除</a-button></a-space></template>
          <a-input v-model:value="section.title" placeholder="模块标题" style="margin-bottom:8px" />
          <a-textarea v-model:value="section.summary" placeholder="表格前的总结说明" :auto-size="{ minRows:2, maxRows:5 }" />
          <div v-for="(row, ri) in section.rows" :key="ri" class="fact-edit"><a-input v-model:value="row.label" placeholder="项目" style="width:160px" /><a-textarea v-model:value="row.value" :auto-size="{ minRows:1, maxRows:6 }" placeholder="内容" /><a-button danger @click="section.rows.splice(ri, 1)">删除</a-button></div>
          <a-button size="small" style="margin-top:8px" @click="section.rows.push({ label:'', value:'' })">增加表格行</a-button>
        </a-card>
        <a-button @click="guide.sections.push({ title:'新模块', summary:'', rows:[{ label:'', value:'' }] })">增加模块</a-button>
      </a-form>
      <a-space style="margin-top:16px"><a-button type="primary" :loading="rendering" @click="renderImages">生成图片</a-button><a-button v-if="images.length" @click="downloadAll">下载全部图片</a-button></a-space>
    </a-card>
    <a-card v-if="pages.length" size="small" :title="`公告考情表格风预览（${pages.length}页）`">
      <div class="preview-list"><div v-for="(page, index) in pages" :key="index" class="preview-item">
        <div class="preview-scale"><div :ref="el => setPageRef(el, index)" class="report-page">
          <header v-if="index === 0" class="report-hero"><div class="report-eyebrow">{{ product.company_name || '招聘考试' }} · 笔试考情</div><h1>{{ guide.title }}</h1><p>{{ guide.subtitle }}</p></header>
          <header v-else class="report-page-head">{{ product.company_name || '招聘考试' }} · 笔试考情</header>
          <div v-if="page.intro" class="report-intro"><strong>重点速览</strong><p>{{ page.intro }}</p></div>
          <section v-for="(section, sectionIndex) in page.sections" :key="sectionIndex" class="report-section"><div class="report-heading"><b>{{ section.sectionNumber }}</b><strong>{{ section.title }}{{ section.continued ? '（续）' : '' }}</strong><i /></div>
            <p v-if="section.summary" class="report-summary">{{ section.summary }}</p>
            <table><tbody><tr v-for="(row, ri) in section.rows" :key="ri"><th>{{ row.label }}</th><td>{{ row.value }}</td></tr></tbody></table>
          </section>
          <footer>{{ String(index + 1).padStart(2, '0') }} / {{ String(pages.length).padStart(2, '0') }}</footer>
        </div></div>
        <a-button v-if="images[index]" size="small" @click="downloadOne(index)">下载第 {{ index + 1 }} 页</a-button>
      </div></div>
    </a-card>
  </div>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { message } from 'ant-design-vue'
import { toPng } from 'html-to-image'
import { chatLlm } from '@/api/llm'
import { useLlmStore } from '@/stores/llm'
import { buildExamStudyWindowPrompt } from '@/utils/examStudyWindow'

const props = defineProps({ product: { type: Object, required: true }, profile: { type: String, default: '' } })
const llmStore = useLlmStore()
const announcement = computed(() => String(props.product?.official_document_content || '').trim())
const extracting = ref(false), generating = ref(false), rendering = ref(false)
const facts = ref([]), images = ref([]), pageRefs = ref([])
const guide = reactive({ title:'', subtitle:'', intro:'', sections:[] })
const productFacts = () => ({ 单位:props.product.company_name, 公告名称:props.product.title, 商品类型:props.product.job_type_name, 招聘人数:props.product.recruit_count, 报名时间:props.product.apply_time, 笔试时间:props.product.written_exam_time, 笔试内容:props.product.written_exam_content, 面试内容:props.product.interview_content })
function parseJson(raw) {
  const source = String(raw || '').replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
  const start = source.indexOf('{'), end = source.lastIndexOf('}')
  if (start < 0 || end < start) throw new Error('模型未返回完整的 JSON，请重试')
  return JSON.parse(source.slice(start, end + 1))
}
async function ask(system, prompt, tokens) {
  const active = llmStore.active
  if (!active) throw new Error('请先在系统设置中启用大模型配置')
  const res = await chatLlm({ provider:active.provider, api_format:active.api_format, api_key:active.api_key, base_url:active.base_url || '', model:active.default_model, messages:[{ role:'system', content:system }, { role:'user', content:prompt }], max_tokens:tokens, temperature:0.3 })
  return parseJson(res.content)
}
async function extractFacts() {
  extracting.value = true
  try {
    const parsed = await ask('你是招聘公告信息提取助手。只返回有效JSON，不得编造事实。', `提取当前招聘公告的信息，区分商品字段与公告原文；冲突时在同一项列出双方供用户核对；不明确写“公告未明确”，不得补造日期、科目、题量、比例或分数。输出 {"facts":[{"label":"信息项","value":"提取内容及来源"}]}。包含招聘单位、岗位与人数、报名及笔试时间、笔试科目、成绩规则、进面比例、面试规则、通知方式及流程中有依据的项目。\n商品信息：${JSON.stringify(productFacts())}\n招聘公告：${announcement.value || '未提供'}`, 3500)
    if (!Array.isArray(parsed.facts) || !parsed.facts.length) throw new Error('未能提取公告信息，请重试')
    facts.value = parsed.facts.map(item => ({ label:String(item.label || ''), value:String(item.value || '') }))
    message.success('提取完成，请核对后生成')
  } catch (error) { message.error(error.message || '公告分析失败') } finally { extracting.value = false }
}
async function generate() {
  generating.value = true
  try {
    const parsed = await ask('你是招聘考试攻略编辑。只返回有效JSON；公告事实与备考建议必须区分，禁止引流和领导人姓名。', `基于用户核对的信息与招聘公告，生成直观的公告考情表格攻略。以确认信息及公告为事实来源；有冲突则明确提示核对，不能猜测；不能虚构科目、年份、权重、比例、人数、题量、时长和分数，未公布的模块省略。IMA画像仅用于学习方法和表达，不能作为事实来源。备考建议仅围绕已明确的考试内容，并标为建议。${buildExamStudyWindowPrompt(props.product.written_exam_time)}\n商品信息：${JSON.stringify(productFacts())}\n用户核对的信息：${JSON.stringify(facts.value)}\n招聘公告：${announcement.value || '未提供'}\nIMA写作画像：${props.profile || '未配置'}\n输出 {"title":"","subtitle":"","intro":"","sections":[{"title":"模块标题","summary":"表格前的1至2句总结，概括本模块的关键事实或备考建议","rows":[{"label":"项目","value":"具体内容"}]}]}。每个模块必须有 summary，总结只根据已确认信息和公告，建议应明确标注；按信息充足程度组织考情速览、考试结构、科目备考、岗位信息、流程和行动建议；不要编造；每行简洁，生成4至7个模块。`, 7000)
    if (!Array.isArray(parsed.sections) || !parsed.sections.length) throw new Error('攻略模块为空，请重试')
    Object.assign(guide, { title:String(parsed.title || ''), subtitle:String(parsed.subtitle || ''), intro:String(parsed.intro || ''), sections:parsed.sections.map(section => ({ title:String(section.title || ''), summary:String(section.summary || ''), rows:(Array.isArray(section.rows) ? section.rows : []).map(row => ({ label:String(row.label || ''), value:String(row.value || '') })) })).filter(section => section.rows.length) })
    if (!guide.sections.length) throw new Error('攻略表格为空，请重试')
    message.success('攻略生成成功，请核对并编辑')
  } catch (error) { message.error(error.message || '攻略生成失败') } finally { generating.value = false }
}
function moveSection(index, direction) { const next = index + direction; if (next < 0 || next >= guide.sections.length) return; [guide.sections[index], guide.sections[next]] = [guide.sections[next], guide.sections[index]] }
// 按可用高度连续装入开篇和表格行；章节之间不强制换页。
const pages = computed(() => {
  if (!guide.sections.length) return []
  const result = [{ intro:'', sections:[] }]
  let page = result[0]
  // 给标题、页眉、页脚留出空间，表格行按换行数估算高度。
  let used = 0
  const capacity = () => result.length === 1 ? 1030 : 1190
  const nextPage = () => { page = { intro:'', sections:[] }; result.push(page); used = 0 }
  const lines = (text, width) => String(text || '').split('\n').reduce((n, line) => n + Math.max(1, Math.ceil(Array.from(line).length / width)), 0)
  const intro = Array.from(guide.intro || '')
  for (let i = 0; i < intro.length; i += 300) {
    const chunk = intro.slice(i, i + 300).join('')
    const cost = 88 + lines(chunk, 37) * 40
    if (used && used + cost > capacity()) nextPage()
    page.intro = chunk
    used += cost + 28
    if (i + 300 < intro.length) nextPage()
  }
  guide.sections.forEach((section, si) => {
    let pageSection = null, continued = false
    section.rows.forEach(row => {
      const chars = Array.from(String(row.value || ''))
      const segments = chars.length ? Array.from({ length:Math.ceil(chars.length / 180) }, (_, i) => chars.slice(i * 180, (i + 1) * 180).join('')) : ['']
      segments.forEach((segment, index) => {
        const label = String(row.label || '')
        const rowLabel = index ? `${label}（续）` : label
        const cost = Math.max(lines(segment, 30), lines(rowLabel, 9)) * 36 + 32
        const summary = continued ? '' : String(section.summary || '')
        const headingCost = pageSection ? 0 : 70 + (summary ? lines(summary, 37) * 36 + 18 : 0)
        if (used && used + cost + headingCost > capacity()) {
          nextPage(); pageSection = null
        }
        if (!pageSection) {
          pageSection = { title:section.title, summary:continued ? '' : String(section.summary || ''), sectionNumber:si + 1, continued, rows:[] }
          page.sections.push(pageSection)
          used += 70 + (pageSection.summary ? lines(pageSection.summary, 37) * 36 + 18 : 0)
          continued = true
        }
        pageSection.rows.push({ label:rowLabel, value:segment }); used += cost
      })
    })
    if (pageSection) used += 28
  })
  return result
})
function setPageRef(el, index) { if (el) pageRefs.value[index] = el }
async function renderImages() {
  rendering.value = true; images.value = []
  try {
    await nextTick(); if (document.fonts?.ready) await document.fonts.ready
    const output = []
    for (let i = 0; i < pages.value.length; i++) {
      const node = pageRefs.value[i]
      if (!node) throw new Error(`第 ${i + 1} 页尚未完成渲染`)
      node.style.transform = 'none'
      try {
        const content = node.querySelectorAll('.report-hero, .report-page-head, .report-intro, .report-section')
        const bottom = [...content].reduce((max, item) => Math.max(max, item.getBoundingClientRect().bottom), 0)
        const limit = node.querySelector('footer').getBoundingClientRect().top - 12
        if (bottom > limit) throw new Error(`第 ${i + 1} 页内容过长，请缩短该页标题或表格内容后重试`)
        output.push(await toPng(node, { width:1080, height:1440, pixelRatio:1, cacheBust:true, backgroundColor:'#fff' }))
      }
      finally { node.style.transform = '' }
    }
    images.value = output; message.success(`已生成 ${output.length} 张图片`)
  } catch (error) { message.error(error.message || '生成图片失败') } finally { rendering.value = false }
}
function downloadOne(index) { const link = document.createElement('a'); link.href = images.value[index]; link.download = `${props.product.company_name || '招聘'}-公告考情-${String(index + 1).padStart(2, '0')}.png`; link.click() }
async function downloadAll() { for (let i = 0; i < images.value.length; i++) { downloadOne(i); await new Promise(resolve => setTimeout(resolve, 180)) } }
watch(guide, () => { images.value = [] }, { deep:true })
</script>

<style scoped>
.report-intro{margin-bottom:22px}.report-section{margin-bottom:22px}.report-summary{margin:0 0 16px;font-size:23px;line-height:1.55;color:#627184;white-space:pre-wrap;overflow-wrap:anywhere}
.source-text{white-space:pre-wrap;max-height:300px;overflow:auto}.fact-edit{display:flex;align-items:flex-start;gap:8px;margin-top:10px}.fact-edit .ant-input-affix-wrapper,.fact-edit textarea{flex:1}.preview-list{display:flex;flex-direction:column;align-items:center;gap:24px}.preview-item{display:flex;flex-direction:column;align-items:center;gap:10px}.preview-scale{width:540px;height:720px;overflow:hidden;box-shadow:0 8px 30px rgba(15,35,60,.14)}.report-page{position:relative;box-sizing:border-box;width:1080px;height:1440px;transform:scale(.5);transform-origin:top left;background:#fff;padding:60px 54px 90px;font-family:"PingFang SC","Microsoft YaHei",sans-serif;color:#23313e;overflow:hidden}.report-hero{text-align:center;border-bottom:3px solid #2465a5;padding-bottom:24px;margin-bottom:30px}.report-eyebrow{display:inline-block;border:1px solid #d4e1ec;border-radius:8px;padding:9px 20px;color:#627184;font-size:22px}.report-hero h1{font-size:42px;line-height:1.3;color:#174d80;margin:24px 0 14px}.report-hero p{font-size:24px;line-height:1.5;color:#627184;margin:0}.report-page-head{font-size:23px;color:#627184;border-bottom:2px solid #2465a5;padding-bottom:18px;margin-bottom:34px}.report-intro{background:#fceff2;border-left:6px solid #da89a2;padding:24px 28px;font-size:25px;line-height:1.6;white-space:pre-wrap;overflow-wrap:anywhere}.report-intro strong{color:#a34968}.report-intro p{margin:10px 0 0}.report-heading{display:flex;gap:18px;align-items:center;margin:0 0 24px;color:#2162a1;font-size:30px}.report-heading b{display:flex;align-items:center;justify-content:center;background:#2162a1;color:white;width:45px;height:45px;border-radius:8px}.report-heading i{height:1px;background:#cfdae5;flex:1}table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:23px;line-height:1.55}th,td{border:1px solid #cfdbe5;padding:15px 16px;text-align:left;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere}th{width:23%;color:#2162a1;background:#f1f5f9}footer{position:absolute;bottom:32px;right:54px;color:#8998a5;font-size:18px}
</style>
