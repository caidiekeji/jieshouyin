<script setup lang="ts">
/**
 * 手工称重入车：无秤门店输入「5 位店内码 + 重量（千克）」。
 * 输满店内码即自动带出称重商品与千克单价，避免「码对了却不知道有没有这件商品」；
 * 内部把千克换算成克写进 EAN-13 称重码，走 lookup_weigh 统一计价。
 */
import { computed, ref, watch } from 'vue'
import { api, formatMoney } from '../api'
import type { ProductHit } from '../api'
import { useAppContext } from '../composables/useAppContext'

const { pushWeighToCart, showToast } = useAppContext()

const instoreCode = ref('')
const weightKg = ref('')
const product = ref<ProductHit | null>(null)
const lookupBusy = ref(false)
const busy = ref(false)
const open = ref(false)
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

/** 返回 13 位称重码；不满足时返回可直接提示的错误文案 */
function buildCode(): string | null {
  const code = instoreCode.value.trim()
  if (!/^\d{5}$/.test(code)) return '店内码必须是 5 位数字'
  if (!product.value) return '未找到该店内码对应的称重商品'
  if (grams.value <= 0 || grams.value > 99999) return '重量需在 0.001–99.999 千克之间'
  const body = `22${code}${String(grams.value).padStart(5, '0')}`
  return `${body}${checkDigit(body)}`
}

async function submit() {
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
    instoreCode.value = ''
    weightKg.value = ''
    product.value = null
    open.value = false
  } catch (e) {
    showToast(`称重商品未找到：${String(e)}`, true)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="weigh-entry">
    <button type="button" class="weigh-toggle" :aria-expanded="open" @click="open = !open">
      手工称重
    </button>
    <div v-if="open" class="weigh-form">
      <input v-model="instoreCode" class="input" inputmode="numeric" maxlength="5" placeholder="店内码 5 位" aria-label="称重商品店内码" />
      <input v-model="weightKg" class="input" inputmode="decimal" maxlength="6" placeholder="重量（千克）" aria-label="称重重量（千克）" />
      <!-- 码输满即回显商品与千克单价，重量随后给出预估金额，入车前就能核对价格 -->
      <div v-if="product" class="weigh-preview">
        <span class="weigh-name">{{ product.spu_name }}</span>
        <span>¥{{ formatMoney(product.price_cents) }}/千克</span>
        <span v-if="grams > 0">· {{ weightKg }} 千克 ≈ ¥{{ formatMoney(previewCents) }}</span>
      </div>
      <span v-else-if="lookupBusy" class="weigh-preview muted">正在查找商品…</span>
      <span v-else-if="instoreCode.trim().length === 5" class="weigh-preview error">该店内码不是称重商品</span>
      <button class="btn primary" :disabled="busy || !product" @click="submit">{{ busy ? '计价中…' : '加入购物车' }}</button>
    </div>
  </div>
</template>
