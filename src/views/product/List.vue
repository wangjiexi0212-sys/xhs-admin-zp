<template>
  <div>
    <div class="toolbar">
      <a-space wrap>
        <a-input-search
          v-model:value="keyword"
          placeholder="搜索公告名称/单位"
          allow-clear
          style="width: 240px"
          @search="onSearch"
        />
        <a-select
          v-model:value="filterJobTypeId"
          placeholder="商品类型"
          allow-clear
          style="width: 180px"
          :options="jobTypeOptions"
          @change="onSearch"
        />
        <a-select
          v-model:value="filterStatus"
          placeholder="状态"
          allow-clear
          style="width: 120px"
          :options="statusOptions"
          @change="onSearch"
        />
        <a-select
          v-model:value="filterExamReached"
          placeholder="笔试时间"
          allow-clear
          style="width: 170px"
          :options="[{ label: '笔试已到或已过（含今天）', value: 'reached' }]"
          @change="onSearch"
        />
      </a-space>
      <a-space>
        <a-badge :count="expiredCount" :offset="[-4, 4]">
          <a-button @click="expiredDrawerVisible = true; fetchExpiredProducts()">
            <BellOutlined /> 消息
          </a-button>
        </a-badge>
        <a-button :loading="cardTemplatePreviewLoading" @click="openCardTemplatePreview">卡片图模板预览</a-button>
        <a-button type="primary" @click="goCreate">+ 新增商品</a-button>
      </a-space>
    </div>

    <div v-if="selectedRowKeys.length" class="selection-bar">
      已选 {{ selectedRowKeys.length }} 条
<a-button size="small" style="margin-left: 8px" :loading="dirBatchGenerating" @click="onBatchGenerateDirImages">
        批量生成目录图
      </a-button>
      <a-button size="small" danger style="margin-left: 8px" :loading="batchDeleting" @click="onBatchDelete">
        批量删除
      </a-button>
      <a-button size="small" style="margin-left: 8px" @click="clearSelection">取消选择</a-button>
    </div>

    <!-- 批量生成目录图 · 设置弹窗 -->
    <a-modal
      v-model:open="dirBatchSettingsVisible"
      title="批量生成目录图"
      :footer="null"
      width="620px"
    >
      <div class="dir-batch-order-section">
        <div class="dir-batch-order-header">
          <div>
            <div class="dir-batch-order-title">生成顺序</div>
            <div class="dir-batch-order-tip">拖动商品，或使用右侧按钮调整；生成任务会严格按此顺序发起</div>
          </div>
          <span class="dir-batch-order-count">共 {{ dirBatchOrderedProducts.length }} 个</span>
        </div>
        <div class="dir-batch-order-list">
          <div
            v-for="(item, index) in dirBatchOrderedProducts"
            :key="item.id"
            class="dir-batch-order-item"
            draggable="true"
            @dragstart="onDirBatchOrderDragStart(item.id)"
            @dragend="onDirBatchOrderDragEnd"
            @dragover.prevent
            @drop="onDirBatchOrderDrop(item.id)"
          >
            <span class="dir-batch-order-handle" aria-hidden="true">⋮⋮</span>
            <span class="dir-batch-order-index">{{ index + 1 }}</span>
            <span class="dir-batch-order-name" :title="item.name">{{ item.name }}</span>
            <a-space :size="4">
              <a-button size="small" type="text" :disabled="index === 0" @click="moveDirBatchOrder(index, -1)">↑</a-button>
              <a-button size="small" type="text" :disabled="index === dirBatchOrderedProducts.length - 1" @click="moveDirBatchOrder(index, 1)">↓</a-button>
            </a-space>
          </div>
        </div>
      </div>
      <a-divider style="margin: 12px 0" />
      <div class="dir-batch-diversity-row">
        <div>
          <div class="dir-batch-order-title">内容差异化强度</div>
          <div class="dir-batch-order-tip">统一规划标题、正文结构、开头结尾、篇幅和卡片模板，并与最近生成历史比对</div>
        </div>
        <a-select
          v-model:value="dirBatchDiversityLevel"
          :options="DIVERSITY_LEVEL_OPTIONS"
          style="width: 190px; flex-shrink: 0"
        />
      </div>
      <div class="dir-batch-diversity-notice">
        {{ dirBatchDiversityLevel === 'extreme'
          ? '极高差异化：本批次策略尽量不重复，并与本机最近 200 条记录比较；高相似正文自动重写，最多 3 次。'
          : dirBatchDiversityLevel === 'high'
            ? '高差异化：减少本批次和近期历史中的结构与表达重复。'
            : '标准差异化：保持基本策略轮换，允许少量相近结构。' }}
      </div>
      <a-divider style="margin: 12px 0" />
      <div style="margin-bottom: 16px">
        <div style="font-size: 13px; font-weight: 500; color: #555; margin-bottom: 8px">生成方式</div>
        <a-radio-group v-model:value="dirBatchMode" style="display: flex; flex-direction: column; gap: 6px">
          <a-radio value="complete">完整生成（目录图 + 笔记内容 + 卡片图）</a-radio>
          <a-radio value="examGrid">资料目录 + 试题拼图 + 笔记内容 + 卡片图</a-radio>
          <a-radio value="examSingle">资料目录 + 试题单图 + 笔记内容 + 卡片图</a-radio>
          <a-radio value="sprintAdvice">冲刺 / 备考建议 / 强度随机图 + 资料目录 + 商品详情图 + 试题单图 + 笔记内容</a-radio>
          <a-radio value="imaGuide">IMA 完整笔试攻略 + 商品详情图 + 笔记内容</a-radio>
          <a-radio value="dirOnly">只生成目录图（仅真题 / 模拟题目录图）</a-radio>
        </a-radio-group>
      </div>
      <a-divider style="margin: 12px 0" />
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px">
        <span style="font-size: 13px; font-weight: 500; color: #555">背景图</span>
        <a-switch v-model:checked="dirBatchUseBgImage" size="small" />
        <span style="font-size: 12px; color: #999">{{ dirBatchUseBgImage ? '开启，使用背景图池' : '关闭，使用边框颜色' }}</span>
      </div>
      <!-- 边框颜色选择器（背景图关闭时显示，与商品详情目录图一致） -->
      <div v-if="!dirBatchUseBgImage" style="display: flex; align-items: center; gap: 8px; margin-bottom: 12px; padding: 8px 12px; background: #fafafa; border: 1px solid #f0f0f0; border-radius: 6px">
        <span style="font-size: 13px; color: #555">边框颜色</span>
        <label style="display:inline-flex; align-items:center; gap:5px; cursor:pointer; padding:2px 8px; border:1px solid #d9d9d9; border-radius:6px; background:#fff">
          <span :style="{ display:'inline-block', width:'16px', height:'16px', borderRadius:'3px', border:'1px solid rgba(0,0,0,.12)', background: dirBatchBorderColor, flexShrink: 0 }"></span>
          <span style="font-size:12px; color:#555">{{ dirBatchBorderColor }}</span>
          <input type="color" v-model="dirBatchBorderColor" style="width:0;height:0;opacity:0;position:absolute;pointer-events:none" />
        </label>
        <a-button size="small" type="text" style="font-size:12px;color:#999;padding:0 4px" @click="randomizeDirBatchBorderColor">随机换色</a-button>
      </div>
      <a-divider style="margin: 12px 0" />
      <template v-if="!dirBatchOnlyDir && dirBatchMode !== 'imaGuide'">
        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px">
          <span style="font-size: 13px; font-weight: 500; color: #555">生成正文</span>
          <a-switch v-model:checked="dirBatchGenBody" size="small" />
          <span style="font-size: 12px; color: #999">{{ dirBatchGenBody ? '开启，AI生成正文并写入Word' : '关闭，Word仅含标题和标签' }}</span>
        </div>
        <a-divider style="margin: 12px 0" />
      </template>
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 8px">
        <span style="font-size: 13px; font-weight: 500; color: #555">封面图替换卡片图</span>
        <a-switch v-model:checked="dirBatchUseCoverImage" size="small" :disabled="['sprintAdvice', 'imaGuide'].includes(dirBatchMode)" />
        <span style="font-size: 12px; color: #999">{{ dirBatchMode === 'imaGuide' ? '当前方式使用完整笔试攻略图片' : dirBatchMode === 'sprintAdvice' ? '当前方式随机生成冲刺、备考建议或强度图，不再生成普通卡片图/封面图' : dirBatchUseCoverImage ? '开启，不生成卡片图，改为生成封面图' : '关闭，继续生成卡片图' }}</span>
      </div>
      <div v-if="dirBatchUseCoverImage" style="padding: 8px 12px; margin-bottom: 12px; background: #f0f9ff; border: 1px solid #bae0ff; border-radius: 6px; font-size: 12px; color: #31506f; line-height: 1.7">
        封面图会参考商品详情页「生成笔记」抽屉里的生成封面图逻辑；写入 ZIP 和上传飞书前会先做下载同款去重与去 AI 标记处理。
      </div>
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; margin-bottom: 12px; background: #f6ffed; border: 1px solid #b7eb8f; border-radius: 6px">
        <div>
          <div style="font-size: 13px; font-weight: 500; color: #31511b">卡片图静态模板预览</div>
          <div style="font-size: 12px; color: #6b8f45; margin-top: 2px">查看133套模板，包含新增15套独立设计；点击图片可全屏查看</div>
        </div>
        <a-button size="small" :loading="cardTemplatePreviewLoading" @click="openCardTemplatePreview">查看效果图</a-button>
      </div>
      <a-divider style="margin: 12px 0" />
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 12px">
        <span style="font-size: 13px; font-weight: 500; color: #555">飞书多维表格</span>
        <a-switch v-model:checked="feishuEnabled" size="small" />
        <span style="font-size: 12px; color: #999">{{ feishuEnabled ? '开启，生成完成后同步到飞书多维表格' : '关闭' }}</span>
      </div>
      <template v-if="feishuEnabled">
        <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px">
          <span style="font-size: 13px; color: #555; flex-shrink: 0">第一篇定时发布时间</span>
          <input
            v-model="feishuFirstScheduleTime"
            type="datetime-local"
            style="height: 32px; padding: 4px 11px; border: 1px solid #d9d9d9; border-radius: 6px; font-size: 14px; color: #333; outline: none"
          />
        </div>
        <div style="padding: 10px 12px; background: #f0f9ff; border: 1px solid #bae0ff; border-radius: 6px; font-size: 12px; color: #555; line-height: 1.8; margin-bottom: 12px">
          生成完成后将自动把每条笔记的<b>标题、正文、话题、状态</b>写入飞书多维表格。<br />
          第一篇使用上方选择的时间，后续每篇自动随机间隔 30～55 分钟。<br />
          请确保已在「系统设置 → 飞书配置」中填写了多维表格 App Token 和 Table ID。
        </div>
      </template>
      <div style="display: flex; justify-content: flex-end; gap: 8px; padding-top: 4px">
        <a-button @click="dirBatchSettingsVisible = false">取消</a-button>
        <a-button
          type="primary"
          @click="onConfirmBatchDirSettings"
        >开始生成</a-button>
      </div>
    </a-modal>

    <!-- 卡片图模板预览 -->
    <a-modal
      v-model:open="cardTemplatePreviewVisible"
      title="卡片图模板效果预览"
      :footer="null"
      width="980px"
    >
      <div class="card-preview-toolbar">
        <span class="card-preview-sample">预览标题：{{ CARD_TEMPLATE_PREVIEW_TEXT }}</span>
        <a-button :loading="cardTemplatePreviewLoading" @click="loadCardTemplatePreviews">重新生成一组</a-button>
        <span class="card-preview-tip">重新生成会轮换布局；正式生成时按内容目标读取商品真实资料配置</span>
      </div>
      <a-spin :spinning="cardTemplatePreviewLoading">
        <a-image-preview-group>
          <div class="card-preview-grid">
            <div v-for="item in cardTemplatePreviews" :key="item.id" class="card-preview-item">
              <a-image
                :src="`data:image/png;base64,${item.base64}`"
                :alt="item.name"
                :preview="{ mask: '点击全屏预览' }"
              />
              <div class="card-preview-name">{{ item.name }}</div>
              <div class="card-preview-meta">{{ item.goal }} · {{ item.viewpoint }}</div>
            </div>
          </div>
        </a-image-preview-group>
        <a-empty v-if="!cardTemplatePreviews.length && !cardTemplatePreviewLoading" description="暂无预览" />
      </a-spin>
    </a-modal>

    <!-- 批量生成目录图 · 进度弹窗 -->
    <a-modal
      v-model:open="dirBatchVisible"
      title="批量生成目录图"
      :footer="null"
      :closable="!dirBatchGenerating"
      :mask-closable="!dirBatchGenerating"
      width="480px"
    >
      <a-progress :percent="dirBatchTotal ? Math.round(dirBatchDone / dirBatchTotal * 100) : 0" style="margin-bottom: 12px" />
      <div style="max-height: 320px; overflow-y: auto; font-size: 13px; line-height: 1.9">
        <div
          v-for="(log, i) in dirBatchLogs"
          :key="i"
          :style="{ color: log.type === 'error' ? '#ff4d4f' : log.type === 'success' ? '#52c41a' : log.type === 'warn' ? '#faad14' : '#555' }"
        >{{ log.text }}</div>
      </div>
    </a-modal>

    <a-modal
      v-model:open="batchVisible"
      title="批量生成笔记图"
      :footer="null"
      :closable="!batchGenerating"
      :mask-closable="!batchGenerating"
      width="480px"
    >
      <a-progress :percent="batchTotal ? Math.round(batchDone / batchTotal * 100) : 0" style="margin-bottom: 12px" />
      <div style="max-height: 320px; overflow-y: auto; font-size: 13px; line-height: 1.9">
        <div
          v-for="(log, i) in batchLogs"
          :key="i"
          :style="{ color: log.type === 'error' ? '#ff4d4f' : log.type === 'success' ? '#52c41a' : log.type === 'warn' ? '#faad14' : '#555' }"
        >{{ log.text }}</div>
      </div>
    </a-modal>

    <a-table
      :columns="columns"
      :data-source="list"
      :loading="loading"
      :pagination="pagination"
      :scroll="{ x: 1400 }"
      :row-selection="rowSelection"
      row-key="id"
      @change="onTableChange"
    >
      <template #bodyCell="{ column, record }">
        <template v-if="column.key === 'status'">
          <a-tag :color="record.status ? 'green' : 'default'">
            {{ record.status ? '上架' : '下架' }}
          </a-tag>
        </template>
        <template v-else-if="column.key === 'source_url'">
          <a v-if="record.source_url" :href="record.source_url" target="_blank" rel="noopener">查看</a>
          <span v-else>-</span>
        </template>
        <template v-else-if="column.key === 'created_at'">
          {{ formatTime(record.created_at) }}
        </template>
        <template v-else-if="column.key === 'updated_at'">
          {{ formatTime(record.updated_at) }}
        </template>
        <template v-else-if="column.key === 'action'">
          <a-space>
            <a-button size="small" type="link" @click="goDetail(record.id)">详情</a-button>
            <a-button size="small" type="link" @click="goEdit(record.id)">编辑</a-button>
            <a-popconfirm title="确定删除？" ok-text="删除" ok-type="danger" @confirm="onDelete(record.id)">
              <a-button size="small" type="link" danger>删除</a-button>
            </a-popconfirm>
          </a-space>
        </template>
      </template>
    </a-table>

    <!-- 报名截止跟进 Drawer -->
    <a-drawer
      v-model:open="expiredDrawerVisible"
      title="报名已截止 · 待跟进笔试"
      placement="right"
      width="780"
    >
      <div style="margin-bottom: 12px; color: #999; font-size: 13px;">
        共 {{ expiredCount }} 条报名截止商品，按截止时间从久到近排列
      </div>
      <a-table
        :columns="expiredColumns"
        :data-source="expiredList"
        :loading="expiredLoading"
        :pagination="{ pageSize: 50, showTotal: t => `共 ${t} 条` }"
        row-key="id"
        size="small"
        :scroll="{ x: 660 }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'daysAgo'">
            <a-tag :color="record.daysAgo >= 30 ? 'red' : record.daysAgo >= 14 ? 'orange' : 'default'">
              已截止 {{ record.daysAgo }} 天
            </a-tag>
          </template>
          <template v-else-if="column.key === 'action'">
            <a-button type="link" size="small" @click="goDetail(record.id)">详情</a-button>
          </template>
        </template>
      </a-table>
    </a-drawer>
    <div v-if="batchHtmlCardMounted" class="batch-html-card-host" aria-hidden="true">
      <HtmlCardImages
        ref="batchHtmlCardRef"
        :data="batchHtmlCardDetail"
        :visible="false"
        batch-mode
      />
    </div>
    <div v-if="batchImaDetail" class="batch-html-card-host" aria-hidden="true">
      <ImaExamGuide :key="batchImaDetail.id" ref="batchImaRef" :product="batchImaDetail" />
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { message, Modal } from 'ant-design-vue'
import { getProductList, deleteProduct, getProductDetail } from '@/api/products'
import { getJobTypeList } from '@/api/jobTypes'
import { buildRandomGradient, processImageForDownload, triggerBlobDownload } from '@/utils/imageProcess'
import { getBaiduFiles } from '@/api/baidu'
import { PRODUCT_DETAIL_IMAGE_CONFIG, drawProductDetailDirectoryImage, drawInterviewProductDetailImage, isCommunityProduct, generateCommunityProductDetailImages } from '@/utils/productDetailImages'
import { getToken } from '@/api/request'
import { BellOutlined } from '@ant-design/icons-vue'
import { chatLlm } from '@/api/llm'
import { getPromptList } from '@/api/prompts'
import { getCardPromptList } from '@/api/cardPrompts'
import { drawCoverStream } from '@/api/draw'
import { proxyImageForDownload } from '@/api/xhsRewrite'
import {
  DIVERSITY_LEVEL_OPTIONS,
  createDiversityPlans,
  formatPlanSummary,
  loadDiversityHistory,
} from '@/utils/contentDiversity'
import {
  appendCoverDiversityHistory,
  assessCoverHashSimilarity,
  assignCoverPrompts,
  calculateCoverDHash,
  formatCoverAssignment,
  loadCoverDiversityHistory,
} from '@/utils/coverDiversity'
import { useLlmStore } from '@/stores/llm'
import { useAiImageStore } from '@/stores/aiImage'
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx'
import { saveAs } from 'file-saver'
import { writeFeishuBitableRecords, uploadFeishuBitableImage } from '@/api/feishuConfig'
import { getBgImageList } from '@/api/bgImages'
import { EXTRA_TITLE_TEMPLATES } from '@/utils/extraTitleTemplates'
import { BODY_TEMPLATES } from '@/utils/bodyTemplates'
import HtmlCardImages from './components/HtmlCardImages.vue'
import ImaExamGuide from './components/ImaExamGuide.vue'
import { isExamDateReached } from '@/utils/examDateFilter'

const router = useRouter()
const llmStore = useLlmStore()
const aiImageStore = useAiImageStore()

const keyword = ref('')
const filterJobTypeId = ref()
const filterStatus = ref()
const filterExamReached = ref()
let listRequestId = 0
const loading = ref(false)
const list = ref([])
const pagination = reactive({ current: 1, pageSize: 20, total: 0, showTotal: t => `共 ${t} 条` })
const selectedRowKeys = ref([])
const dirBatchOrderKeys = ref([])
const dirBatchDraggedKey = ref(null)

function hasSameRowKey(keys, target) {
  return keys.some(key => String(key) === String(target))
}

function syncDirBatchOrder(keys = selectedRowKeys.value) {
  const selectedKeys = [...keys]
  const keptKeys = dirBatchOrderKeys.value.filter(key => hasSameRowKey(selectedKeys, key))
  const appendedKeys = selectedKeys.filter(key => !hasSameRowKey(keptKeys, key))
  dirBatchOrderKeys.value = [...keptKeys, ...appendedKeys]
}

const rowSelection = {
  selectedRowKeys,
  preserveSelectedRowKeys: true,
  onChange: keys => {
    selectedRowKeys.value = keys
    syncDirBatchOrder(keys)
  },
}

function clearSelection() {
  selectedRowKeys.value = []
  dirBatchOrderKeys.value = []
}

const batchVisible = ref(false)
const batchGenerating = ref(false)
const batchLogs = ref([])
const batchDone = ref(0)
const batchTotal = ref(0)

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片加载失败'))
    img.src = src
  })
}

function renderOne(srcUrl) {
  return new Promise(async (resolve, reject) => {
    try {
      const W = 1080, H = 1440, PAD = 50
      const canvas = document.createElement('canvas')
      canvas.width = W
      canvas.height = H
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = buildRandomGradient(ctx, W, H)
      ctx.fillRect(0, 0, W, H)
      const img = await loadImage(srcUrl)
      const ratio = Math.min((W - PAD * 2) / img.width, (H - PAD * 2) / img.height)
      const drawW = img.width * ratio, drawH = img.height * ratio
      ctx.drawImage(img, (W - drawW) / 2, (H - drawH) / 2, drawW, drawH)
      canvas.toBlob(blob => {
        if (!blob) return reject(new Error('生成失败'))
        resolve(blob)
      }, 'image/png')
    } catch (e) {
      reject(e)
    }
  })
}

let jsZipLib = null
async function ensureJSZip() {
  if (jsZipLib) return jsZipLib
  await new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'
    script.onload = resolve
    script.onerror = reject
    document.head.appendChild(script)
  })
  jsZipLib = window.JSZip
  return jsZipLib
}

// --- 目录图辅助函数（与 Detail.vue 保持一致）---

const BG_COLOR_POOL = [
  '#a8c8f0', '#f0a8b4', '#a8e0c8', '#f0d0a8',
  '#c8b4f0', '#a8d8f0', '#f0e0a8', '#b4f0d0',
  '#f0b4c8', '#b4c8f0', '#d0f0a8', '#f0c8a8',
  '#ffd6d6', '#d6f0ff', '#d6ffd6', '#fff0d6',
  '#e8d6ff', '#d6ffe8', '#ffecd6', '#d6e8ff',
  '#ffe4f0', '#e4ffe4', '#fff4d6', '#d6f4ff',
  '#f0d6ff', '#d6ffee', '#ffd6ee', '#eeffd6',
  '#dce8ff', '#ffdce8', '#dcffee', '#ffeedd',
]
function pickRandomBgColor() {
  return BG_COLOR_POOL[Math.floor(Math.random() * BG_COLOR_POOL.length)]
}

// ─── 背景图池（与 Detail.vue 的"使用背景图"功能对齐）────────
let _bgImagePool = []
let _bgImagePoolLoaded = false

async function ensureBgImagePool() {
  if (_bgImagePoolLoaded) return
  try {
    const res = await getBgImageList()
    _bgImagePool = (res.list || []).map(item => item.url).filter(Boolean)
  } catch { /* ignore，无背景图时走普通模式 */ }
  _bgImagePoolLoaded = true
}

/**
 * 从背景图池随机取一张 URL；使用 crypto.getRandomValues 保证真随机。
 * 若背景图池为空，返回 null（调用方回退到普通配色模式）。
 */
function pickBgImageUrl() {
  if (!_bgImagePool.length) return null
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return _bgImagePool[buf[0] % _bgImagePool.length]
}

const HISTORY_TITLE_POOL = [
  '刷真题，吃透核心考点', '研真题，洞悉考察方向', '析真题，总结答题套路',
  '品真题，掌握命题规律', '梳理真题，理清考察重点', '复盘真题，弥补知识短板',
  '深挖真题，抓住得分关键', '细读真题，熟悉题型结构', '拆解真题，归纳解题方法',
  '精读真题，找准出题侧重', '复盘真题，规避常见陷阱', '吃透真题，稳固知识体系',
  '揣摩真题，把握考察逻辑', '整理真题，汇总高频考点', '演算真题，提升做题速度',
  '回顾真题，强化记忆印象', '深究真题，摸清考察范围', '品读真题，规范答题话术',
  '深挖真题，梳理高频题型', '复盘真题，找准失分根源',
]
function pickRandomHistoryTitle() {
  return pickRandomSecure(HISTORY_TITLE_POOL)
}

const MOCK_TITLE_POOL = [
  '刷模拟题，查漏补缺', '练模拟题，把控时限', '研模拟题，适应题型',
  '做模拟题，夯实功底', '复盘模拟题，补齐短板', '吃透模拟题，稳定发挥',
  '梳理模拟题，熟记考点', '拆解模拟题，总结思路', '演算模拟题，提升速度',
  '精读模拟题，规避陷阱', '背诵模拟题，巩固要点', '深究模拟题，找准失分点',
  '勤做模拟题，锻炼心态', '整理模拟题，归纳技巧', '细品模拟题，规范作答',
  '反复模拟题，强化记忆', '深挖模拟题，抓住得分点', '整套模拟题，全真演练',
  '回看模拟题，梳理框架', '吃透模拟题，从容应考',
]
function pickRandomMockTitle() {
  return pickRandomSecure(MOCK_TITLE_POOL)
}

function drawGridBg(ctx, x, y, w, h, color, opacity, cellSize = 28) {
  if (opacity <= 0) return
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  for (let cx = x; cx <= x + w; cx += cellSize) {
    ctx.moveTo(cx, y)
    ctx.lineTo(cx, y + h)
  }
  for (let cy = y; cy <= y + h; cy += cellSize) {
    ctx.moveTo(x, cy)
    ctx.lineTo(x + w, cy)
  }
  ctx.stroke()
  ctx.restore()
}

function drawFolderIcon(ctx, x, y, size) {
  const s = size
  ctx.fillStyle = '#F5A623'
  ctx.beginPath()
  ctx.roundRect(x, y, s * 0.45, s * 0.22, 3)
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(x, y + s * 0.18, s, s * 0.74, 4)
  ctx.fill()
}

function drawPdfIcon(ctx, x, y, size) {
  const s = size
  ctx.fillStyle = '#FF6B6B'
  ctx.beginPath()
  ctx.roundRect(x, y, s, s, 5)
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.font = `bold ${Math.round(s * 0.38)}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('PDF', x + s / 2, y + s / 2)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
}

async function renderCompositeImage(files, title, borderColor, bgColor, bgOpacity, bgImageUrl = null) {
  const DPR = 2
  const W = 600
  const BORDER = bgImageUrl ? 0 : 10
  const PADDING = 28
  const ICON_SIZE = 30
  const ROW_H = 52
  const TITLE_H = 88
  const BOTTOM_BAR_H = 44
  const H = BORDER + TITLE_H + ROW_H * files.length + PADDING + BORDER + BOTTOM_BAR_H
  const canvas = document.createElement('canvas')
  canvas.width = W * DPR
  canvas.height = H * DPR
  const ctx = canvas.getContext('2d')
  ctx.scale(DPR, DPR)
  if (bgImageUrl) {
    // 背景图模式：cover 铺满，无边框，无网格
    const bgImg = await loadImage(bgImageUrl)
    const scale = Math.max(W / bgImg.width, H / bgImg.height)
    const bw = bgImg.width * scale, bh = bgImg.height * scale
    ctx.drawImage(bgImg, (W - bw) / 2, (H - bh) / 2, bw, bh)
  } else {
    ctx.fillStyle = borderColor
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(BORDER, BORDER, W - BORDER * 2, H - BORDER * 2)
    drawGridBg(ctx, BORDER, BORDER, W - BORDER * 2, H - BORDER * 2, bgColor, bgOpacity)
  }
  ctx.fillStyle = '#FF0000'
  ctx.font = `bold 34px "PingFang SC", "Microsoft YaHei", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title, W / 2, BORDER + TITLE_H / 2)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.strokeStyle = '#eeeeee'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(BORDER + PADDING, BORDER + TITLE_H)
  ctx.lineTo(W - BORDER - PADDING, BORDER + TITLE_H)
  ctx.stroke()
  const listTop = BORDER + TITLE_H
  files.forEach((file, i) => {
    const y = listTop + i * ROW_H
    const iconY = y + (ROW_H - ICON_SIZE) / 2
    if (file.isdir === 1) {
      drawFolderIcon(ctx, BORDER + PADDING, iconY, ICON_SIZE)
    } else {
      drawPdfIcon(ctx, BORDER + PADDING, iconY, ICON_SIZE)
    }
    ctx.fillStyle = '#333333'
    ctx.font = `15px "PingFang SC", "Microsoft YaHei", sans-serif`
    const maxWidth = W - BORDER * 2 - PADDING * 2 - ICON_SIZE - 12
    let name = file.name
    while (ctx.measureText(name).width > maxWidth && name.length > 1) {
      name = name.slice(0, -1)
    }
    if (name !== file.name) name = name.slice(0, -1) + '...'
    ctx.fillText(name, BORDER + PADDING + ICON_SIZE + 12, y + ROW_H / 2 + 6)
    _mosaicSensitiveInText(ctx, name, BORDER + PADDING + ICON_SIZE + 12, y + ROW_H / 2 + 6, 15, 10)
    if (i < files.length - 1) {
      ctx.strokeStyle = '#f5f5f5'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(BORDER + PADDING, y + ROW_H)
      ctx.lineTo(W - BORDER - PADDING, y + ROW_H)
      ctx.stroke()
    }
  })
  // ─── 底部重点文字条 ───────────────────────────────────────
  const barY = H - BOTTOM_BAR_H
  ctx.fillStyle = '#FF0000'
  ctx.font = `bold 34px "PingFang SC", "Microsoft YaHei", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('左滑查看更多备考资料', W / 2, barY + BOTTOM_BAR_H / 2)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  return canvas.toDataURL('image/png')
}

async function buildHistoryComposite(pdfDataUrl, files, borderColor, title, bgColor, bgOpacity, bgImageUrl = null) {
  const pdfImg = await loadImage(pdfDataUrl)
  const CANVAS_W = 1242
  const CANVAS_H = 1656
  const BORDER = bgImageUrl ? 0 : 12
  const TITLE_H = 120
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_W
  canvas.height = CANVAS_H
  const ctx = canvas.getContext('2d')
  if (bgImageUrl) {
    // 背景图模式：cover 铺满，无边框，无网格
    const bgImg = await loadImage(bgImageUrl)
    const scale = Math.max(CANVAS_W / bgImg.width, CANVAS_H / bgImg.height)
    const bw = bgImg.width * scale, bh = bgImg.height * scale
    ctx.drawImage(bgImg, (CANVAS_W - bw) / 2, (CANVAS_H - bh) / 2, bw, bh)
  } else {
    ctx.fillStyle = borderColor
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)
  }
  const innerX = BORDER, innerY = BORDER
  const innerW = CANVAS_W - BORDER * 2, innerH = CANVAS_H - BORDER * 2
  if (!bgImageUrl) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(innerX, innerY, innerW, innerH)
    drawGridBg(ctx, innerX, innerY, innerW, innerH, bgColor, bgOpacity, 36)
  }
  ctx.fillStyle = '#FF0000'
  ctx.font = `bold ${Math.round(TITLE_H * 0.5)}px "PingFang SC", "Microsoft YaHei", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title, CANVAS_W / 2, innerY + TITLE_H / 2)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  const pdfAreaX = innerX, pdfAreaY = innerY + TITLE_H
  const pdfAreaW = innerW, pdfAreaH = innerH - TITLE_H
  const rndInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min
  const cropL = rndInt(30, 70), cropR = rndInt(30, 70), cropT = rndInt(30, 70), cropB = rndInt(30, 70)
  const srcX = cropL, srcY = cropT
  const srcW = pdfImg.width - cropL - cropR, srcH = pdfImg.height - cropT - cropB
  const pdfMargin = rndInt(30, 80)
  const pdfMaxW = pdfAreaW - pdfMargin * 2, pdfMaxH = pdfAreaH - pdfMargin * 2
  const scale = Math.min(pdfMaxW / srcW, pdfMaxH / srcH)
  const pdfDrawW = srcW * scale, pdfDrawH = srcH * scale
  const scaleOffset = rndInt(-50, 50)
  const finalDrawW = pdfDrawW + scaleOffset
  const finalDrawH = pdfDrawH * (finalDrawW / pdfDrawW)
  const finalDrawX = pdfAreaX + (pdfAreaW - finalDrawW) / 2
  const finalDrawY = pdfAreaY + (pdfAreaH - finalDrawH) / 2
  ctx.drawImage(pdfImg, srcX, srcY, srcW, srcH, finalDrawX, finalDrawY, finalDrawW, finalDrawH)
  const ICON_SIZE = 36, ROW_H = 72, OVERLAY_PAD = 20, FONT_SIZE = 20
  const pdfFiles = files.filter(f => f.isdir === 0)
  ctx.font = `${FONT_SIZE}px "PingFang SC", "Microsoft YaHei", sans-serif`
  const maxTextW = pdfFiles.reduce((max, f) => Math.max(max, ctx.measureText(f.name).width), 0)
  const OVERLAY_W = Math.max(400, Math.min(CANVAS_W - BORDER * 2 - 40, Math.ceil(maxTextW) + ICON_SIZE + OVERLAY_PAD * 2 + 10))
  const OVERLAY_H = pdfFiles.length * ROW_H + OVERLAY_PAD * 2
  const offsetRight = rndInt(30, 80), offsetBottom = rndInt(30, 80)
  const overlayX = CANVAS_W - BORDER - OVERLAY_W - offsetRight
  const overlayY = CANVAS_H - BORDER - OVERLAY_H - offsetBottom
  ctx.shadowColor = 'rgba(0,0,0,0.28)'
  ctx.shadowBlur = 18
  ctx.shadowOffsetX = 2
  ctx.shadowOffsetY = 4
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.roundRect(overlayX, overlayY, OVERLAY_W, OVERLAY_H, 10)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 0
  pdfFiles.forEach((file, i) => {
    const y = overlayY + OVERLAY_PAD + i * ROW_H
    drawPdfIcon(ctx, overlayX + OVERLAY_PAD, y + (ROW_H - ICON_SIZE) / 2, ICON_SIZE)
    ctx.fillStyle = '#333333'
    ctx.font = `${FONT_SIZE}px "PingFang SC", "Microsoft YaHei", sans-serif`
    ctx.fillText(file.name, overlayX + OVERLAY_PAD + ICON_SIZE + 10, y + ROW_H / 2 + 6)
    _mosaicSensitiveInText(ctx, file.name, overlayX + OVERLAY_PAD + ICON_SIZE + 10, y + ROW_H / 2 + 6, FONT_SIZE, 12)
    if (i < pdfFiles.length - 1) {
      ctx.strokeStyle = '#eeeeee'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(overlayX + OVERLAY_PAD, y + ROW_H)
      ctx.lineTo(overlayX + OVERLAY_W - OVERLAY_PAD, y + ROW_H)
      ctx.stroke()
    }
  })
  // ─── 底部重点文字条 ───────────────────────────────────────
  const BOTTOM_BAR_H = 90
  const barY = CANVAS_H - BOTTOM_BAR_H
  ctx.fillStyle = '#FF0000'
  ctx.font = `bold ${Math.round(TITLE_H * 0.5)}px "PingFang SC", "Microsoft YaHei", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('左滑查看更多备考资料', CANVAS_W / 2, barY + BOTTOM_BAR_H / 2)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  return canvas.toDataURL('image/png')
}

// ─── 敏感词自动识别打马赛克（与 Detail.vue 保持一致）────────
const SENSITIVE_WORD_LIST = [
  '习近平', '毛泽东', '邓小平', '江泽民', '胡锦涛', '李克强',
  '赵乐际', '王沪宁', '丁薛祥', '李希',
  '中国共产党', '中共中央', '党中央', '中央', '共产党', '政治局', '政治局常委', '总书记',
  '中央委员会', '中央纪委', '中央组织部', '中央宣传部', '中央统战部', '中央政法委',
  '国家主席', '国家副主席', '中央军委', '人民解放军', '解放军', '武警部队',
  '国务院', '全国人大', '全国政协', '人大常委会', '人民代表大会', '代表大会', '人民代表',
  '最高人民法院', '最高人民检察院', '人民法院', '人民检察院', '公安部', '国防部', '外交部',
  '党委', '党组', '纪委', '监委', '省委', '市委', '县委', '区委', '政府工作报告',
  '中华人民共和国', '共和国', '中国', '中华民族', '中华', '政府', '党', '宪法',
  '社会主义', '共产主义', '马克思主义', '毛泽东思想', '中国特色社会主义',
  '全会', '二十大', '三中', '三中全会', '两会', '党代会', '国家', '法律', '法规', '政治',
  '战争', '反法西斯', '解放', '民主', '三权', '三权分立', '分权', '强国',
  '美国', '俄罗斯', '俄国', '日本', '英国', '法国', '德国', '韩国', '朝鲜', '印度',
  '加拿大', '澳大利亚', '乌克兰', '以色列', '巴勒斯坦', '伊朗', '台湾', '香港', '澳门',
  '国民党', '民进党', '民主党', '共和党', '工党', '保守党', '政党', '在野党', '执政党',
  '党员', '党建', '时事政资', '时事政治', '时政',
]

function _findSensitiveRanges(text) {
  const ranges = []
  for (const w of SENSITIVE_WORD_LIST) {
    let i = 0
    while (true) {
      const p = text.indexOf(w, i)
      if (p < 0) break
      ranges.push({ start: p, end: p + w.length })
      i = p + 1
    }
  }
  ranges.sort((a, b) => a.start - b.start)
  const merged = []
  for (const r of ranges) {
    const last = merged[merged.length - 1]
    if (last && r.start <= last.end) last.end = Math.max(last.end, r.end)
    else merged.push({ ...r })
  }
  return merged
}

function _mosaicSensitiveInText(ctx, text, textX, textBaselineY, fontSize, blockSize = 10) {
  const ranges = _findSensitiveRanges(text)
  if (!ranges.length) return 0
  const savedFill = ctx.fillStyle, savedAlign = ctx.textAlign, savedBaseline = ctx.textBaseline
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
  const CW = ctx.canvas.width, CH = ctx.canvas.height
  for (const { start, end } of ranges) {
    const prefixW = ctx.measureText(text.slice(0, start)).width
    const matchW  = ctx.measureText(text.slice(start, end)).width
    const rx = Math.floor(textX + prefixW) - 2, ry = Math.floor(textBaselineY - fontSize * 1.05) - 2
    const rw = Math.ceil(matchW) + 4,            rh = Math.ceil(fontSize * 1.35) + 4
    const x0 = Math.max(0, rx), y0 = Math.max(0, ry)
    const x1 = Math.min(CW, rx + rw), y1 = Math.min(CH, ry + rh)
    for (let by = y0; by < y1; by += blockSize) {
      for (let bx = x0; bx < x1; bx += blockSize) {
        const bw = Math.min(blockSize, x1 - bx), bh = Math.min(blockSize, y1 - by)
        if (bw <= 0 || bh <= 0) continue
        const px = ctx.getImageData(Math.min(bx + (bw >> 1), CW - 1), Math.min(by + (bh >> 1), CH - 1), 1, 1).data
        ctx.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`
        ctx.fillRect(bx, by, bw, bh)
      }
    }
  }
  ctx.fillStyle = savedFill; ctx.textAlign = savedAlign; ctx.textBaseline = savedBaseline
  return ranges.length
}

async function applyPdfSensitiveMosaic(pdfCanvas, page, viewport) {
  let textContent
  try { textContent = await page.getTextContent() } catch { return 0 }
  const ctx = pdfCanvas.getContext('2d')
  const CW = pdfCanvas.width, CH = pdfCanvas.height
  const BLOCK = 20
  const [va, vb, vc, vd, ve, vf] = viewport.transform
  const pdfPt = (x, y) => [va * x + vc * y + ve, vb * x + vd * y + vf]

  const items = textContent.items.filter(it => it.str).map(it => {
    const [cx, cy] = pdfPt(it.transform[4], it.transform[5])
    const fontSizePdf = Math.sqrt(it.transform[0] ** 2 + it.transform[1] ** 2)
    return { str: it.str, cx, cy, widthPx: (it.width || 0) * Math.abs(va), fontSizePx: fontSizePdf * Math.abs(va) }
  })

  const lines = []
  for (const item of items) {
    let line = lines.find(l => Math.abs(l.baseCy - item.cy) <= 3)
    if (!line) { line = { baseCy: item.cy, items: [] }; lines.push(line) }
    line.items.push(item)
  }

  let hitCount = 0
  for (const line of lines) {
    line.items.sort((a, b) => a.cx - b.cx)
    const chars = []
    for (const item of line.items) {
      const n = item.str.length || 1
      for (let k = 0; k < item.str.length; k++) {
        chars.push({ ch: item.str[k], x0: item.cx + k / n * item.widthPx, x1: item.cx + (k + 1) / n * item.widthPx, fontSizePx: item.fontSizePx })
      }
    }
    const lineText = chars.map(c => c.ch).join('')
    const ranges = _findSensitiveRanges(lineText)
    for (const { start, end } of ranges) {
      if (end > chars.length) continue
      const rx  = Math.floor(chars[start].x0) - 3
      const rx1 = Math.ceil(chars[end - 1].x1) + 3
      const fh  = chars[start].fontSizePx
      const ry  = Math.floor(line.baseCy - fh * 1.05) - 3
      const rh  = Math.ceil(fh * 1.4) + 6
      const x0 = Math.max(0, rx),  y0 = Math.max(0, ry)
      const x1 = Math.min(CW, rx1), y1 = Math.min(CH, ry + rh)
      for (let by = y0; by < y1; by += BLOCK) {
        for (let bx = x0; bx < x1; bx += BLOCK) {
          const bw = Math.min(BLOCK, x1 - bx), bh = Math.min(BLOCK, y1 - by)
          if (bw <= 0 || bh <= 0) continue
          const px = ctx.getImageData(Math.min(bx + (bw >> 1), CW - 1), Math.min(by + (bh >> 1), CH - 1), 1, 1).data
          ctx.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`
          ctx.fillRect(bx, by, bw, bh)
        }
      }
      hitCount++
    }
  }
  return hitCount
}

let pdfjsLib = null
async function ensurePdfjs() {
  if (pdfjsLib) return pdfjsLib
  await new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js'
    script.onload = resolve
    script.onerror = reject
    document.head.appendChild(script)
  })
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
  pdfjsLib = window.pdfjsLib
  return pdfjsLib
}

async function getBaiduFilesWithRetry(path, MAX_RETRY = 5) {
  let lastErr = null
  for (let attempt = 1; attempt <= MAX_RETRY; attempt++) {
    try {
      return await getBaiduFiles(path)
    } catch (e) {
      lastErr = e
      if (attempt < MAX_RETRY) await new Promise(r => setTimeout(r, 1000))
    }
  }
  throw lastErr
}

function filterDirFilesByType(files, type) {
  if (type === 'history') {
    return (files || []).filter(file => !/模拟题|模拟试卷/.test(String(file?.name || '')))
  }
  if (type === 'mock') {
    return (files || []).filter(file => !String(file?.name || '').includes('真题'))
  }
  return files || []
}

async function buildDirImageForBatch(path, type, title, onlyDir = false, bgImageUrl = null) {
  const res = await getBaiduFilesWithRetry(path)
  const files = filterDirFilesByType(res.files, type)
  if (!files.length) throw new Error('目录为空')
  files.sort((a, b) => b.isdir - a.isdir)
  if (type === 'history' || type === 'mock') {
    if (!onlyDir) {
      const keyword = type === 'mock' ? '2026' : '2025'
      const targetPdf = files.find(f => f.isdir === 0 && f.name.includes(keyword))
      if (targetPdf) {
        try {
          const lib = await ensurePdfjs()
          const pdfDoc = await lib.getDocument({
            url: `/api/baidu/proxy-pdf?path=${encodeURIComponent(targetPdf.path)}`,
            httpHeaders: { Authorization: `Bearer ${getToken()}` },
          }).promise
          const page = await pdfDoc.getPage(1)
          const viewport = page.getViewport({ scale: 2 })
          const pdfCanvas = document.createElement('canvas')
          pdfCanvas.width = viewport.width
          pdfCanvas.height = viewport.height
          await page.render({ canvasContext: pdfCanvas.getContext('2d'), viewport }).promise
          await applyPdfSensitiveMosaic(pdfCanvas, page, viewport)
          return await buildHistoryComposite(pdfCanvas.toDataURL('image/png'), files, '#F9863B', title, pickRandomBgColor(), 0.35, bgImageUrl)
        } catch (_) {}
      }
    }
    return renderCompositeImage(files, title, '#F9863B', pickRandomBgColor(), 0.35, bgImageUrl)
  }
  if (type === 'custom') {
    if (!onlyDir) {
      const pdfFiles = files.filter(f => f.isdir === 0 && /\.pdf$/i.test(f.name))
      if (pdfFiles.length) {
        try {
          const pdfFile = pdfFiles[Math.floor(Math.random() * pdfFiles.length)]
          const lib = await ensurePdfjs()
          const pdfDoc = await lib.getDocument({
            url: `/api/baidu/proxy-pdf?path=${encodeURIComponent(pdfFile.path)}`,
            httpHeaders: { Authorization: `Bearer ${getToken()}` },
          }).promise
          const page = await pdfDoc.getPage(1)
          const viewport = page.getViewport({ scale: 2 })
          const pdfCanvas = document.createElement('canvas')
          pdfCanvas.width = viewport.width
          pdfCanvas.height = viewport.height
          await page.render({ canvasContext: pdfCanvas.getContext('2d'), viewport }).promise
          await applyPdfSensitiveMosaic(pdfCanvas, page, viewport)
          return await buildHistoryComposite(pdfCanvas.toDataURL('image/png'), files, '#F9863B', title, pickRandomBgColor(), 0.35, bgImageUrl)
        } catch (_) {}
      }
    }
    return renderCompositeImage(files, title, '#F9863B', pickRandomBgColor(), 0.35, bgImageUrl)
  }
  return renderCompositeImage(files, title, '#F9863B', pickRandomBgColor(), 0.35, bgImageUrl)
}

// --- 笔记内容生成 + Word 导出 ---

const EMOJI_SPLIT = /(\p{Extended_Pictographic}(?:\uFE0F)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F)?)*)/gu
const EMOJI_TEST = /^(?:\p{Extended_Pictographic}(?:\uFE0F)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F)?)*)$/u

function textToRuns(text, extraProps = {}) {
  if (!text) return [new TextRun({ text: '', ...extraProps })]
  return text.split(EMOJI_SPLIT).filter(Boolean).map(part =>
    EMOJI_TEST.test(part)
      ? new TextRun({ text: part, font: 'Segoe UI Emoji', ...extraProps })
      : new TextRun({ text: part, ...extraProps })
  )
}

const TITLE_POOL = [
  '碎片时间刷题',
  '通勤间隙悄悄提分',
  '课间摸鱼学考点',
  '短时备考效率拉满',
  '零散时间巧利用',
  '不用全天埋头苦学',
  '碎片化速记考点',
  '轻松挤出备考时长',
  '抽空学核心考点',
  '零基础也无备考压力',
  '碎片化速练题库',
  '不用整块时间复习',
  '日常碎片积累知识点',
  '备考毫不费力',
  '碎片时段专攻高频题',
  '低分快速逆袭',
  '通勤碎片化复盘',
  '日积月累稳提分',
  '碎片轻量化学习',
  '告别长时间苦读',
  '零碎时间攻克重难点',
  '备考省时省力',
  '碎片化记忆口诀',
  '背诵不用费大脑',
  '抽空梳理核心考点',
  '备考轻松无负担',
  '碎片化专项刷题',
  '零散时间冲高分',
  '利用碎片吃透考题',
  '零基础轻松备考',
  '考前全套复盘笔记',
  '避开九成考场失分坑',
  '考前易错考点合集',
  '进考场少丢冤枉分',
  '冲刺终极复盘清单',
  '高频错题一次性扫清',
  '考前梳理易混考点',
  '考场做题不再踩雷',
  '冲刺复盘核心难点',
  '规避各类答题误区',
  '考前错题集中复盘',
  '减少考场失误失分',
  '终极冲刺复盘手册',
  '直击全部易错题型',
  '考前汇总易丢分考点',
  '答题正确率飙升',
  '考前系统复盘重难点',
  '避开出题人陷阱',
  '冲刺专属复盘素材',
  '考场答题少走弯路',
  '考前梳理高频坑点',
  '做题不再频频出错',
  '全套考前复盘干货',
  '轻松规避答题漏洞',
  '冲刺复盘易混淆知识点',
  '做题思路清晰',
  '考前整理经典错题',
  '考场直接规避失分',
  '终极考前复盘攻略',
  '避开所有考题陷阱',
  '科学备考新思路',
  '告别无意义海量刷题',
  '精准锁定得分核心',
  '拒绝盲目题海战术',
  '高效备考底层心法',
  '刷题只刷必考题',
  '抓准核心得分考点',
  '不用盲目大量刷题',
  '备考精简学习思路',
  '摒弃低效重复刷题',
  '高分备考核心技巧',
  '精准拿捏采分要点',
  '高效提分学习逻辑',
  '不做无用刷题消耗',
  '直击试卷核心得分点',
  '告别盲目死刷题',
  '实用备考提分心法',
  '精准攻克必考题型',
  '精简高效复习方案',
  '拒绝无目标刷题',
  '找准考题得分命脉',
  '不用盲目刷整套卷',
  '高分备考实用思路',
  '刷题直击分值考点',
  '科学提分备考法则',
  '远离低效盲目刷题',
  '精准对标得分要点',
  '省去海量无用刷题',
  '备考极简高效心法',
  '刷题只练高频考题',
  '深挖历年真题套路',
  '摸透考官出题思路',
  '拆解真题底层逻辑',
  '一眼看透命题方向',
  '深度剖析历年真题',
  '掌握固定出题规律',
  '吃透真题核心套路',
  '考场答题举一反三',
  '逐道拆解真题考点',
  '摸清全部命题逻辑',
  '深挖真题隐藏考点',
  '精准预判考试题型',
  '研究历年真题规律',
  '读懂出题人侧重点',
  '吃透全套历年真题',
  '掌握稳定出题框架',
  '深度拆解真题题型',
  '抓住核心命题逻辑',
  '深挖真题答题思路',
  '轻松拿捏考试命题',
  '逐套剖析历年真题',
  '摸清每年出题走向',
  '吃透真题底层规律',
  '考场做题游刃有余',
  '深挖真题高频命题点',
  '精准预判考题走向',
  '拆解真题内在逻辑',
  '不用瞎猜考试重点',
  '深耕历年真题题库',
  '吃透整套命题思路',
  '分模块专项精准训练',
  '各科分数稳步上涨',
  '薄弱项针对性专项突破',
  '短板快速补齐',
  '分题型专项强化练习',
  '各科分值持续提升',
  '弱项专项集中攻克',
  '稳步拉高笔试总分',
  '分科专项精准刷题',
  '低分稳步冲到高分',
  '针对性攻克薄弱模块',
  '成绩持续稳步提升',
  '高频题型专项特训',
  '分值一路稳步上涨',
  '短板专项集中突破',
  '各科分数稳步提升',
  '分考点专项针对性练习',
  '笔试稳涨分',
  '重难点专项集中攻坚',
  '总分稳步往上走',
  '小白零基础上岸攻略',
  '拒绝长篇死记硬背',
  '零基础速成通关技巧',
  '背诵不用死磕书本',
  '纯小白懒人备考秘籍',
  '轻松一战顺利上岸',
  '零基础极简通关方法',
  '不用大量背诵记忆',
  '零基础速成提分套路',
  '告别枯燥死记硬背',
  '懒人专属上岸干货',
  '少背书也能稳通关',
  '零基础简易备考思路',
  '不用死背厚厚教材',
  '小白速成上岸心法',
  '轻松学习不用硬背',
  '零基础懒人通关指南',
  '短时复习顺利上岸',
  '零基础速通备考技巧',
  '摆脱死记硬背模式',
  '最新官方考情深度解读',
  '找准考试核心重点',
  '全新年度考情分析',
  '摸清每年分值侧重点',
  '最新考情完整拆解',
  '复习备考绝不走弯路',
  '年度考情全面剖析',
  '精准锁定高频考点',
  '全新考势完整解读',
  '避开无用复习内容',
  '最新考试趋势拆解',
  '备考精准直击重点',
  '深度解读本年度考情',
  '复习方向不跑偏',
  '最新考情完整梳理',
  '精准把握出题侧重点',
  '考前不用死啃教材',
  '吃透题库轻松通关',
  '临时备考不用背书',
  '刷透真题稳过笔试',
  '短期冲刺不用啃厚书',
  '专攻题库就够用',
  '考前无需通篇背书',
  '吃透题型轻松上岸',
  '懒人极简备考方案',
  '少背书多刷题稳过',
  '临时突击不用苦背书',
  '吃透考题轻松进面',
  '这套高频题库刷熟练',
  '考场答题少失分',
  '考前别盲目啃全书',
  '吃透核心题库足矣',
  '千万别纯裸考',
  '吃透核心考点轻松突围',
  '短期备考听劝',
  '少啃书本多刷真题',
  '刷完这套核心题库',
  '笔试高分稳稳拿捏',
  '拒绝盲目裸考',
  '吃透考题侧重点稳进面',
  ...EXTRA_TITLE_TEMPLATES,
]

const CARD_TITLE_TEMPLATE_POOL = [
  '考前必看，就背这些重点',
  '考前冲刺，这几页得看',
  '时间不多了，赶紧背这些',
  '临时抱佛脚，先看这几页',
  '考前3天，重点抓紧背',
  '别乱复习了，重点在这',
  '考前必看，少走点弯路',
  '最后冲刺，抓紧背这些',
  '熬夜整理的重点，快背',
  '考前急救，这几页多看看',
  '来来回回就考这些知识点',
  '高频考点，背熟不吃亏',
  '常考的就这些，赶紧背',
  '重点就这么多，抓紧看',
  '出题方向整理好了，速看',
  '这些知识点，真的很常见',
  '核心考点，直接划重点',
  '常考题型，集中背这些',
  '这几页重点，值得反复看',
  '别背偏了，重点在这里',
  '零基础也能跟着学',
  '现在开始准备，还来得及',
  '备考进度为0，先背这些',
  '基础差的，直接看这篇',
  '别慌，3天先抓住重点',
  '不知道背啥，先看这里',
  '小白备考，先啃这几页',
  '没时间复习，先抓重点',
  '零基础冲刺，照着背就行',
  '刚开始备考，直接抄作业',
  '别再傻傻地从头背了',
  '真的别乱刷题，先看这',
  '再拖下去，时间真不多了',
  '背不完？先背这几页',
  '复习没方向的，快来看',
  '别把时间浪费在冷门题',
  '越临近考试，越要看这些',
  '别焦虑了，重点整理好了',
  '别再盲目备考了，速看',
  '背了又忘？这几页反复看',
  '这份重点笔记，建议收藏',
  '浓缩版考点，直接开背',
  '核心知识点，都整理好了',
  '重点整理好了，直接背',
  '一张图看懂考试重点',
  '考前必备的高频速记表',
  '这份备考清单，太实用了',
  '知识点压缩好了，快存',
  '整理好的重点，照着学',
  '考前重点合集，建议存图',
  '背会这些重点！不会丢分',
  '常考知识点，背完上班',
  '真的很好考，备考只需3天',
  '考前冲刺，就背这些',
  '再不开始复习，就迟了',
  '千万别裸考，就背这些题',
  '考题就差这里抽，速背',
  '备考进度为0的人，现在开始学',
  '死磕这几页，0基础也能过',
  '笔试高频题，背完就能过',
  '来来回回就这些题，熬夜背吧',
  '这几页背完，直接上岸',
  '真的很好考，直接背就过了',
  '备考大纲在这里，直接背',
  '就这些重点，2天拿下',
  '反复考这些，抓紧背',
  '一次过，就看这些题',
  '瞬间不着急了，就考这些内容',
  '考前急救资料，速背',
]

function pickRandom(arr) {
  return pickRandomSecure(arr)
}

function pickRandomSecure(arr) {
  if (!Array.isArray(arr) || !arr.length) return null
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return arr[buf[0] % arr.length]
}

function buildProductCardText(detail, useTemplatePool = false) {
  const pool = useTemplatePool ? CARD_TITLE_TEMPLATE_POOL : TITLE_POOL
  const suffix = pickRandomSecure(pool) || ''
  return `${detail?.company_name || ''}笔试，${suffix}`
}

// 为单个商品生成标题 + 正文，返回 { title, body }，失败抛出异常
/**
 * @param {object} detail       商品详情
 * @param {string} [presetTitle] 预设标题（批量生成时由 Worker 传入，与卡片图文案保持一致）
 *                               不传时从 TITLE_POOL 随机生成
 */
async function generateNoteForProduct(detail, presetTitle = null) {
  const active = llmStore.active
  if (!active) throw new Error('未配置使用中的模型')

  const title = presetTitle || buildProductCardText(detail)
  const tpl = BODY_TEMPLATES[Math.floor(Math.random() * BODY_TEMPLATES.length)]

  const bodyPromptRes = await getPromptList({ scene: 'content', page: 1, pageSize: 1 })
  const bodyPrompt = bodyPromptRes.list?.[0]
  if (!bodyPrompt) throw new Error('未找到「生成正文」场景的提示词')

  const bodyUserContent = [
    '以下是一段小红书正文模版，请严格保留其结构、分段方式和写作风格，',
    '将模版中的企业名称和考试内容替换为下方商品信息，重新创作一条全新的小红书正文。',
    '',
    '【参考模版】',
    tpl.content,
    '',
    '【商品信息】',
    `企业名称：${detail.company_name || ''}`,
    `商品类型：${detail.job_type_name || ''}`,
    buildWrittenExamConstraintForDetail(detail),
    `笔记标题：${title}`,
    '',
    '要求：只输出正文，不重复标题，不含任何引流内容（关注我、加微信、私信等），数字和表情符号的使用风格与模版保持一致。',
    '禁止使用网络口头禅或夸张感叹句，例如"谁懂啊家人们"、"后台被问麻了"、"救命"、"真的绷不住"等，语气保持实用、亲切即可。',
    '【硬性字数要求】正文总字数必须严格控制在200字以内，内容简洁精炼，宁可删减也不超字数，超过200字即视为不合格。',
  ].join('\n')

  const bodyRes = await chatLlm({
    provider: active.provider,
    api_format: active.api_format,
    api_key: active.api_key,
    base_url: active.base_url || '',
    model: active.default_model,
    messages: [
      { role: 'system', content: bodyPrompt.content },
      { role: 'user', content: bodyUserContent },
    ],
    max_tokens: 800,
    temperature: 0.8,
  })
  const body = (bodyRes.content || '').trim()
  if (!body) throw new Error('正文生成：模型未返回内容')

  return { title, body, template: tpl }
}

function buildNoteDocx(title, body, tags) {
  return new Document({
    sections: [{
      properties: {},
      children: [
        new Paragraph({ heading: HeadingLevel.HEADING_1, children: textToRuns(title || '（无标题）') }),
        ...(body ? String(body).split('\n').map(line => new Paragraph({ children: textToRuns(line) })) : []),
        new Paragraph({ text: '' }),
        new Paragraph({
          children: textToRuns(Array.isArray(tags) && tags.length ? tags.join(' ') : '（无标签）', { color: 'FF6699' }),
        }),
      ],
    }],
  })
}

// --- 卡片图风格池（与生成笔记抽屉 CardEditor 保持一致）---

const CARD_BASIC_SCHEMES = [
  { bg: '#d4f7d4', text: '#2d4a2d', accent: '#52c07a' },
  { bg: '#fff3cd', text: '#5a3a00', accent: '#f5a623' },
  { bg: '#dde8ff', text: '#1a2f6e', accent: '#4472ca' },
  { bg: '#ede0ff', text: '#3d1a6e', accent: '#8b5cf6' },
  { bg: '#fce8e8', text: '#6e1a1a', accent: '#e53e3e' },
]

const CARD_STYLE_SCHEMES = [
  { id: 'basic', name: '基础', schemes: CARD_BASIC_SCHEMES },
  {
    id: 'border',
    name: '边框',
    schemes: [
      { border: '#ff7043', bg: '#ffffff', text: '#1a1a1a' },
      { border: '#4caf50', bg: '#f6fbf6', text: '#1a1a1a' },
      { border: '#2196f3', bg: '#f4f8ff', text: '#1a1a1a' },
      { border: '#9c27b0', bg: '#fcf5ff', text: '#1a1a1a' },
      { border: '#ff9800', bg: '#fffaf2', text: '#1a1a1a' },
    ],
  },
  {
    id: 'minimal',
    name: '简约',
    schemes: [
      { bg: '#f8f9fa', text: '#1a1a1a', accent: '#1677ff' },
      { bg: '#ffffff', text: '#1a1a1a', accent: '#52c41a' },
      { bg: '#f8f9fa', text: '#1a1a1a', accent: '#eb2f96' },
      { bg: '#f0f5ff', text: '#1a1a1a', accent: '#722ed1' },
      { bg: '#fff9e6', text: '#1a1a1a', accent: '#fa8c16' },
    ],
  },
  {
    id: 'note',
    name: '便签',
    schemes: [
      { bg: '#fffde7', tape: 'rgba(255,255,255,0.7)', text: '#3a3000' },
      { bg: '#e8f5e9', tape: 'rgba(255,255,255,0.7)', text: '#1b5e20' },
      { bg: '#e3f2fd', tape: 'rgba(255,255,255,0.7)', text: '#0d47a1' },
      { bg: '#fce4ec', tape: 'rgba(255,255,255,0.7)', text: '#880e4f' },
      { bg: '#f3e5f5', tape: 'rgba(255,255,255,0.7)', text: '#4a148c' },
    ],
  },
  {
    id: 'geometric',
    name: '几何',
    schemes: [
      { bg: '#42b983', text: '#ffffff', quoteColor: 'rgba(255,255,255,0.18)' },
      { bg: '#ff7043', text: '#ffffff', quoteColor: 'rgba(255,255,255,0.18)' },
      { bg: '#1e88e5', text: '#ffffff', quoteColor: 'rgba(255,255,255,0.18)' },
      { bg: '#8b5cf6', text: '#ffffff', quoteColor: 'rgba(255,255,255,0.18)' },
      { bg: '#1a1a2e', text: '#ffffff', quoteColor: 'rgba(255,255,255,0.12)' },
    ],
  },
  {
    id: 'diffuse',
    name: '弥散',
    schemes: [
      { bg: '#dff4e3', text: '#1b5e20', circle: 'rgba(200,230,201,0.72)' },
      { bg: '#ddebfb', text: '#0d47a1', circle: 'rgba(187,222,251,0.72)' },
      { bg: '#f8d6e1', text: '#880e4f', circle: 'rgba(248,187,208,0.72)' },
      { bg: '#ead9f0', text: '#4a148c', circle: 'rgba(225,190,231,0.72)' },
      { bg: '#ffe8c6', text: '#e65100', circle: 'rgba(255,224,178,0.72)' },
    ],
  },
  {
    id: 'kraft',
    name: '手账纸质',
    schemes: [
      { bg: '#f4ead6', text: '#2a2723', ribbon: '#e89aa6', accent: '#c98a6b' },
      { bg: '#efe6cf', text: '#23303a', ribbon: '#7fb3d5', accent: '#3a8fb7' },
      { bg: '#f6e7d8', text: '#3a2418', ribbon: '#c98a6b', accent: '#a04a3a' },
    ],
  },
]

const CARD_BOTTOM_HINTS = [
  '👈 左滑查看更多笔试备考资料',
  '📚 更多笔试复习资料，左滑查看',
  '✨ 往左翻，还有整理好的笔试资料',
  '📖 左滑解锁更多笔试学习资料',
  '📝 后面几页还有笔试备考干货',
  '👉 想看更多笔试资料？往左滑',
  '📌 左滑查看后续笔试资料内容',
  '💡 笔试复习资料还没完，继续左滑',
  '🎯 更多笔试重点资料藏在后面',
  '📚 下一页继续分享笔试备考资料',
  '👀 往左滑，看看还有哪些笔试资料',
  '📑 左边还有更多笔试复习内容',
  '🌟 左滑继续查看笔试学习笔记',
  '📖 笔试资料已整理，往左翻阅',
  '✍️ 左滑查看更多笔试知识整理',
  '📚 继续往左翻，笔试资料还有不少',
  '💫 更多笔试备考内容，左滑就能看',
  '📌 别急着划走，左滑还有笔试资料',
  '🗂️ 后续图片还有更多笔试复习资料',
  '👈 左滑进入下一组笔试备考内容',
  '📒 笔试高频考点资料，左滑接着看',
  '🎯 往左翻，更多笔试核心资料等你看',
  '📚 左滑还有笔试真题与复习笔记',
  '📝 笔试知识点整理，下一页继续',
  '✨ 左滑查看更多笔试题型资料',
  '📖 备考笔试的小伙伴，继续左滑看资料',
  '💡 笔试重点内容还有，往左滑查看',
  '📑 左滑翻阅更多笔试资料整理',
  '👈 更多笔试知识清单，请向左翻',
  '🌷 往左翻翻，笔试复习资料还在后面',
  '📚 后面准备了更多笔试学习内容',
  '🔖 左滑查看笔试资料的其他部分',
  '📌 笔试备考资料持续分享，左滑继续',
  '🎓 左滑了解更多笔试复习知识',
  '📝 更多笔试考点笔记，下一张接着看',
  '📖 想系统复习笔试？左滑看更多资料',
  '✨ 这还不是全部，左滑还有笔试资料',
  '📚 笔试复习内容比较多，左滑慢慢看',
  '🎯 往左翻页，继续查看笔试备考重点',
  '👀 后面还有笔试资料，记得左滑哦',
  '📒 左滑查看更多笔试专项复习内容',
  '🗂️ 更多笔试备考整理，向左翻页查看',
  '💡 左滑还有笔试常见题型学习资料',
  '📚 笔试资料分享继续，左滑看下一页',
  '📝 更多笔试复习笔记，往左翻就有',
  '📖 左滑看看后面整理的笔试知识点',
  '🌟 下一张还有笔试备考资料，继续翻',
  '👈 向左滑动，查看剩余笔试资料',
  '📌 更多笔试复习参考资料，左滑浏览',
  '🎯 左滑继续，后面还有笔试备考内容',
]

function pickCardBottomHint() {
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return CARD_BOTTOM_HINTS[buf[0] % CARD_BOTTOM_HINTS.length]
}

function setCardHintFont(ctx, text, maxWidth, baseSize, minSize) {
  let fontSize = baseSize
  while (fontSize > minSize) {
    ctx.font = `bold ${fontSize}px "PingFang SC", "Helvetica Neue", sans-serif`
    if (ctx.measureText(text).width <= maxWidth) return fontSize
    fontSize -= 1
  }
  ctx.font = `bold ${minSize}px "PingFang SC", "Helvetica Neue", sans-serif`
  return minSize
}

function wrapTextLines(ctx, text, maxWidth) {
  const result = []
  const paragraphs = String(text || '').split('\n')
  for (const para of paragraphs) {
    if (!para) { result.push(''); continue }
    let current = ''
    for (const char of para) {
      const test = current + char
      if (ctx.measureText(test).width > maxWidth) {
        if (current) result.push(current)
        current = char
      } else {
        current = test
      }
    }
    if (current) result.push(current)
  }
  return result
}

// 拆分卡片文字：逗号前（高亮）/ 逗号及之后（普通）
function splitAtFirstComma(text) {
  const idx = String(text || '').search(/[，,]/)
  if (idx === -1) return { hlText: text, restText: '' }
  return { hlText: text.slice(0, idx), restText: text.slice(idx) }
}

function renderCardBasicImage(text, scheme) {
  // CardBasic 基础尺寸 360×480，pixelRatio=3 导出 → 1080×1440
  const SCALE = 3
  const W = 360 * SCALE   // 1080
  const H = 480 * SCALE   // 1440
  const PAD_L = 40 * SCALE
  const PAD_R = 40 * SCALE
  const PAD_T = 44 * SCALE
  const PAD_B = 36 * SCALE
  const RADIUS = 20 * SCALE

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  // 圆角背景
  ctx.fillStyle = scheme.bg
  ctx.beginPath()
  ctx.roundRect(0, 0, W, H, RADIUS)
  ctx.fill()

  // 大引号（" ）
  const QUOTE_FONT_SIZE = 72 * SCALE
  ctx.save()
  ctx.globalAlpha = 0.75
  ctx.fillStyle = scheme.accent
  ctx.font = `bold ${QUOTE_FONT_SIZE}px Georgia, serif`
  ctx.textBaseline = 'top'
  ctx.fillText('\u201C', PAD_L, PAD_T)
  ctx.restore()

  // 文字区域（引号下方）
  const FONT_SIZE = 36 * SCALE
  const LINE_HEIGHT = FONT_SIZE * 1.75
  const QUOTE_RENDERED_H = QUOTE_FONT_SIZE * 0.8  // line-height: 0.8
  const QUOTE_MB = 16 * SCALE
  const TEXT_TOP = PAD_T + QUOTE_RENDERED_H + QUOTE_MB
  const TEXT_WIDTH = W - PAD_L - PAD_R
  const BAR_H = 4 * SCALE
  const TEXT_BOTTOM = H - PAD_B - BAR_H - 8 * SCALE

  // bg-yellow 高亮色（对应 HL_STYLES 第5个：黄色荧光）
  const HL_COLOR = '#ffea7a'

  // 拆分高亮部分（逗号前）与普通部分
  const { hlText } = splitAtFirstComma(text)
  let hlCharsLeft = hlText.length  // 剩余需要高亮的字符数

  const FONT_NORMAL = `600 ${FONT_SIZE}px "PingFang SC", "Helvetica Neue", sans-serif`
  const FONT_BOLD = `bold ${FONT_SIZE}px "PingFang SC", "Helvetica Neue", sans-serif`

  ctx.font = FONT_NORMAL
  ctx.textBaseline = 'top'

  const lines = wrapTextLines(ctx, text, TEXT_WIDTH)
  let y = TEXT_TOP

  for (const line of lines) {
    if (y + FONT_SIZE > TEXT_BOTTOM) break

    // 当前行中需要高亮的部分和普通部分
    const hlLen = Math.min(hlCharsLeft, line.length)
    const hlPart = line.slice(0, hlLen)
    const normalPart = line.slice(hlLen)
    hlCharsLeft -= hlLen

    let x = PAD_L

    // 高亮段：bg-yellow 效果（底部 45% 区域填黄色 + 加粗文字）
    if (hlPart) {
      ctx.font = FONT_BOLD
      const hlW = ctx.measureText(hlPart).width
      // linear-gradient(transparent 55%, #ffea7a 55%) → 从 55% 处开始到底部
      const stripY = y + FONT_SIZE * 0.55
      const stripH = FONT_SIZE * 0.47  // 留少许余量覆盖 45%
      ctx.fillStyle = HL_COLOR
      ctx.fillRect(x, stripY, hlW, stripH)
      // 文字绘制于高亮色之上
      ctx.fillStyle = scheme.text
      ctx.fillText(hlPart, x, y)
      x += hlW
    }

    // 普通段
    if (normalPart) {
      ctx.font = FONT_NORMAL
      ctx.fillStyle = scheme.text
      ctx.fillText(normalPart, x, y)
    }

    y += LINE_HEIGHT
  }

  // 底部装饰条
  const BAR_W = 40 * SCALE
  ctx.fillStyle = scheme.accent
  ctx.beginPath()
  ctx.roundRect(PAD_L, H - PAD_B - BAR_H, BAR_W, BAR_H, 2 * SCALE)
  ctx.fill()

  // ─── 底部随机提示文案（重点样式，同 xxx笔试 高亮）──
  const BTM_FONT_SIZE = 22 * SCALE  // 66px，略小于正文保持层次
  const BTM_TEXT = pickCardBottomHint()
  ctx.font = `bold ${BTM_FONT_SIZE}px "PingFang SC", "Helvetica Neue", sans-serif`
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'
  const fittedBtmFontSize = setCardHintFont(ctx, BTM_TEXT, W - PAD_L - PAD_R, BTM_FONT_SIZE, 16 * SCALE)
  const btmTextW = ctx.measureText(BTM_TEXT).width
  const btmX = W - PAD_R - btmTextW                    // 右对齐
  const btmY = H - 160 - fittedBtmFontSize              // 文字底边距画布底部 160px
  // 黄色荧光高亮底色（与正文高亮一致：底部 45% 区域）
  ctx.fillStyle = HL_COLOR
  ctx.fillRect(btmX, btmY + fittedBtmFontSize * 0.55, btmTextW, fittedBtmFontSize * 0.47)
  // 文字本体
  ctx.fillStyle = scheme.text
  ctx.fillText(BTM_TEXT, btmX, btmY)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'

  return canvas.toDataURL('image/png')
}

// --- 批量生成目录图状态 ---
const dirBatchSettingsVisible = ref(false)  // 设置弹窗
const dirBatchMode = ref('complete')        // complete | dirOnly | examGrid | examSingle | sprintAdvice
const dirBatchUseBgImage = ref(false)       // 是否使用背景图（默认关闭 = 边框+颜色模式）
const dirBatchBorderColor = ref('#F9863B')  // 边框颜色（背景图关闭时生效）
const dirBatchGenBody = ref(true)           // 是否生成正文（默认开启）
const dirBatchUseCardTitleTemplates = ref(false) // 是否使用考前冲刺卡片文案模版
const dirBatchUseCoverImage = ref(false)    // 是否用 AI 封面图替换卡片图
const dirBatchDiversityLevel = ref('extreme') // standard | high | extreme
const feishuEnabled = ref(false)            // 飞书文档开关
const feishuFirstScheduleTime = ref('')     // 飞书第一篇定时发布时间
const dirBatchVisible = ref(false)
const dirBatchGenerating = ref(false)
const dirBatchLogs = ref([])
const dirBatchDone = ref(0)
const dirBatchTotal = ref(0)
const dirBatchOnlyDir = computed(() => dirBatchMode.value === 'dirOnly')
const batchHtmlCardRef = ref(null)
const batchHtmlCardDetail = ref(null)
const batchHtmlCardMounted = ref(false)
const batchImaRef = ref(null)
const batchImaDetail = ref(null)
const CARD_TEMPLATE_PREVIEW_TEXT = '示例企业笔试，资料怎么分步使用'
const cardTemplatePreviewVisible = ref(false)
const cardTemplatePreviewLoading = ref(false)
const cardTemplatePreviews = ref([])
const dirBatchOrderedProducts = computed(() => dirBatchOrderKeys.value.map((id) => {
  const product = list.value.find(item => String(item.id) === String(id))
  return {
    id,
    name: product?.company_name || product?.title || `商品 #${id}`,
  }
}))

function moveDirBatchOrder(index, offset) {
  const targetIndex = index + offset
  if (targetIndex < 0 || targetIndex >= dirBatchOrderKeys.value.length) return
  const next = [...dirBatchOrderKeys.value]
  ;[next[index], next[targetIndex]] = [next[targetIndex], next[index]]
  dirBatchOrderKeys.value = next
}

function onDirBatchOrderDragStart(id) {
  dirBatchDraggedKey.value = id
}

function onDirBatchOrderDragEnd() {
  dirBatchDraggedKey.value = null
}

function onDirBatchOrderDrop(targetId) {
  const sourceId = dirBatchDraggedKey.value
  dirBatchDraggedKey.value = null
  if (sourceId == null || String(sourceId) === String(targetId)) return
  const next = [...dirBatchOrderKeys.value]
  const sourceIndex = next.findIndex(id => String(id) === String(sourceId))
  if (sourceIndex < 0) return
  const [moved] = next.splice(sourceIndex, 1)
  const targetIndex = next.findIndex(id => String(id) === String(targetId))
  if (targetIndex < 0) return
  next.splice(targetIndex, 0, moved)
  dirBatchOrderKeys.value = next
}

const DIR_BATCH_BORDER_COLORS = [
  '#F9863B', '#FF6B6B', '#F59E0B', '#10B981', '#14B8A6',
  '#3B82F6', '#6366F1', '#8B5CF6', '#EC4899', '#EF4444',
  '#22C55E', '#0EA5E9',
]

function randomizeDirBatchBorderColor() {
  const pool = DIR_BATCH_BORDER_COLORS.filter(c => c !== dirBatchBorderColor.value)
  const colors = pool.length ? pool : DIR_BATCH_BORDER_COLORS
  dirBatchBorderColor.value = colors[Math.floor(Math.random() * colors.length)]
}

function formatDateTimeInputValue(ts) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${padDatePart(d.getMonth() + 1)}-${padDatePart(d.getDate())}T${padDatePart(d.getHours())}:${padDatePart(d.getMinutes())}`
}

function resetFeishuFirstScheduleTime() {
  feishuFirstScheduleTime.value = formatDateTimeInputValue(Date.now() + 70 * 60 * 1000)
}

function openCardTemplatePreview() {
  cardTemplatePreviewVisible.value = true
  if (!cardTemplatePreviews.value.length) {
    loadCardTemplatePreviews()
  }
}

async function loadCardTemplatePreviews() {
  if (cardTemplatePreviewLoading.value) return
  cardTemplatePreviewLoading.value = true
  const worker = new Worker(
    new URL('../../workers/batchDirGen.worker.js', import.meta.url),
  )
  worker.onmessage = (e) => {
    const data = e.data || {}
    if (data.type === 'card-template-previews') {
      cardTemplatePreviews.value = data.previews || []
      cardTemplatePreviewLoading.value = false
      worker.terminate()
    } else if (data.type === 'card-template-preview-error') {
      message.error(data.message || '卡片图模板预览生成失败')
      cardTemplatePreviewLoading.value = false
      worker.terminate()
    }
  }
  worker.onerror = (err) => {
    message.error(err?.message || '卡片图模板预览生成失败')
    cardTemplatePreviewLoading.value = false
    worker.terminate()
  }
  let productDetail = null
  if (selectedRowKeys.value.length) {
    try { productDetail = await getProductDetail(selectedRowKeys.value[0]) }
    catch (error) { message.warning('商品资料读取失败，本次仅展示静态模板') }
  } else { message.info('勾选一个商品后重新生成，可查看真实目录与题目截图融合效果') }
  try {
    worker.postMessage(JSON.parse(JSON.stringify({
    type: 'preview-card-templates',
    sampleText: CARD_TEMPLATE_PREVIEW_TEXT,
    cardSchemes: CARD_STYLE_SCHEMES,
    productDetail,
    token: getToken(),
    apiBase: import.meta.env.VITE_API_BASE || '',
    })))
  } catch (error) {
    message.error(error.message || '模板预览任务发送失败')
    cardTemplatePreviewLoading.value = false
    worker.terminate()
  }
}

async function onBatchGenerateDirImages() {
  if (!selectedRowKeys.value.length) {
    message.warning('请先勾选商品')
    return
  }
  randomizeDirBatchBorderColor()
  resetFeishuFirstScheduleTime()
  syncDirBatchOrder()
  dirBatchSettingsVisible.value = true
}

function onConfirmBatchDirSettings() {
  dirBatchSettingsVisible.value = false
  runBatchDirImages(
    dirBatchMode.value,
    dirBatchUseBgImage.value,
    dirBatchBorderColor.value,
    dirBatchGenBody.value,
    feishuFirstScheduleTime.value,
    dirBatchUseCardTitleTemplates.value,
    dirBatchUseCoverImage.value,
  )
}

function padDatePart(n) {
  return String(n).padStart(2, '0')
}

function formatScheduleTime(ts) {
  const d = new Date(ts)
  return `${d.getFullYear()}-${padDatePart(d.getMonth() + 1)}-${padDatePart(d.getDate())} ${padDatePart(d.getHours())}:${padDatePart(d.getMinutes())}`
}

function createFeishuScheduleTimeGenerator(startTime) {
  const parsedTs = new Date(startTime).getTime()
  let nextTs = Number.isFinite(parsedTs) ? parsedTs : Date.now() + 70 * 60 * 1000
  return () => {
    const current = formatScheduleTime(nextTs)
    const randomMinutes = 30 + Math.floor(Math.random() * 26)
    nextTs += randomMinutes * 60 * 1000
    return current
  }
}

function isCardImageLabel(label) {
  const text = String(label || '')
  return text.includes('卡片图') || text.includes('封面图')
}

function sortImagesForFeishu(images) {
  return [...images].sort((a, b) => Number(isCardImageLabel(b.label)) - Number(isCardImageLabel(a.label)))
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = String(reader.result || '')
      resolve(result.replace(/^data:[^;]+;base64,/, ''))
    }
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

function buildWrittenExamConstraintForDetail(detail) {
  const content = String(detail?.written_exam_content || '').trim()
  if (!content) {
    return [
      '【笔试内容约束】',
      '商品详情未填写明确的笔试内容，可按商品类型和参考文本的现有逻辑生成，但不要无依据写得过于具体。',
    ].join('\n')
  }
  return [
    '【笔试内容约束】',
    '以下是商品详情中填写的真实笔试内容，后续生成标题、正文、封面图时必须严格围绕这些内容展开：',
    content,
    '',
    '生成内容必须严格围绕上述笔试内容展开；如果只写了某一科或某一类内容，就只写该范围。',
    '不要主动扩展到未出现的考试科目或模块。例如只写“公共基础/公共基础知识”时，不要写行测、申论、面试、专业知识等无关内容。',
  ].join('\n')
}

function appendWrittenExamConstraintToPromptForDetail(prompt, detail) {
  return [
    String(prompt || '').trim(),
    '',
    buildWrittenExamConstraintForDetail(detail),
    '【生图内容约束】图片里的文案、学习建议、科目名称、关键词和视觉元素都必须遵守上面的笔试内容约束；不要出现未标注的考试科目或模块。',
  ].filter(Boolean).join('\n')
}

function sanitizeCoverPromptText(text) {
  let result = String(text || '')
  const words = [...SENSITIVE_WORD_LIST].sort((a, b) => b.length - a.length)
  for (const word of words) {
    if (!word) continue
    result = result.split(word).join('')
  }
  return result
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/【】/g, '')
    .trim()
}

async function pickRandomCardPromptForDetail(detail) {
  const pageSize = 100
  const fetchByJobType = async (jobTypeId) => {
    if (!jobTypeId) return []
    const res = await getCardPromptList({ job_type_id: jobTypeId, page: 1, pageSize })
    return Array.isArray(res?.list) ? res.list : []
  }

  let promptList = await fetchByJobType(detail?.job_type_id)
  if (!promptList.length) {
    const res = await getCardPromptList({ page: 1, pageSize })
    promptList = Array.isArray(res?.list) ? res.list : []
  }

  const activeList = promptList.filter(item => item && item.status !== 0 && String(item.content || '').trim())
  return pickRandom(activeList)
}

function buildCoverPromptFromCardPromptForDetail(detail, cardPrompt, cardText, contentPlan = null) {
  const companyName = String(detail?.company_name || '').trim()
  const promptContent = String(cardPrompt?.content || '').trim()
  const cardTextForCover = String(cardText || (companyName ? `${companyName}笔试` : detail?.title || '笔试资料')).trim()

  return [
    '请根据单位名称生成小红书封面图。',
    '',
    `封面核心主题：${cardTextForCover}`,
    companyName ? `封面中必须突出单位名称：${companyName}` : '',
    contentPlan?.coverMainText ? `封面主文案建议：${contentPlan.coverMainText}` : '',
    contentPlan?.coverSubText ? `封面副文案建议：${contentPlan.coverSubText}` : '',
    contentPlan ? '封面文案不要直接复制笔记标题，保持主题一致即可。' : '',
    '',
    '【随机抽取的卡片提示词】',
    promptContent,
    '',
    '要求：直接按随机抽取的卡片提示词风格出图，画面适合作为小红书封面，文字清晰醒目，竖版比例。',
  ].filter(Boolean).join('\n')
}

function drawCoverStreamOnce(params, onProgress) {
  return new Promise((resolve, reject) => {
    drawCoverStream(params, {
      onProgress,
      onDone: resolve,
      onError: reject,
    })
  })
}

const BATCH_COVER_MAX_ATTEMPTS = 5

function waitForBatchCoverRetry(attempt) {
  return new Promise(resolve => setTimeout(resolve, Math.min(attempt * 3000, 12000)))
}

async function processCoverUrlToBase64(url) {
  try {
    const blob = await processImageForDownload(url)
    return await blobToBase64(blob)
  } catch (e) {
    const proxied = await proxyImageForDownload(url)
    const blob = await processImageForDownload(proxied.url)
    return await blobToBase64(blob)
  }
}

async function generateBatchCoverImage(detail, cardText, onProgress, contentPlan = null, coverAssignment = null) {
  const text = sanitizeCoverPromptText(cardText || buildProductCardText(detail, dirBatchUseCardTitleTemplates.value))
  const params = {
    product_id: detail.id,
    card_text: text,
  }

  const activeProvider = aiImageStore.activeProvider
  if (activeProvider === 'md2card') {
    const cfg = aiImageStore.activeConfig
    if (cfg?.model) params.keywords = cfg.model
    if (cfg?.concurrency) params.count = cfg.concurrency
  } else {
    const cardPrompt = coverAssignment || await pickRandomCardPromptForDetail(detail)
    if (!cardPrompt) {
      throw new Error(detail?.job_type_name ? `未找到「${detail.job_type_name}」可用的卡片提示词` : '未找到可用的卡片提示词')
    }
    params.card_prompt_id = cardPrompt.id
    params.cover_context = [
      contentPlan?.contentAngleName ? `本篇内容角度：${contentPlan.contentAngleName}` : '',
      contentPlan?.readerQuestion ? `本篇解决的问题：${contentPlan.readerQuestion}` : '',
      contentPlan?.coverMainText ? `建议主文案：${contentPlan.coverMainText}` : '',
      contentPlan?.coverSubText ? `建议副文案：${contentPlan.coverSubText}` : '',
      ...(contentPlan?.verifiedFacts || []),
      buildWrittenExamConstraintForDetail(detail),
      '封面文案不得直接复制笔记标题；不得虚构年份、人数、分数、题量、命中率、考试时间或岗位。',
    ].filter(Boolean).join('\n')
    const active = llmStore.active
    if (!active) throw new Error('请先在「系统设置 → 大模型」中设置使用中的模型')
    params.llm_provider = active.provider
    params.llm_api_format = active.api_format
    params.llm_api_key = active.api_key
    params.llm_base_url = active.base_url || ''
    params.llm_model = active.default_model
  }

  let lastError = null
  for (let attempt = 1; attempt <= BATCH_COVER_MAX_ATTEMPTS; attempt++) {
    try {
      const data = await drawCoverStreamOnce(params, onProgress)
      if (data?.prompt_only) throw new Error('封面接口仅返回提示词，未生成图片')
      const urls = Array.isArray(data?.urls) ? data.urls.filter(Boolean) : []
      const rawUrls = urls.length ? urls : (data?.url ? [data.url] : [])
      if (!rawUrls.length) throw new Error('封面接口未返回图片')
      return {
        base64: await processCoverUrlToBase64(rawUrls[0]),
        prompt: sanitizeCoverPromptText(data?.prompt || params.prompt),
        cardPrompt: data?.card_prompt || (coverAssignment ? { id: coverAssignment.id, name: coverAssignment.name } : null),
      }
    } catch (error) {
      lastError = error
      if (attempt >= BATCH_COVER_MAX_ATTEMPTS) break
      onProgress?.({
        step: 'retry',
        attempt: attempt + 1,
        maxAttempts: BATCH_COVER_MAX_ATTEMPTS,
        error: error?.message || String(error),
      })
      await waitForBatchCoverRetry(attempt)
    }
  }
  throw new Error(`已尝试 ${BATCH_COVER_MAX_ATTEMPTS} 次：${lastError?.message || String(lastError)}`)
}

function randomSprintAdviceType() {
  return ['sprint', 'advice', 'intensity'][Math.floor(Math.random() * 3)]
}

function htmlCardUrlToBase64(url) {
  const value = String(url || '')
  const marker = 'base64,'
  const index = value.indexOf(marker)
  if (index < 0) throw new Error('冲刺/备考建议/强度图片数据无效')
  return value.slice(index + marker.length)
}

function shuffleTags(tags) {
  if (!Array.isArray(tags)) return tags
  const shuffled = [...tags]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

async function runBatchDirImages(generationMode = 'complete', useBgImage = false, borderColor = '#F9863B', genBody = true, firstScheduleTime = '', useCardTitleTemplates = false, useCoverImage = false) {
  if (!selectedRowKeys.value.length) {
    message.warning('请先勾选商品')
    return
  }

  const useBatchCoverImage = useCoverImage && !['sprintAdvice', 'imaGuide'].includes(generationMode)
  if (useBatchCoverImage) {
    try {
      await aiImageStore.ensureLoaded()
    } catch (e) {
      message.error(e.message || 'AI绘图配置加载失败')
      return
    }
    if (!aiImageStore.activeProvider) {
      Modal.warning({
        title: '提示',
        content: '请先在「系统设置 → AI绘图」中将某个渠道设为使用中',
        okText: '去设置',
        onOk: () => router.push('/system/ai-image'),
      })
      return
    }
    if (aiImageStore.activeProvider !== 'md2card' && !llmStore.active) {
      Modal.warning({
        title: '提示',
        content: '当前 AI 绘图渠道需要大模型适配提示词，请先在「系统设置 → 大模型」中设置使用中的模型',
        okText: '去设置',
        onOk: () => router.push('/system/llm'),
      })
      return
    }
  }

  syncDirBatchOrder()
  const orderedProductKeys = [...dirBatchOrderKeys.value]
  dirBatchLogs.value = []
  dirBatchDone.value = 0
  dirBatchTotal.value = orderedProductKeys.length
  dirBatchVisible.value = true
  dirBatchGenerating.value = true

  // ── 1. 加载 JSZip ────────────────────────────────────────────────
  let JSZip
  try {
    JSZip = await ensureJSZip()
  } catch (e) {
    message.error('JSZip 加载失败，请检查网络')
    dirBatchGenerating.value = false
    return
  }

  // ── 2. 预加载所有商品详情（主线程，有 token / cookie）────────────
  dirBatchLogs.value.push({ text: '加载商品详情中...', type: 'info' })
  const productDetails = []
  for (const id of orderedProductKeys) {
    const product = list.value.find(p => p.id === id)
    const company = product?.company_name || `product-${id}`
    try {
      const detail = await getProductDetail(id)
      productDetails.push({ id, company, detail })
    } catch (e) {
      dirBatchLogs.value.push({ text: `  └ ${company} 详情加载失败：${e.message}`, type: 'error' })
    }
  }
  if (!productDetails.length) {
    dirBatchLogs.value.push({ text: '没有可处理的商品', type: 'error' })
    dirBatchGenerating.value = false
    return
  }
  const diversityHistory = loadDiversityHistory()
  const diversityPlans = createDiversityPlans(productDetails, dirBatchDiversityLevel.value, diversityHistory)
  productDetails.forEach((item, index) => {
    item.contentPlan = diversityPlans[index]
    // Word 标题保持旧版标题池逻辑，不使用内容规划或卡片文案。
    item.wordTitle = buildProductCardText(item.detail)
  })
  dirBatchLogs.value.push({
    text: `内容差异化规划完成（${dirBatchDiversityLevel.value === 'extreme' ? '极高' : dirBatchDiversityLevel.value === 'high' ? '高' : '标准'}）`,
    type: 'success',
  })
  productDetails.forEach(item => {
    dirBatchLogs.value.push({ text: `  └ ${item.company}：${formatPlanSummary(item.contentPlan)}`, type: 'info' })
  })

  const coverAssignmentByProductId = new Map()
  if (useBatchCoverImage && aiImageStore.activeProvider !== 'md2card') {
    const promptPools = new Map()
    try {
      const res = await getCardPromptList({ page: 1, pageSize: 100 })
      promptPools.set('all', Array.isArray(res?.list) ? res.list : [])
    } catch (error) {
      dirBatchLogs.value.push({ text: `公共封面模板池加载失败：${error.message}`, type: 'warn' })
    }
    const coverAssignments = assignCoverPrompts(
      productDetails,
      promptPools,
      dirBatchDiversityLevel.value,
      loadCoverDiversityHistory(),
    )
    productDetails.forEach((item, index) => {
      const assignment = coverAssignments[index]
      if (assignment) coverAssignmentByProductId.set(Number(item.id), assignment)
      dirBatchLogs.value.push({
        text: `  └ ${item.company} 封面：${formatCoverAssignment(assignment)}`,
        type: assignment ? 'info' : 'warn',
      })
    })
    dirBatchLogs.value.push({ text: '全部已上架封面模板已统一按视觉家族、构图、配色和插画元素完成避重分配', type: 'success' })
  }
  dirBatchLogs.value.push({ text: `生成顺序：${productDetails.map(item => item.company).join(' → ')}`, type: 'info' })

  // ── 3. 加载背景图池（仅开启背景图时加载）──────────────────────
  if (useBgImage) await ensureBgImagePool()

  // ── 4. 启动 Web Worker 进行图片生成（切换窗口后仍持续运行）─────
  dirBatchLogs.value.push({ text: '后台生成线程已启动，可自由切换窗口 ✓', type: 'info' })

  const zip = new JSZip()
  let totalImages = 0, totalNotes = 0
  const feishuRecords = []
  const nextFeishuScheduleTime = createFeishuScheduleTimeGenerator(firstScheduleTime)
  // 收集 worker 发回的每个商品图片，用于后续 note 生成 + feishu
  const productImageMap = {}  // company → { detail, folder, images: [{label, base64}] }

  await new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL('../../workers/batchDirGen.worker.js', import.meta.url),
      { type: 'classic' }
    )

    worker.onmessage = (e) => {
      const data = e.data
      if (data.type === 'log') {
        dirBatchLogs.value.push({ text: data.text, type: data.logType })
      } else if (data.type === 'progress') {
        dirBatchDone.value = data.done
        dirBatchTotal.value = data.total
      } else if (data.type === 'product-images') {
        const { company, id, images, cardText } = data
        const folder = zip.folder(company)
        for (const { label, base64, ext = 'png' } of images) {
          folder.file(`${label}.${ext}`, base64, { base64: true })
          totalImages++
        }
        const productItem = productDetails.find(p => p.id === id)
        const detail = productItem?.detail
        const contentPlan = productItem?.contentPlan
        const wordTitle = productItem?.wordTitle
        // cardText 仅用于卡片/封面文案；Word 标题由主线程标题池单独生成。
        productImageMap[company] = {
          detail,
          folder,
          images,
          cardText,
          contentPlan,
          wordTitle,
          coverAssignment: coverAssignmentByProductId.get(Number(id)) || null,
        }
      } else if (data.type === 'done') {
        worker.terminate()
        resolve()
      } else if (data.type === 'error') {
        worker.terminate()
        reject(new Error(data.message))
      }
    }

    worker.onerror = (e) => { worker.terminate(); reject(new Error(e.message || 'Worker 异常')) }

    worker.postMessage({
      type: 'start',
      token: getToken(),
      apiBase: import.meta.env.VITE_API_BASE || '',
      bgPool: useBgImage ? _bgImagePool : [],
      borderColor,
      productDetails,
      generationMode,
      onlyDirImages: generationMode === 'dirOnly',
      titlePool: TITLE_POOL,
      cardTitleTemplatePool: CARD_TITLE_TEMPLATE_POOL,
      useCardTitleTemplates,
      historyTitlePool: HISTORY_TITLE_POOL,
      mockTitlePool: MOCK_TITLE_POOL,
      cardSchemes: CARD_STYLE_SCHEMES,
      replaceCardWithCover: useBatchCoverImage,
    })
  }).catch((err) => {
    dirBatchLogs.value.push({ text: `Worker 异常退出：${err.message}`, type: 'error' })
  })

  // 同一份离屏模板只能串行截图；外层批任务仍可并行处理试题图、Word 与飞书。
  let htmlCardQueue = Promise.resolve()
  let imaGuideQueue = Promise.resolve()
  const generateImaGuide = (detail) => {
    const task = imaGuideQueue.then(async () => {
      batchImaDetail.value = detail
      await nextTick()
      if (!batchImaRef.value?.generateBatchGuide) throw new Error('IMA 攻略生成器未就绪')
      return batchImaRef.value.generateBatchGuide()
    })
    imaGuideQueue = task.catch(() => {})
    return task
  }
  const generateSprintAdviceImages = (detail, company) => {
    const selectedType = randomSprintAdviceType()
    const task = htmlCardQueue.then(async () => {
      batchHtmlCardDetail.value = detail
      batchHtmlCardMounted.value = true
      await nextTick()
      const renderer = batchHtmlCardRef.value
      if (!renderer?.generateBatchImages) throw new Error('冲刺/备考建议/强度渲染器未就绪')
      const result = await renderer.generateBatchImages(selectedType)
      return { selectedType, urls: result.urls || [] }
    })
    htmlCardQueue = task.catch(() => {})
    return task
  }

  // ── 5. Worker 完成后：生成冲刺建议图 + 笔记内容 + docx + 飞书（主线程处理）──
  const processProduct = async (company, scheduleTime, recordIndex) => {
    const { detail, folder, images, cardText, contentPlan, wordTitle, coverAssignment } = productImageMap[company]
    if (!detail) return
    const shuffledTags = shuffleTags(detail.xhs_tags)
    const noteTitle = wordTitle || buildProductCardText(detail) || contentPlan?.noteTitle
    const coverText = wordTitle || cardText || noteTitle

    let imaResult = null
    if (generationMode === 'sprintAdvice' || generationMode === 'imaGuide') {
      if (isCommunityProduct(detail)) {
        const communityImages = await generateCommunityProductDetailImages(detail, getBaiduFilesWithRetry)
        for (const item of communityImages.results) {
          try {
            const base64 = htmlCardUrlToBase64(item.canvas.toDataURL('image/png'))
            folder.file(`商品详情图/${item.title}.png`, base64, { base64: true })
            totalImages++
            dirBatchLogs.value.push({ text: `  └ 商品详情图：${item.title} ✓`, type: 'success' })
          } catch (e) {
            dirBatchLogs.value.push({ text: `  └ 商品详情图：${item.title}失败：${e.message}`, type: 'error' })
          }
        }
        communityImages.failures.forEach(error => dirBatchLogs.value.push({ text: `  └ 商品详情图：${error}`, type: 'error' }))
      }
      const detailTargets = isCommunityProduct(detail) ? [] : [
        { type: 'exam', path: detail.baidu_path_exam },
        { type: 'history', path: detail.baidu_path_history },
        { type: 'mock', path: detail.baidu_path_mock },
        { type: 'interview', path: detail.baidu_path_interview },
      ].filter(target => target.path)
      for (const target of detailTargets) {
        const config = PRODUCT_DETAIL_IMAGE_CONFIG[target.type]
        try {
          const result = await getBaiduFilesWithRetry(target.path)
          const files = filterDirFilesByType(result?.files || [], target.type).slice()
            .sort((a, b) => Number(b?.isdir || 0) - Number(a?.isdir || 0))
          if (!files.length) throw new Error('目录为空')
          let canvas
          if (target.type === 'interview') {
            const pdf = files.find(file => Number(file?.isdir) !== 1 && /50\s*道高频题/.test(String(file?.name || '')))
            if (!pdf) throw new Error('未找到文件名包含“50道高频题”的面试题 PDF')
            canvas = await drawInterviewProductDetailImage(files, pdf, ensurePdfjs)
          } else {
            canvas = drawProductDetailDirectoryImage(target.type, files)
          }
          const base64 = htmlCardUrlToBase64(canvas.toDataURL('image/png'))
          folder.file(`商品详情图/${config.filename}.png`, base64, { base64: true })
          totalImages++
          dirBatchLogs.value.push({ text: `  └ 商品详情图：${config.title} ✓`, type: 'success' })
        } catch (e) {
          dirBatchLogs.value.push({ text: `  └ 商品详情图：${config.title}失败：${e.message}`, type: 'error' })
        }
      }
    }

    if (generationMode === 'imaGuide') {
      dirBatchLogs.value.push({ text: `${company} - 生成 IMA 完整笔试攻略中...`, type: 'info' })
      try {
        imaResult = await generateImaGuide(detail)
        imaResult.urls.forEach((url, index) => {
          const label = `完整笔试攻略-${String(index + 1).padStart(2, '0')}`
          const base64 = htmlCardUrlToBase64(url)
          folder.file(`${label}.png`, base64, { base64: true })
          images.push({ label, base64 })
          totalImages++
        })
        if (imaResult.imageError) dirBatchLogs.value.push({ text: `  └ 攻略图片失败：${imaResult.imageError}`, type: 'error' })
        else if (!imaResult.urls.length) dirBatchLogs.value.push({ text: '  └ 攻略图片未生成', type: 'error' })
        else dirBatchLogs.value.push({ text: `  └ 完整笔试攻略 ✓（${imaResult.urls.length} 张）`, type: 'success' })
      } catch (error) {
        dirBatchLogs.value.push({ text: `  └ IMA 完整笔试攻略失败：${error.message}`, type: 'error' })
      }
    }

    if (generationMode === 'sprintAdvice') {
      dirBatchLogs.value.push({ text: `${company} - 随机生成冲刺/备考建议/强度图中...`, type: 'info' })
      try {
        const generated = await generateSprintAdviceImages(detail, company)
        const typeLabel = { sprint: '冲刺攻略', advice: '备考建议', intensity: '强度计划' }[generated.selectedType]
        generated.urls.forEach((url, index) => {
          const label = `${typeLabel}-${String(index + 1).padStart(2, '0')}`
          const base64 = htmlCardUrlToBase64(url)
          folder.file(`${label}.png`, base64, { base64: true })
          images.push({ label, base64 })
          totalImages++
        })
        if (!generated.urls.length) throw new Error('未生成图片')
        dirBatchLogs.value.push({ text: `  └ ${typeLabel}图 ✓（${generated.urls.length} 张）`, type: 'success' })
      } catch (e) {
        dirBatchLogs.value.push({ text: `  └ 冲刺/备考建议/强度图失败：${e.message}`, type: 'error' })
      }
    }

    if (useBatchCoverImage) {
      dirBatchLogs.value.push({ text: `${company} - 生成封面图中...`, type: 'info' })
      try {
        const candidates = coverAssignment
          ? [coverAssignment, ...(coverAssignment.alternatives || [])]
          : [null]
        let cover = null
        let selectedCoverAssignment = coverAssignment
        let imageHash = ''
        let hashRisk = { similar: false, similarity: 0 }
        for (let index = 0; index < Math.min(candidates.length, 3); index++) {
          selectedCoverAssignment = candidates[index]
          cover = await generateBatchCoverImage(detail, coverText, (event) => {
            if (event.step === 'llm') {
              dirBatchLogs.value.push({ text: `  └ ${company} 封面提示词适配中...`, type: 'info' })
            } else if (event.step === 'draw') {
              dirBatchLogs.value.push({ text: `  └ ${company} AI绘图中...`, type: 'info' })
            } else if (event.step === 'retry') {
              dirBatchLogs.value.push({
                text: `  └ ${company} 第 ${event.attempt}/${event.maxAttempts} 次重新绘图（上次失败：${event.error}）`,
                type: 'warn',
              })
            }
          }, contentPlan, selectedCoverAssignment)
          try {
            imageHash = await calculateCoverDHash(cover.base64)
            hashRisk = assessCoverHashSimilarity(imageHash)
          } catch {
            hashRisk = { similar: false, similarity: 0 }
          }
          if (!hashRisk.similar || index === Math.min(candidates.length, 3) - 1) break
          dirBatchLogs.value.push({
            text: `  └ ${company} 与近期封面相似度 ${Math.round(hashRisk.similarity * 100)}%，切换模板重画`,
            type: 'warn',
          })
        }
        folder.file('封面图.jpg', cover.base64, { base64: true })
        images.unshift({ label: '封面图', base64: cover.base64, ext: 'jpg' })
        totalImages++
        if (selectedCoverAssignment?.meta) {
          appendCoverDiversityHistory({
            productId: detail.id,
            companyName: detail.company_name || company,
            contentAngle: contentPlan?.contentAngle,
            imageHash,
            ...selectedCoverAssignment.meta,
          })
        }
        dirBatchLogs.value.push({
          text: `  └ ${company} 封面图 ✓${cover.cardPrompt?.name ? `（模板：${cover.cardPrompt.name}）` : ''}`,
          type: 'success',
        })
      } catch (e) {
        dirBatchLogs.value.push({ text: `  └ ${company} 封面图失败：${e.message}`, type: 'error' })
      }
    }

    dirBatchLogs.value.push({ text: `${company} - 生成笔记内容中...`, type: 'info' })
    let noteResult = null
    try {
      let title, body
      if (generationMode === 'imaGuide') {
        if (!imaResult) throw new Error('完整笔试攻略生成失败，无法提取主标题和开篇重点')
        title = imaResult.title
        body = imaResult.intro
      } else if (genBody) {
        const res = await generateNoteForProduct(detail, noteTitle)
        title = res.title
        body = res.body
        dirBatchLogs.value.push({
          text: `  └ 正文模板：${res.template?.title || '随机模板'}`,
          type: 'success',
        })
      } else {
        // 仅生成标题，跳过正文 LLM 调用
        title = noteTitle
        body = null
      }
      noteResult = { title, body }
      const doc = buildNoteDocx(title, body, shuffledTags)
      const docBlob = await Packer.toBlob(doc)
      folder.file('笔记内容.docx', docBlob)
      totalNotes++
      dirBatchLogs.value.push({ text: `  └ ${company} 笔记内容 ✓`, type: 'success' })
    } catch (e) {
      dirBatchLogs.value.push({ text: `  └ ${company} 笔记内容失败：${e.message}`, type: 'error' })
    }

    // 飞书同步（需要图片 file_token）
    if (feishuEnabled.value && noteResult) {
      const nowTs = Date.now()
      const fileTokens = []
      for (const { label, base64, ext = 'png' } of sortImagesForFeishu(images)) {
        try {
          const res = await uploadFeishuBitableImage({ base64, filename: `${label}.${ext}` })
          if (res?.file_token) fileTokens.push(res.file_token)
        } catch (e) {
          dirBatchLogs.value.push({ text: `  └ 图片上传飞书失败（${label}）：${e.message}`, type: 'warn' })
        }
      }
      feishuRecords[recordIndex] = {
        title: noteResult.title,
        body: noteResult.body,
        tags: Array.isArray(shuffledTags) ? shuffledTags.join('，') : (shuffledTags || ''),
        status: '待制作',
        error_info: '',
        scheduled_publish_time: scheduleTime,
        created_at: nowTs,
        updated_at: nowTs,
        file_tokens: fileTokens,
      }
    }
  }

  const activeProducts = new Set()
  let lastProductStartedAt = 0
  let recordIndex = 0
  const orderedCompanies = productDetails.map(item => item.company).filter(company => productImageMap[company])
  for (const company of orderedCompanies) {
    if (activeProducts.size >= 3) await Promise.race(activeProducts)
    // 所有商品共享启动间隔，补位任务也至少距上次启动 10 秒。
    while (lastProductStartedAt && Date.now() - lastProductStartedAt < 10000) {
      await new Promise(resolve => setTimeout(resolve, 10000 - (Date.now() - lastProductStartedAt)))
    }
    const scheduleTime = nextFeishuScheduleTime()
    const index = recordIndex++
    lastProductStartedAt = Date.now()
    const task = processProduct(company, scheduleTime, index)
      .catch(error => {
        dirBatchLogs.value.push({ text: `  └ ${company} 生成失败：${error.message}`, type: 'error' })
      })
      .finally(() => activeProducts.delete(task))
    activeProducts.add(task)
  }
  await Promise.all(activeProducts)
  batchHtmlCardMounted.value = false
  batchHtmlCardDetail.value = null
  batchImaDetail.value = null

  // ── 6. 下载 ZIP ─────────────────────────────────────────────────
  if (totalImages > 0 || totalNotes > 0) {
    try {
      const blob = await zip.generateAsync({ type: 'blob' })
      triggerBlobDownload(blob, `批量目录图-${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.zip`)
      const summary = [totalImages > 0 ? `${totalImages} 张图片` : '', totalNotes > 0 ? `${totalNotes} 份笔记` : ''].filter(Boolean).join('、')
      dirBatchLogs.value.push({ text: `✓ 已下载 ZIP，共 ${summary}`, type: 'success' })
    } catch (e) {
      dirBatchLogs.value.push({ text: `ZIP 生成失败：${e.message}`, type: 'error' })
    }
  } else {
    dirBatchLogs.value.push({ text: '无可生成的目录图或笔记内容', type: 'error' })
  }

  // ── 7. 飞书多维表格同步 ──────────────────────────────────────────
  const completedFeishuRecords = feishuRecords.filter(Boolean)
  if (feishuEnabled.value && completedFeishuRecords.length) {
    dirBatchLogs.value.push({ text: `同步飞书多维表格（${completedFeishuRecords.length} 条）...`, type: 'info' })
    try {
      await writeFeishuBitableRecords(completedFeishuRecords)
      dirBatchLogs.value.push({ text: `✓ 飞书多维表格写入成功，共 ${completedFeishuRecords.length} 条`, type: 'success' })
    } catch (e) {
      dirBatchLogs.value.push({ text: `飞书写入失败：${e.message}`, type: 'error' })
    }
  }

  dirBatchGenerating.value = false
}

async function onBatchGenerateNoteImages() {
  if (!selectedRowKeys.value.length) {
    message.warning('请先勾选商品')
    return
  }
  batchLogs.value = []
  batchDone.value = 0
  batchTotal.value = selectedRowKeys.value.length
  batchVisible.value = true
  batchGenerating.value = true

  let JSZip
  try {
    JSZip = await ensureJSZip()
  } catch (e) {
    message.error('JSZip 加载失败，请检查网络')
    batchGenerating.value = false
    return
  }

  const zip = new JSZip()
  let totalImages = 0

  for (const id of selectedRowKeys.value) {
    const product = list.value.find(p => p.id === id)
    const name = product?.company_name || `product-${id}`
    batchLogs.value.push({ text: `处理：${name}`, type: 'info' })
    try {
      const detail = await getProductDetail(id)
      const images = detail.xhs_images || []
      if (!images.length) {
        batchLogs.value.push({ text: `  └ 无小红书图片，跳过`, type: 'warn' })
        batchDone.value++
        continue
      }
      const folder = zip.folder(name)
      let imgDone = 0
      for (const [idx, url] of images.entries()) {
        try {
          const blob = await renderOne(url)
          folder.file(`${idx + 1}.png`, blob)
          imgDone++
          totalImages++
        } catch (e) {
          batchLogs.value.push({ text: `  └ 第 ${idx + 1} 张失败：${e.message}`, type: 'error' })
        }
      }
      batchLogs.value.push({ text: `  └ 完成 ${imgDone}/${images.length} 张`, type: imgDone === images.length ? 'success' : 'warn' })
    } catch (e) {
      batchLogs.value.push({ text: `  └ 加载失败：${e.message}`, type: 'error' })
    }
    batchDone.value++
  }

  if (totalImages > 0) {
    try {
      const blob = await zip.generateAsync({ type: 'blob' })
      triggerBlobDownload(blob, `批量笔记图-${new Date().toLocaleDateString('zh-CN').replace(/\//g, '-')}.zip`)
      batchLogs.value.push({ text: `✓ 已下载 ZIP，共 ${totalImages} 张`, type: 'success' })
    } catch (e) {
      batchLogs.value.push({ text: `ZIP 生成失败：${e.message}`, type: 'error' })
    }
  } else {
    batchLogs.value.push({ text: '无可生成的图片', type: 'error' })
  }
  batchGenerating.value = false
}

const statusOptions = [
  { label: '上架', value: 1 },
  { label: '下架', value: 0 },
]
const jobTypeOptions = ref([])

const columns = [
  { title: 'ID', dataIndex: 'id', width: 70, fixed: 'left' },
  { title: '公告名称', dataIndex: 'title', width: 240, ellipsis: true },
  { title: '单位', dataIndex: 'company_name', width: 160, ellipsis: true },
  { title: '人数', dataIndex: 'recruit_count', width: 90 },
  { title: '类型', dataIndex: 'job_type_name', width: 120 },
  { title: '报名时间', dataIndex: 'apply_time', width: 160 },
  { title: '笔试时间', dataIndex: 'written_exam_time', width: 140 },
  { title: '面试时间', dataIndex: 'interview_time', width: 140 },
  { title: '原文', key: 'source_url', width: 70 },
  { title: '状态', key: 'status', width: 80 },
  { title: '创建人', dataIndex: 'created_by_name', width: 100 },
  { title: '创建时间', key: 'created_at', width: 170 },
  { title: '操作', key: 'action', width: 180, fixed: 'right' },
]

async function fetchList() {
  const requestId = ++listRequestId
  loading.value = true
  try {
    const params = {
      keyword: keyword.value,
      job_type_id: filterJobTypeId.value,
      status: filterStatus.value,
    }
    if (filterExamReached.value === 'reached') {
      const pageSize = 100
      const first = await getProductList({ ...params, page: 1, pageSize })
      const all = [...(first.list || [])]
      const totalPages = Math.ceil(first.total / pageSize)
      for (let page = 2; page <= totalPages; page++) {
        if (requestId !== listRequestId) return
        const result = await getProductList({ ...params, page, pageSize })
        all.push(...(result.list || []))
      }
      if (requestId !== listRequestId) return
      const now = new Date()
      const matched = all.filter(item => isExamDateReached(item.written_exam_time, now))
      pagination.total = matched.length
      const offset = (pagination.current - 1) * pagination.pageSize
      list.value = matched.slice(offset, offset + pagination.pageSize)
    } else {
      const res = await getProductList({ ...params, page: pagination.current, pageSize: pagination.pageSize })
      if (requestId !== listRequestId) return
      list.value = res.list
      pagination.total = res.total
    }
  } catch (e) {
    if (requestId === listRequestId) message.error(e.message || '加载失败')
  } finally {
    if (requestId === listRequestId) loading.value = false
  }
}

async function fetchJobTypes() {
  try {
    const res = await getJobTypeList({ pageSize: 100 })
    jobTypeOptions.value = (res.list || []).map(t => ({ label: t.name, value: t.id }))
  } catch {}
}

function onSearch() {
  pagination.current = 1
  fetchList()
}

function onTableChange(pag) {
  pagination.current = pag.current
  pagination.pageSize = pag.pageSize
  fetchList()
}

function formatTime(ts) {
  if (!ts) return '-'
  return new Date(ts).toLocaleString('zh-CN', { hour12: false })
}

function goCreate() {
  router.push('/product/create')
}

function goEdit(id) {
  router.push(`/product/edit/${id}`)
}

function goDetail(id) {
  router.push(`/product/detail/${id}`)
}

async function onDelete(id) {
  try {
    await deleteProduct(id)
    message.success('删除成功')
    if (list.value.length === 1 && pagination.current > 1) pagination.current--
    fetchList()
  } catch (e) {
    message.error(e.message || '删除失败')
  }
}

// ---- 批量删除 ----
const batchDeleting = ref(false)

async function onBatchDelete() {
  const ids = [...selectedRowKeys.value]
  if (!ids.length) return
  Modal.confirm({
    title: `确定删除选中的 ${ids.length} 条商品？`,
    content: '删除后不可恢复，请谨慎操作。',
    okText: '确认删除',
    okType: 'danger',
    cancelText: '取消',
    onOk: async () => {
      batchDeleting.value = true
      let successCount = 0
      const errors = []
      for (const id of ids) {
        try {
          await deleteProduct(id)
          successCount++
        } catch (e) {
          errors.push(id)
        }
      }
      batchDeleting.value = false
      selectedRowKeys.value = []
      dirBatchOrderKeys.value = []
      pagination.current = 1
      if (errors.length === 0) {
        message.success(`已成功删除 ${successCount} 条商品`)
      } else {
        message.warning(`成功 ${successCount} 条，失败 ${errors.length} 条`)
      }
      fetchList()
    },
  })
}

// ---- 报名截止跟进 ----

/**
 * 从 apply_time 文本中提取截止日期（取最后一个 XX月XX日）
 * 支持：
 *   "06月05日 - 06月15日"  → 06月15日
 *   "06月07日截止"         → 06月07日
 *   "公告发布日 - 07月31日" → 07月31日
 */
function parseApplyEndDate(applyTime) {
  if (!applyTime) return null
  const matches = applyTime.match(/(\d{1,2})月(\d{1,2})日/g)
  if (!matches || matches.length === 0) return null
  const last = matches[matches.length - 1].match(/(\d{1,2})月(\d{1,2})日/)
  const month = parseInt(last[1])
  const day = parseInt(last[2])
  const now = new Date()
  let year = now.getFullYear()
  // 如果推算出来的日期比今天晚超过 180 天，说明是上一年的
  const candidate = new Date(year, month - 1, day)
  if (candidate - now > 180 * 24 * 60 * 60 * 1000) year -= 1
  return new Date(year, month - 1, day)
}

const expiredDrawerVisible = ref(false)
const expiredLoading = ref(false)
const expiredList = ref([])   // [{ ...product, endDate, daysAgo }]

const expiredCount = computed(() => expiredList.value.length)

async function fetchExpiredProducts() {
  expiredLoading.value = true
  try {
    // 拉全量（最多 2000 条），在前端解析截止日期
    const res = await getProductList({ page: 1, pageSize: 2000 })
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const result = []
    for (const p of res.list) {
      const endDate = parseApplyEndDate(p.apply_time)
      if (!endDate) continue
      endDate.setHours(0, 0, 0, 0)
      if (endDate < today) {
        const daysAgo = Math.round((today - endDate) / (24 * 60 * 60 * 1000))
        result.push({ ...p, endDate, daysAgo })
      }
    }
    // 截止越久排越前
    result.sort((a, b) => b.daysAgo - a.daysAgo)
    expiredList.value = result
  } catch (e) {
    message.error(e.message || '加载失败')
  } finally {
    expiredLoading.value = false
  }
}

const expiredColumns = [
  { title: '单位', dataIndex: 'company_name', width: 160, ellipsis: true },
  { title: '报名截止', dataIndex: 'apply_time', width: 160 },
  { title: '已截止天数', key: 'daysAgo', width: 110 },
  { title: '笔试时间', dataIndex: 'written_exam_time', width: 140 },
  { title: '操作', key: 'action', width: 80, fixed: 'right' },
]

onMounted(() => {
  fetchJobTypes()
  fetchList()
  fetchExpiredProducts()
})
</script>

<style scoped>
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  gap: 12px;
  flex-wrap: wrap;
}
.selection-bar {
  margin-bottom: 8px;
  padding: 6px 12px;
  background: #e6f4ff;
  border-radius: 4px;
  font-size: 13px;
  color: #1677ff;
}
.dir-batch-order-section {
  padding: 12px;
  background: #f8fbff;
  border: 1px solid #d6e8ff;
  border-radius: 8px;
}
.dir-batch-order-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}
.dir-batch-order-title {
  color: #1f1f1f;
  font-size: 13px;
  font-weight: 600;
}
.dir-batch-order-tip {
  margin-top: 3px;
  color: #7a8796;
  font-size: 12px;
}
.dir-batch-order-count {
  flex-shrink: 0;
  color: #1677ff;
  font-size: 12px;
}
.dir-batch-order-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 220px;
  overflow-y: auto;
  padding-right: 3px;
}
.dir-batch-order-item {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 4px 6px 4px 8px;
  background: #fff;
  border: 1px solid #e8eef5;
  border-radius: 6px;
  cursor: grab;
  user-select: none;
}
.dir-batch-order-item:active {
  cursor: grabbing;
}
.dir-batch-order-handle {
  color: #aab4c0;
  font-size: 15px;
  letter-spacing: -3px;
}
.dir-batch-order-index {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 24px;
  width: 24px;
  height: 24px;
  color: #1677ff;
  font-size: 12px;
  font-weight: 600;
  background: #e6f4ff;
  border-radius: 50%;
}
.dir-batch-order-name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  color: #333;
  font-size: 13px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dir-batch-diversity-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
}
.dir-batch-diversity-notice {
  margin-top: 10px;
  padding: 9px 12px;
  color: #31506f;
  font-size: 12px;
  line-height: 1.7;
  background: #f0f9ff;
  border: 1px solid #bae0ff;
  border-radius: 6px;
}
.card-preview-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  flex-wrap: wrap;
}
.card-preview-sample {
  padding: 6px 10px;
  background: #f5f5f5;
  border: 1px solid #eee;
  border-radius: 6px;
  font-size: 12px;
  color: #555;
}
.card-preview-tip {
  font-size: 12px;
  color: #999;
}
.card-preview-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(132px, 1fr));
  gap: 14px;
  max-height: 68vh;
  overflow-y: auto;
  padding-right: 4px;
}
.card-preview-item {
  border: 1px solid #f0f0f0;
  border-radius: 8px;
  padding: 8px;
  background: #fff;
}
.card-preview-item :deep(.ant-image) {
  display: block;
  width: 100%;
}
.card-preview-item :deep(.ant-image-img) {
  display: block;
  width: 100%;
  aspect-ratio: 3 / 4;
  object-fit: cover;
  border-radius: 6px;
  background: #f5f5f5;
}
.card-preview-name {
  margin-top: 6px;
  font-size: 12px;
  color: #555;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.card-preview-meta {
  margin-top: 3px;
  color: #8c8c8c;
  font-size: 11px;
  line-height: 1.35;
  text-align: center;
}
.batch-html-card-host {
  position: fixed;
  top: 0;
  left: -10000px;
  width: 720px;
  pointer-events: none;
}
</style>
