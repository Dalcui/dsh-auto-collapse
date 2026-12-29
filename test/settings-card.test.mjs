/**
 * settings-card.test.mjs — DSH 0.4+ plugins.bundle.config 配置卡与精简客户端测试。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { installDomGlobals } from './fake-dom.mjs'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const code = readFileSync(join(root, 'lib/client.js'), 'utf8')
const DEFAULT_FIELDS = 'duration,modelCalls(次模型),toolCalls(次工具),inputTokens(输入),cacheReadTokens(命中),cacheHitRate(命中率),outputTokens(输出),contextDelta(上下文)'

let failures = 0
function assert(cond, label, extra) {
  const ok = Boolean(cond)
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + label + (!ok && extra ? '  (' + extra + ')' : ''))
  if (!ok) failures++
}

function makeHarness() {
  const hooks = []
  let index = 0
  let mounted = null
  let tree = null
  const rerender = () => {
    if (mounted === null) return
    index = 0
    tree = mounted.component(mounted.props)
  }
  const react = {
    createElement: (type, props, ...children) => ({ type, props: props ?? {}, children: children.flat() }),
    useState(initial) {
      const i = index++
      if (!(i in hooks)) hooks[i] = typeof initial === 'function' ? initial() : initial
      const set = (next) => {
        const value = typeof next === 'function' ? next(hooks[i]) : next
        if (Object.is(value, hooks[i])) return
        hooks[i] = value
        rerender()
      }
      return [hooks[i], set]
    },
    useEffect(fn) { const i = index++; if (!(i in hooks)) hooks[i] = fn() },
    useMemo(fn) { const i = index++; if (!(i in hooks)) hooks[i] = fn(); return hooks[i] },
    useRef(initial) { const i = index++; if (!(i in hooks)) hooks[i] = { current: initial }; return hooks[i] },
  }
  return {
    react,
    mount(component, props) {
      hooks.length = 0
      mounted = { component, props }
      rerender()
      return tree
    },
    get tree() { return tree },
  }
}

function boot() {
  const harness = makeHarness()
  const env = installDomGlobals()
  let moduleExports = null
  globalThis.window.__ModuleLoader__ = {
    load(spec) {
      moduleExports = spec.factory((id) => {
        if (id === 'react') return harness.react
        throw new Error('unexpected require: ' + id)
      })
    },
  }
  eval(code)
  if (moduleExports === null) throw new Error('bundle did not register')
  return { env, harness, m: moduleExports }
}

function makeSlots(declared = ['plugins.bundle.config']) {
  const entries = []
  const injected = []
  return {
    entries,
    injected,
    inject(slot, cb) {
      injected.push(slot)
      if (!declared.includes(slot)) return () => {}
      const disposer = cb()
      return () => { if (typeof disposer === 'function') disposer() }
    },
    register(options, component) {
      const entry = { options, component, disposed: false }
      entries.push(entry)
      return () => {
        const i = entries.indexOf(entry)
        if (i >= 0) entries.splice(i, 1)
        entry.disposed = true
      }
    },
  }
}

function makeScope({ value = DEFAULT_FIELDS, base = DEFAULT_FIELDS, user = {}, writable = true, status = 'ready', setImpl } = {}) {
  const calls = []
  const listeners = new Set()
  const scope = {
    calls,
    state: { status, value: { summaryFields: value }, base: { summaryFields: base }, user, writable, revision: 1 },
    getSnapshot() { return this.state },
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn) } },
    set: async (field, next) => {
      calls.push(['set', field, next])
      if (setImpl !== undefined) return setImpl(field, next)
      scope.state = { ...scope.state, value: { summaryFields: next }, user: { ...(scope.state.user ?? {}), [field]: next }, revision: (scope.state.revision ?? 0) + 1 }
      for (const fn of [...listeners]) fn()
      return true
    },
    unset: async (field) => {
      calls.push(['unset', field])
      if (setImpl !== undefined) return setImpl(field, undefined)
      scope.state = { ...scope.state, value: { summaryFields: base }, user: {}, revision: (scope.state.revision ?? 0) + 1 }
      for (const fn of [...listeners]) fn()
      return true
    },
  }
  return scope
}

function findAll(node, pred, acc = []) {
  if (node === null || node === undefined || typeof node !== 'object') return acc
  if (Array.isArray(node)) { for (const child of node) findAll(child, pred, acc); return acc }
  if (pred(node)) acc.push(node)
  for (const child of node.children ?? []) findAll(child, pred, acc)
  return acc
}
function textOf(node) {
  if (typeof node === 'string') return node
  if (node === null || node === undefined || typeof node !== 'object') return ''
  if (Array.isArray(node)) return node.map(textOf).join('')
  return (node.children ?? []).map(textOf).join('')
}

console.log('\n=== S1：setupSettingsCard 注册 plugins.bundle.config ===')
{
  const { m, env } = boot()
  const slots = makeSlots()
  const scope = makeScope()
  const dispose = m.setupSettingsCard({ slots }, scope)
  assert(slots.injected.includes('plugins.bundle.config'), '注入 plugins.bundle.config 槽位')
  assert(slots.entries.length === 1, '只注册 1 张卡片（不再注册 plugins.item / 旧槽位）', String(slots.entries.length))
  const entry = slots.entries[0]
  assert(entry.options.name === 'plugins.bundle.config' && entry.options.key === 'dsh-auto-collapse', 'slot name/key 正确', JSON.stringify(entry.options))
  const injected = entry.options.inject()
  assert(injected && injected.scope === scope, 'inject() 下发 scope')
  dispose()
  assert(slots.entries.length === 0, 'disposer 释放注册')
  env.clearTimers()
}

console.log('\n=== S2：卡片渲染 / 保存 / 恢复默认 / 失败提示 ===')
{
  const { m, env, harness } = boot()
  const slots = makeSlots()
  const scope = makeScope({ value: 'duration,inputTokens(输入)', user: { summaryFields: 'duration,inputTokens(输入)' } })
  m.setupSettingsCard({ slots }, scope)
  const component = slots.entries[0].component

  let tree = harness.mount(component, { view: 'page', scope })
  const input = findAll(tree, n => n.props?.id === 'dshcf-summary-fields')[0]
  assert(input !== undefined && input.props.value === 'duration,inputTokens(输入)', '输入框显示当前配置值')
  assert(findAll(tree, n => n.props?.className === 'dshcf-settings-badge').length === 1, '已覆盖用户配置显示「已覆盖」')

  // 编辑并保存
  input.props.onChange({ target: { value: ' inputTokens(输入), modelCalls(次模型) ' } })
  tree = harness.tree
  const save = findAll(tree, n => n.props?.className === 'dshcf-settings-save')[0]
  assert(save !== undefined && save.props.disabled === false, '编辑后保存按钮可用')
  await save.props.onClick()
  assert(scope.calls.some(c => c[0] === 'set' && c[1] === 'summaryFields' && c[2] === 'inputTokens(输入), modelCalls(次模型)'), '保存调用 scope.set 且 trim', JSON.stringify(scope.calls))
  tree = harness.tree
  const input2 = findAll(tree, n => n.props?.id === 'dshcf-summary-fields')[0]
  assert(input2.props.value === 'inputTokens(输入), modelCalls(次模型)', '保存成功后输入框显示提交值')
  assert(findAll(tree, n => n.props?.className === 'dshcf-settings-failed').length === 0, '成功后无失败提示')

  // 恢复默认
  const reset = findAll(tree, n => n.props?.className === 'dshcf-settings-reset')[0]
  assert(reset !== undefined, '已覆盖时显示「恢复默认」')
  reset.props.onClick()
  tree = harness.tree
  const save2 = findAll(tree, n => n.props?.className === 'dshcf-settings-save')[0]
  await save2.props.onClick()
  assert(scope.calls.some(c => c[0] === 'unset' && c[1] === 'summaryFields'), '恢复默认调用 scope.unset(summaryFields)')
  env.clearTimers()
}

{
  console.log('\n=== S3：拒绝 / 只读 / 不可用 / summary ===')
  const { m, env, harness } = boot()
  const slots = makeSlots()
  const rejecting = makeScope({ setImpl: async () => false })
  m.setupSettingsCard({ slots }, rejecting)
  const component = slots.entries[0].component
  let tree = harness.mount(component, { view: 'page', scope: rejecting })
  const input = findAll(tree, n => n.props?.id === 'dshcf-summary-fields')[0]
  input.props.onChange({ target: { value: 'duration' } })
  const save = findAll(harness.tree, n => n.props?.className === 'dshcf-settings-save')[0]
  await save.props.onClick()
  tree = harness.tree
  const failed = findAll(tree, n => n.props?.className === 'dshcf-settings-failed')
  assert(failed.length === 1 && textOf(failed[0]).includes('没有接受'), '宿主拒绝时显示失败提示并保留输入', JSON.stringify(textOf(tree)))

  const readonly = makeScope({ writable: false })
  tree = harness.mount(component, { view: 'page', scope: readonly })
  const roInput = findAll(tree, n => n.props?.id === 'dshcf-summary-fields')[0]
  assert(roInput.props.disabled === true, '只读快照禁用输入框')
  assert(textOf(tree).includes('只读'), '只读快照显示只读提示')

  tree = harness.mount(component, { view: 'page', scope: makeScope({ status: 'unavailable' }) })
  assert(textOf(tree).includes('未提供'), 'unavailable 显示不可用文案')

  tree = harness.mount(component, { view: 'summary', scope: makeScope() })
  assert(textOf(tree).includes('摘要栏指标'), 'summary 视图返回摘要文案')
  env.clearTimers()
}

console.log('\n=== S4：client apply 集成（0.4 服务/清理） ===')
{
  const { m, env, harness } = boot()
  const slots = makeSlots()
  let stop = null
  const scope = makeScope()
  m.apply({
    effect: (fn) => { stop = fn() },
    inject: (_deps, cb) => cb({ slots }),
    slots,
    configForms: { get: (ns) => (ns === 'dsh-auto-collapse' ? scope : undefined) },
  })
  assert(slots.entries.length === 1 && slots.entries[0].options.name === 'plugins.bundle.config', 'apply 注册 bundle.config 卡片')
  assert(m.inject.includes('slots') && m.inject.includes('configForms'), '静态 inject 包含 slots/configForms')
  assert(!('installRosterWatchdog' in m) && !('wrapScopeWithRemote' in m) && !('resolveSettingsScope' in m), '旧 roster/remote/legacy 设置导出已移除')
  stop?.()
  assert(slots.entries.length === 0, 'apply cleanup 释放卡片')
  env.clearTimers()
  void harness
}

console.log('\n=== S5：configForms 晚到 → 稳定 scope 生效并通知订阅 ===')
{
  const { m, env } = boot()
  const slots = makeSlots()
  let stop = null
  let injectCallback = null
  m.apply({
    effect: (fn) => { stop = fn() },
    inject: (deps, cb) => {
      if (deps.includes('configForms')) injectCallback = cb
      return () => {}
    },
    slots,
  })
  assert(slots.entries.length === 1, '无 configForms 时仍注册卡片')
  const scopeFacade = slots.entries[0].options.inject().scope
  assert(scopeFacade.getSnapshot().status === 'unavailable', '未解析前 facade 为 unavailable')
  let notified = 0
  const off = scopeFacade.subscribe(() => { notified += 1 })
  const real = makeScope({ value: 'duration,inputTokens(输入)' })
  injectCallback?.({ configForms: { get: (ns) => (ns === 'dsh-auto-collapse' ? real : undefined) } })
  assert(notified === 1, '晚到解析通知订阅者', String(notified))
  const snap = scopeFacade.getSnapshot()
  assert(snap.status === 'ready' && snap.value?.summaryFields === 'duration,inputTokens(输入)', '晚到 scope 通过稳定 facade 生效', JSON.stringify(snap))
  off()
  let wrote = false
  let unwrote = false
  real.set = async (field, value) => { if (field === 'summaryFields' && value === 'x') wrote = true; return true }
  real.unset = async (field) => { if (field === 'summaryFields') unwrote = true; return true }
  await scopeFacade.set('summaryFields', 'x')
  assert(wrote, 'facade.set 转发到内层 scope')
  await scopeFacade.unset('summaryFields')
  assert(unwrote, 'facade.unset 转发到内层 scope')
  stop?.()
  assert(scopeFacade.getSnapshot().status === 'unavailable', 'cleanup dispose 后 facade 回到 unavailable')
  env.clearTimers()
}

console.log('\n=== S6：空摘要字段保存转为 unset，卡片显示回退默认 ===')
{
  const { m, env, harness } = boot()
  const slots = makeSlots()
  const scope = makeScope({ value: '', base: DEFAULT_FIELDS, user: { summaryFields: '' } })
  m.setupSettingsCard({ slots }, scope)
  const component = slots.entries[0].component
  let tree = harness.mount(component, { view: 'page', scope })
  const input = findAll(tree, n => n.props?.id === 'dshcf-summary-fields')[0]
  assert(input.props.value === DEFAULT_FIELDS, '空配置值显示为默认字段串')
  input.props.onChange({ target: { value: '  ' } })
  const save = findAll(harness.tree, n => n.props?.className === 'dshcf-settings-save')[0]
  await save.props.onClick()
  assert(scope.calls.some(c => c[0] === 'unset' && c[1] === 'summaryFields'), '保存纯空白转为 unset(summaryFields)', JSON.stringify(scope.calls))
  env.clearTimers()
}

console.log('\nsettings-card: failures=' + failures)
if (failures > 0) process.exit(1)
