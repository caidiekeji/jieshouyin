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
