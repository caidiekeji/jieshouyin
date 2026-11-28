<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { listen } from '@tauri-apps/api/event'
import Icon from './components/Icon.vue'
import ProductAdmin from './components/ProductAdmin.vue'
import CategoryAdmin from './components/CategoryAdmin.vue'
import SupplyAdmin from './components/SupplyAdmin.vue'
import MemberAdmin from './components/MemberAdmin.vue'
import OrderDetailPanel from './components/OrderDetailPanel.vue'
import RefundPanel from './components/RefundPanel.vue'
import AuthView from './views/AuthView.vue'
import PosView from './views/PosView.vue'
import ReportView from './views/ReportView.vue'
import SettingsView from './views/SettingsView.vue'
import RestaurantTablesView from './views/RestaurantTablesView.vue'
import ChessRoomsView from './views/ChessRoomsView.vue'
import WellnessRoomsView from './views/WellnessRoomsView.vue'
import DialogLayer from './views/DialogLayer.vue'
import { INDUSTRY_UI } from './constants'
import { useAppStore } from './stores/app'
import { usePosStore } from './stores/pos'
import { useOpsStore } from './stores/ops'
import { useAppContext } from './composables/useAppContext'

const ctx = useAppContext()
const {
  ICON_SIZE, applyTheme, atLeast, authDialog,
  banner, bootError, cancelLockSetup, cancelNative,
  cancelSensitiveAuth, cart, cashDialogOpen, clearCart,
  couponDialogOpen, credDialogOpen, closeCredDialog, currentRole, currentUser, doLogout,
  focusScan, goPOS, goProducts, goReport, goShift,
  goSettings, goodsTab, gotoOrder, gotoOrderList, gotoRefund, industry, keyword,
  loadLockCode, loadPosCatalog, loadTechnicians, lockScreen, lockSetupOpen, memberDialogOpen,
  memberId, nativeDialog, nativeMode, openMemberDialog, openPwdDialog,
  openParkDialog, orderNo, park, parkDialogOpen, pwdDialogOpen, closePwdDialog,
  parked, payChannel, payMode, posDialogOpen,
  products, refreshQuote, refundOrderNo, requireSensitiveAuth,
  scheduleTableSave, search, settingsTab, settingsTabs,
  stopChessFeeTimer, stopNativePolling, storeProfile, theme,
  view
} = ctx

// 认证四屏（boot/industry/activate/login）统一交给 AuthView 渲染
const isAuthStage = computed(() => ['boot', 'industry', 'activate', 'login'].includes(view.value))
const industryUi = computed(() => INDUSTRY_UI[industry.value] ?? INDUSTRY_UI.SUPERMARKET)

// store 实例：生命周期 watch / 快捷键直接使用
const app = useAppStore()
const pos = usePosStore()
const ops = useOpsStore()

// ===== 视图层 watch（状态联动）=====
watch(cart, () => pos.scheduleTableSave(), { deep: true })
watch(industry, () => pos.onIndustryChange())
watch(keyword, (val) => pos.onKeywordChange(val))
watch(view, (v) => {
  navMoreOpen.value = false
  if (v === 'pos') {
    void pos.loadPosCatalog()
    void pos.loadTechnicians()
  }
})
watch([view, currentRole], () => {
  const guarded: string[] = ['products', 'categories', 'tables', 'supply', 'member', 'refund', 'order', 'report', 'settings', 'parked']
  if (guarded.includes(view.value) && !app.atLeast('MANAGER')) view.value = 'pos'
  if (view.value === 'settings') {
    const tab = app.settingsTabs.find((t) => t.id === settingsTab.value)
    if (tab && !app.atLeast(tab.minRole)) settingsTab.value = 'overview'
  }
})
watch(
  () => [payMode.value, payChannel.value, nativeMode.value] as const,
  () => {
    if (payMode.value === 'simple' && !nativeMode.value &&
        (payChannel.value === 'WECHAT' || payChannel.value === 'ALIPAY')) {
      void nextTick(() => pos.onPayChannelFocusWatch())
    }
  }
)
watch(cashDialogOpen, (open) => { if (open) void nextTick(() => pos.onCashDialogOpenWatch()) })
watch(memberDialogOpen, (open) => { if (open) void nextTick(() => pos.onMemberDialogOpenWatch()) })
watch(couponDialogOpen, (open) => { if (open) void nextTick(() => pos.onCouponDialogOpenWatch()) })
watch(
  [() => cart.value, memberId],
  () => { void pos.refreshQuote() },
  { deep: true }
)

// ===== 快捷键（视图层）=====
function handlePosShortcut(e: KeyboardEvent): boolean {
  if (view.value !== 'pos' || e.repeat) return false
  const key = e.key.toLowerCase()
  if (e.key === 'F2' && !posDialogOpen()) {
    e.preventDefault(); focusScan(); return true
  }
  if (e.key === 'F3' && !posDialogOpen()) {
    e.preventDefault(); openMemberDialog(); return true
  }
  if (e.ctrlKey && !e.altKey && key === 'g' && !posDialogOpen()) {
    e.preventDefault(); void park(); return true
  }
  if (e.ctrlKey && !e.altKey && key === 'q' && !posDialogOpen()) {
    e.preventDefault(); void openParkDialog(); return true
  }
  const tag = (e.target as HTMLElement | null)?.tagName
  const editing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
  if (e.ctrlKey && !e.altKey && key === 'z' && !editing && !posDialogOpen()) {
    e.preventDefault(); clearCart(); return true
  }
  return false
}
function onGlobalKeydown(e: KeyboardEvent) {
  if (handlePosShortcut(e)) return
  if (e.key !== 'Escape') return
  if (navMoreOpen.value) { navMoreOpen.value = false; return }
  if (userMenuOpen.value) { userMenuOpen.value = false; return }
  if (lockSetupOpen.value) { cancelLockSetup(); return }
  if (pwdDialogOpen.value) { closePwdDialog(); return }
  if (memberDialogOpen.value) { memberDialogOpen.value = false; return }
  if (couponDialogOpen.value) { couponDialogOpen.value = false; return }
  if (cashDialogOpen.value) { cashDialogOpen.value = false; return }
  if (parkDialogOpen.value) { parkDialogOpen.value = false; return }
  if (authDialog.value) { cancelSensitiveAuth(); return }
  if (credDialogOpen.value) { closeCredDialog(); return }
  if (nativeDialog.value) { cancelNative(); return }
}

// ===== 手机端骨架导航 =====
// 横屏手机（短边 ≤620px）竖向空间最稀缺：导航改左侧图标栏，不占高度；
// 放不下的次级入口收进「更多」底部面板。竖屏备用档仍是底部横滑栏，次级入口直接铺开。
type NavEntry = {
  key: string
  label: string
  icon: 'package' | 'clipboard' | 'truck' | 'heart' | 'undo' | 'receipt' | 'report' | 'settings'
  primary: boolean
  active: boolean
  run: () => void
}
const navEntries = computed<NavEntry[]>(() => {
  if (!atLeast('MANAGER')) return []
  const items: NavEntry[] = [
    { key: 'products', label: '商品', icon: 'package', primary: true, active: view.value === 'products' || view.value === 'categories', run: goProducts },
  ]
  // 桌台/包间管理：台位的批量创建与删除集中在此，收银看板保持纯净
  if (industryUi.value.navTables) {
    items.push({ key: 'tables', label: industryUi.value.navTables, icon: 'clipboard', primary: false, active: view.value === 'tables', run: () => { view.value = 'tables' } })
  }
  items.push(
    { key: 'order', label: '订单', icon: 'receipt', primary: true, active: view.value === 'order', run: () => gotoOrderList() },
    { key: 'report', label: '报表', icon: 'report', primary: true, active: view.value === 'report' || view.value === 'shift', run: goReport },
    { key: 'supply', label: '采购', icon: 'truck', primary: false, active: view.value === 'supply', run: () => { view.value = 'supply' } },
    { key: 'member', label: '会员', icon: 'heart', primary: false, active: view.value === 'member', run: () => { view.value = 'member' } },
    { key: 'refund', label: '退款', icon: 'undo', primary: false, active: view.value === 'refund', run: () => gotoRefund() },
    { key: 'settings', label: '设置', icon: 'settings', primary: false, active: view.value === 'settings', run: goSettings }
  )
  return items
})
const primaryNav = computed(() => navEntries.value.filter((n) => n.primary))
const secondaryNav = computed(() => navEntries.value.filter((n) => !n.primary))
const navMoreOpen = ref(false)
const roleLabel = computed(() => currentRole.value === 'ADMIN' ? '管理员' : currentRole.value === 'MANAGER' ? '店长' : '店员')
function pickNav(entry: NavEntry) {
  navMoreOpen.value = false
  userMenuOpen.value = false
  entry.run()
}
function toggleUserMenu() {
  navMoreOpen.value = false
  userMenuOpen.value = !userMenuOpen.value
}
// 账户菜单：交班/锁机/修改密码/退出统一收进账户菜单，顶部导航只留业务视图
const userMenuOpen = ref(false)
function pickMenu(fn: () => void) {
  userMenuOpen.value = false
  fn()
}
function onDocClick(e: MouseEvent) {
  const target = e.target as HTMLElement | null
  if (userMenuOpen.value && !target?.closest('.user-chip, .rail-account, .user-menu')) userMenuOpen.value = false
  if (navMoreOpen.value && !target?.closest('.nav-more-trigger, .nav-more')) navMoreOpen.value = false
}

onMounted(async () => {
  loadLockCode()
  void listen('lock-request', () => { lockScreen() }).catch(() => {})
  const saved = localStorage.getItem('blcj-theme') as 'light' | 'dark' | null
  if (saved) applyTheme(saved)
  window.addEventListener('keydown', onGlobalKeydown)
  window.addEventListener('click', onDocClick)
  await app.bootstrap()
})
onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  window.removeEventListener('click', onDocClick)
  pos.stopNativePolling()
  pos.stopChessFeeTimer()
})
</script>

<template>
  <div class="app-root">
    <div v-if="bootError" class="fatal">启动失败：{{ bootError }}</div>

    <!-- 认证流程：启动中 / 行业选择 / 在线激活 / 登录 -->
    <AuthView v-else-if="isAuthStage" />

    <!-- 主界面：手机横屏为左侧图标栏（不占竖向高度）+ 无顶栏；竖屏/平板/大屏沿用顶栏与图标导航 -->
    <div v-else class="shell">
      <header class="topbar">
        <div class="logo">
          <span>{{ storeProfile?.store_name || '贝来' }}</span>
        </div>
        <button
          class="user-chip"
          :aria-expanded="userMenuOpen"
          aria-haspopup="menu"
          @click.stop="toggleUserMenu"
        >
          <span class="user-name">{{ currentUser }}</span>
          <span class="role-tag">{{ roleLabel }}</span>
          <Icon name="chevron-down" :size="ICON_SIZE.sm" class="user-caret" :class="{ open: userMenuOpen }" />
        </button>
      </header>

      <!-- 账户菜单：交班为收银员日常动作（接班收银员或店长二次授权），锁机/改密/退出为个人操作。
           手机档顶栏退场，菜单从导航栏「我的」触发，以贴边浮层呈现。 -->
      <div v-if="userMenuOpen" class="user-menu" role="menu">
        <div class="user-menu-head">
          <strong>{{ storeProfile?.store_name || '贝来' }}</strong>
          <span class="small muted">{{ currentUser }} · {{ roleLabel }}</span>
        </div>
        <button class="user-menu-item" role="menuitem" @click="pickMenu(goShift)"><Icon name="refresh" :size="ICON_SIZE.sm" />交班</button>
        <button class="user-menu-item" role="menuitem" @click="pickMenu(lockScreen)"><Icon name="lock" :size="ICON_SIZE.sm" />锁机</button>
        <button class="user-menu-item" role="menuitem" @click="pickMenu(openPwdDialog)"><Icon name="key" :size="ICON_SIZE.sm" />修改密码</button>
        <div class="user-menu-sep" role="separator"></div>
        <button class="user-menu-item danger" role="menuitem" @click="pickMenu(doLogout)"><Icon name="logout" :size="ICON_SIZE.sm" />退出登录</button>
      </div>

      <div class="shell-body">
        <!-- 图标导航栏：触屏拇指级热区，入口「图标 + 小字」，桌面式顶部文字导航不适用于触屏。
             横屏手机栏内只放 4 个主入口，其余收进「更多」；竖屏/平板全部铺开。 -->
        <nav class="nav-rail" aria-label="主导航">
          <button :class="['nav-rail-item', { active: view === 'pos' }]" @click="goPOS">
            <Icon name="wallet" :size="ICON_SIZE.md" /><span class="rail-label">收银</span>
          </button>
          <button
            v-for="n in primaryNav"
            :key="n.key"
            :class="['nav-rail-item', { active: n.active }]"
            @click="pickNav(n)"
          >
            <Icon :name="n.icon" :size="ICON_SIZE.md" /><span class="rail-label">{{ n.label }}</span>
          </button>
          <button
            v-if="secondaryNav.length"
            :class="['nav-rail-item', 'nav-more-trigger', { active: navMoreOpen }]"
            aria-haspopup="menu"
            :aria-expanded="navMoreOpen"
            @click.stop="navMoreOpen = !navMoreOpen"
          >
            <Icon name="more" :size="ICON_SIZE.md" /><span class="rail-label">更多</span>
          </button>
          <button
            v-for="n in secondaryNav"
            :key="n.key"
            :class="['nav-rail-item', 'nav-secondary', { active: n.active }]"
            @click="pickNav(n)"
          >
            <Icon :name="n.icon" :size="ICON_SIZE.md" /><span class="rail-label">{{ n.label }}</span>
          </button>
          <!-- 手机档：顶栏退场，账户入口固定在导航末端 -->
          <button
            :class="['nav-rail-item', 'rail-account', { active: userMenuOpen }]"
            aria-haspopup="menu"
            :aria-expanded="userMenuOpen"
            @click.stop="toggleUserMenu"
          >
            <Icon name="user" :size="ICON_SIZE.md" /><span class="rail-label">我的</span>
          </button>
        </nav>

        <div class="shell-main">
          <div v-if="banner" class="banner">{{ banner }}</div>

          <!-- 收银 -->
          <PosView v-if="view === 'pos'" />

          <!-- 商品与分类：页签与内容同处统一管理骨架，左对齐 -->
          <main v-else-if="view === 'products' || view === 'categories'" class="main-simple">
            <div class="page-head">
              <h2>{{ goodsTab === 'category' ? '分类管理' : '商品管理' }}</h2>
              <div class="seg" role="tablist">
                <button :class="['seg-btn', { active: goodsTab === 'list' }]" role="tab" :aria-selected="goodsTab === 'list'" @click="goodsTab = 'list'; view = 'products'">
                  商品列表
                </button>
                <button :class="['seg-btn', { active: goodsTab === 'category' }]" role="tab" :aria-selected="goodsTab === 'category'" @click="goodsTab = 'category'; view = 'categories'">
                  分类管理
                </button>
              </div>
            </div>
            <ProductAdmin v-if="goodsTab === 'list'" />
            <CategoryAdmin v-else />
          </main>

          <!-- 台位管理按行业拆成独立页面，互不复用 -->
          <RestaurantTablesView v-else-if="view === 'tables' && industry === 'RESTAURANT'" />
          <ChessRoomsView v-else-if="view === 'tables' && industry === 'BOARD_GAME'" />
          <WellnessRoomsView v-else-if="view === 'tables' && industry === 'WELLNESS'" />

          <!-- 采购与盘点 -->
          <SupplyAdmin v-else-if="view === 'supply'" :request-auth="requireSensitiveAuth" />

          <!-- 会员营销 -->
          <MemberAdmin v-else-if="view === 'member'" />

          <!-- 报表 -->
          <ReportView v-else-if="view === 'report' || view === 'shift'" />


          <!-- 退款 -->
          <RefundPanel
            v-else-if="view === 'refund'"
            :initial-order-no="refundOrderNo"
            :request-auth="requireSensitiveAuth"
            @detail="gotoOrder"
          />

          <!-- 订单详情 -->
          <OrderDetailPanel
            v-else-if="view === 'order'"
            :order-no="orderNo"
            @refund="gotoRefund"
            @search="gotoOrder"
            @back="gotoOrderList()"
          />

          <!-- 设置中心：后台管理式布局，左栏贴左全高，右侧内容独立滚动 -->
          <SettingsView v-else />
        </div>
      </div>

      <!-- 「更多」面板：手机横屏图标栏放不下的次级入口，底部浮层铺开，不挤压导航高度 -->
      <div v-if="navMoreOpen" class="nav-more-mask" @click.self="navMoreOpen = false">
        <div class="nav-more" role="menu" aria-label="更多功能">
          <div class="nav-more-head">更多功能</div>
          <div class="nav-more-grid">
            <button
              v-for="n in secondaryNav"
              :key="n.key"
              :class="['nav-more-item', { active: n.active }]"
              role="menuitem"
              @click="pickNav(n)"
            >
              <Icon :name="n.icon" :size="ICON_SIZE.lg" /><span>{{ n.label }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 全局弹窗与状态提示 -->
      <DialogLayer />
    </div>
  </div>
</template>
