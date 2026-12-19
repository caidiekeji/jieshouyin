# registry.md
+ /pos | D1=5 D2=1 D3=5 D4=1 | T1
+ /products,/categories | D1=4 D2=1 D3=4 D4=1 | T1
+ /tables | D1=4 D2=1 D3=4 D4=1 | T1
+ /report,/shift,/supply | D1=4 D2=1 D3=2 D4=1 | T2
+ UiModal | status=locked | v:sm,md,lg | st:9/9（关闭仅按钮，遮罩/ESC 不关）
+ TableEditDialog | status=locked | v:default | st:9/9
+ TableCreateDialog | status=locked | v:default | st:9/9
+ ReportDashboard | status=locked | v:data-strip | st:9/9
+ jihuo 官网(/ /download /help /status /contact /changelog /privacy /terms /account) | D1=2 D2=1 D3=2 D4=1 | T1（企业骨架：单一版心+留白分区+朱红仅点缀；禁卡片/阴影/圆角容器/胶囊；styles/enterprise.css 为最后一层）
+ site-sec/site-hero/site-facts/site-split/site-ledger/site-steps | status=locked | v:default | st:9/9（enterprise.css 内，首页与内页共用骨架类）
+ 文案约束 jihuo 官网 | status=locked | v:default | st:9/9（对外不出现实现层术语：数据库引擎名、框架名、架构名词；功能描述须能在 crates/ 与 ui/ 中找到对应实现）
+ 后台访问路径 | status=locked | v:adminli | st=9/9（对外入口 /adminli/*，旧 /admin/* 由 worker 301 跳转；前台任何页面不出现后台链接；接口 /api/adminli/* 与 /api/admin/* 等价）
+ auth-grid/auth-facts（登录注册区） | status=locked | v:3fr-4fr | st=9/9（enterprise.css 第17节：左标题+事实账本、右表单，无卡片；.auth-tabs__mark 下划线指示条依赖 data-active）
+ login-shell/login-panel（后台登录） | status=locked | v:single-column | st=9/9（admin-login.css：居中窄列，不放介绍段落，事实账本三行收在表单下方）
+ 认证四屏(boot/industry/activate/login) | status=locked | v:desktop-460 / android-touch-480 | st:9/9（统一比例尺：卡宽 460 + 控件高 44/48 + 字号层级 14/20 + 横向品牌区 auth-head；主 CTA 满栏，行业瓦片两列等高、描述走 auth-context 说明条；步骤条置于品牌区下方，保证品牌区恒为卡片顶部锚点；双端 styles.css 与 AuthView.vue 同源）
+ 认证品牌区 auth-head/auth-logo-plate/auth-logo/auth-product/auth-title | status=locked | v:default / --plain | st:9/9（横向锁定块：白底 logo 装进 --brand-plate 描边底板，产品名+页面标题两行；四屏共用，不得再出现纵向居中版本）
+ 认证控件 auth-cta/.auth-secondary/auth-context/industry-item | status=locked | v:default / --compact | st:9/9（主 CTA 满栏 44/48px；次级操作行矮一档不抢权重；说明条统一承载上下文与行业描述；行业瓦片两列等高，窄屏 ≤400px 落单列）
+ 锁机屏 lock-card | status=locked | v:default | st:9/9（与认证四屏同一比例尺：卡宽 460、输入框与解锁按钮等宽等高、标题走 auth-title；浮层自带 --panel 底面 + 1px 描边 + 小圆角，对比度不再随背后内容漂移）

+ 首启步骤条 setup-steps/setup-step | status=locked | v:default / --compact | st:9/9（四段等分 + 序号点 + 步骤名；窄屏 ≤400px 走 --compact：只保留序号点 + 当前步名称，避免 4 汉字标签被 ellipsis 截断；双端同源）
