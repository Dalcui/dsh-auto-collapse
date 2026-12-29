/**
 * fold-core-04.test.mjs — DSH 0.4+ 轻量层行为测试。
 *
 * 覆盖保留能力：组标题工具数徽标、官方组驱动（默认展开最后一组 / user gesture /
 * passive 跳过）、原生 turn-process 行指标注入、运行中实时摘要行、快捷键/Shift+点击、
 * 以及 0.4 回合外 command / question-reply 不产生任何插件折叠或误归属。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { installDomGlobals, el, textNode, makeToolRow, makeSubcall } from './fake-dom.mjs'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const bundle = readFileSync(join(root, 'lib/client.js'), 'utf8')

let failures = 0
function assert(cond, label, extra) {
  const ok = Boolean(cond)
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + label + (!ok && extra ? '  (' + extra + ')' : ''))
  if (!ok) failures++
}

const DEFAULT_FIELDS = 'duration,modelCalls(次模型),toolCalls(次工具),inputTokens(输入),cacheHitRate(命中率),outputTokens(输出),contextDelta(上下文)'

function bookkeepingSlots() {
  return {
    inject(_slot, cb) { return cb() },
    register() { return () => {} },
  }
}

function makeScope(fields = DEFAULT_FIELDS) {
  const listeners = new Set()
  let state = {
    status: 'ready',
    value: { summaryFields: fields },
    base: { summaryFields: DEFAULT_FIELDS },
    user: {},
    writable: true,
    revision: 1,
  }
  return {
    getSnapshot: () => state,
    subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
    set: async (field, value) => {
      if (field !== 'summaryFields') return true
      state = {
        ...state,
        value: { summaryFields: value },
        user: { ...(state.user ?? {}), summaryFields: value },
        revision: (state.revision ?? 0) + 1,
      }
      for (const listener of [...listeners]) listener()
      return true
    },
    unset: async (field) => {
      if (field !== 'summaryFields') return true
      state = { ...state, value: { summaryFields: DEFAULT_FIELDS }, user: {}, revision: (state.revision ?? 0) + 1 }
      for (const listener of [...listeners]) listener()
      return true
    },
  }
}

function boot({ fields, lang = 'zh-CN' } = {}) {
  const env = installDomGlobals()
  const { document } = env
  void lang
  let moduleExports = null
  globalThis.window.__ModuleLoader__ = {
    load(spec) { moduleExports = spec.factory(() => { throw new Error('require unsupported in stub') }) },
  }
  eval(bundle)
  if (moduleExports === null) throw new Error('bundle did not register')
  const scope = makeScope(fields)
  let stop = null
  const slots = bookkeepingSlots()
  moduleExports.apply({
    effect: (fn) => { stop = fn() },
    inject: (_deps, cb) => cb({ slots }),
    configForms: { get: (ns) => (ns === 'dsh-auto-collapse' ? scope : undefined) },
    slots,
  })
  const flow = el('div', { 'data-chat-flow': '' }, document.body)
  flow.offsetParent = {}
  flow.setRect({ width: 900, height: 700 })
  const register = () => {
    const known = new Set(document._all ?? [])
    const walk = (node) => {
      for (const child of node.childNodes) {
        if (child.nodeType !== 1) continue
        if (!known.has(child)) {
          known.add(child)
          document._all.push(child)
        }
        walk(child)
      }
    }
    walk(document.body)
  }
  return {
    env,
    document,
    flow,
    scope,
    register,
    cleanup() {
      stop?.()
      env.clearTimers()
    },
  }
}

function seat(parent, kind, key, turn) {
  const node = el('div', {
    'data-chat-anchor-key': key,
    'data-chat-flow-key': key,
    'data-chat-flow-kind': kind,
    ...(turn === undefined ? {} : { 'data-chat-turn': String(turn) }),
    class: 'flowItem',
  }, parent)
  node.setRect({ height: 40 })
  return node
}

function makeTurnProcess(flow, turn, { open = false, disabled = false } = {}) {
  const seatEl = seat(flow, 'turn-process', 'tp:' + turn, turn)
  const btn = el('button', {
    'data-turn-process': String(turn),
    ...(open ? { 'data-open': 'true', 'aria-expanded': 'true' } : { 'aria-expanded': 'false' }),
    ...(disabled ? { disabled: '' } : {}),
  }, seatEl)
  const label = el('span', {}, btn)
  textNode('已完成', label)
  return { seatEl, btn }
}

function makeGroup(parent, { turn = 1, activity = 'code', open = false, grouped = true, hidden = false, omitTurn = false } = {}) {
  const group = el('div', {
    'data-step-process': 'true',
    'data-chat-group-key': 'g' + String(turn) + ':' + activity,
    ...(omitTurn ? {} : { 'data-chat-turn': String(turn) }),
    ...(hidden ? { hidden: 'until-found' } : {}),
    ...(!grouped ? { 'data-group-expanded-mode': 'true' } : {}),
    class: 'O_Ebla_root',
  }, parent)
  const header = el('div', {}, group)
  const btn = el('button', { 'data-process-activity': activity, 'aria-expanded': String(open) }, header)
  el('span', {}, btn)
  const body = el('div', { 'data-step-process-body': 'true' }, group)
  if (!open) body.setAttribute('hidden', 'until-found')
  const content = el('div', { 'data-step-process-content': 'true', 'data-chat-flow': '' }, body)
  const state = { clicks: 0 }
  const setOpen = (next) => {
    btn.setAttribute('aria-expanded', String(next))
    if (next) body.removeAttribute('hidden')
    else body.setAttribute('hidden', 'until-found')
  }
  btn.addEventListener('click', () => {
    state.clicks += 1
    setOpen(btn.getAttribute('aria-expanded') !== 'true')
  })
  body.addEventListener('beforematch', () => setOpen(true))
  return { group, header, btn, body, content, state }
}

function addTool(content, { callId, tool = 'read', state = 'ok', summary = 'a.txt' }) {
  const s = seat(content, 'tool-call', 'call:' + callId)
  return makeToolRow({ callId, tool, state, summary, parent: s })
}

function makeMetricsHost(parent, { turn, session = 'sess-a', seg = '0', scopeMetrics, metrics } = {}) {
  const attrs = {
    'data-dshcf-turn-metrics-host': String(turn),
    'data-dshcf-session': session,
    'data-dshcf-turn': String(turn),
    'data-dshcf-seg': String(seg),
  }
  if (scopeMetrics !== undefined) attrs['data-dshcf-turn-scope-metrics'] = JSON.stringify(scopeMetrics)
  if (metrics !== undefined) attrs['data-dshcf-turn-metrics'] = JSON.stringify(metrics)
  return el('div', attrs, parent)
}

function badgeOf(btn) {
  return btn.querySelector('.dshcf-group-count')
}

// ── 1. 组标题工具数徽标 ────────────────────────────────────────────────────
{
  console.log('\n=== 1：组标题工具数徽标 ===')
  const { env, flow, register, cleanup } = boot()
  register()
  const tp = makeTurnProcess(flow, 1, { open: true })
  void tp
  const g1 = makeGroup(flow, { turn: 1, activity: 'commands' })
  addTool(g1.content, { callId: 'a1', tool: 'bash', summary: 'ls' })
  addTool(g1.content, { callId: 'a2', tool: 'read', summary: 'a.txt' })
  // 嵌套流（子代理面板等）里的工具不计入本组
  const nested = el('div', { 'data-chat-flow': '' }, g1.content)
  addTool(nested, { callId: 'nested', tool: 'bash', summary: 'nested' })

  const g2 = makeGroup(flow, { turn: 1, activity: 'code' })
  const ptc = addTool(g2.content, { callId: 'b1', tool: 'run_code', summary: 'inspect' })
  const subcalls = el('div', { 'data-subcalls': '' }, ptc)
  makeSubcall({ callId: 'b1-1', tool: 'bash', parent: subcalls })
  makeSubcall({ callId: 'b1-2', tool: 'read', parent: subcalls })

  const g3 = makeGroup(flow, { turn: 1, activity: 'code' })
  addTool(g3.content, { callId: 'c1', tool: 'run_code', summary: 'no sub' })

  const g4 = makeGroup(flow, { turn: 1, activity: 'commands' })
  const cmd = seat(g4.content, 'command', 'cmd:1')
  el('div', { 'data-variant': 'others', 'data-state': 'ok' }, cmd)

  await env.tick(); await env.tick()
  assert(badgeOf(g1.btn)?.textContent === '· 2 次工具', '普通工具行按调用数计（嵌套流不计）', badgeOf(g1.btn)?.textContent)
  assert(badgeOf(g1.btn)?.parentElement === g1.btn && g1.btn.lastElementChild === badgeOf(g1.btn), '徽标挂在组标题按钮末尾')
  assert(badgeOf(g2.btn)?.textContent === '· 2 次工具', 'run_code 按子工具数计', badgeOf(g2.btn)?.textContent)
  assert(badgeOf(g3.btn)?.textContent === '· 1 次工具', 'run_code 无子工具计 1', badgeOf(g3.btn)?.textContent)
  assert(badgeOf(g4.btn) === null, '纯 command 组不显示徽标')

  badgeOf(g1.btn)?.remove()
  await env.tick(); await env.tick()
  assert(badgeOf(g1.btn)?.textContent === '· 2 次工具', 'React 清掉徽标后下一轮自愈重建', badgeOf(g1.btn)?.textContent)
  cleanup()
}

// ── 2. 官方组驱动：运行中默认展开最后一组、轮次结束后全部收起 ───────────────
{
  console.log('\n=== 2：官方组驱动（运行中展开最后一组 / 结束后收起） ===')
  const { env, flow, register, cleanup } = boot()
  register()
  // 回合仍在运行：无原生 turn-process 按钮；最后一组默认展开
  const g1 = makeGroup(flow, { turn: 1, activity: 'read' })
  const g2 = makeGroup(flow, { turn: 1, activity: 'commands' })
  const g3 = makeGroup(flow, { turn: 1, activity: 'code' })
  const hidden = makeGroup(flow, { turn: 1, activity: 'thinking', hidden: true, open: true })
  const flat = makeGroup(flow, { turn: 1, activity: 'thinking', grouped: false, open: true })
  await env.tick(); await env.tick()
  assert(g1.btn.getAttribute('aria-expanded') === 'false', '覆盖组保持/驱动收起', g1.btn.getAttribute('aria-expanded'))
  assert(g2.btn.getAttribute('aria-expanded') === 'false', '中间覆盖组保持收起')
  assert(g3.btn.getAttribute('aria-expanded') === 'true', '运行中最后一组默认展开', g3.btn.getAttribute('aria-expanded'))
  assert(g3.state.clicks === 0, '展开走 beforematch 揭示通道（不经 click）', String(g3.state.clicks))
  assert(hidden.btn.getAttribute('aria-expanded') === 'true', '隐藏组不被驱动（保持初始展开）')
  assert(flat.btn.getAttribute('aria-expanded') === 'true', '非折叠模式组不被驱动（保持初始展开）')

  // 用户手势接管：真实点击某个覆盖组后插件不再把它收起
  g1.btn.dispatchEvent('click', { isTrusted: true })
  assert(g1.btn.getAttribute('aria-expanded') === 'true', '准备：用户手势打开了 g1')
  await env.tick(); await env.tick()
  assert(g1.btn.getAttribute('aria-expanded') === 'true', '用户接管的组不被插件收回')
  assert(g3.btn.getAttribute('aria-expanded') === 'true', '运行中最后一组仍展开')

  // 回合结束：出现原生 turn-process 按钮 ⇒ 与原生默认一致，最后一组自动收起；
  // 用户手势接管的组仍不被收回
  makeTurnProcess(flow, 1, { open: true })
  await env.tick(); await env.tick()
  assert(g3.btn.getAttribute('aria-expanded') === 'false', '轮次结束后最后一组自动收起（与原生默认一致）')
  assert(g1.btn.getAttribute('aria-expanded') === 'true', '轮次结束后用户接管的组仍保持展开')
  cleanup()
}

{
  console.log('\n=== 2b：passive 回合 / 回合外组 / 已结束回合 ===')
  const { env, flow, register, cleanup } = boot()
  register()
  makeTurnProcess(flow, 1, { open: true, disabled: true })
  const passiveGroup = makeGroup(flow, { turn: 1, activity: 'commands', open: true })
  const passiveGroup2 = makeGroup(flow, { turn: 1, activity: 'code', open: true })
  // 回合 2 仍在运行（无原生行按钮）：默认展开最后一组
  const normal = makeGroup(flow, { turn: 2, activity: 'read' })
  const external = makeGroup(flow, { turn: 2, activity: 'thinking', omitTurn: true })
  // 已结束回合 3（原生行已出现）：即使组初始展开也应全部收起
  makeTurnProcess(flow, 3, { open: true })
  const ended = makeGroup(flow, { turn: 3, activity: 'code', open: true })
  await env.tick(); await env.tick()
  assert(passiveGroup.btn.getAttribute('aria-expanded') === 'true' && passiveGroup.state.clicks === 0,
    'passive 回合（展开且 disabled）的组完全不驱动（保持初始展开）')
  assert(passiveGroup2.btn.getAttribute('aria-expanded') === 'true', 'passive 回合其余组同样不驱动')
  assert(normal.btn.getAttribute('aria-expanded') === 'true', '运行中非 passive 回合最后一组展开')
  assert(external.btn.getAttribute('aria-expanded') === 'false', '无 data-chat-turn 的回合外组不被驱动')
  assert(ended.btn.getAttribute('aria-expanded') === 'false', '已结束回合的组全部收起（不再默认展开最后一组）')
  cleanup()
}

{
  console.log('\n=== 2c：嵌套子流隔离（外层回合归属不受内层 turn-process 影响） ===')
  const { env, flow, register, cleanup } = boot()
  register()
  const outerSeat = seat(flow, 'assistant-step', 'outer-step', 1)
  const nested = el('div', { 'data-chat-flow': '' }, outerSeat)
  makeTurnProcess(nested, 1, { open: true })
  const g1 = makeGroup(flow, { turn: 1, activity: 'read' })
  const g2 = makeGroup(flow, { turn: 1, activity: 'code' })
  await env.tick(); await env.tick()
  assert(g1.btn.getAttribute('aria-expanded') === 'false', '外层覆盖组收起')
  assert(g2.btn.getAttribute('aria-expanded') === 'true', '内层流中的 turn-process 不把外层回合误判为已结束')
  cleanup()
}

// ── 3. 原生行指标注入 ─────────────────────────────────────────────────────
{
  console.log('\n=== 3：原生 turn-process 行指标注入 ===')
  const { env, document, flow, register, cleanup } = boot({
    fields: 'duration,inputTokens(输入),cacheHitRate(),contextDelta(次)',
  })
  register()
  const tp = makeTurnProcess(flow, 1)
  makeGroup(flow, { turn: 1, activity: 'code' })
  makeMetricsHost(flow, {
    turn: 1,
    scopeMetrics: { modelCalls: 7, inputTokens: 423700, cacheReadTokens: 350000, outputTokens: 11200, lastModelInputTokens: 70900 },
  })
  await env.tick(); await env.tick()
  let span = tp.btn.querySelector('.dshcf-native-metrics')
  assert(span !== null, '原生行注入指标 span')
  assert(span?.textContent === '423.7K 输入  ·  83%  ·  +70.9K 次', '指标格式/自定义名/命中率/首轮上下文增量正确', span?.textContent)
  assert(!String(span?.textContent ?? '').includes('秒'), '原生行已显示时长：duration 被剔除（不重复）')

  span?.remove()
  await env.tick(); await env.tick()
  span = tp.btn.querySelector('.dshcf-native-metrics')
  assert(span !== null && span.textContent.includes('423.7K'), 'React 清掉指标 span 后自愈重建', span?.textContent)

  // 只配置 duration：原生行已自带时长 → 不插入冗余 span
  const onlyDuration = boot({ fields: 'duration' })
  onlyDuration.register()
  const tp2 = makeTurnProcess(onlyDuration.flow, 1)
  makeMetricsHost(onlyDuration.flow, { turn: 1, scopeMetrics: { inputTokens: 1000, lastModelInputTokens: 1000 } })
  await onlyDuration.env.tick(); await onlyDuration.env.tick()
  assert(tp2.btn.querySelector('.dshcf-native-metrics') === null, '仅 duration 时原生行不插空 span')
  onlyDuration.cleanup()

  // 注入器缺失时回退原生 data-turn-process-tool-calls
  const fallback = boot({ fields: 'toolCalls(工具)' })
  fallback.register()
  const tp3 = makeTurnProcess(fallback.flow, 1)
  tp3.btn.setAttribute('data-turn-process-tool-calls', '12')
  await fallback.env.tick(); await fallback.env.tick()
  assert(tp3.btn.querySelector('.dshcf-native-metrics')?.textContent === '12 工具', '注入器缺失时回退原生 tool-calls 计数')
  fallback.cleanup()

  // 空 summaryFields 回退默认字段串（而非全部 SUMMARY_FIELDS）
  const emptyFields = boot({ fields: '' })
  emptyFields.register()
  const tp4 = makeTurnProcess(emptyFields.flow, 1)
  makeMetricsHost(emptyFields.flow, { turn: 1, scopeMetrics: { inputTokens: 1000, lastModelInputTokens: 1000 } })
  await emptyFields.env.tick(); await emptyFields.env.tick()
  assert(tp4.btn.querySelector('.dshcf-native-metrics')?.textContent === '1.0K 输入  ·  +1.0K 上下文',
    '空 summaryFields 回退默认字段串', tp4.btn.querySelector('.dshcf-native-metrics')?.textContent)
  emptyFields.cleanup()

  // 嵌套子流里的指标 host 不被外层回合读取
  const isolated = boot({ fields: 'inputTokens(输入)' })
  isolated.register()
  const tpOuter = makeTurnProcess(isolated.flow, 1)
  const nestedSeat = seat(isolated.flow, 'assistant-step', 'nested-owner', 1)
  const nestedFlow = el('div', { 'data-chat-flow': '' }, nestedSeat)
  makeMetricsHost(nestedFlow, { turn: 1, scopeMetrics: { inputTokens: 5000, lastModelInputTokens: 5000 } })
  makeMetricsHost(isolated.flow, { turn: 1, scopeMetrics: { inputTokens: 1000, lastModelInputTokens: 1000 } })
  await isolated.env.tick(); await isolated.env.tick()
  assert(tpOuter.btn.querySelector('.dshcf-native-metrics')?.textContent === '1.0K 输入',
    '嵌套子流指标 host 不污染外层回合指标', tpOuter.btn.querySelector('.dshcf-native-metrics')?.textContent)
  isolated.cleanup()
  void document
  cleanup()
}

// ── 4. 0.4 回合外 command / question-reply 不误归属 ───────────────────────
{
  console.log('\n=== 4：0.4 回合外 command / question-reply 回归 ===')
  const { env, flow, register, cleanup } = boot()
  register()
  seat(flow, 'user', 'u1', 1)
  const tp1 = makeTurnProcess(flow, 1, { open: true })
  const g1 = makeGroup(flow, { turn: 1, activity: 'commands' })
  addTool(g1.content, { callId: 'a1', tool: 'bash' })
  addTool(g1.content, { callId: 'a2', tool: 'bash' })
  seat(flow, 'turn-tail', 'tt1', 1)
  const qr = seat(flow, 'question-reply', 'qr2', 2)
  textNode('用户回答', qr)
  const tp2 = makeTurnProcess(flow, 2, { open: true })
  const g2 = makeGroup(flow, { turn: 2, activity: 'read' })
  addTool(g2.content, { callId: 'b1', tool: 'read' })
  seat(flow, 'turn-tail', 'tt2', 2)
  // 0.4 真实会话中的回合外 command（无 data-chat-turn，来自 commandview 扩展）
  const commands = []
  for (let i = 0; i < 16; i++) {
    const c = seat(flow, 'command', 'cmd:' + i)
    commands.push(c)
  }
  el('div', { 'data-chat-running': 'true' }, flow)
  await env.tick(); await env.tick()
  assert(flow.querySelector('.dshcf-chip') === null, '不生成任何插件 chip')
  assert(flow.querySelector('.dshcf-processed') === null, '不生成任何插件一级行')
  assert(commands.every(c => c.style.display === ''), '回合外 command 节点不被隐藏/不写 style.display')
  assert(flow.querySelectorAll('.dshcf-processing').length === 0, '回合均已闭合时，即使有运行指示器 + 回合外 command 也不生成实时行')
  assert(tp1.btn.querySelector('.dshcf-native-metrics') === null, '无指标数据时不注入空 span（回合1）')
  assert(tp2.btn.querySelector('.dshcf-native-metrics') === null, '无指标数据时不注入空 span（回合2）')
  cleanup()
}

// ── 5. 运行中实时摘要行 ───────────────────────────────────────────────────
{
  console.log('\n=== 5：运行中实时摘要行 ===')
  const { env, flow, register, cleanup } = boot({ fields: 'duration,modelCalls(次模型)' })
  register()
  seat(flow, 'user', 'u1', 1)
  // question-reply 即使带 data-chat-turn 也不是过程工作项，不参与实时行锚点选择
  seat(flow, 'question-reply', 'qr1', 1)
  const g1 = makeGroup(flow, { turn: 1, activity: 'code' })
  seat(flow, 'assistant-step', 'a1', 1)
  // 回合外 command + question-reply 不应成为定位锚点
  seat(flow, 'command', 'cmd:tail')
  const running = el('div', { 'data-chat-running': 'true' }, flow)
  void running
  makeMetricsHost(flow, {
    turn: 1,
    scopeMetrics: { modelCalls: 3, inputTokens: 1000, lastModelInputTokens: 1000, turnStartTime: Date.now() - 5000 },
  })
  await env.tick(); await env.tick()
  let row = flow.querySelector('.dshcf-processing')
  assert(row !== null, '进行中回合生成实时摘要行')
  assert(row?.parentElement === flow && row.nextElementSibling === g1.group, '实时行锚在回合首工作项（首个官方组）之前', String(row?.nextElementSibling?.className))
  const liveText = row?.querySelector('.dshcf-processing-text')?.textContent ?? ''
  assert(/^已工作 5秒/.test(liveText), '实时行包含已工作耗时', liveText)
  assert(liveText.includes('3 次模型'), '实时行包含当前指标', liveText)

  // holding 占位不算在跑
  running.setAttribute('data-holding', '')
  await env.tick(); await env.tick()
  assert(flow.querySelector('.dshcf-processing') === null, 'data-holding 占位时移除实时行')
  running.removeAttribute('data-holding')

  // 关闭回合后移除实时行（出现原生 turn-process 按钮）
  makeTurnProcess(flow, 1, { open: true })
  await env.tick(); await env.tick()
  assert(flow.querySelector('.dshcf-processing') === null, '回合闭合出现原生行后实时行移除')
  cleanup()
}

// ── 6. 快捷键 / Shift+点击 / 卸载清理 ─────────────────────────────────────
{
  console.log('\n=== 6：快捷键 / Shift+点击 / 卸载清理 ===')
  const { env, document, flow, register, cleanup } = boot()
  register()
  // 宿主 React 委托在 body：点击 button 时由宿主切换展开态（模拟 0.4 受控按钮）
  document.body.addEventListener('click', (event) => {
    const target = event.target
    if (target === null || typeof target.closest !== 'function') return
    const btn = target.closest('button[data-turn-process]')
    if (btn === null) return
    const open = btn.getAttribute('data-open') === 'true'
    if (open) btn.removeAttribute('data-open')
    else btn.setAttribute('data-open', 'true')
  })
  const tp1 = makeTurnProcess(flow, 1)
  const tp2 = makeTurnProcess(flow, 2)
  const tp3 = makeTurnProcess(flow, 3, { disabled: true })
  const g = makeGroup(flow, { turn: 1, activity: 'code' })
  addTool(g.content, { callId: 'a1', tool: 'bash' })
  makeMetricsHost(flow, { turn: 1, scopeMetrics: { inputTokens: 1000, lastModelInputTokens: 1000 } })
  await env.tick(); await env.tick()
  assert(tp1.btn.querySelector('.dshcf-native-metrics') !== null, '清理前存在注入节点')

  // Ctrl+Shift+E 展开全部可折叠原生行（disabled 行跳过）
  const keyEvent = { ctrlKey: true, shiftKey: true, key: 'E', repeat: false, target: document.body, preventDefault() {} }
  document.body.dispatchEvent('keydown', keyEvent)
  await env.tick(); await env.tick()
  assert(tp1.btn.getAttribute('data-open') === 'true', 'Ctrl+Shift+E 展开原生行 1')
  assert(tp2.btn.getAttribute('data-open') === 'true', 'Ctrl+Shift+E 展开原生行 2')
  assert(!tp3.btn.hasAttribute('data-open'), 'disabled 行不被点击（保持关闭）')

  // Shift+点击：真实用户手势 → stopPropagation（原按钮自身不单独 toggle）+ 统一收起
  tp1.btn.dispatchEvent('click', {
    isTrusted: true,
    shiftKey: true,
    stopPropagation() { this._stopPropagation = true },
    preventDefault() {},
  })
  await env.tick(); await env.tick()
  assert(tp1.btn.getAttribute('data-open') === null && tp2.btn.getAttribute('data-open') === null,
    'Shift+点击原生行统一收起所有原生行')

  // 卸载清理：移除插件样式与注入节点，observer 清空
  cleanup()
  assert(document.getElementById('dshcf-style') === null, '卸载移除插件样式')
  assert(flow.querySelectorAll('.dshcf-group-count, .dshcf-native-metrics, .dshcf-processing').length === 0, '卸载清理所有注入节点')
  assert((globalThis.__dshcf_observers ?? []).length === 0, '卸载后无残留 observer')
}

console.log('\nfold-core-04: failures=' + failures)
if (failures > 0) process.exit(1)
