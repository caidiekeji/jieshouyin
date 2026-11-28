<script setup lang="ts">
/**
 * 手工称重（无秤门店）：与分类同一行的「手工称重」按钮，点开弹窗输入 5 位店内码，
 * 自动带出称重商品与千克单价；录入重量后可打印价签码（22 前缀 EAN-13）或直接加入购物车。
 */
import { computed, ref, watch } from 'vue'
import { api, formatMoney } from '../api'
import type { ProductHit } from '../api'
import { useAppContext } from '../composables/useAppContext'
import UiButton from './UiButton.vue'
import UiModal from './UiModal.vue'

const { pushWeighToCart, showToast } = useAppContext()

const open = ref(false)
const instoreCode = ref('')
const weightKg = ref('')
const product = ref<ProductHit | null>(null)
const lookupBusy = ref(false)
const busy = ref(false)
const printedCode = ref('')
let lookupTimer: ReturnType<typeof setTimeout> | null = null

/** 与后端 ean13_check_digit 同算法：右起偶位 ×3、奇位 ×1 */
function checkDigit(body: string): number {
  let sum = 0
  for (let i = body.length - 1, rightIndex = 0; i >= 0; i--, rightIndex++) {
    const d = Number(body[i])
    sum += d * (rightIndex % 2 === 0 ? 3 : 1)
  }
  return (10 - (sum % 10)) % 10
}

/** 千克 → 克（条码以克为单位，1–5 位） */
const grams = computed(() => {
  const n = Number(weightKg.value)
  if (!Number.isFinite(n) || n <= 0) return 0
  return Math.round(n * 1000)
})
const previewCents = computed(() =>
  product.value && grams.value > 0
    ? Math.ceil((product.value.price_cents * grams.value) / 1000)
    : 0
)

// 输满 5 位店内码自动检索：只有称重商品可用，普通条码商品走扫码区
watch(instoreCode, (raw) => {
  product.value = null
  printedCode.value = ''
  if (lookupTimer) { clearTimeout(lookupTimer); lookupTimer = null }
  const code = raw.trim()
  if (!/^\d{5}$/.test(code)) { lookupBusy.value = false; return }
  lookupBusy.value = true
  lookupTimer = setTimeout(async () => {
    try {
      // lookup_product 走收银权限且检索 barcode/店内码/名称；再用店内码精确匹配，避免撞名
      const rows = await api.lookup(code)
      product.value = rows.find((r) => r.instore_code === code && r.is_weighed) ?? null
    } catch {
      product.value = null
    } finally {
      lookupBusy.value = false
    }
  }, 180)
})

// 重量变动后旧价签码失效，避免继续展示上一次打印结果
watch(weightKg, () => {
  printedCode.value = ''
})

/** 返回 13 位称重码；不满足时返回可直接提示的错误文案 */
function buildCode(): string | null {
  const code = instoreCode.value.trim()
  if (!/^\d{5}$/.test(code)) return '店内码必须是 5 位数字'
  if (!product.value) return '未找到该店内码对应的称重商品'
  if (grams.value <= 0 || grams.value > 99999) return '重量需在 0.001–99.999 千克之间'
  const body = `22${code}${String(grams.value).padStart(5, '0')}`
  return `${body}${checkDigit(body)}`
}

function reset() {
  instoreCode.value = ''
  weightKg.value = ''
  product.value = null
  printedCode.value = ''
}

function close() {
  open.value = false
  reset()
}

async function addToCart() {
  if (busy.value) return
  const code = buildCode()
  if (!code) return
  if (!/^\d{13}$/.test(code)) {
    showToast(code, true)
    return
  }
  busy.value = true
  try {
    const hit = await api.lookupWeigh(code)
    pushWeighToCart(hit)
    close()
  } catch (e) {
    showToast(`称重商品未找到：${String(e)}`, true)
  } finally {
    busy.value = false
  }
}

/** 打印价签：后端按称重码重建称重码并发送打印机，返回实际打印的 13 位码 */
async function printLabel() {
  if (busy.value) return
  const code = buildCode()
  if (!code) return
  if (!/^\d{13}$/.test(code)) {
    showToast(code, true)
    return
  }
  busy.value = true
  try {
    printedCode.value = await api.printWeighLabel(code)
    showToast(`价签已打印：${printedCode.value}`)
  } catch (e) {
    showToast(`价签打印失败：${String(e)}`, true)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <button type="button" class="pos-cat" @click="open = true">手工称重</button>
  <UiModal :open="open" title="手工称重" size="sm" @close="close">
    <div class="weigh-grid">
      <label class="field-label">店内码（5 位）
        <input v-model="instoreCode" class="input" inputmode="numeric" maxlength="5" placeholder="如 00123" aria-label="称重商品店内码" />
      </label>
      <label class="field-label">重量（千克）
        <input v-model="weightKg" class="input" inputmode="decimal" maxlength="6" placeholder="如 0.500" aria-label="称重重量（千克）" />
      </label>
      <div v-if="product" class="weigh-info">
        <span class="weigh-name">{{ product.spu_name }}</span>
        <span>¥{{ formatMoney(product.price_cents) }}/千克</span>
        <span v-if="grams > 0">· {{ weightKg }} 千克 ≈ ¥{{ formatMoney(previewCents) }}</span>
      </div>
      <div v-else-if="lookupBusy" class="weigh-info">正在查找商品…</div>
      <div v-else-if="instoreCode.trim().length === 5" class="weigh-info error">该店内码不是称重商品</div>
      <div v-else class="weigh-info">输入 5 位店内码后自动带出商品与单价</div>
      <div v-if="printedCode" class="weigh-info">已打印价签码：<strong>{{ printedCode }}</strong></div>
    </div>
    <template #actions>
      <UiButton variant="ghost" @click="close">取消</UiButton>
      <UiButton variant="ghost" :disabled="busy || !product" @click="printLabel">{{ busy ? '处理中…' : '打印价签' }}</UiButton>
      <UiButton variant="primary" :disabled="busy || !product" @click="addToCart">加入购物车</UiButton>
    </template>
  </UiModal>
</template>

<style scoped>
/* 手工称重弹窗：两列字段 + 整行商品回显；输入高度跟随通用按钮档位，触屏端自动抬到 48px */
.weigh-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-3); }
.weigh-grid .input { height: var(--btn-h-md); }
.weigh-info {
  grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: var(--space-1) var(--space-2);
  font-size: var(--font-sm); color: var(--text-muted);
}
.weigh-name { color: var(--text); font-weight: 600; }
.weigh-info.error { color: var(--danger); }
</style>
