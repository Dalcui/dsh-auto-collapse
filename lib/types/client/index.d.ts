/**
 * dsh-auto-collapse — browser half 类型声明（DSH 0.4+ 精简版）。
 */

export declare const name: string
export declare const inject: string[]

export interface FoldClientCtx {
  effect(fn: () => unknown, label?: string): unknown
  inject?(deps: string[], callback: (child: any) => unknown): unknown
  get?(name: string): unknown
  slots?: SlotsLike
  configForms?: { get(entryId: string): unknown }
}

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

export declare function summaryFieldsProvider(scope: SettingsScopeLike | undefined): () => string
export declare function setupSettingsCard(ctx: { slots: SlotsLike }, scope: SettingsScopeLike | undefined): () => void
export declare function apply(ctx: FoldClientCtx): void
