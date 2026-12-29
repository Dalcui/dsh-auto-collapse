# 检查、部署与热更新

## 检查

```bash
npm run check   # tsc --noEmit + build.mjs + node test/run-all.mjs（6 个测试文件）
```

## 本机部署（不要重启 dsh-web）

`deploy.mjs` 会重启 dsh-web（中断会话），日常走手动拷贝：

```bash
node build.mjs
# 备份后拷贝 lib/client.js、lib/index.js、package.json 到 profile 中
# dsh-auto-collapse 的实际安装副本（注意 pnpm 可能保留旧 sha 目录）
# ~/.dsh/profiles/web/node_modules/dsh-auto-collapse/
# 浏览器硬刷新即可
```

DSH 0.4 的 `dsh-client-hmr` 会 stat-poll 插件 bundle 并推送 `rebuilt` 帧，
`client-modules` 原生热替换页面模块；host half 改动由服务端 HMR / 重启应用。

## 发布

更新 `package.json`（与 `package-lock.json`）的 `version`，在 `docs/changelog.md` 顶部追加一节，
再 `npm publish --access public`（`prepack` 自动 build）。
