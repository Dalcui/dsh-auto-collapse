# 宿主 DOM 契约（DSH 0.4+）

| 契约 | 0.4.0-rc.1 |
|---|---|
| 会话流 | 列 `[data-chat-flow]` > `div[data-slot="conversation.chat.flow"]`（`display:contents`）> 顶层行 |
| 顶层行归属 | 每行/组带 `data-chat-turn`；回合外节点（如 commandview 扩展 command）可无该属性，必须忽略 |
| 回合行 | `button[data-turn-process="N"]`，展开态看 `data-open`（缺省回退 `aria-expanded`）；`disabled` = 不可折叠 |
| passive 回合 | 原生行展开且 `disabled`（aborted/error/interleaved/verbose）；插件不驱动任何组 |
| 官方组 | 直接子级 `div[data-step-process][data-chat-group-key][data-chat-turn]`；标题按钮 `button[data-process-activity]`；组体 `[data-step-process-body]`；内容 `[data-step-process-content][data-chat-flow]` |
| 组折叠模式 | 非折叠态带 `data-group-expanded-mode`（此时无折叠可驱动）；隐藏组/回合由祖先 `[hidden]` 标记；回合结束后原生 `button[data-turn-process]` 出现，组默认全部收起 |
| 运行指示 | `[data-chat-running]`，`data-holding` 占位不算运行 |
| 新增节点 | `question-reply`、`command` 等顶层 kind 必须按 `data-chat-turn` 归属，不得按 DOM 位置兜底 |
| 指标 host | shadow 渲染器在 assistant-step 座位内写 `[data-dshcf-turn-metrics-host][data-dshcf-turn][data-dshcf-session][data-dshcf-seg]` 与 `data-dshcf-turn-metrics` / `data-dshcf-turn-scope-metrics` |

## 写入边界

1. 只允许追加：`.dshcf-group-count`（组标题按钮末尾）、`.dshcf-native-metrics`
   （turn-process 按钮 label 后）、`.dshcf-processing`（flow 直接子级，按开放回合定位）。
2. 不写 `style.display`、不改宿主属性显隐；展开组只通过 `beforematch` / 受控 `click()`。
3. 状态提示词替换已删除：**绝不改写** turn-process 内的 `role=status` 公告或 RunningStatus 文案。
4. 旧版（0.1.x~0.2.x）的 `data-usage`、turn-tail 文本解析、旧设置服务等兼容已移除。
