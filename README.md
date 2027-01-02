# 芽芽湾 · 英语书屋

适用于 iPad Safari 和桌面浏览器。公开站点提供原创看图单词游戏、3D 建造与家庭书屋程序。私有绘本、音频、家庭课程和存档仅在本机读取。

## 家庭使用

1. 用 Safari 打开[芽芽湾正式站点](https://forest-engineer-ipad.pages.dev/)。直接点「开始闯关」就能玩。单词乐园有 20 组共 100 个词，每日 5 个，每个词当天首次答对获得一颗建造星。仅使用设备已安装的本地英语语音，没有语音也可以看图答题。
2. 需要原来的绘本、原声和每日任务时，点「家庭书屋」添加私人文件 Sprout-iPad-0.18.sprout。以后打开同一网址会直接回到家庭书屋，可从「存档 → 单词乐园」切换。两边的任务、星和世界各自保存。
3. 在原设备点「存档 → 导出进度」，把一个 JSON 文件通过私人方式传到新设备。在新设备打开同一网址，点「存档 → 导入进度」，核对后确认。会合并两个区域的学习记录与世界。已用过家庭书屋的请单独保留课件，新设备需添加一次才能恢复这部分。兼容 0.18 总备份，旧版单世界文件用「单个世界与旧版备份」。
4. 进度在当前设备的当前浏览器中自动保存。避免使用无痕浏览。换机、清理浏览器或空间不足前，请先导出并在浏览器外备份。家庭书屋内的历史快照和电脑文件夹备份仍只包含家庭书屋。导出文件请妥善保管。
5. 网页没有上传接口，录音仅供当次回听。请勿将课件、录音、截图和存档放进仓库、构建目录或部署平台。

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

### 推送后没有新部署时

1. 在 [GitHub 的已安装应用](https://github.com/settings/installations) 中找到 Cloudflare Workers and Pages，点 Configure。在 Repository access 中确认 `qienyu68-code/forest-engineer-ipad` 已列出。保留其他已授权的仓库，保存后刷新核对。
2. 在 Pages 的 Git 连接中确认能选到该仓库，生产分支为 `main`，自动部署已开启。公开仓库能被手动构建，不代表 GitHub 已向应用投递推送事件。
3. 授权生效后再推送一次正常的代码或文档更新。对照 GitHub 提交上的 Cloudflare 检查和 Pages 的生产部署记录。等构建完成后，确认正式网址返回的 `X-App-Revision` 响应头和首页标记都与本次提交相同。

## 本地检查

使用 Node.js 22 或 24，依次运行以下命令。构建过程只使用本仓库的程序、模板与锁定的 npm 依赖。

```sh
npm ci
npm run build
npm test
python3 -m http.server 3000 --bind 127.0.0.1 --directory dist
```

本机浏览器打开 http://127.0.0.1:3000/ 。移动设备使用 HTTPS。数据包校验、缓存与页面启动分别见 src/pack.mjs 与 src/entry.js。课件分块写入独立 IndexedDB，进度沿用原有存档格式。更新私用课程时应单独交付新课件并保持旧版兼容，勿将文件提交到 Git。
