import z from "@deepseek-ai/schemastery";
const name = "dsh-auto-collapse";
const inject = [];
const DEFAULT_SUMMARY_FIELDS = "duration,modelCalls(\u6B21\u6A21\u578B),toolCalls(\u6B21\u5DE5\u5177),inputTokens(\u8F93\u5165),cacheReadTokens(\u547D\u4E2D),cacheHitRate(\u547D\u4E2D\u7387),outputTokens(\u8F93\u51FA),contextDelta(\u4E0A\u4E0B\u6587)";
const Config = z.object({
  summaryFields: z.string().default(DEFAULT_SUMMARY_FIELDS).volatile()
});
function apply(ctx, _config = {}) {
  ctx.inject(["settings"], (settingsCtx) => {
    const settings = settingsCtx.settings;
    if (settings === void 0 || settings === null || typeof settings.configure !== "function") return;
    settingsCtx.effect(() => {
      try {
        return settings.configure({ auto: false }, ctx.fiber);
      } catch (error) {
        settingsCtx.logger?.warn?.(error);
        return () => {
        };
      }
    });
  });
}
export {
  Config,
  apply,
  inject,
  name
};
