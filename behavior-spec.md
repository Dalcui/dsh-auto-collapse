# dsh-auto-collapse 行为规范（DSH 0.4+）

> 0.4.0 起旧版自建折叠/状态词/旧 DSH 兼容条款已整体移除；以下为当前权威行为。

## 折叠归属

- 回合折叠、工具组折叠、思考/工具显示策略完全由 DSH 0.4 原生承担，插件不创建一级行、
  不创建 chip、不隐藏/移动宿主内容、不写 `style.display`。
- 插件只读宿主 DOM，仅追加三类节点：组标题工具数徽标、原生回合行指标 span、运行中实时摘要行。

## 官方组

- 工具数徽标：每个 `[data-step-process]` 组标题按钮末尾追加 `· N 次工具`；普通工具 1、
  `run_code` 有子工具按子工具数（否则 1）、嵌套流与 command 不计；纯思考/上下文无徽标。
- 组驱动：只处理同时满足「有数字 `data-chat-turn`、非 hidden、非 `data-group-expanded-mode`、
  有标题按钮、所属回合不是 passive（原生行展开且 disabled）」的组。**回合仍在运行
  （无原生 `button[data-turn-process]`）时**，DOM 最后一组目标展开、其余目标收起；
  **轮次结束后（原生行按钮已出现）所有组目标收起**，与原生默认一致。
- 回合结束转换（运行中→出现原生行按钮）时，之前被默认展开的最后一组自动收起；
  但被用户手势接管的组不收回。
- 用户真实点击（`isTrusted===true`）组标题后，该组由插件接管，之后不再驱动；连续驱动未达标
  超过 3 次后标记 inert。展开优先派发 `beforematch`，否则 click 并中和 focus。

## 原生回合行指标

- 对所有 `button[data-turn-process="N"]`：读取整回合指标，按 `summaryFields` 渲染，剔除
  `duration`（原生行自带），插入/更新 `.dshcf-native-metrics`；仅 duration 或无指标时不插入。
- 指标来源优先级：模块 Map（sessionId:turn:TURN_SCOPE_SEG）→ DOM `data-dshcf-turn-scope-metrics`
  → 最新段 `data-dshcf-turn-metrics` → 原生 `data-turn-process-tool-calls`。
- 字段口径沿用 turn-metrics：`modelCalls` 只计成功完成调用；`retryCalls` 单独统计；输入 token
  优先 `totalTokens-outputTokens`；`cacheHitRate` 无缓存读写时隐藏；`contextDelta` = 当前回合末
  输入 - 上回合末输入（首回合基线 0）。

## 运行中实时摘要

- 仅当存在 `[data-chat-running]:not([data-holding])`，且存在无原生 `turn-process` 按钮的开放
  回合（按显式 `data-chat-turn` 判定）时，在该回合首个过程项（官方组 / assistant-step）前
  插入 `.dshcf-processing`，显示 `已工作 X秒 · 指标…`，每秒刷新。
- 回合闭合、holding 或消失时立即移除；无 `data-chat-turn` 的回合外 command / question-reply
  不参与归属。

## 快捷键

- `Ctrl/Cmd+Shift+E`（非输入控件内）与原生行 `Shift+点击`：所有非 disabled 的
  `button[data-turn-process]` 统一切换展开态。

## 设置

- 仅 `summaryFields`：逗号分隔，支持 `字段名(自定义名)`、空括号只显值、恢复默认（unset）；
  空值/纯空白回退默认字段串；只读、不可用、拒绝保存时给出对应提示。通过
  `plugins.bundle.config` 呈现。

## 兼容与卸载

- 仅支持 DSH 0.4+；配置由 host `Config.summaryFields`（native volatile）提供。
- 卸载时断开 observer/定时器/订阅，移除所有注入节点与插件样式，不影响宿主状态。
