# 芽芽湾 · 英语书屋

适用于 iPad Safari 和桌面浏览器的静态网页程序。这里有每日练习、绘本播放、口语练习、3D 建造和本地存档逻辑。需要设备上的配套家庭课件。仓库与公开站点均不提供课件、账号和存档。

## 家庭使用

1. 用 Safari 打开[芽芽湾正式站点](https://forest-engineer-ipad.pages.dev/)，建议收藏这个固定网址。首次点「选择家庭课件」，从「文件」中选择单独保存的 Sprout-iPad-0.18.sprout。请保留原文件。
2. 用同一 Safari 配置再次访问时，点「继续学习」。设备空间不足、使用无痕浏览或清除浏览数据都可能影响存储。
3. 从离线版迁移时，先在原设备下载总备份，在新设备点「存档 → 一键恢复」，另选该 JSON，核对后点「一键恢复全部」。请定期在浏览器以外留存一份副本。不同网址和设备的进度各自保存，换设备需用总备份迁移。
4. 家庭课件仅在本机读取并核对版本。网站无上传接口，录音仅供当次回听。使用独立设备账户或设备锁保护本机资料。只有程序入口公开。请勿将课件、录音、截图和存档放进仓库、构建目录或部署平台。

## Cloudflare Pages 的 Git 集成

Cloudflare Pages 项目 `forest-engineer-ipad` 使用此仓库的 Git 集成。将更新合并至 `main` 后，在 Pages 的生产部署记录中核对提交编号。请持续使用同一个生产域名，以便访问该浏览器已保存的进度。

| 选项 | 值 |
| --- | --- |
| 生产分支 | main |
| 框架预设 | None |
| 根目录 | 仓库根，留空 |
| 构建命令 | npm run build && npm test |
| 发布目录 | dist |
| 自动生产部署 | 开启 |
| 预览分支 | 关闭 |

Pages 按 Git 提交构建。成功发布后刷新固定的生产网址，代码版本通过资源文件名中的摘要区分。无需在仓库或构建环境配置家庭密钥。上线后请确认浏览器收到了 dist/_headers 定义的响应头，关闭自动注入脚本的优化和访问统计。遇到构建失败先看构建日志。回退使用 Pages 上一个成功的兼容版本或合并回退提交，保留原生产域名。

## 发布核对

生产构建把 Cloudflare 提供的 `CF_PAGES_COMMIT_SHA` 写入首页的 `meta[name="app-revision"]`。对照 GitHub `main` 的提交、Pages 生产部署的提交和线上页面的标记，即可确认当前版本。通过 GitHub 推送自动启动的构建在 Pages API 的 `deployment_trigger.type` 中显示为 `github:push`。如果只有手动构建，请检查 Cloudflare Workers and Pages 在 GitHub 获得的仓库范围。

## 本地检查

使用 Node.js 22 或 24，依次运行以下命令。构建过程只使用本仓库的程序、模板与锁定的 npm 依赖。

```sh
npm ci
npm run build
npm test
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

本机浏览器打开 http://127.0.0.1:3000/ 。移动设备使用 HTTPS。数据包校验、缓存与页面启动分别见 src/pack.mjs 与 src/entry.js。课件分块写入独立 IndexedDB，进度沿用原有存档格式。更新私用课程时应单独交付新课件并保持旧版兼容，勿将文件提交到 Git。
