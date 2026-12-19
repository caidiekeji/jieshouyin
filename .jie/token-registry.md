# token-registry.md
src: ui/src/styles/tokens.css
android_src: Android/ui/src/styles/tokens.css
- --p-* primitives（brand/slate/ink/danger/success/warning/行业色/间距/字号/圆角/阴影/动效/z）
- --chrome/--brand/--text*/--surface*/--border*/--space-*/--font-*/--radius-*/--shadow*/--z-* semantic
- --layout-* / --stats-col-min / --control-* / --pos-* 布局与控件尺度
+ --nav-item-height: 72px（左侧主导航项高度，图标圆形底 40+文字 12+间距 4+留白）
+ --sidebar-main-width: 56px（主侧栏窄宽，与报表后台左栏 --layout-side-nav-width=200px 分离）
+ --user-menu-min-width: 168px（账户下拉菜单最小宽，窄侧栏右缘弹出）
+ --nav-icon-pos/product/tables/member/refund/order/report/settings（侧栏图标 8 个功能色，青绿底上亮色映射）
+ --sidebar-account-size: 36px（窄侧栏底部圆形头像入口，双端同源）
+ --dtp-panel-max: 560px / --dtp-month-min: 240px / --dtp-day-size: 30px（日期面板双月折行与日格尺寸，双端同源）
+ --scene-card-min-height: 88px（桌台/包间卡片最小高度，双端同源；母婴/养生服务卡沿用）
+ 认证比例尺（双端同源，登录/选行业/激活/锁机共用一套刻度）：--layout-auth-width 460px / --layout-auth-width-max 92vw / --layout-activate-row-max 420px（设置页授权激活行，原为 CSS 裸值）
+ --control-auth-height 44px（桌面）/48px（Android 触屏）/44px（手机横屏档）/--control-auth-secondary-height 36px（Android 48px）/--control-auth-logo-size 40px（横屏 24px）/--control-auth-step-size 22px（横屏 18px）
+ --font-auth-product 14px / --font-auth-title 20px（认证页字号层级，四屏共用）/--brand-plate #ffffff（logo 白底承托底板，恒为白，暗色主题下也保持）
+ 删除 --font-auth-section（16px，登记后未落到任何规则；认证说明条走 --font-sm 13px，字段标题走 --font-base）
+ 删除 --control-brandmark-lg-size（56px，认证页 logo 改由 --control-auth-logo-size 承载，全端已无引用）

+ 实底主色（2026-12-20 对比度修复，与描边用的 --brand 分离建模）：--brand-fill 浅色=--p-brand-700 #b52920 / --brand-fill-hover=--p-brand-800 #8f1f19；暗色=--p-brand-400 #ff7a6d / --p-brand-300 #ff9589。--brand #ED3B2F 保留给描边与强调色（实底白字仅 3.99:1，不达正文 4.5:1）；暗色主题 --brand-contrast 由 --p-ink-0 白改 --p-ink-900 近黑墨（浅红底上 2.54:1→7.48:1）
+ 补齐色阶缺口：--p-danger-300 #E25A5A / --p-danger-400 #DA2F2F（danger 族 100↔500 缺失两级，同色相 H≈0 / S≈70% 明度等距补级）/--p-success-300 #12B088（success 族 50↔500 缺失的中间阶，H≈165°）
+ 语义色随色阶调整：暗色 --danger→300（深红底上 2.71:1→4.64:1）/--danger-border→400 /--success 与 --success-text→300（面板上 3.53:1→6.29:1）；浅色 --danger-border 100→300（#f6c9c9 在 #fdeded 上仅 1.31:1，描边不可见）
