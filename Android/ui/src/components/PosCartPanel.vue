<script setup lang="ts">
/**
 * 收银购物车/结算组件（可复用）：会员、优惠、支付、挂单与小票。
 * 行业页面只决定它与商品区的排列方式；餐饮/养生的专属行操作保留在组件内按行业开关。
 */
import { useAppContext } from '../composables/useAppContext'
import { ICON_SIZE } from '../constants'
import type { CartLine } from '../api'
import Icon from './Icon.vue'
import Checkbox from './Checkbox.vue'

const {
  ICON_SIZE: ctxIconSize,
  activeTable,
  addPaySplit,
  cart,
  cartOpen,
  cashTendered,
  changeQty,
  channelEnabled,
  clearCart,
  clearCoupon,
  couponCode,
  couponHint,
  couponRecoverable,
  effectivePrice,
  enterMixedMode,
  formatMoney,
  industry,
  lastOrder,
  memberBalances,
  memberId,
  nativeMode,
  onDutyTechnicians,
  openCouponDialog,
  openMemberDialog,
  openParkDialog,
  payAuthCode,
  payChannel,
  payCodeInput,
  payMethods,
  payMode,
  payShortfall,
  paySplits,
  payableAmount,
  paying,
  printAuto,
  printReceipt,
  productImageSrc,
  quote,
  rebindTableMember,
  removePaySplit,
  returnTableLine,
  selectPayChannel,
  setLineQty,
  submitCheckout,
  submitTableOrder,
  tableSentQty,
} = useAppContext()
const iconSize = ctxIconSize ?? ICON_SIZE

/** 行金额：称重行 qty 为克、单价为每千克，按克折算并向上取整到分；贴标金额行直接采信条码金额 */
function lineTotal(l: CartLine) {
  if (l.weighed) return Math.ceil((l.unit_price_cents * l.qty) / 1000)
  if (l.weighed_amount_cents != null) return l.weighed_amount_cents
  return l.qty * effectivePrice(l)
}
/** 克重转千克展示（去掉多余的尾随 0） */
function kgText(grams: number) {
  return (grams / 1000).toFixed(3).replace(/\.?0+$/, '')
}
</script>

<template>
  <!-- 手机档抽屉遮罩：点空白处收起，避免全高抽屉挡住商品区后无路可退 -->
  <div v-if="cartOpen" class="cart-scrim" @click="cartOpen = false"></div>
  <section class="panel cart-panel" :class="{ 'cart-open': cartOpen }">
    <h3>
      购物车 <span class="badge">{{ cart.length }}</span>
      <button class="btn ghost btn-sm cart-close" @click="cartOpen = false">收起</button>
      <button
        v-if="activeTable"
        class="btn btn-sm ghost cart-order"
        :disabled="memberId == null"
        @click="rebindTableMember"
      >换绑会员</button>
      <button
        v-if="industry === 'RESTAURANT' && activeTable"
        class="btn btn-sm cart-order"
        @click="submitTableOrder"
      >下单厨打</button>
      <button v-if="cart.length" class="btn ghost btn-sm cart-clear" @click="clearCart">清空</button>
    </h3>
    <div class="cart-list">
      <div v-for="(l, i) in cart" :key="`${l.sku_id}-${i}`" class="cart-line">
        <img v-if="productImageSrc(l)" :src="productImageSrc(l)!" class="cart-thumb" alt="" />
        <span v-else class="cart-thumb cart-thumb-empty"></span>
        <div class="line-name">
          {{ l.name || `商品 ${l.sku_id}` }}
          <span v-if="l.member_price_cents" class="tag">会员价</span>
          <span v-if="tableSentQty[l.sku_id]" class="tag sent-tag">已下 {{ tableSentQty[l.sku_id] }}</span>
          <button
            v-if="industry === 'RESTAURANT' && activeTable && (tableSentQty[l.sku_id] || 0) > 0"
            class="link danger return-link"
            @click="returnTableLine(l)"
          >退菜</button>
          <select
            v-if="industry === 'WELLNESS'"
            v-model.number="l.technician_id"
            class="input input-sm tech-select"
            aria-label="指定技师"
          >
            <option :value="null">不指定技师</option>
            <option v-for="t in onDutyTechnicians" :key="t.technician_id" :value="t.technician_id">
              {{ t.name }} · {{ (t.commission_bps / 100).toFixed(0) }}%
            </option>
          </select>
        </div>
        <div v-if="l.is_chess_fee" class="qty-ctrl chess-fee-qty">
          <span>{{ l.chess_minutes }} 分钟</span>
        </div>
        <!-- 称重行不提供件数步进：克重来自秤，改件数会破坏计价口径 -->
        <div v-else-if="l.weighed" class="qty-ctrl weigh-qty">
          <span>{{ kgText(l.qty) }} 千克</span>
        </div>
        <div v-else-if="l.weighed_amount_cents != null" class="qty-ctrl weigh-qty">
          <span>按金额计价</span>
        </div>
        <div v-else class="qty-ctrl">
          <button @click="changeQty(i, -1)" aria-label="减少数量"><Icon name="minus" :size="iconSize.sm" /></button>
          <input
            class="qty-input"
            type="number"
            min="1"
            :value="l.qty"
            aria-label="商品数量"
            @change="setLineQty(i, ($event.target as HTMLInputElement).value)"
          />
          <button @click="changeQty(i, 1)" aria-label="增加数量"><Icon name="plus" :size="iconSize.sm" /></button>
        </div>
        <span class="price">¥{{ formatMoney(lineTotal(l)) }}</span>
      </div>
      <div v-if="!cart.length" class="empty">购物车为空</div>
    </div>
    <div class="cart-foot">
      <div class="pay-quick-row">
        <button class="btn pay-quick" :class="{ active: memberId != null }" @click="openMemberDialog">
          <Icon name="user" :size="iconSize.md" />{{ memberId != null ? '会员（已识别）' : '会员' }}
        </button>
        <button
          class="btn pay-quick"
          :class="{
            active: !!couponCode && !couponRecoverable,
            pending: couponRecoverable,
          }"
          @click="openCouponDialog"
        >
          <Icon name="ticket" :size="iconSize.md" />{{ couponCode ? `券 ${couponCode}` : '优惠券' }}
        </button>
        <button v-if="couponCode" class="btn ghost pay-quick" @click="clearCoupon">清除券</button>
      </div>
      <span v-if="couponHint" class="small" :class="couponRecoverable ? 'warning-text' : 'muted'">{{ couponHint }}</span>
      <span v-if="memberBalances" class="member-balance-inline">
        本金 ¥{{ formatMoney(memberBalances.principal_cents) }} · 赠金 ¥{{ formatMoney(memberBalances.bonus_cents) }} · 积分 {{ memberBalances.points }}
      </span>
      <div v-if="memberId != null" class="points-earn-inline">
        <span v-if="(quote?.points_earned ?? 0) > 0">本单预计累计 <strong>+{{ quote?.points_earned }}</strong> 积分</span>
        <span v-else>本单无积分累计（未达整元或积分功能已关闭）</span>
      </div>
      <template v-if="cart.length">
        <div class="cart-total">
          <div class="cart-total-copy">
            <span>应收</span>
            <span v-if="quote && quote.discount_cents > 0" class="cart-total-meta">
              原价 ¥{{ formatMoney(quote.total_cents) }} · 优惠 ¥{{ formatMoney(quote.discount_cents) }}
              <template v-if="quote.round_off_cents > 0"> · 抹零 ¥{{ formatMoney(quote.round_off_cents) }}</template>
            </span>
          </div>
          <strong>¥{{ formatMoney(payableAmount) }}</strong>
        </div>
        <div class="pay-methods">
          <button
            v-for="m in payMethods"
            :key="m.id"
            :class="['pay-method-btn', { active: payMode === 'simple' && payChannel === m.id }]"
            :aria-pressed="payMode === 'simple' && payChannel === m.id"
            @click="selectPayChannel(m.id)"
          >
            <Icon :name="m.icon" :size="iconSize.md" />{{ m.label }}
          </button>
          <button
            :class="['pay-method-btn', { active: payMode === 'mixed' }]"
            :aria-pressed="payMode === 'mixed'"
            @click="enterMixedMode"
          >
            <Icon name="plus" :size="iconSize.md" />组合
          </button>
        </div>
        <div v-if="payMode === 'simple' && (payChannel === 'WECHAT' || payChannel === 'ALIPAY')" class="pay-panel">
          <template v-if="!nativeMode">
            <input
              ref="payCodeInput"
              v-model="payAuthCode"
              class="input input-lg"
              placeholder="扫描顾客付款码，回车即收款"
              @keyup.enter="submitCheckout"
            />
            <button class="btn ghost" @click="nativeMode = true">改为顾客扫屏幕二维码</button>
          </template>
          <template v-else>
            <p class="pay-hint">
              点击「收款」后将展示二维码，顾客用{{ payChannel === 'WECHAT' ? '微信' : '支付宝' }}扫码支付 ¥{{ formatMoney(payableAmount) }}。
            </p>
            <button class="btn ghost" @click="nativeMode = false">改回扫描顾客付款码</button>
          </template>
        </div>
        <div v-else-if="payMode === 'simple' && payChannel === 'STORED_VALUE'" class="pay-panel">
          <p v-if="memberId == null" class="pay-hint warn"><Icon name="alert" :size="iconSize.md" />储值支付需先点击「会员」识别会员。</p>
          <p v-else class="pay-hint ok">将从会员储值余额扣除 ¥{{ formatMoney(payShortfall > 0 ? payShortfall : 0) }}。</p>
        </div>
        <div v-else-if="payMode === 'mixed'" class="pay-splits">
          <div v-for="(s, i) in paySplits" :key="i" class="pay-split">
            <select v-model="s.channel" class="input split-channel" aria-label="支付渠道">
              <option v-if="channelEnabled.CASH !== false" value="CASH">现金</option>
              <option v-if="channelEnabled.STORED_VALUE !== false" value="STORED_VALUE">储值</option>
              <option v-if="channelEnabled.WECHAT !== false" value="WECHAT">微信</option>
              <option v-if="channelEnabled.ALIPAY !== false" value="ALIPAY">支付宝</option>
            </select>
            <input
              v-model="s.amountYuan"
              class="input split-amount"
              placeholder="金额(元)"
              aria-label="该支付方式金额"
              type="number"
              step="0.01"
            />
            <button
              v-if="paySplits.length > 1"
              class="btn ghost split-remove"
              aria-label="移除该支付方式"
              @click="removePaySplit(i)"
            ><Icon name="close" :size="iconSize.sm" /></button>
            <input
              v-if="(s.channel === 'WECHAT' || s.channel === 'ALIPAY') && !nativeMode"
              v-model="s.authCode"
              class="input split-auth"
              aria-label="顾客付款码"
              placeholder="扫描或输入顾客付款码"
            />
          </div>
          <div class="pay-split-tools">
            <button class="link add-split" @click="addPaySplit">+ 添加支付方式</button>
            <Checkbox v-model="nativeMode" label="顾客扫屏幕二维码支付" />
          </div>
          <input
            v-if="paySplits.some((s) => s.channel === 'CASH')"
            v-model="cashTendered"
            class="input"
            placeholder="现金实收(元)"
            aria-label="现金实收"
            type="number"
          />
          <div class="pay-mixed-status">
            <span class="pay-shortfall" :class="{ ok: payShortfall <= 0 }">
              待收 ¥{{ formatMoney(payShortfall > 0 ? payShortfall : 0) }}
            </span>
            <button class="link" @click="selectPayChannel('CASH')">返回单笔支付</button>
          </div>
        </div>
        <div class="actions checkout-actions">
          <button class="btn" @click="openParkDialog"><Icon name="park" :size="iconSize.md" />挂单</button>
          <button class="btn primary" :disabled="paying" @click="submitCheckout">
            <span v-if="paying" class="btn-spinner" role="status" aria-label="处理中"></span>
            <Icon v-else name="check" :size="iconSize.md" />{{ paying ? '处理中…' : '收款' }}
          </button>
        </div>
      </template>
      <div v-else class="cart-idle">
        <span>扫码或选择商品后开始收款</span>
      </div>
      <button v-if="lastOrder && printAuto" class="btn ghost full" @click="printReceipt">重打小票 {{ lastOrder }}</button>
    </div>
  </section>

  <!-- 手机版浮动购物车按钮：药丸内直接显示应收金额，收起时也能一眼看到；平板双栏常驻隐藏 -->
  <button
    v-show="!cartOpen"
    type="button"
    class="cart-fab"
    :aria-label="`打开购物车，共 ${cart.length} 件商品，应收 ${formatMoney(payableAmount)} 元`"
    @click="cartOpen = !cartOpen"
  >
    <Icon name="cart" :size="iconSize.md" />
    <span v-if="cart.length" class="cart-fab-total">¥{{ formatMoney(payableAmount) }}</span>
    <span class="cart-fab-badge">{{ cart.length }}</span>
  </button>
</template>
