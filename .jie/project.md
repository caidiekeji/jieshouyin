# project.md
品类: 本地优先门店收银系统（Windows Tauri / Android 双端）
技术栈: Vue3+Vite(ui, Android/ui) + Rust(Tauri, crates / Android/crates) + D1 激活服务(jihuo)
硬约束: 禁止本地构建(build/check/test/fmt/clippy)；API 上传后云端 CI 构建；Token 真源 ui/src/styles/tokens.css；禁止 CSS 硬编码；禁止大圆角；Android 按移动端方式同步功能
同步: sync_push.py → caidiekeji/jieshouyin；规则.md 含明文 token 禁止推送
