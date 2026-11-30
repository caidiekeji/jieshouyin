// Tauri invoke 封装。所有命令名与后端 invoke_handler 注册清单一一对应。
import { invoke } from '@tauri-apps/api/core'
import { CENTS_PER_YUAN, CURRENCY_DECIMALS, DATE_PART_DIGITS } from './constants'

export interface LicenseSnapshot {
  status:
    | 'UNACTIVATED'
    | 'TRIAL_ACTIVE'
    | 'ACTIVE'
    | 'GRACE_PERIOD'
    | 'OFFLINE_DEGRADED'
  entitlements: string[]
  valid_until: string | null
  maintenance_until: string | null
  trial_ends_at: string | null
  /** 试用开始时间：与到期日一起构成 15 个自然日区间 */
  trial_started_at: string | null
}

export interface ProductHit {
  sku_id: number
  spu_id: number
  spu_name: string
  barcode: string
  /** 店内码：称重商品手工检索按此精确匹配 */
  instore_code: string
  /** 规格快照展示串，如「颜色:黑 / 尺码:M」；非规格商品为空 */
  spec_text: string
  price_cents: number
  member_price_cents: number | null
  is_weighed: boolean
  category_name: string
  category_group: string
  unit: string
  image_path: string | null
  image_url: string | null
}

/** 场景桌台（餐饮开台 / 棋牌包间） */
export interface ServiceTable {
  table_id: number
  code: string
  name: string
  zone: string
  seats: number
  scene: string
  fee_sku_id: number | null
  fee_unit: 'MINUTE' | 'HOUR' | null
  min_minutes: number | null
  round_minutes: number | null
  status: string
  session_id: number | null
  opened_at: string | null
  member_id: number | null
  member_phone: string | null
  cart_json: string
  /** 已下发后厨的购物车快照 */
  sent_json: string
}

/** 批量创建台位规格：一次弹窗可生成前缀+序号区间的一批桌台/包间 */
export interface TableCreateSpec {
  code: string
  name: string
  zone: string
  seats: number
  feeSkuId: number | null
  feeUnit: 'MINUTE' | 'HOUR' | null
  minMinutes: number | null
  roundMinutes: number | null
  /** 本包间房费封顶（分）；0 表示跟随门店配置 */
  capCents?: number
}

/** 厨打返回的本次新增出品行 */export interface KitchenItem {
  sku_id: number
  category_id: number
  name: string
  unit: string
  qty: number
}

/** 厨打档口路由：商品分类绑定独立打印机 */
export interface KitchenRoute {
  category_id: number
  label: string
  host: string
  port: number
}

/** 下单结果：厨打成功后才推进已下单快照，失败直接抛错 */
export interface KitchenSubmitResult {
  items: KitchenItem[]
  print_message: string
}

/** 棋牌计时账单 */
export interface FeeSegment {
  from_minute: number
  to_minute: number
  unit: 'MINUTE' | 'HOUR'
  rate_cents: number
  fee_cents: number
}

export interface ChessFee {
  elapsed_minutes: number
  billable_minutes: number
  /** 房费 SKU 原价：MINUTE 为每分钟，HOUR 为每小时 */
  unit_cents: number
  fee_unit: 'MINUTE' | 'HOUR'
  fee_cents: number
  /** 分时段计费明细；空数组表示按商品单价线性计费 */
  segments: FeeSegment[]
  /** 是否触发封顶 */
  capped: boolean
  /** 生效封顶金额（分），0 表示未设置 */
  cap_cents: number
}

/** 养生技师与日排班 */
export interface Technician {
  technician_id: number
  name: string
  phone: string | null
  /** 万分比：1200 = 12% */
  commission_bps: number
  commission_mode: 'PERCENT' | 'FIXED'
  /** FIXED 模式每份提成（分） */
  fixed_cents: number
  status: number
  on_duty: boolean
}

export interface TechnicianRule {
  technician_id: number
  category_id: number
  mode: 'PERCENT' | 'FIXED'
  bps: number
  fixed_cents: number
}

export interface TechnicianCommission {
  technician_id: number
  name: string
  service_lines: number
  service_qty: number
  commission_cents: number
}

export interface CartLine {
  sku_id: number
  qty: number
  unit_price_cents: number
  /** 会员价：识别会员后由前端刷新并展示，后端结算仍按会员价取优 */
  member_price_cents?: number | null
  name?: string
  image_path?: string | null
  image_url?: string | null
  /** 养生服务行指定技师；餐饮/零售为空 */
  technician_id?: number | null
  /** 棋牌计时生成的临时房费行，仅前端用于展示与结算 */
  is_chess_fee?: boolean
  chess_minutes?: number
  /** 称重行（22 前缀）：qty 为克重、unit_price_cents 为每千克单价 */
  weighed?: boolean
  weighed_grams?: number
  /** 称重行（24 前缀）：贴标金额（分），结算直接采信 */
  weighed_amount_cents?: number
}

/** 收银台报价：后端口径的应收金额（原价 − 促销 − 券） */
export interface OrderQuote {
  total_cents: number
  discount_cents: number
  payable_cents: number
  /** 抹零额（分），已包含在 discount_cents 中 */
  round_off_cents: number
  /** 券不可用等提示（不阻断报价） */
  coupon_note: string | null
  /** 券不可用原因码：NOT_FOUND / DISABLED / EXPIRED / NOT_STARTED / MEMBER_MISMATCH / BELOW_THRESHOLD；券生效或未用券为 null */
  coupon_reason: string | null
  /** 未达门槛差额（分），仅 BELOW_THRESHOLD 时有值 */
  coupon_shortfall_cents: number | null
  /** 识别会员后本单预计累计积分 */
  points_earned: number
}

/** 收银结算结果 */
export interface BLCJesult {
  order_no: string
  status: string
  code_url: string | null
  /** 本单会员实际累计积分 */
  points_earned: number
}

export interface ProductRow {
  sku_id: number
  spu_id: number
  name: string
  barcode: string | null
  category_id: number
  category_name: string
  unit: string
  sale_price_cents: number
  cost_price_cents: number
  member_price_cents: number | null
  instore_code: string | null
  is_weighed: boolean
  is_service: boolean
  status: number
  qty: number
  alert_qty: number
  /** 本地图片绝对路径（需 convertFileSrc 转可展示地址） */
  image_path: string | null
  /** 在线图片地址（仅 https） */
  image_url: string | null
}

/** 系统配置项：后端已给出中文名称、说明与控件类型 */
export interface ConfigRow {
  config_key: string
  config_value: string
  label: string
  description: string
  kind: 'text' | 'number' | 'decimal' | 'switch' | 'select'
  /** 后端标注是否可在本页直接编辑：false 表示由专属命令管理（如门店名称、所属行业） */
  editable: boolean
}

/** 门店档案 */
export interface StoreProfile {
  industry: string
  industry_name: string
  store_name: string
  configured: boolean
}

/** 行业选项 */
export interface IndustryOption {
  id: string
  name: string
  description: string
  default_unit: string
  supports_weighed: boolean
}

/** 订单摘要 */
export interface OrderSummary {
  order_no: string
  business_date: string
  created_at: string
  cashier_id: number
  member_id: number | null
  member_name: string | null
  total_cents: number
  discount_cents: number
  pay_cents: number
  status: string
  item_count: number
  refunded_cents: number
  table_code: string | null
}

/** 订单明细行 */
export interface OrderItemDetail {
  item_id: number
  sku_id: number
  product_name: string
  qty: number
  returned_qty: number
  unit_price_cents: number
  line_total_cents: number
  discount_cents: number
  is_gift: boolean
}

/** 支付流水明细 */
export interface PaymentDetail {
  pay_id: number
  pay_channel: string
  pay_mode: string | null
  amount_cents: number
  cash_tendered_cents: number | null
  change_cents: number | null
  out_trade_no: string | null
  trade_no: string | null
  status: string
  paid_at: string | null
  created_at: string
}

/** 优惠明细 */
export interface PromoDetail {
  promotion_id: number
  discount_cents: number
  detail: string | null
}

/** 退货记录 */
export interface RefundDetail {
  refund_id: number
  return_no: string | null
  refund_no: string
  amount_cents: number
  status: string
  created_at: string
}

/** 订单详情 */
export interface OrderDetail {
  header: OrderSummary
  items: OrderItemDetail[]
  payments: PaymentDetail[]
  promos: PromoDetail[]
  refunds: RefundDetail[]
}

export interface Category {
  category_id: number
  parent_id: number | null
  name: string
}

export interface SupplierRow {
  supplier_id: number
  name: string
  contact: string | null
  phone: string | null
}

export interface PurchaseOrderRow {
  po_no: string
  supplier_name: string
  status: string
  total_cents: number
  created_at: string
  item_count: number
}

export interface PurchaseItemRow {
  item_id: number
  sku_id: number
  product_name: string
  ordered_qty: number
  received_qty: number | null
  unit_cost_cents: number
}

export interface StocktakeRow {
  task_no: string
  status: string
  created_at: string
  item_count: number
  source?: string
  period?: string | null
}

export interface StocktakeItemRow {
  item_id: number
  sku_id: number
  product_name: string
  book_qty: number
  counted_qty: number | null
  diff_qty: number | null
}

/** 账面构成（期初+入库−出库−已确认报损±调整−待处理报损冻结）。 */
export interface BookBreakdown {
  opening: number
  purchase_in: number
  outbound: number
  confirmed_loss: number
  adjustment: number
  pending_loss: number
  book_qty: number
}

export interface LossRow {
  loss_no: string
  status: string
  reason: string | null
  operator_id: number
  created_at: string
  confirmed_at: string | null
  item_count: number
  total_qty: number
}

export interface LossItemRow {
  id: number
  sku_id: number
  product_name: string
  qty: number
  reason: string | null
}

export interface MemberRow {
  member_id: number
  phone: string | null
  member_code: string
  name: string | null
  status: number
  principal_cents: number
  bonus_cents: number
  points: number
  growth: number
}

export interface OrderItemRow {
  item_id: number
  sku_id: number
  product_name: string
  qty: number
  returned_qty: number
  unit_price_cents: number
  line_total_cents: number
  discount_cents: number
}

export interface WeighHit {
  sku_id: number
  product_name: string
  qty: number
  unit_price_cents: number
  line_total_cents: number
  mode: string
  /** 22 前缀（按克）为 true：qty 是克重、单价是每千克；24 前缀为 false：qty 固定 1、单价即贴标金额 */
  weighed: boolean
  /** 商品图片：与商品卡同一口径（本地绝对路径或在线地址），称重行也要展示缩略图 */
  image_path: string | null
  image_url: string | null
}

export interface ChannelTotal { channel: string; amount_cents: number; count: number }
export interface ChannelReport { channels: ChannelTotal[]; balanced: boolean }
export interface ProductSales { sku_id: number; qty: number; sales_cents: number; discount_cents: number }
export interface CategorySales { category_id: number; category_name: string; qty: number; sales_cents: number }
export interface CashierSales { cashier_id: number; order_count: number; pay_cents: number }

/** 统一报表中心：元数据 + 通用结果结构（34 张报表共用） */
export interface ReportMeta { id: string; title: string; group: string }
export interface ReportColumn { key: string; label: string; kind: 'money' | 'qty' | 'text' | 'percent' | 'date' }
export interface ReportMetric { label: string; value: string }
export interface ReportResult {
  id: string
  title: string
  description: string
  columns: ReportColumn[]
  rows: string[][]
  metrics: ReportMetric[]
}
export interface CouponRow {
  coupon_code: string
  member_id: number | null
  /** 归属会员名；通用券为 null */
  member_name: string | null
  discount_cents: number
  min_order_cents: number
  status: string
  valid_until: string | null
}
export interface ShiftCloseResult {
  shift_id: number
  expected_cash_cents: number
  actual_cash_cents: number
  difference_cents: number
}

export interface PromotionRow {
  promotion_id: number
  name: string
  scope: string
  priority: number
  exclusive: boolean
  stackable: boolean
  min_qty: number
  min_amount_cents: number
  discount_rate: number | null
  discount_cents: number | null
  target_skus: number[]
  valid_from: string | null
  valid_until: string | null
  status: number
}

// ── 行业业务模型（规格矩阵 / 月龄效期 / 套餐加料 / 钟态） ──

export interface SpecValue {
  spec_value_id: number
  spec_group_id: number
  value: string
  sort_order: number
}

export interface SpecGroup {
  spec_group_id: number
  spu_id: number
  name: string
  sort_order: number
  values: SpecValue[]
}

export interface VariantInput {
  spec_value_ids: number[]
  sale_price_cents: number
  cost_price_cents: number
  member_price_cents: number | null
  barcode: string | null
  instore_code: string | null
  initial_qty: number
}

export interface SkuVariant {
  sku_id: number
  spu_id: number
  name: string
  spec_json: string
  spec_text: string
  sale_price_cents: number
  cost_price_cents: number
  member_price_cents: number | null
  barcode: string | null
  instore_code: string | null
  qty: number
}

export interface SkuBatch {
  batch_id: number
  sku_id: number
  batch_no: string
  production_date: string | null
  expiry_date: string | null
  qty: number
}

export interface AgeProduct {
  sku_id: number
  name: string
  category_name: string
  unit: string
  price_cents: number
  member_price_cents: number | null
  month_min: number | null
  month_max: number | null
  shelf_life_days: number
  /** 最早批次效期，仅作临期提示，不参与库存扣减 */
  expiry_date: string | null
  qty: number
}

export interface ComboItem {
  sku_id: number
  name: string
  qty: number
  unit_price_cents: number
}

export interface ComboItemInput {
  sku_id: number
  qty: number
}

export interface Combo {
  combo_id: number
  sku_id: number
  name: string
  note: string | null
  price_cents: number
  items: ComboItem[]
}

export interface OptionItem {
  option_item_id: number
  sku_id: number
  name: string
  price_cents: number
}

export interface OptionGroup {
  group_id: number
  name: string
  scene: string
  items: OptionItem[]
}

export interface TechnicianBell {
  bell_id: number
  technician_id: number
  technician_name: string
  table_id: number | null
  table_code: string | null
  business_date: string
  start_at: string
  end_at: string | null
  minutes: number
  is_pointed: boolean
  status: string
  elapsed_minutes: number
}

export const api = {
  bootstrap: () => invoke<LicenseSnapshot>('bootstrap'),
  initAdmin: (username: string, password: string) =>
    invoke<void>('init_admin', { username, password }),
  hasUsers: () => invoke<boolean>('has_users'),
  getLicense: () => invoke<LicenseSnapshot>('get_license'),
  activate: (token: string) => invoke<LicenseSnapshot>('activate', { token }),
  renew: (token: string) => invoke<LicenseSnapshot>('renew_license', { token }),
  login: (username: string, password: string) =>
    invoke<{ user_id: number; role_name: string }>('login', { username, password }),
  logout: () => invoke<void>('logout'),
  /** 当前登录用户修改自己的密码：后端校验原密码与新密码策略。 */
  changePassword: (oldPassword: string, newPassword: string) =>
    invoke<void>('change_password', { oldPassword, newPassword }),
  /** 恢复界面角色：未登录或会话过期返回 null。 */
  currentSession: () => invoke<{ user_id: number; role_name: string } | null>('current_session'),
  lookup: (keyword: string, limit?: number, categoryGroup?: string) =>
    invoke<ProductHit[]>('lookup_product', {
      keyword,
      limit: limit ?? null,
      categoryGroup: categoryGroup ?? null,
    }),
  /** 收银点选区：一级分类与在售商品（不依赖报表授权） */
  posCategories: () => invoke<Category[]>('list_pos_categories'),
  posProducts: (categoryId?: number | null) =>
    invoke<ProductHit[]>('list_pos_products', { categoryId: categoryId ?? null }),
  /** 批量取 SKU 会员价（识别会员后刷新购物车行） */
  memberPrices: (skuIds: number[]) =>
    invoke<{ sku_id: number; member_price_cents: number | null }[]>('member_prices', { skuIds }),
  parseWeigh: (code: string) =>
    invoke<{ instore_code: string; mode: string; value: { unit: 'GRAMS' | 'CENTS'; value: number } }>(
      'parse_weigh_barcode',
      { code },
    ),
  quoteOrder: (
    lines: CartLine[],
    memberId: number | null,
    couponCode: string | null,
    tableId: number | null = null
  ) => invoke<OrderQuote>('quote_order', { lines, memberId, couponCode, tableId }),
  checkout: (
    lines: CartLine[],
    payments: unknown[],
    memberId: number | null,
    couponCode: string | null,
    tableCode: string | null = null,
    tableId: number | null = null
  ) =>
    invoke<BLCJesult>('checkout', {
      lines,
      payments,
      memberId,
      couponCode,
      tableCode,
      tableId,
    }),
  // 场景桌台（餐饮/棋牌）
  listServiceTables: (scene: string) =>
    invoke<ServiceTable[]>('list_service_tables', { scene }),
  createServiceTable: (
    scene: string,
    code: string,
    name: string,
    zone: string,
    seats: number,
    feeSkuId: number | null,
    feeUnit: 'MINUTE' | 'HOUR' | null = null,
    minMinutes: number | null = null,
    roundMinutes: number | null = null
  ) =>
    invoke<number>('create_service_table', {
      scene,
      code,
      name,
      zone,
      seats,
      feeSkuId,
      feeUnit,
      minMinutes,
      roundMinutes,
    }),
  updateServiceTable: (tableId: number, name: string, zone: string, seats: number) =>
    invoke<void>('update_service_table', { tableId, name, zone, seats }),
  deleteServiceTable: (tableId: number) =>
    invoke<void>('delete_service_table', { tableId }),
  openServiceTable: (tableId: number, cartJson: string, memberId: number | null = null) =>
    invoke<ServiceTable>('open_service_table', { tableId, cartJson, memberId }),
  rebindServiceTableMember: (tableId: number, memberId: number) =>
    invoke<ServiceTable>('rebind_service_table_member', { tableId, memberId }),
  saveServiceTableCart: (tableId: number, cartJson: string) =>
    invoke<void>('save_service_table_cart', { tableId, cartJson }),
  submitServiceTableOrder: (tableId: number, scene: string) =>
    invoke<KitchenSubmitResult>('submit_service_table_order', { tableId, scene }),
  returnServiceTableLine: (
    tableId: number,
    scene: string,
    skuId: number,
    qty: number,
    reason: string
  ) =>
    invoke<ServiceTable>('return_service_table_line', {
      tableId,
      scene,
      skuId,
      qty,
      reason,
    }),
  mergeServiceTables: (targetId: number, sourceId: number) =>
    invoke<ServiceTable>('merge_service_tables', { targetId, sourceId }),
  transferServiceTable: (tableId: number, targetId: number) =>
    invoke<ServiceTable>('transfer_service_table', { tableId, targetId }),
  chessTableFee: (tableId: number) => invoke<ChessFee>('chess_table_fee', { tableId }),
  printKitchenTicket: (tableId: number) =>
    invoke<string>('print_kitchen_ticket', { tableId }),
  getKitchenRoutes: () => invoke<KitchenRoute[]>('get_kitchen_routes'),
  setKitchenRoutes: (routes: KitchenRoute[]) =>
    invoke<void>('set_kitchen_routes', { routesJson: JSON.stringify(routes) }),
  // 养生技师：日排班、服务行指定、折后实收提成
  createTechnician: (
    name: string,
    phone: string | null,
    commissionBps: number,
    commissionMode: 'PERCENT' | 'FIXED' = 'PERCENT',
    fixedCents = 0
  ) =>
    invoke<number>('create_technician', {
      name,
      phone,
      commissionBps,
      commissionMode,
      fixedCents,
    }),
  setTechnicianRule: (
    technicianId: number,
    categoryId: number,
    mode: 'PERCENT' | 'FIXED',
    bps: number,
    fixedCents: number
  ) =>
    invoke<void>('set_technician_rule', {
      technicianId,
      categoryId,
      mode,
      bps,
      fixedCents,
    }),
  deleteTechnicianRule: (technicianId: number, categoryId: number) =>
    invoke<void>('delete_technician_rule', { technicianId, categoryId }),
  listTechnicianRules: (technicianId: number | null) =>
    invoke<TechnicianRule[]>('list_technician_rules', { technicianId }),
  setTechnicianShift: (technicianId: number, businessDate: string, onDuty: boolean) =>
    invoke<void>('set_technician_shift', { technicianId, businessDate, onDuty }),
  listTechnicians: (businessDate: string) =>
    invoke<Technician[]>('list_technicians', { businessDate }),
  technicianCommission: (fromDate: string, toDate: string) =>
    invoke<TechnicianCommission[]>('technician_commission', { fromDate, toDate }),

  // 服装：款×色×码规格矩阵
  createSpecGroup: (spuId: number, name: string) =>
    invoke<number>('create_spec_group', { spuId, name }),
  addSpecValue: (specGroupId: number, value: string) =>
    invoke<number>('add_spec_value', { specGroupId, value }),
  listSpecGroups: (spuId: number) =>
    invoke<SpecGroup[]>('list_spec_groups', { spuId }),
  createSkuVariants: (spuId: number, variants: VariantInput[]) =>
    invoke<number[]>('create_sku_variants', { spuId, variants }),
  listSkuVariants: (spuId: number) =>
    invoke<SkuVariant[]>('list_sku_variants', { spuId }),

  // 母婴：月龄段与批次效期（批次为登记台账，不参与库存自动扣减）
  setProductAgeRange: (
    skuId: number,
    monthMin: number | null,
    monthMax: number | null,
    shelfLifeDays: number
  ) => invoke<void>('set_product_age_range', { skuId, monthMin, monthMax, shelfLifeDays }),
  createSkuBatch: (
    skuId: number,
    batchNo: string,
    productionDate: string | null,
    expiryDate: string | null,
    qty: number
  ) =>
    invoke<number>('create_sku_batch', {
      skuId,
      batchNo,
      productionDate,
      expiryDate,
      qty,
    }),
  listSkuBatches: (skuId: number) =>
    invoke<SkuBatch[]>('list_sku_batches', { skuId }),
  listProductsByAge: (month: number, limit = 200) =>
    invoke<AgeProduct[]>('list_products_by_age', { month, limit }),

  // 餐饮：套餐与加料（价格始终来自服务端 SKU）
  createCombo: (skuId: number, note: string | null) =>
    invoke<number>('create_combo', { skuId, note }),
  setComboItems: (comboId: number, items: ComboItemInput[]) =>
    invoke<void>('set_combo_items', { comboId, items }),
  listCombos: () => invoke<Combo[]>('list_combos'),
  comboItemsBySku: (skuId: number) =>
    invoke<ComboItem[]>('combo_items_by_sku', { skuId }),
  createOptionGroup: (name: string, scene: string) =>
    invoke<number>('create_option_group', { name, scene }),
  setOptionItems: (groupId: number, skuIds: number[]) =>
    invoke<void>('set_option_items', { groupId, skuIds }),
  listOptionGroups: (scene?: string | null) =>
    invoke<OptionGroup[]>('list_option_groups', { scene: scene ?? null }),

  // 养生：排钟 / 点钟 / 加钟 / 收钟
  assignBell: (
    technicianId: number,
    tableId: number,
    businessDate: string,
    minutes: number,
    isPointed: boolean
  ) =>
    invoke<number>('assign_bell', {
      technicianId,
      tableId,
      businessDate,
      minutes,
      isPointed,
    }),
  autoAssignBell: (tableId: number, businessDate: string, minutes: number) =>
    invoke<number>('auto_assign_bell', { tableId, businessDate, minutes }),
  addBellMinutes: (bellId: number, extraMinutes: number) =>
    invoke<void>('add_bell_minutes', { bellId, extraMinutes }),
  finishBell: (bellId: number) => invoke<void>('finish_bell', { bellId }),
  listBells: (businessDate: string, status?: string | null) =>
    invoke<TechnicianBell[]>('list_bells', { businessDate, status: status ?? null }),
  activeBellForTable: (tableId: number) =>
    invoke<TechnicianBell | null>('active_bell_for_table', { tableId }),

  // 计时规则：包间封顶覆盖（0 表示跟随门店配置）
  setServiceTableFeeCap: (tableId: number, capCents: number) =>
    invoke<void>('set_service_table_fee_cap', { tableId, capCents }),
  closeServiceTable: (tableId: number, force = false) =>
    invoke<void>('close_service_table', { tableId, force }),
  parkCart: (cartJson: string, remark: string | null) =>
    invoke<number>('park_cart', { cartJson, remark }),
  listParked: () => invoke<unknown[]>('list_parked'),
  resumeCart: (parkId: number) => invoke<string>('resume_cart', { parkId }),
  dailyReport: (date: string) =>
    invoke<{ order_count: number; total_sales_cents: number; refund_cents: number; discount_cents: number }>('daily_report', { date }),
  printReceipt: (orderNo: string) => invoke<string>('print_receipt', { orderNo }),
  getPrintAuto: () => invoke<boolean>('get_print_auto'),
  getReceiptTemplate: () => invoke<{ paper_width_mm: number; content_json: string }>('get_receipt_template'),
  saveReceiptTemplate: (contentJson: string, paperWidthMm: number) =>
    invoke<string>('save_receipt_template', { contentJson, paperWidthMm }),
  previewReceipt: (contentJson: string) => invoke<string>('preview_receipt', { contentJson }),
  testPrint: () => invoke<string>('test_print'),
  createProduct: (p: {
    name: string
    barcode: string | null
    instoreCode: string | null
    categoryId: number
    unit: string
    salePriceCents: number
    costPriceCents: number
    memberPriceCents: number | null
    isWeighed: boolean
    isService: boolean
    initialQty: number
    alertQty: number
  }) => invoke<number>('create_product', p),
  listProducts: (keyword: string, limit: number, includeDisabled = false) =>
    invoke<ProductRow[]>('list_products', { keyword, limit, includeDisabled }),
  updateProduct: (
    skuId: number,
    salePriceCents: number,
    alertQty: number,
    memberPriceCents: number | null,
    instoreCode: string | null
  ) =>
    invoke<void>('update_product', { skuId, salePriceCents, alertQty, memberPriceCents, instoreCode }),
  /** 与 createProduct 同字段范围的完整档案编辑（不含期初库存/项目类型） */
  updateProductProfile: (skuId: number, p: {
    name: string
    barcode: string | null
    instoreCode: string | null
    categoryId: number
    unit: string
    salePriceCents: number
    costPriceCents: number
    memberPriceCents: number | null
    isWeighed: boolean
    alertQty: number
  }) => invoke<void>('update_product_profile', { skuId, ...p }),
  setProductService: (skuId: number, isService: boolean) =>
    invoke<void>('set_product_service', { skuId, isService }),
  setProductStatus: (spuId: number, status: number) =>
    invoke<void>('set_product_status', { spuId, status }),
  listCategories: () => invoke<Category[]>('list_categories'),
  createCategory: (parentId: number | null, name: string) =>
    invoke<number>('create_category', { parentId, name }),
  updateCategory: (categoryId: number, parentId: number | null, name: string) =>
    invoke<void>('update_category', { categoryId, parentId, name }),
  deleteCategory: (categoryId: number) => invoke<void>('delete_category', { categoryId }),
  adjustStock: (skuId: number, changeQty: number, reason: string) =>
    invoke<number>('adjust_stock', { skuId, changeQty, reason }),
  createSupplier: (name: string, contact: string | null, phone: string | null) =>
    invoke<number>('create_supplier', { name, contact, phone }),
  listSuppliers: () => invoke<SupplierRow[]>('list_suppliers'),
  createPurchaseOrder: (
    supplierId: number,
    items: { sku_id: number; ordered_qty: number; unit_cost_cents: number }[]
  ) => invoke<string>('create_purchase_order', { supplierId, items }),
  listPurchaseOrders: () => invoke<PurchaseOrderRow[]>('list_purchase_orders'),
  getPurchaseItems: (poNo: string) => invoke<PurchaseItemRow[]>('get_purchase_items', { poNo }),
  receivePurchase: (poNo: string, received: { item_id: number; received_qty: number }[]) =>
    invoke<void>('receive_purchase', { poNo, received }),
  listStocktakes: () => invoke<StocktakeRow[]>('list_stocktakes'),
  getStocktakeItems: (taskNo: string) => invoke<StocktakeItemRow[]>('get_stocktake_items', { taskNo }),
  createStocktake: (skuIds: number[]) => invoke<string>('create_stocktake', { skuIds }),
  createStocktakeAuto: (period: string | null) =>
    invoke<string>('create_stocktake_auto', { period }),
  bookBreakdown: (skuId: number) => invoke<BookBreakdown>('book_breakdown', { skuId }),
  recordCount: (taskNo: string, counts: { sku_id: number; counted_qty: number }[]) =>
    invoke<void>('record_count', { taskNo, counts }),
  approveStocktake: (taskNo: string) => invoke<void>('approve_stocktake', { taskNo }),
  createLoss: (
    items: { sku_id: number; qty: number; reason: string | null }[],
    reason: string | null
  ) => invoke<string>('create_loss', { items, reason }),
  confirmLoss: (lossNo: string) => invoke<void>('confirm_loss', { lossNo }),
  cancelLoss: (lossNo: string) => invoke<void>('cancel_loss', { lossNo }),
  listLosses: () => invoke<LossRow[]>('list_losses'),
  getLossItems: (lossNo: string) => invoke<LossItemRow[]>('get_loss_items', { lossNo }),
  createMember: (phone: string | null, name: string | null) =>
    invoke<number>('create_member', { phone, name }),
  listMembers: (keyword: string, limit: number) =>
    invoke<MemberRow[]>('list_members', { keyword, limit }),
  rechargeMember: (
    memberId: number,
    principalCents: number,
    bonusCents: number,
    payChannel: string,
    requestId: string
  ) =>
    invoke<void>('recharge_member', {
      memberId,
      principalCents,
      bonusCents,
      payChannel,
      requestId
    }),
  listPromotions: () => invoke<PromotionRow[]>('list_promotions'),
  createPromotion: (p: {
    name: string
    scope: string
    priority: number
    exclusive: boolean
    stackable: boolean
    minQty: number
    minAmountCents: number
    discountRate: number | null
    discountCents: number | null
    targetSkus: number[]
    validFrom: string | null
    validUntil: string | null
  }) => invoke<number>('create_promotion', p),
  setPromotionStatus: (promotionId: number, status: number) =>
    invoke<void>('set_promotion_status', { promotionId, status }),
  voidOrder: (orderNo: string, sensitiveNonce: string) =>
    invoke<void>('void_order_cmd', { orderNo, sensitiveNonce }),
  getOrderItems: (orderNo: string) => invoke<OrderItemRow[]>('get_order_items', { orderNo }),
  refundOrder: (
    orderNo: string,
    items: { order_item_id: number; qty: number }[],
    sensitiveNonce: string
  ) => invoke<number>('refund_order', { orderNo, items, sensitiveNonce }),
  requestSensitiveAuth: (permission: string, approverUsername: string, approverPassword: string) =>
    invoke<string>('request_sensitive_auth', { permission, approverUsername, approverPassword }),
  createUser: (username: string, password: string, roleName: string) =>
    invoke<number>('create_user', { username, password, roleName }),
  listUsers: () =>
    invoke<{ user_id: number; username: string; role_name: string; status: number }[]>('list_users'),
  setUserStatus: (userId: number, status: number) =>
    invoke<void>('set_user_status', { userId, status }),
  shiftReport: (shiftId: number) => invoke<unknown[]>('shift_report', { shiftId }),

  // 称重码识别（SCN-02）
  lookupWeigh: (code: string) => invoke<WeighHit>('lookup_weigh', { code }),
  // 打称重价签：按 13 位称重码打印商品名/单价/重量/金额 + 条码，返回实际打印的码
  printWeighLabel: (code: string) => invoke<string>('print_weigh_label', { code }),
  // 顾客付款码识别：返回 'WECHAT' / 'ALIPAY'，非付款码返回 null
  detectPaymentCode: (code: string) => invoke<string | null>('detect_payment_code', { code }),
  // 报表维度（§14）
  channelReport: (date: string) => invoke<ChannelReport>('channel_report', { date }),
  productReport: (from: string, to: string) =>
    invoke<ProductSales[]>('product_report', { from, to }),
  categoryReport: (from: string, to: string) =>
    invoke<CategorySales[]>('category_report', { from, to }),
  cashierReport: (from: string, to: string) =>
    invoke<CashierSales[]>('cashier_report', { from, to }),
  // 统一报表中心（34 张报表）
  reportCatalog: () => invoke<ReportMeta[]>('report_catalog'),
  genericReport: (id: string, from: string, to: string) =>
    invoke<ReportResult>('generic_report', { reportId: id, from, to }),
  // 报表导出：桌面弹另存为对话框 / Android 写应用数据目录，返回落盘路径；空串=用户取消
  exportReport: (id: string, from: string, to: string) =>
    invoke<string>('export_report_csv', { reportId: id, from, to }),
  reconcileCsv: (date: string) => invoke<string>('reconcile_csv', { date }),
  // 交班闭环（§5.4）
  openShift: (openingFloatCents: number) =>
    invoke<number>('open_shift', { openingFloatCents }),
  currentShift: () =>
    invoke<{ shift_id: number; opened_at: string; opening_float_cents: number } | null>(
      'current_shift'
    ),
  closeShift: (
    shiftId: number,
    actualCashCents: number,
    differenceReason: string | null,
    sensitiveNonce: string
  ) =>
    invoke<ShiftCloseResult>('close_shift', {
      shiftId,
      actualCashCents,
      differenceReason,
      sensitiveNonce,
    }),
  // 打印队列（§7.6）
  printRetries: () => invoke<string[]>('print_retries'),
  retryPrint: (orderNo: string) => invoke<string>('retry_print', { orderNo }),
  // 系统配置（§15/§14）
  getConfigs: () => invoke<ConfigRow[]>('get_configs'),
  setConfig: (key: string, value: string) => invoke<void>('set_config', { key, value }),
  // 券管理（§13.7）
  listCoupons: () => invoke<CouponRow[]>('list_coupons'),
  /** memberId 为 null 表示通用券（任何人可用）；传入会员 ID 则为该会员专属券 */
  issueCoupon: (
    memberId: number | null,
    discountCents: number,
    minOrderCents: number,
    validUntil: string | null
  ) =>
    invoke<string>('issue_coupon', { memberId, discountCents, minOrderCents, validUntil }),

  // Native 支付收口（§6.3）
  pollNativePay: (orderNo: string) => invoke<BLCJesult>('poll_native_pay', { orderNo }),
  cancelNativePay: (orderNo: string) => invoke<void>('cancel_native_pay', { orderNo }),
  confirmNativePay: (orderNo: string) => invoke<number>('confirm_native_pay', { orderNo }),
  // 支付凭据与网关状态（§6.8，只报状态不回显明文）
  setPaymentCredential: (channel: string, field: string, value: string) =>
    invoke<void>('set_payment_credential', { channel, field, value }),
  deletePaymentCredential: (channel: string, field: string) =>
    invoke<void>('delete_payment_credential', { channel, field }),
  paymentGatewayStatus: () =>
    invoke<{
      wechat_mode: string
      alipay_mode: string
      wechat_error: string | null
      alipay_error: string | null
    }>('payment_gateway_status'),
  getPayChannels: () =>
    invoke<{ cash: boolean; wechat: boolean; alipay: boolean; stored_value: boolean }>(
      'get_pay_channels'
    ),
  // 渠道账单对账
  importWechatBill: (reconDate: string, csvText: string) =>
    invoke<{ matched: number; missing_remote: number; missing_local: number; amount_mismatch: number; status_mismatch: number }>(
      'import_wechat_bill',
      { reconDate, csvText }
    ),
  importAlipayBill: (reconDate: string, csvText: string) =>
    invoke<{ matched: number; missing_remote: number; missing_local: number; amount_mismatch: number; status_mismatch: number }>(
      'import_alipay_bill',
      { reconDate, csvText }
    ),
  listReconcileDiffs: (reconDate: string) =>
    invoke<
      {
        recon_id: number
        channel: string
        diff_type: string
        order_no: string | null
        local_amount_cents: number
        channel_amount_cents: number
        detail: string | null
        created_at: string
      }[]
    >('list_reconcile_diffs', { reconDate }),
  // 二维码 SVG（Native 支付/离线生成）
  qrSvg: (text: string) => invoke<string>('qr_svg', { text }),

  // ===== 门店档案与行业（多行业适配）=====
  getStoreProfile: () => invoke<StoreProfile>('get_store_profile'),
  listIndustries: () => invoke<IndustryOption[]>('list_industries'),
  selectIndustry: (industry: string) => invoke<StoreProfile>('select_industry', { industry }),
  setStoreName: (name: string) => invoke<StoreProfile>('set_store_name', { name }),

  // ===== 商品图片 =====
  /** 上传本地图片（base64），返回图片绝对路径 */
  uploadProductImage: (skuId: number, dataBase64: string) =>
    invoke<string>('upload_product_image', { skuId, dataBase64 }),
  /** 登记在线图片地址 */
  setProductImageUrl: (skuId: number, url: string) =>
    invoke<void>('set_product_image_url', { skuId, url }),

  // ===== 订单查询（订单详情 / 退款）=====
  listOrders: (date: string | null, keyword: string, limit: number) =>
    invoke<OrderSummary[]>('list_orders', { date, keyword, limit }),
  getOrderDetail: (orderNo: string) => invoke<OrderDetail>('get_order_detail', { orderNo }),
  /** 退款金额试算（与实际退款同口径） */
  previewRefund: (orderNo: string, items: { order_item_id: number; qty: number }[]) =>
    invoke<number>('preview_refund', { orderNo, items }),

  // ===== 在线激活 =====
  activateOnline: (activationKey: string, customerName: string | null) =>
    invoke<LicenseSnapshot>('activate_online', { activationKey, customerName }),
  /** 联网刷新授权：用本地保存的激活码向激活服务读取最新状态 */
  refreshLicenseOnline: () => invoke<LicenseSnapshot>('refresh_license_online'),
  /** 探测激活服务可达性 */
  probeActivationService: () => invoke<boolean>('probe_activation_service'),
  /** 用系统默认浏览器打开官网获取激活码（地址由后端解析，前端不接触） */
  openActivationSite: () => invoke<void>('open_activation_site'),
}

export function formatMoney(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  return `${sign}${Math.floor(abs / CENTS_PER_YUAN)}.${String(abs % CENTS_PER_YUAN).padStart(CURRENCY_DECIMALS, '0')}`
}

export function today(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(DATE_PART_DIGITS, '0')}-${String(d.getDate()).padStart(DATE_PART_DIGITS, '0')}`
}
