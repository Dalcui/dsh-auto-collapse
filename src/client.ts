/**
 * dsh-auto-collapse — browser half（DSH 0.4+ 精简版）。
 *
 * 只保留在 DSH 0.4 原生折叠体系之上仍有意义的能力：
 * 1. 原生 turn-process 行指标注入（shadow assistant-step 渲染器提供数据）；
 * 2. 官方工具组标题末尾的工具调用数徽标；
 * 3. 官方工具组默认展开最后一组、其余收起（保留用户手势接管与 passive 回合不介入）；
 * 4. 运行中回合顶部的实时摘要行（耗时 + 可配置指标）；
 * 5. 插件配置卡片（plugins.bundle.config，仅 summaryFields）；
 * 6. Ctrl/Cmd+Shift+E 与原生行 Shift+点击：展开/收起全部原生回合行。
 *
 * 已移除：状态提示词替换、插件自建一级/二级折叠、chip、思考合并、
 * keepLastRows / keepLastBodySteps / codeDescription、旧版 DSH 设置兼容、
 * roster 轮询重载看门狗与远程配置兜底（0.4 已由 client-hmr/client-modules 原生同步）。
 */
import { FoldController, FoldManager } from './fold.ts'
import { installTurnMetricsInjector } from './turn-metrics.ts'
import { AUTO_COLLAPSE_NS, setupSettingsCard, summaryFieldsProvider, type SettingsScopeLike, type SlotsLike } from './settings.ts'

export { setupSettingsCard, summaryFieldsProvider } from './settings.ts'
export type { SettingsScopeLike, SlotsLike, SlotRegisterOptions } from './settings.ts'

export const name = 'dsh-auto-collapse'

/** DSH 0.4 客户端服务：slots 提供槽位与 shadow；configForms 提供设置读写。 */
export const inject: string[] = ['slots', 'configForms']

export interface FoldClientCtx {
  effect(fn: () => unknown, label?: string): unknown
  inject?(deps: string[], callback: (child: any) => unknown): unknown
  get?(name: string): unknown
  slots?: SlotsLike
  configForms?: { get(entryId: string): unknown }
}

function optionalService(ctx: FoldClientCtx, name: string): any {
  if (typeof ctx.get === 'function') {
    try {
      return ctx.get(name)
    } catch (error) {
      console.error(`[dsh-auto-collapse] ctx.get("${name}") failed (continues)`, error)
      return undefined
    }
  }
  try {
    return (ctx as unknown as Record<string, unknown>)[name]
  } catch {
    return undefined
  }
}

function isScopeLike(candidate: unknown): candidate is SettingsScopeLike {
  if (candidate === null || typeof candidate !== 'object') return false
  const c = candidate as Record<string, unknown>
  return typeof c.getSnapshot === 'function'
    && typeof c.subscribe === 'function'
    && typeof c.set === 'function'
    && typeof c.unset === 'function'
}

/** 迟绑定设置 scope：内层未就绪时给 unavailable 占位；晚到后转发读写并通知订阅者。 */
function createLateScope(): {
  scope: SettingsScopeLike
  resolve(inner: SettingsScopeLike | undefined): void
  dispose(): void
} {
  let inner: SettingsScopeLike | undefined
  let offInner: (() => void) | undefined
  let disposed = false
  const listeners = new Set<() => void>()
  const notify = (): void => {
    for (const listener of [...listeners]) {
      try {
        listener()
      } catch (error) {
        console.error('[dsh-auto-collapse] settings listener failed (continuing)', error)
      }
    }
  }
  const scope: SettingsScopeLike = {
    getSnapshot: () => inner?.getSnapshot() ?? { status: 'unavailable', value: undefined, base: undefined, user: undefined, writable: false },
    subscribe(listener) {
      if (disposed) return () => {}
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    set: (field, value) => (disposed || inner === undefined ? Promise.resolve() : inner.set(field, value)),
    unset: (field) => (disposed || inner === undefined ? Promise.resolve() : inner.unset(field)),
  }
  return {
    scope,
    resolve(next) {
      if (disposed || next === inner) return
      offInner?.()
      offInner = undefined
      inner = next
      if (inner !== undefined) offInner = inner.subscribe(notify)
      notify()
    },
    dispose() {
      disposed = true
      offInner?.()
      offInner = undefined
      inner = undefined
      listeners.clear()
    },
  }
}

function resolveScope(ctx: FoldClientCtx, late: ReturnType<typeof createLateScope>): void {
  let resolved = false
  const adopt = (configForms: unknown): void => {
    if (configForms === undefined || configForms === null || typeof (configForms as { get?: unknown }).get !== 'function') return
    try {
      const candidate = (configForms as { get(id: string): unknown }).get(AUTO_COLLAPSE_NS)
      if (isScopeLike(candidate)) {
        late.resolve(candidate)
        resolved = true
      }
    } catch (error) {
      console.error('[dsh-auto-collapse] configForms.get failed (defaults continue)', error)
    }
  }
  adopt(ctx.configForms ?? optionalService(ctx, 'configForms'))
  if (resolved || typeof ctx.inject !== 'function') return
  // 服务可能晚到：回调里的子 ctx 已声明 configForms，可安全属性访问。
  try {
    ctx.inject(['configForms'], (child: any) => {
      adopt(child?.configForms)
      return () => {}
    })
  } catch (error) {
    console.error('[dsh-auto-collapse] configForms inject failed (defaults continue)', error)
  }
}

export function apply(ctx: FoldClientCtx): void {
  ctx.effect(() => {
    try {
      return activate(ctx)
    } catch (error) {
      console.error('[dsh-auto-collapse] activation failed (isolated; DSH boot continues)', error)
      return () => {}
    }
  }, 'dsh-auto-collapse: metrics + group helpers + settings card')
}

function activate(ctx: FoldClientCtx): () => void {
  const slots = ctx.slots ?? optionalService(ctx, 'slots')
  let offMetrics: () => void = () => {}
  if (slots !== undefined) {
    try {
      offMetrics = installTurnMetricsInjector(ctx)
    } catch (error) {
      console.error('[dsh-auto-collapse] metrics injector install failed (fold continues)', error)
    }
  }

  const late = createLateScope()
  resolveScope(ctx, late)

  const manager = new FoldManager(() => new FoldController(summaryFieldsProvider(late.scope)))
  let offFold: () => void = () => {}
  try {
    manager.start()
    offFold = () => manager.stop()
  } catch (error) {
    console.error('[dsh-auto-collapse] fold manager start failed (metrics/settings continue)', error)
    try { manager.stop() } catch { /* ignore */ }
  }
  const offScope = late.scope.subscribe(() => manager.refresh())
  const offSettings = slots === undefined
    ? undefined
    : setupSettingsCard({ slots }, late.scope)

  let offUnhandled: () => void = () => {}
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    const onUnhandledRejection = (event: { reason?: unknown }): void => {
      console.warn('[dsh-auto-collapse] unhandledrejection (recorded only)', event?.reason)
    }
    window.addEventListener('unhandledrejection', onUnhandledRejection)
    offUnhandled = () => window.removeEventListener('unhandledrejection', onUnhandledRejection)
  }

  const cleanupSteps: Array<{ name: string; run: () => void }> = [
    { name: 'settings card', run: () => offSettings?.() },
    { name: 'settings scope', run: offScope },
    { name: 'late settings scope', run: () => late.dispose() },
    { name: 'metrics injector', run: offMetrics },
    { name: 'fold controller', run: offFold },
    { name: 'unhandledrejection guard', run: offUnhandled },
  ]
  return () => {
    for (const step of cleanupSteps) {
      try {
        step.run()
      } catch (error) {
        console.error(`[dsh-auto-collapse] cleanup "${step.name}" failed (continuing)`, error)
      }
    }
  }
}
