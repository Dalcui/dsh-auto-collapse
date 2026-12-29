/**
 * dsh-auto-collapse — DSH 0.4+ 轻量层（折叠引擎已随 0.4 原生折叠移除）。
 *
 * 保留能力：
 * - 官方组标题末尾追加工具调用数徽标（`· N 次工具`）；
 * - 默认展开最后一组可驱动官方工具组、其余驱动收起（用户手势接管的组不再驱动；
 *   passive 回合 / 隐藏组 / 非折叠模式组不驱动）；
 * - 原生 turn-process 折叠行指标注入（`.dshcf-native-metrics`）；
 * - 运行中回合顶部的实时摘要行（`.dshcf-processing`）；
 * - Ctrl/Cmd+Shift+E 与原生行 Shift+点击：展开/收起全部原生回合行。
 *
 * 不再做：自建一级「已处理」行、二级 chip、块折叠、思考合并、正文隐藏、
 * 状态词替换、localStorage 持久化。所有宿主节点只读，只允许两处追加：
 * 组标题按钮末尾的徽标 span、turn-process 按钮内的指标 span；以及 flow 直接
 * 子级的实时摘要行（无样式覆写）。
 */
import { readTurnMetrics, readPreviousTurnLastInput, TURN_SCOPE_SEG, subscribeTurnMetrics, type TurnMetricsData } from './turn-metrics.ts'
import { DEFAULT_SUMMARY_FIELDS_STRING } from './settings.ts'
import { SUMMARY_FIELDS } from './locales.ts'

const STYLE_ID = 'dshcf-style'
const FLOW_CONTENT_SLOT = 'conversation.chat.flow'
const FLOW_SELECTOR = '[data-chat-flow]:not([data-step-process-content]):not([data-chat-group-key])'
const GROUP_DRIVE_MAX_ATTEMPTS = 3

const CHIP_CSS = `
/* 挂进 DSH 原生 turn-process disclosure 行的指标摘要。 */
.dshcf-native-metrics {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--dsw-alias-label-tertiary);
  font-size: 13px;
  line-height: 20px;
  margin-left: 6px;
  max-width: 100%;
  white-space: normal;
  overflow-wrap: break-word;
}
/* 官方组标题按钮末尾的工具计数。 */
.dshcf-group-count {
  flex: 0 0 auto;
  color: var(--dsw-alias-label-tertiary);
  font-size: 14px;
  line-height: 24px;
  font-weight: 400;
  white-space: nowrap;
}
/* 原生 turn-process 行固定高度 33px：指标折行时放开高度。 */
[data-turn-process] {
  height: auto;
  min-height: 33px;
}
/* 运行中实时摘要行（非交互，带运行呼吸点）。 */
.dshcf-processing {
  display: flex;
  align-self: stretch;
  width: 100%;
  max-width: 100%;
  align-items: center;
  gap: 6px;
  padding: 4px 0 8px;
  border: none;
  border-bottom: 1px solid var(--dsw-alias-border-l2);
  background: none;
  font: 400 14px/24px system-ui, -apple-system, "Segoe UI", sans-serif;
  color: var(--dsw-alias-label-tertiary);
  user-select: none;
  border-radius: 0;
}
.dshcf-processing .dshcf-live-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-static-deepseek-500, #4d6bfe);
  animation: dshcf-pulse 1.6s ease-in-out infinite;
}
@keyframes dshcf-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}
@media (prefers-reduced-motion: reduce) {
  .dshcf-processing .dshcf-live-dot { animation: none; }
}
`

/** 摘要渲染用指标（TurnMetricsData + 计算出的 contextDelta）。 */
interface SummaryMetrics {
  durationMs?: number
  toolCalls?: number
  modelCalls?: number
  retryCalls?: number
  inputTokens?: number
  outputTokens?: number
  reasoningTokens?: number
  cacheReadTokens?: number
  cacheWriteTokens?: number
  tokensPerSecond?: number
  timeToFirstToken?: number
  lastModelInputTokens?: number
  turnStartTime?: number
  turnEndTime?: number
  contextDelta?: number
}

function getLocale(): string {
  if (typeof document === 'undefined' || !document.documentElement) return 'zh'
  const lang = document.documentElement.lang || 'zh-CN'
  return lang.startsWith('en') ? 'en' : 'zh'
}

interface SummaryFieldSpec {
  key: string
  label?: string
}

function parseSummaryFields(fields: string): SummaryFieldSpec[] {
  const specs: SummaryFieldSpec[] = []
  const seen = new Set<string>()
  for (const raw of fields.split(',')) {
    const part = raw.trim()
    if (part === '') continue
    const m = part.match(/^([A-Za-z0-9_]+)\s*\(([^()]*)\)$/)
    const key = m !== null ? m[1] : part
    if (key === '' || seen.has(key)) continue
    seen.add(key)
    const label = m !== null ? m[2].trim() : undefined
    specs.push(m !== null ? { key, label } : { key })
  }
  return specs
}

function stripFieldFromSummary(fields: string, drop: string): string {
  return fields
    .split(',')
    .map(part => part.trim())
    .filter(part => {
      if (part === '') return false
      const m = part.match(/^([A-Za-z0-9_]+)\s*(?:\(([^()]*)\))?$/)
      const key = m !== null ? m[1] : part
      return key !== drop
    })
    .join(',')
}

function buildMetricsSummary(duration?: number, metrics?: SummaryMetrics, fields?: string, running = false): string {
  const parts: string[] = []
  const orderedFields = fields ? parseSummaryFields(fields) : []
  const fieldList: SummaryFieldSpec[] = orderedFields.length > 0
    ? orderedFields
    : [...SUMMARY_FIELDS].map(key => ({ key }))
  for (const field of fieldList) {
    const part = renderMetricPart(field, duration, metrics, running)
    if (part !== null) parts.push(part)
  }
  return parts.length > 0 ? parts.join('  ·  ') : (getLocale() === 'zh' ? (running ? '正在工作' : '已处理') : (running ? 'Working' : 'Processed'))
}

function renderMetricPart(field: SummaryFieldSpec, duration?: number, metrics?: SummaryMetrics, running = false): string | null {
  const key = field.key
  const custom = field.label
  const zh = getLocale() === 'zh'
  const suffix = (value: string, z: string, e: string): string => {
    if (custom === '') return value
    return custom !== undefined ? value + ' ' + custom : value + (zh ? z : e)
  }
  switch (key) {
    case 'duration': {
      if (duration === undefined) return null
      const d = formatDuration(duration)
      if (custom === '') return d
      if (custom !== undefined) return d + ' ' + custom
      return running ? (zh ? '已工作 ' + d : 'Working ' + d) : d
    }
    case 'toolCalls':
      return metrics !== undefined && metrics.toolCalls !== undefined && metrics.toolCalls > 0
        ? suffix(String(metrics.toolCalls), '次工具调用', ' tool calls')
        : null
    case 'modelCalls':
      return metrics !== undefined && metrics.modelCalls !== undefined && metrics.modelCalls > 0
        ? suffix(String(metrics.modelCalls), '次模型调用', ' model calls')
        : null
    case 'retryCalls':
      return metrics !== undefined && metrics.retryCalls !== undefined && metrics.retryCalls > 0
        ? suffix(String(metrics.retryCalls), '次重试', ' retries')
        : null
    case 'inputTokens':
      return metrics !== undefined && metrics.inputTokens !== undefined && metrics.inputTokens > 0
        ? suffix(formatTokensShort(metrics.inputTokens), '输入', ' in')
        : null
    case 'contextDelta': {
      if (metrics === undefined || typeof metrics.contextDelta !== 'number' || metrics.contextDelta === 0) return null
      const v = metrics.contextDelta
      const text = (v > 0 ? '+' : '-') + formatTokensShort(Math.abs(v))
      if (custom === '') return text
      return text + ' ' + (custom !== undefined ? custom : (zh ? '新增上下文' : 'new context'))
    }
    case 'outputTokens':
      return metrics !== undefined && metrics.outputTokens !== undefined && metrics.outputTokens > 0
        ? suffix(formatTokensShort(metrics.outputTokens), '输出', ' out')
        : null
    case 'reasoningTokens':
      return metrics !== undefined && metrics.reasoningTokens !== undefined && metrics.reasoningTokens > 0
        ? suffix(formatTokensShort(metrics.reasoningTokens), '推理', ' rsn')
        : null
    case 'cacheReadTokens':
      return metrics !== undefined && metrics.cacheReadTokens !== undefined && metrics.cacheReadTokens > 0
        ? suffix(formatTokensShort(metrics.cacheReadTokens), '缓存命中', ' cache hit')
        : null
    case 'cacheWriteTokens':
      return metrics !== undefined && metrics.cacheWriteTokens !== undefined && metrics.cacheWriteTokens > 0
        ? suffix(formatTokensShort(metrics.cacheWriteTokens), '缓存写入', ' cache write')
        : null
    case 'cacheHitRate': {
      const pct = cacheHitRatePct(metrics)
      if (pct === null) return null
      if (custom === '') return pct + '%'
      if (custom !== undefined) return pct + '% ' + custom
      return formatCacheHitRate(metrics)
    }
    case 'timeToFirstToken': {
      if (metrics === undefined || metrics.timeToFirstToken === undefined || metrics.timeToFirstToken <= 0) return null
      const v = ttftValue(metrics.timeToFirstToken)
      if (custom === '') return v
      if (custom !== undefined) return v + ' ' + custom
      return formatTimeToFirstToken(metrics.timeToFirstToken)
    }
    case 'tokensPerSecond': {
      if (metrics === undefined || metrics.tokensPerSecond === undefined || metrics.tokensPerSecond <= 0) return null
      const v = formatTokensPerSecond(metrics.tokensPerSecond)
      if (custom === '') return v
      return custom !== undefined ? v + ' ' + custom : v + ' tok/s'
    }
    default:
      return null
  }
}

function cacheHitRatePct(metrics?: SummaryMetrics): string | null {
  if (metrics === undefined) return null
  const input = metrics.inputTokens
  if (typeof input !== 'number' || input <= 0) return null
  const cacheRead = typeof metrics.cacheReadTokens === 'number' ? metrics.cacheReadTokens : 0
  const cacheWrite = typeof metrics.cacheWriteTokens === 'number' ? metrics.cacheWriteTokens : 0
  if (cacheRead === 0 && cacheWrite === 0) return null
  const pct = (cacheRead / input) * 100
  return pct >= 99.95 ? '100' : pct < 10 ? pct.toFixed(1) : String(Math.round(pct))
}

function formatCacheHitRate(metrics?: SummaryMetrics): string | null {
  const pct = cacheHitRatePct(metrics)
  return pct === null ? null : pct + '%' + (getLocale() === 'zh' ? '缓存命中率' : ' cache hit rate')
}

function ttftValue(ms: number): string {
  const secs = ms >= 10000 ? Math.round(ms / 1000) : Math.round(ms / 100) / 10
  return getLocale() === 'zh' ? secs + '秒' : secs + 's'
}

function formatTimeToFirstToken(ms: number): string {
  return getLocale() === 'zh' ? '首token ' + ttftValue(ms) : 'ttft ' + ttftValue(ms)
}

function formatTokensShort(count: number): string {
  if (count >= 1000000) return (count / 1000000).toFixed(1) + 'M'
  if (count >= 1000) return (count / 1000).toFixed(1) + 'K'
  return String(count)
}

function formatTokensPerSecond(value: number): string {
  return String(Math.round(value))
}

function formatDuration(ms: number): string {
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s}秒`
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = s % 60
  if (h > 0) return m > 0 ? `${h}小时${m}分` : `${h}小时`
  if (r === 0) return `${m}分`
  return `${m}分${String(r).padStart(2, '0')}秒`
}

function isRunningState(state: string): boolean {
  return state === 'running' || state === 'preparing' || state === 'pending'
}

/* ── DOM 流与组工具 ─────────────────────────────────────────────────────── */

function flowContentOf(flow: HTMLElement): HTMLElement {
  const children = flow.children
  if (children === undefined || children === null) return flow
  for (let i = 0; i < children.length; i++) {
    const el = children[i]
    if (el instanceof HTMLElement && el.getAttribute('data-slot') === FLOW_CONTENT_SLOT) return el
  }
  return flow
}

function findFlowCandidates(): HTMLElement[] {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return []
  const candidates: HTMLElement[] = []
  const seen = new Set<HTMLElement>()
  for (const column of document.querySelectorAll<HTMLElement>(FLOW_SELECTOR)) {
    const root = flowContentOf(column)
    if (root === null || root === undefined || seen.has(root)) continue
    seen.add(root)
    candidates.push(root)
  }
  return candidates
}

function nodeWithin(node: Node, ancestor: Node): boolean {
  for (let current: Node | null = node; current !== null; current = current.parentNode) {
    if (current === ancestor) return true
  }
  return false
}

function isOfficialGroup(el: HTMLElement): boolean {
  return el.hasAttribute('data-step-process')
}

function groupHeaderButton(group: HTMLElement): HTMLElement | null {
  return group.querySelector<HTMLElement>('button[data-process-activity]')
}

function groupBody(group: HTMLElement): HTMLElement | null {
  return group.querySelector<HTMLElement>('[data-step-process-body]')
}

/** 属性存在 ⇔ 非折叠模式（展开扁平显示），此时没有折叠可驱动。 */
function groupCollapsibleMode(group: HTMLElement): boolean {
  return !group.hasAttribute('data-group-expanded-mode')
}

function parseTurnAttr(el: Element): number | null {
  const raw = el.getAttribute('data-chat-turn')
  if (raw === null || raw === '') return null
  const n = Number(raw)
  return Number.isSafeInteger(n) && n >= 0 ? n : null
}

function nativeTurnRowOpen(button: HTMLElement): boolean {
  const dataOpen = button.getAttribute('data-open')
  if (dataOpen !== null) return dataOpen !== 'false'
  return button.getAttribute('aria-expanded') === 'true'
}

function groupToolCountLabel(count: number): string {
  return getLocale() === 'zh'
    ? String(count) + ' 次工具'
    : String(count) + ' tool call' + (count === 1 ? '' : 's')
}

function callRowsIn(el: HTMLElement): HTMLElement[] {
  const rows: HTMLElement[] = []
  for (const row of el.querySelectorAll<HTMLElement>('[data-chat-call-id]')) {
    if (row.closest('[data-subcalls]') !== null) continue
    if (row.closest('[data-chat-call-id]') !== row) continue
    rows.push(row)
  }
  return rows
}

function toolRootIn(row: HTMLElement): HTMLElement {
  return row.querySelector<HTMLElement>('[data-tool], [data-sample][data-variant]') ?? row
}

function toolNameOf(root: HTMLElement): string {
  const tool = root.getAttribute('data-tool')
  if (tool !== null && tool !== '') return tool
  const sample = root.getAttribute('data-sample')
  return sample !== null && sample !== '' ? sample : ''
}

/** 组内工具调用数（普通工具 1；run_code 有子工具按子工具数；嵌套流不计）。 */
function groupToolCallCount(group: HTMLElement): number {
  const content = group.querySelector<HTMLElement>('[data-step-process-content]')
  if (content === null) return 0
  const ownNode = (el: HTMLElement): boolean => {
    if (typeof el.closest !== 'function') return true
    return el.closest('[data-chat-flow]') === content
  }
  let count = 0
  for (const row of callRowsIn(content)) {
    if (!ownNode(row)) continue
    if (toolNameOf(toolRootIn(row)) === 'run_code') {
      const subs = [...row.querySelectorAll<HTMLElement>('[data-subcalls] [data-tool], [data-subcalls] [data-sample][data-variant]')]
        .filter(sub => {
          const name = toolNameOf(sub)
          return name !== '' && name !== 'run_code' && ownNode(sub)
        })
      count += Math.max(1, subs.length)
    } else {
      count += 1
    }
  }
  return count
}

function syncGroupToolCounts(flow: HTMLElement): void {
  for (const child of [...flow.children]) {
    if (!(child instanceof HTMLElement) || !isOfficialGroup(child)) continue
    const button = groupHeaderButton(child)
    if (button === null) continue
    const count = groupToolCallCount(child)
    let badge = button.querySelector<HTMLElement>('.dshcf-group-count')
    if (count <= 0) {
      if (badge !== null) badge.remove()
      continue
    }
    if (badge === null) {
      badge = document.createElement('span')
      badge.className = 'dshcf-group-count'
      button.appendChild(badge)
    } else if (button.lastElementChild !== badge) {
      button.insertBefore(badge, null)
    }
    const text = '\u00b7 ' + groupToolCountLabel(count)
    if (badge.textContent !== text) badge.textContent = text
  }
}

function driveGroupOnce(group: HTMLElement, button: HTMLElement, expanded: boolean): boolean {
  const readOpen = (): boolean => button.getAttribute('aria-expanded') === 'true'
  if (readOpen() === expanded) return true
  if (expanded) {
    const body = groupBody(group)
    if (body !== null && typeof body.dispatchEvent === 'function' && typeof Event === 'function') {
      try {
        body.dispatchEvent(new Event('beforematch'))
      } catch { /* fall through to click */ }
      if (readOpen() === expanded) return true
    }
  }
  if (typeof button.click !== 'function') return readOpen() === expanded
  const hadOwnFocus = Object.prototype.hasOwnProperty.call(button, 'focus')
  const previousFocus = (button as unknown as { focus?: unknown }).focus
  try {
    Object.defineProperty(button, 'focus', { value: () => {}, configurable: true, writable: true })
  } catch { /* ignore */ }
  try {
    button.click()
  } finally {
    try {
      if (hadOwnFocus) Object.defineProperty(button, 'focus', { value: previousFocus, configurable: true, writable: true })
      else delete (button as unknown as { focus?: unknown }).focus
    } catch { /* ignore */ }
  }
  return readOpen() === expanded
}

/* ── 指标读取与注入 ─────────────────────────────────────────────────────── */

const METRIC_KEYS = [
  'toolCalls', 'modelCalls', 'retryCalls', 'inputTokens', 'outputTokens', 'reasoningTokens',
  'cacheReadTokens', 'cacheWriteTokens', 'tokensPerSecond', 'timeToFirstToken', 'durationMs',
  'lastModelInputTokens', 'turnStartTime', 'turnEndTime',
] as const

function parseMetricsAttr(raw: string | null): SummaryMetrics | undefined {
  if (raw === null || raw === '') return undefined
  try {
    const injected = JSON.parse(raw) as Record<string, unknown>
    const metrics: SummaryMetrics = {}
    let hasAny = false
    for (const key of METRIC_KEYS) {
      const value = injected[key]
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        (metrics as Record<string, unknown>)[key] = value
        hasAny = true
      }
    }
    return hasAny ? metrics : undefined
  } catch {
    return undefined
  }
}

function withContextDelta(metrics: SummaryMetrics, sessionId: string | undefined, turn: number): SummaryMetrics {
  if (metrics.contextDelta !== undefined) return metrics
  if (metrics.lastModelInputTokens === undefined || metrics.lastModelInputTokens <= 0) return metrics
  if (sessionId !== undefined) {
    const prev = readPreviousTurnLastInput(sessionId, turn, 0)
    if (prev !== undefined) {
      metrics.contextDelta = metrics.lastModelInputTokens - prev
      return metrics
    }
  }
  if (turn === 1) metrics.contextDelta = metrics.lastModelInputTokens
  return metrics
}

function summaryMetricsFromData(data: TurnMetricsData): SummaryMetrics {
  return {
    durationMs: data.durationMs,
    toolCalls: data.toolCalls,
    modelCalls: data.modelCalls,
    retryCalls: data.retryCalls,
    inputTokens: data.inputTokens,
    outputTokens: data.outputTokens,
    reasoningTokens: data.reasoningTokens,
    cacheReadTokens: data.cacheReadTokens,
    cacheWriteTokens: data.cacheWriteTokens,
    tokensPerSecond: data.tokensPerSecond,
    timeToFirstToken: data.timeToFirstToken,
    lastModelInputTokens: data.lastModelInputTokens,
    turnStartTime: data.turnStartTime,
    turnEndTime: data.turnEndTime,
  }
}

function isOwnedDescendant(el: HTMLElement, flow: HTMLElement): boolean {
  let cur: HTMLElement | null = el.parentElement
  while (cur !== null && cur !== flow) {
    // 与 FLOW_SELECTOR 同口径：官方组内容流（content）不是嵌套会话流边界。
    if (cur.hasAttribute('data-chat-flow')
      && !cur.hasAttribute('data-step-process-content')
      && !cur.hasAttribute('data-chat-group-key')) return false
    cur = cur.parentElement
  }
  return cur === flow
}

/** 只取本 flow 顶层 turn-process 座位内的按钮，避免嵌套子代理流的按钮串入。 */
function nativeTurnButtonsOf(flow: HTMLElement): HTMLElement[] {
  const out: HTMLElement[] = []
  for (const child of [...flow.children]) {
    if (!(child instanceof HTMLElement)) continue
    const kind = child.getAttribute('data-chat-flow-kind')
    if (kind === 'turn-process') {
      const btn = child.tagName.toLowerCase() === 'button'
        ? child
        : child.querySelector<HTMLElement>('button[data-turn-process]')
      if (btn !== null && btn.hasAttribute('data-turn-process')) out.push(btn)
      continue
    }
    if (child.tagName.toLowerCase() === 'button' && child.hasAttribute('data-turn-process')) out.push(child)
  }
  return out
}

function firstSessionId(flow: HTMLElement): string | undefined {
  if (typeof flow.querySelectorAll !== 'function') return undefined
  for (const host of flow.querySelectorAll<HTMLElement>('[data-dshcf-session]')) {
    if (!isOwnedDescendant(host, flow)) continue
    const value = host.getAttribute('data-dshcf-session')
    if (value !== null && value !== '') return value
  }
  return undefined
}

function readDomMetrics(flow: HTMLElement, turn: number, sessionId: string | undefined): SummaryMetrics | undefined {
  if (typeof flow.querySelectorAll !== 'function') return undefined
  const hosts = [...flow.querySelectorAll<HTMLElement>('[data-dshcf-turn-metrics-host]')]
    .filter(host => isOwnedDescendant(host, flow))
  const turnStr = String(turn)
  let fallback: { seg: number; metrics: SummaryMetrics } | undefined
  for (const host of hosts) {
    if (host.isConnected === false) continue
    const hostTurn = host.getAttribute('data-dshcf-turn')
    if (hostTurn !== turnStr) continue
    if (sessionId !== undefined) {
      const hostSession = host.getAttribute('data-dshcf-session')
      if (hostSession !== null && hostSession !== '' && hostSession !== sessionId) continue
    }
    const scoped = parseMetricsAttr(host.getAttribute('data-dshcf-turn-scope-metrics'))
    if (scoped !== undefined) return withContextDelta(scoped, sessionId, turn)
    const raw = host.getAttribute('data-dshcf-turn-metrics')
    const parsed = parseMetricsAttr(raw)
    if (parsed !== undefined) {
      const segRaw = host.getAttribute('data-dshcf-seg')
      const seg = segRaw === null ? 0 : Number(segRaw)
      const segValue = Number.isFinite(seg) ? seg : 0
      if (fallback === undefined || segValue >= fallback.seg) fallback = { seg: segValue, metrics: parsed }
    }
  }
  return fallback !== undefined ? withContextDelta(fallback.metrics, sessionId, turn) : undefined
}

function nativeCountsOf(button: HTMLElement): SummaryMetrics | undefined {
  const raw = button.getAttribute('data-turn-process-tool-calls')
  if (raw === null || raw === '') return undefined
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? { toolCalls: n } : undefined
}

/* ── 控制器 ─────────────────────────────────────────────────────────────── */

export class FoldController {
  private flow: HTMLElement | null = null
  private observer: MutationObserver | null = null
  private raf = 0
  private disposed = false
  private summaryFieldsProvider: () => string
  private userOwnedGroups = new WeakSet<HTMLElement>()
  private boundGestureGroups = new WeakSet<HTMLElement>()
  private boundNativeButtons = new WeakSet<HTMLElement>()
  private groupAttempts = new WeakMap<HTMLElement, number>()
  private groupInert = new WeakSet<HTMLElement>()
  private liveRow: HTMLElement | null = null
  private liveTurn: number | null = null
  private liveStartedAt = 0
  private liveTick: ReturnType<typeof setTimeout> | null = null

  constructor(summaryFieldsProvider?: () => string) {
    this.summaryFieldsProvider = summaryFieldsProvider ?? (() => DEFAULT_SUMMARY_FIELDS_STRING)
  }

  bind(flow: HTMLElement): void {
    this.flow = flow
  }

  start(): void {
    if (this.flow === null || this.disposed) return
    if (typeof MutationObserver === 'function') {
      try {
        this.observer = new MutationObserver(() => this.schedule())
        this.observer.observe(this.flow, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: [
            'data-open', 'hidden', 'aria-expanded', 'data-state', 'data-group-expanded-mode',
            'data-chat-flow-kind', 'data-chat-running', 'data-holding', 'disabled', 'data-chat-turn',
          ],
        })
      } catch (error) {
        console.error('[dsh-auto-collapse] observer attach failed', error)
      }
    }
    this.schedule()
  }

  refresh(): void {
    this.schedule()
  }

  stop(): void {
    this.disposed = true
    if (this.raf !== 0) {
      cancelAnimationFrame(this.raf)
      this.raf = 0
    }
    this.observer?.disconnect()
    this.observer = null
    this.clearLiveRow()
    const flow = this.flow
    if (flow !== null) {
      if (typeof flow.querySelectorAll === 'function') {
        const owned = (selector: string): HTMLElement[] =>
          [...flow.querySelectorAll<HTMLElement>(selector)].filter(el => isOwnedDescendant(el, flow))
        for (const badge of owned('.dshcf-group-count')) badge.remove()
        for (const span of owned('.dshcf-native-metrics')) span.remove()
        for (const row of owned('.dshcf-processing')) row.remove()
      }
    }
    this.flow = null
  }

  private schedule(): void {
    if (this.disposed || this.raf !== 0) return
    if (typeof requestAnimationFrame !== 'function') {
      this.pass()
      return
    }
    this.raf = requestAnimationFrame(() => {
      this.raf = 0
      this.pass()
    })
  }

  private pass(): void {
    if (this.disposed) return
    const flow = this.flow
    if (flow === null || flow.isConnected === false) return

    syncGroupToolCounts(flow)
    this.syncGroups(flow)
    this.syncNativeDisclosures(flow)
    this.syncLiveRow(flow)
  }

  private syncGroups(flow: HTMLElement): void {
    const drivable: Array<{ group: HTMLElement; turn: number }> = []
    for (const child of [...flow.children]) {
      if (!(child instanceof HTMLElement)) continue
      if (!isOfficialGroup(child)) continue
      if (!this.boundGestureGroups.has(child)) {
        this.boundGestureGroups.add(child)
        child.addEventListener('click', (event: any) => {
          if (event?.isTrusted !== true) return
          const target = event.target as HTMLElement | null
          if (target === null || typeof target.closest !== 'function') return
          const button = target.closest('button[data-process-activity]')
          if (button === null) return
          if (typeof child.contains === 'function' && !child.contains(button)) return
          this.userOwnedGroups.add(child)
        })
      }
      const turn = parseTurnAttr(child)
      if (turn === null) continue
      if (typeof child.closest === 'function' && child.closest('[hidden]') !== null) continue
      if (!groupCollapsibleMode(child)) continue
      if (groupHeaderButton(child) === null) continue
      if (this.isTurnPassive(flow, turn)) continue
      drivable.push({ group: child, turn })
    }
    if (drivable.length === 0) return
    // 轮次结束后与原生默认保持一致：已闭合回合（存在原生 turn-process 按钮）
    // 的组全部收起；只有仍在运行（无原生按钮）的回合保留「默认展开最后一组」。
    let expandIndex = -1
    for (let i = drivable.length - 1; i >= 0; i--) {
      if (!this.isTurnEnded(flow, drivable[i].turn)) {
        expandIndex = i
        break
      }
    }
    for (let i = 0; i < drivable.length; i++) {
      this.driveGroup(drivable[i].group, i === expandIndex)
    }
  }

  private nativeTurnButton(flow: HTMLElement, turn: number): HTMLElement | null {
    const turnStr = String(turn)
    for (const button of nativeTurnButtonsOf(flow)) {
      if (button.getAttribute('data-turn-process') === turnStr) return button
    }
    return null
  }

  private isTurnEnded(flow: HTMLElement, turn: number): boolean {
    return this.nativeTurnButton(flow, turn) !== null
  }

  private isTurnPassive(flow: HTMLElement, turn: number): boolean {
    const button = this.nativeTurnButton(flow, turn)
    return button !== null && nativeTurnRowOpen(button) && button.hasAttribute('disabled')
  }

  private driveGroup(group: HTMLElement, expanded: boolean): void {
    if (this.groupInert.has(group) || this.userOwnedGroups.has(group)) return
    const button = groupHeaderButton(group)
    if (button === null) return
    if (typeof group.closest === 'function' && group.closest('[hidden]') !== null) return
    if (!groupCollapsibleMode(group)) return
    const current = button.getAttribute('aria-expanded') === 'true'
    if (current === expanded) {
      this.groupAttempts.delete(group)
      return
    }
    try {
      driveGroupOnce(group, button, expanded)
    } catch {
      this.groupInert.add(group)
      return
    }
    const after = button.getAttribute('aria-expanded') === 'true'
    if (after === expanded) return
    const attempts = (this.groupAttempts.get(group) ?? 0) + 1
    this.groupAttempts.set(group, attempts)
    if (attempts > GROUP_DRIVE_MAX_ATTEMPTS) this.groupInert.add(group)
  }

  private bindNativeButton(button: HTMLElement, flow: HTMLElement): void {
    if (this.boundNativeButtons.has(button)) return
    this.boundNativeButtons.add(button)
    button.addEventListener('click', (event: any) => {
      if (event?.shiftKey !== true || event?.isTrusted !== true) return
      event.stopPropagation?.()
      event.preventDefault?.()
      this.toggleAllNative(flow)
    })
  }

  /** 展开/收起全部原生回合行（跳过 disabled 不可折叠行）。 */
  toggleAllNative(flow: HTMLElement | null = this.flow): void {
    if (flow === null) return
    const buttons = nativeTurnButtonsOf(flow).filter(button => !button.hasAttribute('disabled'))
    if (buttons.length === 0) return
    const allOpen = buttons.every(nativeTurnRowOpen)
    const target = !allOpen
    for (const button of buttons) {
      if (nativeTurnRowOpen(button) === target) continue
      if (typeof button.click === 'function') button.click()
    }
    this.schedule()
  }

  private syncNativeDisclosures(flow: HTMLElement): void {
    if (typeof flow.querySelectorAll !== 'function') return
    const sessionId = firstSessionId(flow)
    for (const button of nativeTurnButtonsOf(flow)) {
      this.bindNativeButton(button, flow)
      const rawTurn = button.getAttribute('data-turn-process')
      const turn = rawTurn === null ? NaN : Number(rawTurn)
      if (!Number.isSafeInteger(turn)) {
        button.querySelector('.dshcf-native-metrics')?.remove()
        continue
      }
      const rawFields = this.summaryFieldsProvider()
      const fields = stripFieldFromSummary(rawFields, 'duration')
      if (rawFields.trim() !== '' && fields.trim() === '') {
        button.querySelector('.dshcf-native-metrics')?.remove()
        continue
      }
      let metrics: SummaryMetrics | undefined
      if (sessionId !== undefined) {
        const data = readTurnMetrics(sessionId, turn, TURN_SCOPE_SEG)
        if (data !== undefined) metrics = withContextDelta(summaryMetricsFromData(data), sessionId, turn)
      }
      if (metrics === undefined) metrics = readDomMetrics(flow, turn, sessionId)
      if (metrics === undefined) metrics = nativeCountsOf(button)
      const label = buildMetricsSummary(undefined, metrics, fields)
      const bare = getLocale() === 'zh' ? '已处理' : 'Processed'
      if (label === bare) {
        button.querySelector('.dshcf-native-metrics')?.remove()
        continue
      }
      let span = button.querySelector<HTMLElement>('.dshcf-native-metrics')
      if (span === null) {
        span = document.createElement('span')
        span.className = 'dshcf-native-metrics'
        const labelSpan = button.querySelector<HTMLElement>('span')
        if (labelSpan !== null && labelSpan.nextSibling !== null) button.insertBefore(span, labelSpan.nextSibling)
        else button.appendChild(span)
      }
      if (span.textContent !== label) span.textContent = label
    }
  }

  private syncLiveRow(flow: HTMLElement): void {
    const running = [...flow.children].some(child =>
      child instanceof HTMLElement
      && child.hasAttribute('data-chat-running')
      && !child.hasAttribute('data-holding'))
    if (!running) {
      this.clearLiveRow()
      return
    }
    const openTurn = this.findOpenTurn(flow)
    const anchor = openTurn === null ? null : this.firstProcessItemOfTurn(flow, openTurn)
    if (openTurn === null || anchor === null) {
      this.clearLiveRow()
      return
    }
    if (this.liveTurn !== openTurn) {
      this.liveTurn = openTurn
      this.liveStartedAt = Date.now()
    }
    let row = this.liveRow
    if (row === null || !row.isConnected) {
      row = createProcessingRowElement()
      this.liveRow = row
    }
    const sessionId = firstSessionId(flow)
    let metrics: SummaryMetrics | undefined
    if (sessionId !== undefined) {
      const data = readTurnMetrics(sessionId, openTurn, TURN_SCOPE_SEG)
      if (data !== undefined) metrics = withContextDelta(summaryMetricsFromData(data), sessionId, openTurn)
    }
    if (metrics === undefined) metrics = readDomMetrics(flow, openTurn, sessionId)
    const publishedStart = metrics?.turnStartTime
    const start = typeof publishedStart === 'number' && publishedStart > 0 ? publishedStart : this.liveStartedAt
    const duration = Math.max(0, Date.now() - start)
    const text = row.querySelector<HTMLElement>('.dshcf-processing-text')
    const label = buildMetricsSummary(duration, metrics, this.summaryFieldsProvider(), true)
    if (text !== null && text.textContent !== label) text.textContent = label
    if (row.parentElement !== flow || row.nextElementSibling !== anchor) anchor.before(row)
    this.armLiveTick()
  }

  private findOpenTurn(flow: HTMLElement): number | null {
    // 0.4 顶层可能存在没有 data-chat-turn 的节点（典型：commandview 扩展渲染的
    // 回合外 command，以及插话/问答后的 question-reply 等）。只按显式
    // data-chat-turn 归属回合，绝不把尾随节点兜底到最后一个回合。
    let openTurn: number | null = null
    for (const child of [...flow.children]) {
      const turn = parseTurnAttr(child)
      if (turn === null) continue
      if (this.isTurnEnded(flow, turn)) continue
      if (openTurn === null || turn > openTurn) openTurn = turn
    }
    return openTurn
  }

  private firstProcessItemOfTurn(flow: HTMLElement, turn: number): HTMLElement | null {
    const turnStr = String(turn)
    for (const child of [...flow.children]) {
      if (!(child instanceof HTMLElement)) continue
      if (child.getAttribute('data-chat-turn') !== turnStr) continue
      if (isOfficialGroup(child)) return child
      const kind = child.getAttribute('data-chat-flow-kind')
      // question-reply / user / steering / turn-trigger / turn-tail 等不是过程工作项。
      if (kind === 'assistant-step' || kind === 'assistant' || kind === 'tool-call') return child
    }
    return null
  }

  private clearLiveRow(): void {
    if (this.liveTick !== null) {
      clearTimeout(this.liveTick)
      this.liveTick = null
    }
    if (this.liveRow !== null) {
      this.liveRow.remove()
      this.liveRow = null
    }
    this.liveTurn = null
  }

  private armLiveTick(): void {
    if (this.liveRow === null) {
      if (this.liveTick !== null) {
        clearTimeout(this.liveTick)
        this.liveTick = null
      }
      return
    }
    if (this.liveTick !== null) return
    this.liveTick = setTimeout(() => {
      this.liveTick = null
      this.schedule()
    }, 1000)
  }
}

function createProcessingRowElement(): HTMLDivElement {
  const div = document.createElement('div')
  div.className = 'dshcf-processing'
  div.setAttribute('role', 'status')
  const dot = document.createElement('span')
  dot.className = 'dshcf-live-dot'
  const text = document.createElement('span')
  text.className = 'dshcf-processing-text'
  div.append(dot, text)
  return div
}

/** 会话列管理器：主会话列 + 右侧栏子代理列可同时存在，各自一个控制器。 */
export class FoldManager {
  private flows = new Map<HTMLElement, FoldController>()
  private observer: MutationObserver | null = null
  private raf = 0
  private timer = 0
  private disposed = false
  private rebuildScheduled = false
  private offMetrics: (() => void) | null = null
  private readonly makeController: () => FoldController

  constructor(makeController: () => FoldController) {
    this.makeController = makeController
  }

  start(): void {
    if (this.disposed) return
    injectStyle()
    try {
      if (typeof MutationObserver === 'function') {
        this.observer = new MutationObserver(records => {
          if (this.shouldRescan(records)) this.scheduleRebuild()
        })
        this.observer.observe(document.body, { childList: true, subtree: true })
      }
      this.offMetrics = subscribeTurnMetrics(() => this.refresh())
      document.addEventListener('keydown', this.onKeydown)
      this.syncFlows()
    } catch (error) {
      console.error('[dsh-auto-collapse] fold manager start failed', error)
      throw error
    }
  }

  refresh(): void {
    for (const controller of this.flows.values()) controller.refresh()
  }

  stop(): void {
    this.disposed = true
    if (this.raf !== 0) cancelAnimationFrame(this.raf)
    if (this.timer !== 0) clearTimeout(this.timer)
    document.removeEventListener('keydown', this.onKeydown)
    this.observer?.disconnect()
    this.observer = null
    try { this.offMetrics?.() } catch { /* ignore */ }
    this.offMetrics = null
    for (const controller of this.flows.values()) controller.stop()
    this.flows.clear()
    removeStyle()
  }

  private onKeydown = (event: KeyboardEvent): void => {
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && (event.key === 'E' || event.key === 'e')) {
      if (event.repeat === true) return
      const target = event.target as HTMLElement | null
      if (target !== null && typeof target.tagName === 'string') {
        const tag = target.tagName.toUpperCase()
        if (tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable === true) return
      }
      event.preventDefault?.()
      for (const controller of this.flows.values()) controller.toggleAllNative()
    }
  }

  private shouldRescan(records: MutationRecord[]): boolean {
    if (this.flows.size === 0) return true
    if (records.length === 0) return true
    for (const record of records) {
      let inside = false
      for (const flow of this.flows.keys()) {
        if (nodeWithin(record.target, flow)) { inside = true; break }
      }
      if (!inside) return true
    }
    return false
  }

  private scheduleRebuild(): void {
    if (this.disposed || this.rebuildScheduled) return
    this.rebuildScheduled = true
    if (this.raf !== 0) cancelAnimationFrame(this.raf)
    this.raf = requestAnimationFrame(() => {
      this.raf = 0
      this.rebuildScheduled = false
      this.syncFlows()
    })
    if (this.timer !== 0) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = 0
      if (!this.rebuildScheduled) return
      if (this.raf !== 0) { cancelAnimationFrame(this.raf); this.raf = 0 }
      this.rebuildScheduled = false
      this.syncFlows()
    }, 60)
  }

  private syncFlows(): void {
    if (this.disposed) return
    const live = findFlowCandidates().filter(flow => flow.isConnected !== false)
    const liveSet = new Set(live)
    for (const [flow, controller] of [...this.flows]) {
      if (liveSet.has(flow) && flow.isConnected !== false) continue
      this.flows.delete(flow)
      try {
        controller.stop()
      } catch (error) {
        console.error('[dsh-auto-collapse] fold controller stop failed for a flow (others continue)', error)
      }
    }
    for (const flow of live) {
      if (this.flows.has(flow)) continue
      const controller = this.makeController()
      controller.bind(flow)
      this.flows.set(flow, controller)
      try {
        controller.start()
      } catch (error) {
        console.error('[dsh-auto-collapse] fold controller start failed for a flow (others continue)', error)
        this.flows.delete(flow)
        try { controller.stop() } catch { /* ignore */ }
      }
    }
  }
}

function injectStyle(): void {
  if (document.getElementById(STYLE_ID) !== null) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.setAttribute('data-dshcf-state', 'active')
  style.textContent = CHIP_CSS
  document.head.appendChild(style)
}

function removeStyle(): void {
  document.getElementById(STYLE_ID)?.remove()
}
