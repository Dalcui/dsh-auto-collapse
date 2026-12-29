/**
 * dsh-auto-collapse — 默认值权威源（client 侧）。
 *
 * 0.4+ 精简后只保留「摘要栏指标」这一项配置：原生 turn-process 行注入的
 * 指标与运行中实时摘要行共用同一份字段串解析/渲染逻辑。
 *
 * host 侧（src/index.ts）因产物是单文件（build.mjs 对 host 用 bundle:false，
 * 部署的 lib/ 下只有 index.js）不能跨文件 import，内联了一份逐字镜像；
 * 两侧一致性依赖「默认值不得只改一边」的纪律与 docs/architecture.md 符号级模块地图的标注。
 */
/** 摘要栏全部可用字段清单（「未配置时」的渲染兜底顺序也用它）。 */
export const SUMMARY_FIELDS = ['duration', 'toolCalls', 'modelCalls', 'retryCalls', 'inputTokens', 'contextDelta', 'outputTokens', 'reasoningTokens', 'cacheReadTokens', 'cacheWriteTokens', 'cacheHitRate', 'timeToFirstToken', 'tokensPerSecond'] as const

/** 摘要栏默认字段串（唯一权威默认；host/client 两侧共用口径）。 */
export const DEFAULT_SUMMARY_FIELDS_STRING = 'duration,modelCalls(次模型),toolCalls(次工具),inputTokens(输入),cacheReadTokens(命中),cacheHitRate(命中率),outputTokens(输出),contextDelta(上下文)'
export const AUTO_COLLAPSE_NS = 'dsh-auto-collapse'
