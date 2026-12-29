# 特性详述（DSH 0.4+ 精简版）

## 保留特性

- **原生回合行指标注入**：在官方 `button[data-turn-process]` 的 label 后插入
  `.dshcf-native-metrics`，内容来自 shadow renderer 发布的整回合指标
  （模块级 Map 优先，DOM `data-dshcf-turn-scope-metrics` 兜底，再退到原生
  `data-turn-process-tool-calls`）。原生行已显示时长，自动剔除 `duration`。
- **运行中实时摘要行**：会话运行中（`[data-chat-running]:not([data-holding])`）且存在
  无原生 `turn-process` 按钮的开放回合时，在该回合首个过程工作项前插入
  `.dshcf-processing`，每秒刷新耗时与指标；回合闭合或 holding 时移除。
- **组标题工具数徽标**：每个官方组 `button[data-process-activity]` 末尾追加
  `.dshcf-group-count`（`· N 次工具`）。普通工具行计 1；`run_code` 有子工具时按子工具数；
  嵌套流 / 斜杠命令不计。React 清掉后下一轮自愈。
- **官方组默认展开最后一组（仅运行中）**：流内可见、可折叠（无 `data-group-expanded-mode`）、
  有 `data-chat-turn`、非 passive（原生行展开且 disabled）的官方组中，**仍在运行（无原生
  `button[data-turn-process]`）的回合**默认展开最后一组、其余收起；**轮次结束后（原生行
  出现）全部收起**，与 0.4 原生默认一致。用户真实点击过的组由 WeakSet 接管不再驱动；失败
  超过 3 次标记 inert。展开走 `beforematch` 揭示通道，回退 click + focus 中和。
- **快捷键**：`Ctrl/Cmd+Shift+E` 与原生行 `Shift+点击` 切换全部可折叠
  `button[data-turn-process]`（disabled 行跳过；输入框内不劫持）。
- **设置卡**：`plugins.bundle.config`（key `dsh-auto-collapse`）的 `摘要栏指标` 字段；
  支持 `字段名(自定义名)`、空括号 `()` 只显值、恢复默认、只读/不可用/失败态。

## 指标字段

`SUMMARY_FIELDS`：`duration`、`toolCalls`、`modelCalls`、`retryCalls`、`inputTokens`、
`contextDelta`、`outputTokens`、`reasoningTokens`、`cacheReadTokens`、`cacheWriteTokens`、
`cacheHitRate`、`timeToFirstToken`、`tokensPerSecond`。

口径沿用 turn-metrics：模型调用只计成功完成（非 interrupted）；重试单独计入 `retryCalls`；
输入 token 优先精确 `totalTokens - outputTokens`，否则三桶求和；ttft 为已结算步平均值；
contextDelta = 本回合末输入 - 上一回合末输入（首回合基线 0）。`summaryFields` 为空或纯空白
时回退默认字段串。

## 已移除

- 状态提示词替换（0.4 的 RunningStatus 已移出 turn-process，且原生提供本地化计时）。
- 自建一级「已处理」行、二级 chip、块折叠、思考合并、正文隐藏。
- `keepLastRows`、`keepLastBodySteps`、`codeDescription` 及其 UI/远程配置字段。
- 旧版 DSH 多代设置兼容、roster 探针与浏览器轮询重载、远程配置兜底。
