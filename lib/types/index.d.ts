/**
 * dsh-auto-collapse — host half 类型声明（DSH 0.4+）。
 */

/** Host 插件名。 */
export declare const name: 'dsh-auto-collapse'

/** Host 侧不注入额外服务。 */
export declare const inject: string[]

/** 运行期配置 schema（schemastery 对象 schema，仅 summaryFields 一个 volatile 字段）。 */
export declare const Config: { toJSON(): unknown }

/** schemastery volatile 字段在运行期的引用形态。 */
export interface VolatileRef<T> {
  get(): T
}

/** apply 实际收到的 config 形态。 */
export interface RawAutoCollapseConfig {
  summaryFields?: string | VolatileRef<string>
}

/** 解引用后的普通配置值。 */
export interface AutoCollapseConfig {
  /** 摘要栏指标字段串（逗号分隔，支持 字段名(自定义名)）。 */
  summaryFields?: string
}

/** Host 插件体：关闭自动设置页（配置由 client 的 plugins.bundle.config 承载）。 */
export declare function apply(ctx: unknown, config?: RawAutoCollapseConfig): void
