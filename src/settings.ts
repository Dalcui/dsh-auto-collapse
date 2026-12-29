/**
 * dsh-auto-collapse — 插件配置卡片（DSH 0.4 plugins.bundle.config）。
 *
 * 只保留「摘要栏指标」一个字段：原生 turn-process 行注入与运行中实时摘要行
 * 共用它。状态提示词替换、工具调用说明、keepLastRows、keepLastBodySteps
 * 已随旧折叠引擎一起移除。
 */
import { AUTO_COLLAPSE_NS, DEFAULT_SUMMARY_FIELDS_STRING } from './locales.ts'

export { AUTO_COLLAPSE_NS, DEFAULT_SUMMARY_FIELDS_STRING }
export const DEFAULT_SUMMARY_FIELDS = DEFAULT_SUMMARY_FIELDS_STRING

declare const require: (id: string) => any

export interface SettingsScopeLike {
  getSnapshot(): {
    status: 'loading' | 'ready' | 'unavailable'
    value?: Record<string, unknown>
    base?: Record<string, unknown>
    user?: Record<string, unknown>
    writable: boolean
    revision?: number
  }
  subscribe(listener: () => void): () => void
  set(field: string, value: unknown): Promise<unknown>
  unset(field: string): Promise<unknown>
}

/** 注册选项（0.4 plugins.bundle.config 为 keyed slot）。 */
export interface SlotRegisterOptions {
  name: string
  key?: string
  id?: string
  order?: number
  label?: string | (() => string)
  inject: () => unknown
}

export interface SlotsLike {
  inject(key: string, callback: () => unknown): () => void
  register(options: SlotRegisterOptions, renderer: (props: any) => unknown): unknown
}

export function summaryFieldsProvider(scope: SettingsScopeLike | undefined): () => string {
  return () => {
    if (scope === undefined) return DEFAULT_SUMMARY_FIELDS_STRING
    const snapshot = scope.getSnapshot()
    const value = snapshot.value as { summaryFields?: string } | undefined
    return typeof value?.summaryFields === 'string' && value.summaryFields.trim() !== ''
      ? value.summaryFields
      : DEFAULT_SUMMARY_FIELDS_STRING
  }
}

const CARD_CSS = `
.dshcf-settings-body { display: flex; flex-direction: column; }
.dshcf-settings-field { flex-direction: column; gap: 6px; padding: 12px 0; display: flex; }
.dshcf-settings-fieldHead { align-items: center; gap: 8px; display: flex; }
.dshcf-settings-fieldLabel { min-width: 0; color: var(--dsw-alias-label-primary); flex: 1; font-size: 13px; font-weight: 500; line-height: 1.5; }
.dshcf-settings-badges { align-items: center; gap: 8px; display: inline-flex; }
.dshcf-settings-badge {
  white-space: nowrap;
  background: var(--dsw-alias-bg-module-platform);
  color: var(--dsw-alias-label-secondary);
  border-radius: 999px;
  padding: 1px 8px;
  font-size: 11px;
  font-weight: 500;
  line-height: 17px;
}
.dshcf-settings-reset { font: inherit; color: var(--dsw-alias-label-secondary); cursor: pointer; background: 0 0; border: none; padding: 0; font-size: 12px; line-height: 1.5; }
.dshcf-settings-reset:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
.dshcf-settings-input {
  box-sizing: border-box;
  width: 100%;
  min-height: 34px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 8px;
  background: var(--dsw-alias-bg-layer-3);
  color: var(--dsw-alias-label-primary);
  padding: 6px 10px;
  font: 400 13px/1.5 ui-monospace, SFMono-Regular, Consolas, "Courier New", monospace;
}
.dshcf-settings-input:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -1px; }
.dshcf-settings-input:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }
.dshcf-settings-hint { color: var(--dsw-alias-label-tertiary); margin: 0; font-size: 12px; line-height: 1.5; }
.dshcf-settings-footer { display: flex; align-items: center; gap: 8px; padding-top: 4px; }
.dshcf-settings-failed { min-width: 0; color: var(--dsw-alias-label-error); flex: 1; margin: 0; font-size: 12px; line-height: 1.5; }
.dshcf-settings-discard,
.dshcf-settings-save { appearance: none; font: inherit; cursor: pointer; border: 1px solid #0000; border-radius: 8px; padding: 5px 14px; font-size: 13px; line-height: 1.5; }
.dshcf-settings-discard { border-color: var(--dsw-alias-border-l2); color: var(--dsw-alias-label-secondary); background: 0 0; }
.dshcf-settings-discard:hover:not(:disabled) { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-label-dimmed); }
.dshcf-settings-save { background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-layer-3); }
.dshcf-settings-discard:disabled,
.dshcf-settings-save:disabled { opacity: .4; cursor: default; }
.dshcf-settings-discard:focus-visible,
.dshcf-settings-save:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dshcf-settings-readOnly { color: var(--dsw-alias-label-tertiary); margin: 12px 0 0; font-size: 12px; line-height: 1.5; }
.dshcf-settings-unavailable { margin: 0; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.6; }
.dshcf-settings-summary { color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 1.5; }
`

const STYLE_ID = 'dshcf-settings-style'

function injectCardStyle(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID) !== null) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = CARD_CSS
  document.head.appendChild(style)
}

interface CardProps {
  view?: 'summary' | 'page'
  scope?: SettingsScopeLike
}

function AutoCollapseCard(props: CardProps): any {
  const React = require('react')
  const scope = props.scope
  const [, forceRender] = React.useState(0)
  const [pending, setPending] = React.useState(null as { text: string; reset: boolean } | null)
  const [saving, setSaving] = React.useState(false)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    if (scope === undefined) return undefined
    return scope.subscribe(() => forceRender((n: number) => n + 1))
  }, [scope])

  if (props.view === 'summary') {
    return React.createElement('span', { className: 'dshcf-settings-summary' }, '配置摘要栏指标')
  }

  const snapshot = scope?.getSnapshot()
  if (scope === undefined || snapshot === undefined || snapshot.status === 'unavailable') {
    return React.createElement('p', { className: 'dshcf-settings-unavailable', role: 'status' }, '当前部署未提供该插件的可写配置。')
  }
  if (snapshot.status !== 'ready') return null

  const value = snapshot.value as { summaryFields?: string } | undefined
  const base = snapshot.base as { summaryFields?: string } | undefined
  const user = snapshot.user as Record<string, unknown> | undefined
  const currentFields = typeof value?.summaryFields === 'string' && value.summaryFields.trim() !== ''
    ? value.summaryFields
    : DEFAULT_SUMMARY_FIELDS_STRING
  const defaultFields = typeof base?.summaryFields === 'string' && base.summaryFields.trim() !== ''
    ? base.summaryFields
    : DEFAULT_SUMMARY_FIELDS_STRING
  const fieldsText = pending !== null ? pending.text : currentFields
  const userHasFields = user !== undefined && Object.prototype.hasOwnProperty.call(user, 'summaryFields')
  const fieldsOverridden = pending !== null ? !pending.reset : userHasFields
  const fieldsDirty = pending !== null && (pending.reset ? userHasFields : pending.text.trim() !== currentFields)
  const writable = snapshot.writable
  const dirty = fieldsDirty
  const blocked = !dirty || saving

  const edit = (next: string) => {
    setPending({ text: next, reset: false })
    setFailed(false)
  }
  const reset = () => {
    setPending({ text: defaultFields, reset: true })
    setFailed(false)
  }
  const discard = () => {
    setPending(null)
    setFailed(false)
  }
  const save = async () => {
    if (!dirty || pending === null) return
    setSaving(true)
    setFailed(false)
    try {
      const next = pending.text.trim()
      const accepted = pending.reset || next === ''
        ? await scope.unset('summaryFields')
        : await scope.set('summaryFields', next)
      if (accepted === false) {
        setFailed(true)
        return
      }
      setPending(null)
    } catch {
      setFailed(true)
    } finally {
      setSaving(false)
    }
  }

  const body = React.createElement('div', { className: 'dshcf-settings-body' }, [
    !writable
      ? React.createElement('p', { className: 'dshcf-settings-readOnly', role: 'status' }, '本部署的设置为只读。')
      : null,
    React.createElement('div', { className: 'dshcf-settings-field' }, [
      React.createElement('div', { className: 'dshcf-settings-fieldHead' }, [
        React.createElement('label', { className: 'dshcf-settings-fieldLabel', htmlFor: 'dshcf-summary-fields' }, '摘要栏指标'),
        fieldsOverridden
          ? React.createElement('span', { className: 'dshcf-settings-badges' }, [
              React.createElement('span', { className: 'dshcf-settings-badge' }, '已覆盖'),
              React.createElement('button', { type: 'button', className: 'dshcf-settings-reset', disabled: !writable || saving, onClick: reset }, '恢复默认'),
            ])
          : null,
      ]),
      React.createElement('input', {
        id: 'dshcf-summary-fields',
        className: 'dshcf-settings-input',
        type: 'text',
        value: fieldsText,
        placeholder: DEFAULT_SUMMARY_FIELDS_STRING,
        disabled: !writable || saving,
        onChange: (event: { target: { value: string } }) => edit(event.target.value),
      }),
      React.createElement('p', { className: 'dshcf-settings-hint' }, '逗号分隔字段名；字段名后可用 (自定义名) 覆盖显示名，如 inputTokens(输入上下文)；写空括号 () 表示只显示值、不显示任何文字，如 contextDelta()。可用字段：duration、toolCalls、modelCalls、retryCalls、inputTokens、contextDelta、outputTokens、reasoningTokens、cacheReadTokens、cacheWriteTokens、cacheHitRate、timeToFirstToken、tokensPerSecond'),
    ]),
    React.createElement('div', { className: 'dshcf-settings-footer' }, [
      failed
        ? React.createElement('p', { className: 'dshcf-settings-failed', role: 'status' }, '本部署没有接受这些值，已保留供你修改。')
        : null,
      React.createElement('button', { type: 'button', className: 'dshcf-settings-discard', disabled: !dirty || saving, onClick: discard }, '放弃修改'),
      React.createElement('button', { type: 'button', className: 'dshcf-settings-save', disabled: blocked, onClick: save }, saving ? '保存中…' : '保存'),
    ]),
  ])

  return body
}

/**
 * 注册插件配置卡片：DSH 0.4 的 `plugins.bundle.config`（key = 包名
 * `dsh-auto-collapse`），挂载在「已安装插件 → dsh-auto-collapse → 设置」。
 * 返回 disposer（卸载 / HMR 时释放）。
 */
export function setupSettingsCard(ctx: { slots: SlotsLike }, scope: SettingsScopeLike | undefined): () => void {
  injectCardStyle()
  let dispose: unknown
  try {
    dispose = ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
      name: 'plugins.bundle.config',
      key: AUTO_COLLAPSE_NS,
      inject: () => ({ scope }),
    }, AutoCollapseCard))
  } catch (error) {
    console.error('[dsh-auto-collapse] settings card register failed (fold continues)', error)
  }
  return () => {
    try {
      if (typeof dispose === 'function') (dispose as () => void)()
    } catch (error) {
      console.error('[dsh-auto-collapse] settings card cleanup failed (continuing)', error)
    }
  }
}
