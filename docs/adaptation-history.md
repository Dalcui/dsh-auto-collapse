# DSH 宿主版本适配记录

## 0.4.0-rc.1（0.4.0 适配，已完成）

0.4 把折叠主链路原生化：Work details 四档、整回合折叠（`TurnProcessNodeView`）、
工具组（`data-step-process`）、组内滚动、原生上下文关闭/引用等。实测旧版 0.3.10 在 0.4 上：

- 指标注入、组标题徽标、组驱动仍可用（0.4 保留 `conversation.chat.flow` slot、
  `turn-process` / `data-step-process` / shadow slot 契约）。
- 插件自建一级/二级折叠失去对象：已完成回合都由原生 turn-process 接管；
  工具/思考都在官方组内且插件把它们当不透明容器跳过。
- 状态提示词替换坏掉：0.4 的 `RunningStatus` 移出 turn-process，`role=status`
  公告变为「已完成/已停止/失败」，旧逻辑会误改该公告且改不到可见运行文案。
- 回合外 `command` 节点（如 `@michengai/dsh-btw` commandview，无 `data-chat-turn`）
  被旧逻辑按位置兜底归属最后一回合并折叠，产生「运行了命令 Command ×16」假 chip。
- 设置卡从 `plugins.item`（内置组）迁移到 `plugins.bundle.config`，挂到已安装插件详情。
- roster 探针 + 1.5s 轮询整页重载已多余：0.4 `dsh-client-hmr` / `dsh-client-modules`
  原生通过 `pluginEvents` 同步 graph / rebuilt / config。
- host 侧 schemastery 3.21 原生支持 `.volatile()`，旧 3.18.1 自造 ref 协议成为死代码。

因此 0.4.0 起精简为 0.4+ 专用轻量插件（详见 docs/changelog.md 0.4.0）。旧版
0.1.1-rc.x ~ 0.2.2-rc.1 的适配记录保留在 git 历史（0.3.10 及以前）。
