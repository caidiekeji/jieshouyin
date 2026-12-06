<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  api,
  formatMoney,
  type ProductRow,
  type SupplierRow,
  type PurchaseOrderRow,
  type PurchaseItemRow,
  type StocktakeRow,
  type StocktakeItemRow,
  type BookBreakdown,
  type LossRow,
  type LossItemRow
} from '../api'
import Icon from './Icon.vue'
import {
  CENTS_PER_YUAN,
  CURRENCY_DECIMALS,
  ERROR_DURATION_MS,
  ICON_SIZE,
  PAGE_SIZE,
  TOAST_DURATION_MS,
} from '../constants'

const tab = ref<'purchase' | 'stocktake' | 'loss'>('purchase')
const props = defineProps<{
  /** 二次授权：盘点调账前要求店长/管理员密码确认 */
  requestAuth?: (permission: string, title: string) => Promise<string>
}>()
const err = ref('')
const okMsg = ref('')

function fail(msg: unknown) {
  err.value = String(msg)
  okMsg.value = ''
  setTimeout(() => (err.value = ''), ERROR_DURATION_MS)
}
function done(msg: string) {
  okMsg.value = msg
  err.value = ''
  setTimeout(() => (okMsg.value = ''), TOAST_DURATION_MS)
}

// ===== 供应商 =====
const suppliers = ref<SupplierRow[]>([])
const showSupplier = ref(false)
const supForm = ref({ name: '', contact: '', phone: '' })

async function reloadSuppliers() {
  try {
    suppliers.value = await api.listSuppliers()
  } catch (e) {
    fail(e)
  }
}

async function addSupplier() {
  try {
    await api.createSupplier(
      supForm.value.name.trim(),
      supForm.value.contact.trim() || null,
      supForm.value.phone.trim() || null
    )
    supForm.value = { name: '', contact: '', phone: '' }
    done('供应商已创建')
    await reloadSuppliers()
  } catch (e) {
    fail(e)
  }
}

// ===== 采购单 =====
const pos = ref<PurchaseOrderRow[]>([])
const showCreatePo = ref(false)
const poSupplierId = ref<number | null>(null)
const poLines = ref<{ sku_id: number; name: string; qty: number; cost: string }[]>([])
const poSearch = ref('')
const poCandidates = ref<ProductRow[]>([])

async function reloadPos() {
  try {
    pos.value = await api.listPurchaseOrders()
  } catch (e) {
    fail(e)
  }
}

async function searchForPo() {
  try {
    poCandidates.value = await api.listProducts(poSearch.value.trim(), PAGE_SIZE.LOOKUP)
  } catch (e) {
    fail(e)
  }
}

function addPoLine(p: ProductRow) {
  if (poLines.value.some((l) => l.sku_id === p.sku_id)) return
  poLines.value.push({ sku_id: p.sku_id, name: p.name, qty: 1, cost: (p.cost_price_cents / CENTS_PER_YUAN).toFixed(CURRENCY_DECIMALS) })
  poCandidates.value = []
  poSearch.value = ''
}

function removePoLine(i: number) {
  poLines.value.splice(i, 1)
}

const poTotalCents = computed(() =>
  poLines.value.reduce((s, l) => s + l.qty * Math.round(parseFloat(l.cost || '0') * CENTS_PER_YUAN), 0)
)

async function submitPo() {
  if (poSupplierId.value == null) return fail('请选择供应商')
  if (!poLines.value.length) return fail('请添加采购明细')
  // 提交前先在前端拦掉脏数据：数量必须为正整数、单价必须是非负数字，
  // 否则后端整单事务会失败，用户只能看到一句笼统错误。
  for (const l of poLines.value) {
    if (!Number.isInteger(l.qty) || l.qty <= 0) {
      return fail(`${l.name} 的采购数量必须是大于 0 的整数`)
    }
    const cost = Number(l.cost)
    if (l.cost === '' || !Number.isFinite(cost) || cost < 0) {
      return fail(`${l.name} 的采购单价必须是不小于 0 的数字`)
    }
  }
  try {
    const poNo = await api.createPurchaseOrder(
      poSupplierId.value,
      poLines.value.map((l) => ({
        sku_id: l.sku_id,
        ordered_qty: l.qty,
        unit_cost_cents: Math.round(Number(l.cost) * CENTS_PER_YUAN)
      }))
    )
    showCreatePo.value = false
    poLines.value = []
    done(`采购单 ${poNo} 已创建`)
    await reloadPos()
  } catch (e) {
    fail(e)
  }
}

// 验收
const receivePo = ref<string | null>(null)
const receiveRows = ref<PurchaseItemRow[]>([])
const receiveQty = ref<Record<number, string>>({})

async function openReceive(poNo: string) {
  try {
    receiveRows.value = await api.getPurchaseItems(poNo)
    // 不预填订购数：验收必须逐行核对（默认全收会让漏检/短装被直接入账）。
    receiveQty.value = {}
    receivePo.value = poNo
  } catch (e) {
    fail(e)
  }
}

async function submitReceive() {
  if (receivePo.value == null) return
  try {
    const rows = receiveRows.value.map((r) => {
      const already = r.received_qty ?? 0
      const raw = receiveQty.value[r.item_id]
      if (raw === undefined || String(raw).trim() === '') {
        // 已收齐的行可以不填（本次为 0）；未收齐的行必须逐行核对，不能默认全收。
        if (already >= r.ordered_qty) return { item_id: r.item_id, received_qty: 0 }
        throw new Error(`${r.product_name} 未填写本次实收数量`)
      }
      const n = Number(raw)
      if (!Number.isInteger(n) || n < 0) throw new Error(`${r.product_name} 实收数量必须是不小于 0 的整数`)
      return { item_id: r.item_id, received_qty: n }
    })
    await api.receivePurchase(receivePo.value, rows)
    receivePo.value = null
    done('验收完成，库存已入账')
    await reloadPos()
  } catch (e) {
    fail(e)
  }
}

// ===== 盘点 =====
const stocktakes = ref<StocktakeRow[]>([])
const showCreateSt = ref(false)
const stSearch = ref('')
const stCandidates = ref<ProductRow[]>([])
const stLines = ref<{ sku_id: number; name: string }[]>([])

async function reloadStocktakes() {
  try {
    stocktakes.value = await api.listStocktakes()
  } catch (e) {
    fail(e)
  }
}

async function searchForSt() {
  try {
    stCandidates.value = await api.listProducts(stSearch.value.trim(), PAGE_SIZE.LOOKUP)
  } catch (e) {
    fail(e)
  }
}

function addStLine(p: ProductRow) {
  if (stLines.value.some((l) => l.sku_id === p.sku_id)) return
  stLines.value.push({ sku_id: p.sku_id, name: p.name })
  stCandidates.value = []
  stSearch.value = ''
}

function removeStLine(i: number) {
  stLines.value.splice(i, 1)
}

async function submitSt() {
  if (!stLines.value.length) return fail('请添加盘点商品')
  try {
    const taskNo = await api.createStocktake(stLines.value.map((l) => l.sku_id))
    showCreateSt.value = false
    stLines.value = []
    done(`盘点任务 ${taskNo} 已创建`)
    await reloadStocktakes()
  } catch (e) {
    fail(e)
  }
}

/** 当前年月 YYYY-MM，作为月度盘点归属期间默认值。 */
function currentPeriod(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
const stPeriod = ref(currentPeriod())

/** 按默认范围生成盘点：在售非服务类、有库存或被冻结的全部 SKU。
 *  桌面端无常驻服务，月度盘点由用户手动触发，不设定时器。 */
async function createAutoSt() {
  try {
    const taskNo = await api.createStocktakeAuto(stPeriod.value.trim() || null)
    done(`盘点任务 ${taskNo} 已创建（全范围${stPeriod.value.trim() ? ' · ' + stPeriod.value.trim() : ''}）`)
    await reloadStocktakes()
  } catch (e) {
    fail(e)
  }
}

/** 账面构成分解：点开某行查看期初/入库/出库/报损/调整/待处理冻结。 */
const breakdownSku = ref<number | null>(null)
const breakdown = ref<BookBreakdown | null>(null)
async function openBreakdown(row: StocktakeItemRow) {
  try {
    breakdown.value = await api.bookBreakdown(row.sku_id)
    breakdownSku.value = row.sku_id
  } catch (e) {
    fail(e)
  }
}

// ===== 报损单 =====
const losses = ref<LossRow[]>([])
const showCreateLoss = ref(false)
const lossSearch = ref('')
const lossCandidates = ref<ProductRow[]>([])
const lossLines = ref<{ sku_id: number; name: string; qty: number; reason: string }[]>([])
const lossReason = ref('')
const lossDetail = ref<string | null>(null)
const lossDetailRows = ref<LossItemRow[]>([])

async function reloadLosses() {
  try {
    losses.value = await api.listLosses()
  } catch (e) {
    fail(e)
  }
}

async function searchForLoss() {
  try {
    lossCandidates.value = await api.listProducts(lossSearch.value.trim(), PAGE_SIZE.LOOKUP)
  } catch (e) {
    fail(e)
  }
}

function addLossLine(p: ProductRow) {
  if (lossLines.value.some((l) => l.sku_id === p.sku_id)) return
  lossLines.value.push({ sku_id: p.sku_id, name: p.name, qty: 1, reason: '' })
  lossCandidates.value = []
  lossSearch.value = ''
}

async function submitLoss() {
  if (!lossLines.value.length) return fail('请添加报损商品')
  try {
    const items = lossLines.value.map((l) => ({
      sku_id: l.sku_id,
      qty: l.qty,
      reason: l.reason.trim() || null
    }))
    const lossNo = await api.createLoss(items, lossReason.value.trim() || null)
    showCreateLoss.value = false
    lossLines.value = []
    lossReason.value = ''
    done(`报损单 ${lossNo} 已创建（待处理，库存已冻结）`)
    await reloadLosses()
  } catch (e) {
    fail(e)
  }
}

async function confirmLoss(lossNo: string) {
  try {
    await api.confirmLoss(lossNo)
    done(`报损单 ${lossNo} 已确认，库存已扣减`)
    if (lossDetail.value === lossNo) lossDetail.value = null
    await reloadLosses()
  } catch (e) {
    fail(e)
  }
}

async function cancelLoss(lossNo: string) {
  try {
    await api.cancelLoss(lossNo)
    done(`报损单 ${lossNo} 已取消，冻结已释放`)
    if (lossDetail.value === lossNo) lossDetail.value = null
    await reloadLosses()
  } catch (e) {
    fail(e)
  }
}

async function openLossDetail(lossNo: string) {
  try {
    lossDetailRows.value = await api.getLossItems(lossNo)
    lossDetail.value = lossNo
  } catch (e) {
    fail(e)
  }
}

// 录数 / 审批
const countTask = ref<string | null>(null)
const countRows = ref<StocktakeItemRow[]>([])
const countQty = ref<Record<number, string>>({})
const approveTask = ref<string | null>(null)

async function openCount(taskNo: string) {
  try {
    countRows.value = await api.getStocktakeItems(taskNo)
    countQty.value = {}
    countTask.value = taskNo
  } catch (e) {
    fail(e)
  }
}

async function submitCount() {
  if (countTask.value == null) return
  try {
    // 盘点必须逐行录数：漏行会被后端按账面值处理，等于把漏盘当成零差异审批。
    const missing = countRows.value.filter((r) => {
      const raw = countQty.value[r.item_id]
      return raw === undefined || String(raw).trim() === ''
    })
    if (missing.length) throw new Error(`还有 ${missing.length} 行未录实盘数，请全部填写后再提交`)
    const counts = countRows.value.map((r) => {
      const n = Number(countQty.value[r.item_id])
      if (!Number.isInteger(n) || n < 0) throw new Error(`${r.product_name} 的实盘数必须是不小于 0 的整数`)
      // 后端按 sku_id 匹配盘点明细；此前误传 item_id 导致非同序 SKU 报「不含 SKU」。
      return { sku_id: r.sku_id, counted_qty: n }
    })
    await api.recordCount(countTask.value, counts)
    countTask.value = null
    done('实盘已录入，待审批')
    await reloadStocktakes()
  } catch (e) {
    fail(e)
  }
}

async function openApprove(taskNo: string) {
  try {
    approveTask.value = taskNo
    countRows.value = await api.getStocktakeItems(taskNo)
  } catch (e) {
    fail(e)
  }
}

async function submitApprove() {
  if (approveTask.value == null) return
  try {
    // 调账影响库存资产，必须由店长/管理员二次确认后再提交。
    if (props.requestAuth) await props.requestAuth('stocktake.approve', '盘点调账授权')
    await api.approveStocktake(approveTask.value)
    approveTask.value = null
    done('盘点已审批，库存差异已调整')
    await reloadStocktakes()
  } catch (e) {
    if (String(e) !== '已取消二次授权') fail(e)
  }
}

onMounted(() => {
  reloadSuppliers()
  reloadPos()
  reloadStocktakes()
  reloadLosses()
})
</script>



<template>
  <main class="main-simple">
    <div class="page-head">
      <h2>采购与盘点</h2>
      <div class="seg" role="tablist">
        <button :class="['seg-btn', { active: tab === 'purchase' }]" role="tab" :aria-selected="tab === 'purchase'" @click="tab = 'purchase'">采购入库</button>
        <button :class="['seg-btn', { active: tab === 'stocktake' }]" role="tab" :aria-selected="tab === 'stocktake'" @click="tab = 'stocktake'">库存盘点</button>
        <button :class="['seg-btn', { active: tab === 'loss' }]" role="tab" :aria-selected="tab === 'loss'" @click="tab = 'loss'">报损单</button>
      </div>
    </div>

    <p v-if="err" class="error">{{ err }}</p>
    <p v-if="okMsg" class="ok-msg">{{ okMsg }}</p>

    <!-- 采购入库 -->
    <template v-if="tab === 'purchase'">
      <div class="toolbar">
        <button class="btn" @click="showSupplier = !showSupplier">供应商</button>
        <button class="btn primary" @click="showCreatePo = !showCreatePo">新建采购单</button>
      </div>

      <div v-if="showSupplier" class="data-section">
        <h3>供应商</h3>
        <div class="chip-row">
          <span v-for="s in suppliers" :key="s.supplier_id" class="chip">
            {{ s.name }}<span v-if="s.contact" class="muted small">（{{ s.contact }}）</span>
          </span>
        </div>
        <div class="form-row">
          <input v-model="supForm.name" class="input" placeholder="供应商名称" />
          <input v-model="supForm.contact" class="input" placeholder="联系人" />
          <input v-model="supForm.phone" class="input" placeholder="电话" />
          <button class="btn" @click="addSupplier">添加</button>
        </div>
      </div>

      <div v-if="showCreatePo" class="data-section">
        <h3>新建采购单</h3>
        <div class="form-row mb-2">
          <select v-model="poSupplierId" class="input">
            <option :value="null" disabled>选择供应商</option>
            <option v-for="s in suppliers" :key="s.supplier_id" :value="s.supplier_id">{{ s.name }}</option>
          </select>
        </div>
        <div class="form-row mb-2">
          <input v-model="poSearch" class="input" placeholder="搜索商品加入采购单" @keyup.enter="searchForPo" />
          <button class="btn" @click="searchForPo">搜索</button>
        </div>
        <button v-for="p in poCandidates" :key="p.sku_id" type="button" class="candidate" @click="addPoLine(p)">
          {{ p.name }}（库存 {{ p.qty }}）
        </button>
        <table class="tbl" v-if="poLines.length">
          <thead>
            <tr><th>商品</th><th class="num-cell">数量</th><th class="num-cell">单价（元）</th><th><span class="sr-only">操作</span></th></tr>
          </thead>
          <tbody>
            <tr v-for="(l, i) in poLines" :key="l.sku_id">
              <td>{{ l.name }}</td>
              <td class="num-cell"><input v-model.number="l.qty" class="input input-sm" type="number" min="1" aria-label="采购数量" /></td>
              <td class="num-cell"><input v-model="l.cost" class="input input-sm" aria-label="采购单价（元）" /></td>
              <td><button class="btn btn-sm ghost danger-text" aria-label="移除该商品" @click="removePoLine(i)"><Icon name="close" :size="ICON_SIZE.sm" /></button></td>
            </tr>
          </tbody>
        </table>
        <p class="total-inline">采购金额合计：<strong>¥{{ formatMoney(poTotalCents) }}</strong></p>
        <button class="btn primary" @click="submitPo">创建采购单</button>
      </div>

      <div class="data-section">
        <h3>采购单</h3>
        <!-- 触屏卡片化：单号 + 状态进标题行，验收按钮整宽 -->
        <div class="tcard-list">
          <div v-for="o in pos" :key="o.po_no" class="tcard">
            <div class="tcard-head">
              <span class="mono tcard-code">{{ o.po_no }}</span>
              <span>{{ o.status === 'RECEIVED' ? '已验收' : o.status === 'PARTIAL_RECEIVED' ? '部分收货' : '待验收' }}</span>
            </div>
            <div class="tcard-line"><span class="tcard-key">供应商</span><span class="tcard-value">{{ o.supplier_name }}</span></div>
            <div class="tcard-line"><span class="tcard-key">明细</span><span class="tcard-value">{{ o.item_count }} 行 · 金额 ¥{{ formatMoney(o.total_cents) }}</span></div>
            <div v-if="o.status === 'DRAFT' || o.status === 'PARTIAL_RECEIVED'" class="tcard-actions">
              <button class="btn" @click="openReceive(o.po_no)">验收</button>
            </div>
          </div>
          <div v-if="!pos.length" class="empty">暂无采购单，用上方表单录入第一笔采购</div>
        </div>
      </div>

      <div v-if="receivePo" class="data-section">
        <h3>验收：{{ receivePo }}</h3>
        <table class="tbl">
          <thead><tr><th>商品</th><th class="num-cell">订购</th><th class="num-cell">已收</th><th class="num-cell">本次实收</th></tr></thead>
          <tbody>
            <tr v-for="r in receiveRows" :key="r.item_id">
              <td>{{ r.product_name }}</td>
              <td class="num-cell">{{ r.ordered_qty }}</td>
              <td class="num-cell">{{ r.received_qty ?? 0 }}</td>
              <td class="num-cell"><input v-model="receiveQty[r.item_id]" class="input input-sm" type="number" min="0" :placeholder="`待收 ${Math.max(0, r.ordered_qty - (r.received_qty ?? 0))}`" aria-label="本次实收数量" /></td>
            </tr>
          </tbody>
        </table>
        <div class="form-row">
          <button class="btn primary" @click="submitReceive">确认验收</button>
          <button class="btn ghost" @click="receivePo = null">取消</button>
        </div>
      </div>
    </template>

    <!-- 库存盘点 -->
    <template v-else-if="tab === 'stocktake'">
      <div class="toolbar">
        <button class="btn primary" @click="showCreateSt = !showCreateSt">指定商品盘点</button>
        <input v-model="stPeriod" class="input input-sm" type="month" aria-label="盘点归属月份" />
        <button class="btn" @click="createAutoSt">按全范围生成</button>
        <span class="muted small">全范围 = 在库未售商品 + 冻结库存（待处理报损）</span>
      </div>

      <div v-if="showCreateSt" class="data-section">
        <h3>新建盘点任务</h3>
        <div class="form-row mb-2">
          <input v-model="stSearch" class="input" placeholder="搜索商品加入盘点" @keyup.enter="searchForSt" />
          <button class="btn" @click="searchForSt">搜索</button>
        </div>
        <button v-for="p in stCandidates" :key="p.sku_id" type="button" class="candidate" @click="addStLine(p)">
          {{ p.name }}（账面 {{ p.qty }}）
        </button>
        <div class="chip-row" v-if="stLines.length">
          <span v-for="(l, i) in stLines" :key="l.sku_id" class="chip">
            {{ l.name }}
            <button class="btn btn-sm ghost danger-text" aria-label="移除该商品" @click="removeStLine(i)"></button>
          </span>
        </div>
        <button class="btn primary" @click="submitSt">创建任务</button>
      </div>

      <div class="data-section">
        <h3>盘点任务</h3>
        <!-- 触屏卡片化：任务号 + 状态进标题行，录实盘/审批按钮整宽 -->
        <div class="tcard-list">
          <div v-for="t in stocktakes" :key="t.task_no" class="tcard">
            <div class="tcard-head">
              <span class="mono tcard-code">{{ t.task_no }}</span>
              <span>{{ t.status === 'DRAFT' ? '待录数' : t.status === 'DIFF_REVIEW' ? '待审批' : '已调整' }}</span>
            </div>
            <div class="tcard-line"><span class="tcard-key">商品数</span><span class="tcard-value">{{ t.item_count }}</span></div>
            <div class="tcard-line"><span class="tcard-key">来源/期间</span><span class="tcard-value">{{ t.source === 'MONTHLY' ? '月度' : '手动' }}<span v-if="t.period"> · {{ t.period }}</span></span></div>
            <div v-if="t.status === 'DRAFT' || t.status === 'DIFF_REVIEW'" class="tcard-actions">
              <button v-if="t.status === 'DRAFT'" class="btn" @click="openCount(t.task_no)">录实盘</button>
              <button v-if="t.status === 'DIFF_REVIEW'" class="btn" @click="openApprove(t.task_no)">审批调账</button>
            </div>
          </div>
          <div v-if="!stocktakes.length" class="empty">暂无盘点任务，点击上方按钮生成</div>
        </div>
      </div>

      <div v-if="countTask" class="data-section">
        <h3>录实盘：{{ countTask }}</h3>
        <p class="muted small">账面 = 期初 + 入库 − 出库 − 已确认报损 ± 调整 − 待处理报损冻结。点商品名可看构成。</p>
        <table class="tbl">
          <thead><tr><th>商品</th><th class="num-cell">账面</th><th class="num-cell">实盘</th></tr></thead>
          <tbody>
            <tr v-for="r in countRows" :key="r.item_id">
              <td><button class="link" @click="openBreakdown(r)">{{ r.product_name }}</button></td>
              <td class="num-cell">{{ r.book_qty }}</td>
              <td class="num-cell"><input v-model="countQty[r.item_id]" class="input input-sm" type="number" placeholder="实盘数" aria-label="实盘数量" /></td>
            </tr>
          </tbody>
        </table>
        <div v-if="breakdownSku !== null && breakdown" class="data-section breakdown-card">
          <h4>账面构成 · SKU {{ breakdownSku }}</h4>
          <p class="muted small">期初 {{ breakdown.opening }} ＋ 入库 {{ breakdown.purchase_in }} − 出库 {{ Math.abs(breakdown.outbound) }} − 已确认报损 {{ Math.abs(breakdown.confirmed_loss) }} ± 调整 {{ breakdown.adjustment }} − 待处理报损 {{ breakdown.pending_loss }} ＝ <strong>{{ breakdown.book_qty }}</strong></p>
          <button class="btn btn-sm ghost" @click="breakdownSku = null">收起</button>
        </div>
        <div class="form-row">
          <button class="btn primary" @click="submitCount">提交实盘</button>
          <button class="btn ghost" @click="countTask = null">取消</button>
        </div>
      </div>

      <div v-if="approveTask" class="data-section">
        <h3>审批调账：{{ approveTask }}</h3>
        <table class="tbl">
          <thead><tr><th>商品</th><th class="num-cell">账面</th><th class="num-cell">实盘</th><th class="num-cell">差异</th></tr></thead>
          <tbody>
            <tr v-for="r in countRows" :key="r.item_id">
              <td>{{ r.product_name }}</td>
              <td class="num-cell">{{ r.book_qty }}</td>
              <td class="num-cell">{{ r.counted_qty ?? '—' }}</td>
              <td class="num-cell" :class="{ 'warning-text': (r.diff_qty ?? 0) !== 0 }">{{ r.diff_qty ?? 0 }}</td>
            </tr>
          </tbody>
        </table>
        <div class="form-row">
          <button class="btn primary" @click="submitApprove">确认审批</button>
          <button class="btn ghost" @click="approveTask = null">取消</button>
        </div>
      </div>
    </template>

    <!-- 报损单 -->
    <template v-else>
      <div class="toolbar">
        <button class="btn primary" @click="showCreateLoss = !showCreateLoss">新建报损单</button>
        <span class="muted small">待处理报损冻结库存，确认后才写报损流水扣减</span>
      </div>

      <div v-if="showCreateLoss" class="data-section">
        <h3>新建报损单</h3>
        <div class="form-row mb-2">
          <input v-model="lossSearch" class="input" placeholder="搜索商品加入报损" @keyup.enter="searchForLoss" />
          <button class="btn" @click="searchForLoss">搜索</button>
        </div>
        <button v-for="p in lossCandidates" :key="p.sku_id" type="button" class="candidate" @click="addLossLine(p)">
          {{ p.name }}（库存 {{ p.qty }}）
        </button>
        <table class="tbl" v-if="lossLines.length">
          <thead><tr><th>商品</th><th class="num-cell">报损数量</th><th>原因</th><th><span class="sr-only">操作</span></th></tr></thead>
          <tbody>
            <tr v-for="(l, i) in lossLines" :key="l.sku_id">
              <td>{{ l.name }}</td>
              <td class="num-cell"><input v-model.number="l.qty" class="input input-sm" type="number" min="1" aria-label="报损数量" /></td>
              <td><input v-model="l.reason" class="input input-sm" placeholder="如 破损报废" aria-label="报损原因" /></td>
              <td><button class="btn btn-sm ghost danger-text" aria-label="移除该商品" @click="lossLines.splice(i, 1)"><Icon name="close" :size="ICON_SIZE.sm" /></button></td>
            </tr>
          </tbody>
        </table>
        <div class="form-row mb-2">
          <input v-model="lossReason" class="input" placeholder="整单原因（可选）" />
        </div>
        <button class="btn primary" @click="submitLoss">创建报损单</button>
      </div>

      <div class="data-section">
        <h3>报损单</h3>
        <table class="tbl">
          <thead>
            <tr><th>单号</th><th class="num-cell">明细/数量</th><th>原因</th><th>状态</th><th>操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="o in losses" :key="o.loss_no">
              <td class="mono">{{ o.loss_no }}</td>
              <td class="num-cell">{{ o.item_count }} 行 / {{ o.total_qty }}</td>
              <td>{{ o.reason ?? '—' }}</td>
              <td>{{ o.status === 'PENDING' ? '待处理' : o.status === 'CONFIRMED' ? '已确认' : '已取消' }}</td>
              <td>
                <button class="btn btn-sm" @click="openLossDetail(o.loss_no)">明细</button>
                <template v-if="o.status === 'PENDING'">
                  <button class="btn btn-sm primary" @click="confirmLoss(o.loss_no)">确认报损</button>
                  <button class="btn btn-sm ghost" @click="cancelLoss(o.loss_no)">取消</button>
                </template>
              </td>
            </tr>
            <tr v-if="!losses.length"><td colspan="5" class="empty">暂无报损单，点击上方「新建报损单」录入</td></tr>
          </tbody>
        </table>
      </div>

      <div v-if="lossDetail" class="data-section">
        <h3>报损明细：{{ lossDetail }}</h3>
        <table class="tbl">
          <thead><tr><th>商品</th><th class="num-cell">数量</th><th>原因</th></tr></thead>
          <tbody>
            <tr v-for="r in lossDetailRows" :key="r.id">
              <td>{{ r.product_name }}</td>
              <td class="num-cell">{{ r.qty }}</td>
              <td>{{ r.reason ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
        <button class="btn ghost" @click="lossDetail = null">收起</button>
      </div>
    </template>
  </main>
</template>
