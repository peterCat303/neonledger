# NEON LEDGER · 霓虹记账终端 — PWA 完整预览版 v1.0

赛博朋克 2077 视觉主题的个人记账应用。基于原型 `../ledger-cyberpunk.html`(v1.2)工程化而来,
功能与视觉保持一致,并增加 PWA 能力与数据安全功能。**无账号、无服务端、数据仅存本机浏览器。**

## 快速开始(本机预览)

```powershell
python -m http.server 8080 --bind 0.0.0.0 --directory pwa
```

浏览器打开 `http://localhost:8080`。开机自检播完后点「进入终端」进入主界面。
首次启动含近 6 个月演示数据;正式启用请在「我的 → 清空所有数据」。

## 手机使用

| 方式 | 地址 | 完整 PWA(离线+安装) | 说明 |
|---|---|---|---|
| 局域网 | `http://电脑IP:8080` | 否(浏览器安全限制) | 记账功能全部可用;需同一 Wi-Fi |
| 临时隧道 | `https://xxx.trycloudflare.com` | 是 | 电脑运行 cloudflared,网址每次启动变化 |
| 长期部署 | GitHub Pages / Cloudflare Pages | 是 | 免费、自动 https,网址固定 |

临时隧道命令(工具已下载至会话临时目录):

```powershell
cloudflared tunnel --url http://localhost:8080 --no-autoupdate
```

输出中的 `https://….trycloudflare.com` 即手机访问地址。手机浏览器打开后:
Android Chrome 菜单「安装应用」/ iOS Safari「分享 → 添加到主屏幕」。

## 功能清单

- 记一笔:支出/收入、16 分类、金额键盘支持连续加减算式(12+8-3)、赛博日历(未来日禁选)、摘要 ≤24 字
- 首页:月度概览、预算执行环、频率 TOP5 快捷记账、搜索/分类筛选、按日分组流水、月份快跳
- 统计:收支切换、近 6 月趋势(点柱切月+环比)、逐日曲线、分类占比环、6 指标、分类明细
- 预算:总预算与分类预算设置、超支红色警报、分类合计联动警告、剩余天数测算
- 我的:档案统计、扫描线/故障特效开关、金额取整、**字体大小调节(小/标准/大/特大,全局生效并持久保存)**、应用内 21:00 提醒、回收站(30 条)
- 数据:CSV 导出(UTF-8 BOM)、**JSON 完整备份/恢复**、重置演示数据、**清空所有数据**
- PWA:manifest + Service Worker 全量预缓存、离线可用、可安装、保存触觉反馈、跨天自动刷新

## 数据安全须知

- 数据存于浏览器 localStorage,**清除浏览器数据会丢失账本**;换机或清缓存前请先「备份数据」。
- 备份为 JSON 文件,含全部流水、回收站、预算与设置;恢复时覆盖当前数据,有二次确认。
- 局域网 http 方式下浏览器不注册 Service Worker,离线与安装受限,属浏览器安全策略,非缺陷。

## 目录结构

```
pwa/
├─ index.html            应用外壳
├─ manifest.webmanifest  应用清单
├─ sw.js                 Service Worker(预缓存/离线回退)
├─ css/app.css           样式(本地字体/安全区/触控优化)
├─ js/icons.js           线性描边图标库
├─ js/data.js            数据层(存储/种子/备份校验)
├─ js/app.js             交互主逻辑
├─ fonts/                Rajdhani 500/600/700 + Share Tech Mono(OFL 许可)
└─ icons/                192/512/maskable/苹果触摸/ favicon
```

中文使用系统字体(Android 自带 Noto Sans CJK、Windows 雅黑),未捆绑中文字体以控制体积。

## 后续路线

原生 Kotlin/Jetpack Compose 版(见设计文档第 10 节决策记录)、自定义分类、系统级通知提醒、
周期记账、多账户等,见 `../NEON-LEDGER-功能与设计要点.md` 第 7 节。