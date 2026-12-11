# Stellar Morph V4 本地验收

本次修改基于 090649a 的完整站点副本，经用户检查本地效果后发布。

## 页面完整性

原始和当前 HTML 均为 35 个，缺失列表为空。完整对照见 stellar-routes.json。真实本地 HTTP 访问 34 个非模板页面，均返回 200。博客栏目、归档、项目、碎片、Orbit 和 About 已在浏览器访问。进入星域按钮成功滚动。站点结构检查通过。

## 修复依据

旧 h1 有 role=button、tabindex 及标题大小的 focus-visible outline，可能产生整个标题的矩形焦点。V4 将键盘切换放在独立小按钮，并保留小范围焦点提示。不能仅凭文字描述确认此前金色圆角框是否还有其他来源。

旧转场在末段修改 label 文本、恢复 opacity，CSS 还改变中文字的尺寸。V4 正常渲染始终由同一 Canvas 完成，稳定覆盖字形与迁移粒子都来自同一离屏字形几何。HTML 标题只负责语义，不参与视觉接管。无全局粒子 scale 或终点 CSS 文字替换。

两个字形直接按首屏归一化坐标采样。芒独立字号占首屏约 49%，英文按宽度决定字号。字形采样前显式等待本地 Stellar Mang 字体。已确认 fontLoaded=true。

按钮固定左下，统计位于右下，辅助文字分布两侧。滚动提示此前仍是文档流元素，单独设置 bottom 不生效，V4 已改成首屏绝对定位的底部安全区域。手机导航换行展示。

## 动态测试

观察到 6 次自动身份转换，即三个完整双向循环，pageerror 为 0。记录字形目标边界与构图进度见 stellar-v4-validation.json。浏览器状态采样的平均平滑帧间隔约 23.13ms，约 43.2 FPS。测试环境并行任务和截图会影响该数值，不能当作全部设备的性能保证。

另完成 30 次加速切换回归。手机 390×844 无横向溢出，导航无内部横向溢出，减少动画生效。滚动提示与统计区域在桌面测试中分别从 y=824.25 和 y=654 开始，垂直范围无重叠。

本轮仍未完成可靠视频录制，提供实际关键状态截图及可运行动态页面。实体手机、长期内存泄漏、跨浏览器 GPU 矩阵仍待验证。稳定文字采用 Canvas 字形覆盖与微粒融合，不是 WebGL SDF。新增效果仅在首屏启用，其他页面保留既有逻辑。

## 文件

修改 index.html、js/universe.js、README.md。新增或更新 js/stellar-morph.js、css/stellar-morph.css、assets/fonts/mang.woff2、assets/fonts/OFL.txt、测试说明和 JSON 记录。无站点构建步骤，使用原生静态服务器并通过 node tools/check_site.mjs 检查。

## 运行

`node tools/serve.mjs 8086`，打开 http://localhost:8086/。自动循环默认开启，名字位置可点击提前切换，页面左下有键盘可访问的切换按钮，右下可减少动画。配置在 js/stellar-morph.js 的 config，?stellar-debug 可打开调参面板。

发布前进一步运行 tools/test_publish_contract.py，设置 AGENT_REPO 指向远端真实 html_publish.py，9 项测试全部通过，无跳过。
