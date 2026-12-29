/**
 * host-config.test.mjs — DSH 0.4+ host half 精简配置测试。
 */
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const mod = await import(pathToFileURL(join(root, 'lib/index.js')).href)
const { Config, apply } = mod

let failures = 0
function assert(cond, label, extra) {
  const ok = Boolean(cond)
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + label + (!ok && extra ? '  (' + extra + ')' : ''))
  if (!ok) failures++
}

const DEFAULT_SUMMARY_FIELDS = 'duration,modelCalls(次模型),toolCalls(次工具),inputTokens(输入),cacheReadTokens(命中),cacheHitRate(命中率),outputTokens(输出),contextDelta(上下文)'

assert(mod.name === 'dsh-auto-collapse', 'name 正确')
assert(Array.isArray(mod.inject) && mod.inject.length === 0, 'host 不静态注入服务')
assert(!('createRosterHandler' in mod) && !('ROSTER_ROUTE' in mod), 'roster 探针相关导出已移除')
assert(Config !== undefined && typeof Config.toJSON === 'function', '导出运行期 Config schema')

function deref(value) {
  return value !== null && typeof value === 'object' && typeof value.get === 'function' ? value.get() : value
}

const resolved = Config['~standard'].validate({})
assert(resolved.issues === undefined, '空配置校验通过')
assert(resolved.value?.summaryFields !== null && typeof resolved.value?.summaryFields === 'object'
  && typeof resolved.value.summaryFields.get === 'function', 'volatile 字段解析为 { get() } 引用对象')
assert(deref(resolved.value?.summaryFields) === DEFAULT_SUMMARY_FIELDS, '默认 summaryFields 正确', deref(resolved.value?.summaryFields))
const explicit = Config['~standard'].validate({ summaryFields: 'duration,inputTokens(输入)' })
assert(deref(explicit.value?.summaryFields) === 'duration,inputTokens(输入)', '显式 summaryFields 保留')
const ignored = Config['~standard'].validate({ summaryFields: 'x', statusText: 'legacy' })
assert(ignored.issues === undefined, '旧 profile 残留字段不妨碍校验')
const schemaJson = JSON.stringify(Config.toJSON())
assert(!schemaJson.includes('statusText') && !schemaJson.includes('keepLastRows') && !schemaJson.includes('keepLastBodySteps') && !schemaJson.includes('codeDescription'),
  'Config schema 仅保留精简后的字段')

function makeCtx() {
  const record = { configure: [], effects: [], logs: [], injected: [] }
  const settings = {
    configure(presentation, owner) {
      record.configure.push({ presentation, owner })
      return () => {}
    },
  }
  const settingsChild = {
    settings,
    logger: { warn: (e) => record.logs.push(e) },
    effect(fn) { record.effects.push(fn()) ; return () => {} },
  }
  const ctx = {
    fiber: { state: 2 },
    inject(deps, cb) {
      record.injected.push(deps)
      if (deps.includes('settings')) return cb(settingsChild)
      return () => {}
    },
  }
  return { ctx, record }
}

{
  console.log('\n=== H1：apply 关闭自动设置页 ===')
  const { ctx, record } = makeCtx()
  apply(ctx, resolved.value)
  assert(record.injected.some(deps => deps.includes('settings')), '注入 settings 服务')
  assert(record.configure.length === 1, 'settings.configure 被调用一次')
  assert(record.configure[0]?.presentation?.auto === false, 'configure({auto:false})')
  assert(record.configure[0]?.owner === ctx.fiber, 'owner 为当前插件 fiber')
  assert(record.effects.length === 1 && typeof record.effects[0] === 'function', 'configure 返回值注册为 effect 清理')
}

{
  console.log('\n=== H2：没有 settings 服务 / configure 缺失时安全跳过 ===')
  const ctx = { fiber: {}, inject(_deps, _cb) {} }
  let threw = null
  try { apply(ctx, resolved.value) } catch (error) { threw = error }
  assert(threw === null, '服务缺席不抛错')
  const logs = []
  const ctx2 = {
    fiber: {},
    inject(deps, cb) { return cb({ settings: { configure() { throw new Error('boom') } }, logger: { warn: (e) => logs.push(e) }, effect(fn) { return fn() } }) },
  }
  threw = null
  try { apply(ctx2, resolved.value) } catch (error) { threw = error }
  assert(threw === null && logs.length === 1, 'configure 抛错被隔离并记录 warn')
}

console.log('\nhost-config: failures=' + failures)
if (failures > 0) process.exit(1)
