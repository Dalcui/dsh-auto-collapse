# 架构与模块地图

```
src/index.ts        host half：导出 Config schema（仅 summaryFields，native .volatile()），
                    apply 调用 settings.configure({auto:false}, ctx.fiber)。
src/client.ts       browser half：静态 inject ['slots','configForms']；读取 configForms scope；
                    组装 FoldManager + installTurnMetricsInjector + setupSettingsCard；
                    卸载清理链逐项防御（HMR 可逆）。
src/fold.ts         轻量 DOM 层：flowContentOf / findFlowCandidates（主/子代理多列）·
                    syncGroupToolCounts / groupToolCallCount（组标题工具数徽标）·
                    syncGroups / driveGroup / driveGroupOnce（运行中默认展开最后一组、
                    轮次结束后全部收起、用户手势、
                    passive 跳过）· syncNativeDisclosures（原生行指标注入、Shift+点击）·
                    syncLiveRow（运行中实时摘要、按 data-chat-turn 归属）·
                    buildMetricsSummary / parseSummaryFields（指标格式化）·
                    FoldManager / FoldController（MutationObserver + rAF 合并）。
src/turn-metrics.ts 指标注入器：shadow assistant-step 渲染器（priority<-1）→
                    buildTurnGroupMetrics / cachedTurnMetrics / publishTurnMetrics
                    （模块 Map + DOM 属性）→ fold.ts 读取。publishTurnMetrics 通知订阅者。
src/settings.ts     设置卡：summaryFieldsProvider / setupSettingsCard（plugins.bundle.config），
                    AutoCollapseCard 订阅 scope 并 set/unset summaryFields。
src/locales.ts      默认值权威源：SUMMARY_FIELDS / DEFAULT_SUMMARY_FIELDS_STRING / AUTO_COLLAPSE_NS。
build.mjs           esbuild 双产物（IIFE client + ESM host）+ d.ts 导出面守卫 + node --check。
test/               6 个测试文件：fold-core-04、host-config、settings-card、
                    metrics-unit、turn-metrics-injector、shadow-inject + fake-dom.mjs。
```

## 数据流

1. React 会话快照 → `TurnMetricsNodeView`（shadow `assistant-step`）→ `publishTurnMetrics`
   写入 `sessionId:turn:scope` Map 与 host DOM 属性，并通知订阅者。
2. `FoldManager`（点击/属性/DOM mutation、1s 实时 tick、指标订阅、快捷键）驱动每列
   `FoldController` 的轻量 pass → 徽标 / 组驱动 / 原生行指标 / 实时摘要。
3. 配置：设置卡 `scope.set/unset('summaryFields')` → host schema 校验落盘 → configForms
   快照更新 → client scope 订阅回调 `manager.refresh()`。

## 与宿主的关系

- 不修改宿主 DOM 结构与显隐，只追加三类插件节点：组标题徽标 span、原生行指标 span、
  flow 直接子级实时摘要行。
- `[data-step-process]` 仍是只读不透明容器；唯一写入点是组标题按钮末尾 inert span。
