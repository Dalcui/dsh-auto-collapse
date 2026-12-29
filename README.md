# dsh-auto-collapse（DSH 0.4+ 精简版）

DeepSeek Harness Web 客户端插件。**0.4.0 起只面向 DSH 0.4+**：折叠主链路已由 0.4 原生
「回合过程折叠 + 工具组」接管，本插件只保留在原生体系之上仍有意义的能力：

- **原生回合行指标注入**：往 `button[data-turn-process]` 行追加可配置指标（模型调用数、
  工具调用数、输入/输出/推理 token、缓存命中率、上下文增量、tok/s、TTFT 等）。
- **进行中实时摘要行**：回合运行中在工作流顶部显示一条「已工作 X秒 · 指标…」。
- **组标题工具数徽标**：官方工具组标题末尾追加 `· N 次工具`（`run_code` 按子工具数计）。
- **运行中默认展开最后一组**：回合运行中把最后一个可折叠官方组默认展开、其余收起；
  轮次结束后与原生默认一致，自动收起全部组。遵循用户手势接管、passive 回合不介入、
  隐藏/非折叠模式组不驱动。
- **快捷键**：`Ctrl/Cmd+Shift+E` 与原生行 `Shift+点击` 展开/收起全部原生回合行。
- **设置卡片**：位于 设置 → 插件 → 已安装 → dsh-auto-collapse → 设置，仅一个
  `摘要栏指标` 字段（`plugins.bundle.config`）。

已移除（0.3.x 旧特性）：状态提示词替换、自建一级「已处理」行、二级 chip 折叠、
思考合并、轮次折叠保留正文（`keepLastBodySteps`）、`keepLastRows`、`codeDescription`、
旧版 DSH 兼容适配、roster 轮询重载看门狗与远程配置兜底。

## 安装

```bash
dsh plugin --profile web add "github:Dalcui/dsh-auto-collapse#main"
```

固定版本请使用 tag/commit 替代 `#main`。

## 设置字段

`摘要栏指标`：逗号分隔字段名，支持 `字段名(自定义名)` 覆盖展示名，空括号 `()` 表示
只显示值。可用字段：`duration`、`toolCalls`、`modelCalls`、`retryCalls`、`inputTokens`、
`contextDelta`、`outputTokens`、`reasoningTokens`、`cacheReadTokens`、`cacheWriteTokens`、
`cacheHitRate`、`timeToFirstToken`、`tokensPerSecond`。

前一回合的上下文增量由 `lastModelInputTokens` 与上一回合末段差值计算；首回合以 0 为基线。
原生 `turn-process` 行本身已显示时长，插件注入时会自动剔除 `duration` 避免重复。

## 兼容性

- DSH `0.4.0-rc.1`（schemastery 3.21 原生 volatile；`plugins.bundle.config`；
  `data-chat-turn` 归属；`client-hmr` / `client-modules` 原生模块图同步）。
- 0.1.x ~ 0.2.x 旧版宿主不再支持；如需旧版请使用 0.3.10。

## 开发

```bash
npm run check          # tsc + build + 全部测试（6 个测试文件）
node build.mjs         # 仅构建 lib/client.js + lib/index.js
npm run deploy         # 警告：会重启 dsh-web；日常用 build + 手动拷贝 + 刷新
```

文档索引：
- [docs/features.md](docs/features.md) 特性与字段语义
- [docs/host-contract.md](docs/host-contract.md) 0.4 宿主 DOM 契约
- [docs/architecture.md](docs/architecture.md) 模块地图与数据流
- [docs/adaptation-history.md](docs/adaptation-history.md) 0.4 适配记录
- [docs/changelog.md](docs/changelog.md) 版本变更与验收证据
- [docs/how-to.md](docs/how-to.md) 检查 / 部署 / 热更新
- [docs/verification.md](docs/verification.md) 测试与变异实测
- [behavior-spec.md](behavior-spec.md) 行为规范
