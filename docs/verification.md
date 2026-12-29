# 验证手段

- 基线/全量：`node test/run-all.mjs`（先自动 build，再跑 `test/*.test.mjs`）。
  当前 6 个测试文件：
  - `fold-core-04.test.mjs`：组徽标、组驱动（运行中展开最后一组 / 结束后收起）、
    passive/隐藏/非折叠/回合外/嵌套流隔离、原生行指标注入（含空 summaryFields、嵌套指标 host）、
    0.4 回合外 command/question-reply 回归、实时摘要行、快捷键/Shift+点击、卸载清理。
  - `host-config.test.mjs`：Config schema（volatile 引用、仅 summaryFields）、apply 配置。
  - `settings-card.test.mjs`：plugins.bundle.config 注册、单字段表单/保存/恢复/只读/拒绝、
    configForms 晚到稳定 facade。
  - `metrics-unit.test.mjs` / `turn-metrics-injector.test.mjs` / `shadow-inject.test.mjs`：
    指标聚合纯函数与 shadow 注入器。
- 变异实测：临时修改 `lib/client.js` / `lib/index.js` 后跑对应测试确认断言失败，再恢复并 rebuild。
  0.4.0 验收的 7 组变异（组徽标、组驱动、DOM host 选择器、旧 command chip 回归、
  设置卡槽位、Config.volatile、组归属 data-chat-turn）均被杀；0.4.1 增测 M8–M13
  （`isTurnEnded` 恒 false 5 FAIL、晚到 configForms 不接管 3 FAIL、嵌套流归属恒真 1 FAIL、
  空 summaryFields 不回落 1 FAIL、disabled 行未跳过 1 FAIL、原生行全树查询 1 FAIL）全部被杀。
- 真机（DSH 0.4.0-rc.1，3080 真实会话）：无 chip/processed 节点；2 条原生行指标
  正常；4 个组徽标合计 12 与工具调用数一致；展开回合并打开/关闭无假 chip、
  command 节点不被隐藏、turn-process 公告文本仍为「已完成」；已安装插件详情
  Settings 标签显示新表单。
