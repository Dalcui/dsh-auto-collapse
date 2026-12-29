/**
 * dsh-auto-collapse — node half（DSH 0.4+）。
 *
 * 只做两件事：
 * 1. 导出运行期 Config schema（仅 summaryFields；`.volatile()` 由 0.4 自带的
 *    schemastery 原生支持，无需自造 volatile ref 协议）；
 * 2. 告知 SettingsForms 不自动生成设置页（配置页由 client 的
 *    plugins.bundle.config 卡片承载）。
 */
import z from '@deepseek-ai/schemastery'

export const name = 'dsh-auto-collapse'
export const inject: string[] = []

// 与 client 侧 src/locales.ts 的 DEFAULT_SUMMARY_FIELDS_STRING 逐字镜像
// （host 产物是单文件 lib/index.js，不能跨文件 import；改默认值两侧同步）。
const DEFAULT_SUMMARY_FIELDS = 'duration,modelCalls(次模型),toolCalls(次工具),inputTokens(输入),cacheReadTokens(命中),cacheHitRate(命中率),outputTokens(输出),contextDelta(上下文)'

/** 运行期配置 schema。只有带 volatile 标记的字段会进入浏览器可写的表单投影，
 * 并在解析时产出 `{ get() }` 引用对象（保存后无需重启即时生效）。 */
export const Config = z.object({
  summaryFields: z.string().default(DEFAULT_SUMMARY_FIELDS).volatile(),
})

/** schemastery volatile 字段在运行期的引用形态。 */
export interface VolatileRef<T> {
  get(): T
}

/** apply 实际收到的 config 形态（volatile 字段为 `{ get() }` 引用）。 */
export interface RawAutoCollapseConfig {
  summaryFields?: string | VolatileRef<string>
}

/** 解引用后的普通配置值。 */
export interface AutoCollapseConfig {
  /** 摘要栏指标字段串（逗号分隔，支持 字段名(自定义名)）。 */
  summaryFields?: string
}

export function apply(ctx: any, _config: RawAutoCollapseConfig = {}): void {
  // 配置值由宿主 SettingsForms 投影，client 通过 configForms.get(ns) 读取；
  // host 侧只需关闭自动生成设置页，入口交给 plugins.bundle.config。
  ctx.inject(['settings'], (settingsCtx: any) => {
    const settings = settingsCtx.settings
    if (settings === undefined || settings === null || typeof settings.configure !== 'function') return
    settingsCtx.effect(() => {
      try {
        return settings.configure({ auto: false }, ctx.fiber)
      } catch (error) {
        settingsCtx.logger?.warn?.(error)
        return () => {}
      }
    })
  })
}
