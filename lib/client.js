window.__ModuleLoader__.load({id:"dsh-auto-collapse",factory:function(require){
"use strict";
var __dshcfBundle = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });
  var __export = (target, all) => {
    for (var name2 in all)
      __defProp(target, name2, { get: all[name2], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/client.ts
  var client_exports = {};
  __export(client_exports, {
    apply: () => apply,
    inject: () => inject,
    name: () => name,
    setupSettingsCard: () => setupSettingsCard,
    summaryFieldsProvider: () => summaryFieldsProvider
  });

  // src/turn-metrics.ts
  var metricsByTurn = /* @__PURE__ */ new Map();
  var MAX_PUBLISHED_KEYS_PER_SESSION = 128;
  var MAX_PUBLISHED_SESSIONS = 8;
  var publishedKeysBySession = /* @__PURE__ */ new Map();
  var lastSegBySession = /* @__PURE__ */ new Map();
  var metricsListeners = /* @__PURE__ */ new Set();
  function subscribeTurnMetrics(listener) {
    metricsListeners.add(listener);
    return () => {
      metricsListeners.delete(listener);
    };
  }
  function notifyTurnMetrics() {
    for (const listener of [...metricsListeners]) {
      try {
        listener();
      } catch (error) {
        console.error("[dsh-auto-collapse] turn metrics listener failed (continuing)", error);
      }
    }
  }
  function removePublishedKey(sessionId, key) {
    const keys = publishedKeysBySession.get(sessionId);
    if (keys === void 0) return;
    const index = keys.indexOf(key);
    if (index >= 0) keys.splice(index, 1);
  }
  function syncLastSegIndex(sessionId, turn, segOrdinal, removed) {
    let byTurn = lastSegBySession.get(sessionId);
    if (byTurn === void 0) {
      byTurn = /* @__PURE__ */ new Map();
      lastSegBySession.set(sessionId, byTurn);
    }
    const current = byTurn.get(turn);
    if (!removed) {
      if (current === void 0 || segOrdinal > current) byTurn.set(turn, segOrdinal);
      return;
    }
    if (current !== segOrdinal) return;
    let best = -1;
    const prefix = `${sessionId}:${turn}:`;
    for (const k of metricsByTurn.keys()) {
      if (!k.startsWith(prefix)) continue;
      const s = Number(k.slice(prefix.length));
      if (Number.isFinite(s) && s > best) best = s;
    }
    if (best < 0) byTurn.delete(turn);
    else byTurn.set(turn, best);
  }
  function publishTurnMetrics(sessionId, turn, segOrdinal, metrics) {
    const key = `${sessionId}:${turn}:${segOrdinal}`;
    if (metrics === null) {
      metricsByTurn.delete(key);
      removePublishedKey(sessionId, key);
      syncLastSegIndex(sessionId, turn, segOrdinal, true);
      notifyTurnMetrics();
      return;
    }
    const isNew = !metricsByTurn.has(key);
    metricsByTurn.set(key, metrics);
    syncLastSegIndex(sessionId, turn, segOrdinal, false);
    if (!isNew) {
      notifyTurnMetrics();
      return;
    }
    let keys = publishedKeysBySession.get(sessionId);
    if (keys === void 0) {
      keys = [];
      publishedKeysBySession.set(sessionId, keys);
      while (publishedKeysBySession.size > MAX_PUBLISHED_SESSIONS) {
        const oldest = publishedKeysBySession.keys().next().value;
        for (const k of publishedKeysBySession.get(oldest) ?? []) metricsByTurn.delete(k);
        publishedKeysBySession.delete(oldest);
        lastSegBySession.delete(oldest);
      }
    }
    keys.push(key);
    while (keys.length > MAX_PUBLISHED_KEYS_PER_SESSION) {
      const oldest = keys.shift();
      if (oldest !== void 0) {
        metricsByTurn.delete(oldest);
        const rest = oldest.slice(sessionId.length + 1);
        const colon = rest.lastIndexOf(":");
        const t = Number(rest.slice(0, colon));
        const s = Number(rest.slice(colon + 1));
        if (Number.isFinite(t) && Number.isFinite(s)) syncLastSegIndex(sessionId, t, s, true);
      }
    }
    notifyTurnMetrics();
  }
  function readTurnMetrics(sessionId, turn, segOrdinal = 0) {
    return metricsByTurn.get(`${sessionId}:${turn}:${segOrdinal}`);
  }
  function readPreviousTurnLastInput(sessionId, turn, segOrdinal = 0) {
    if (segOrdinal > 0) {
      const prev = readTurnMetrics(sessionId, turn, segOrdinal - 1);
      return prev?.lastModelInputTokens;
    }
    const byTurn = lastSegBySession.get(sessionId);
    if (byTurn === void 0) return void 0;
    let bestTurn = -1;
    let bestSeg = -1;
    for (const [t, seg] of byTurn) {
      if (t < turn && (t > bestTurn || t === bestTurn && seg > bestSeg)) {
        bestTurn = t;
        bestSeg = seg;
      }
    }
    if (bestTurn < 0) return void 0;
    return readTurnMetrics(sessionId, bestTurn, bestSeg)?.lastModelInputTokens;
  }
  function promptTokensOf(usage) {
    if (usage === null || typeof usage !== "object") return void 0;
    const num = (v) => typeof v === "number" && isFinite(v) ? v : void 0;
    const inputT = num(usage.inputTokens);
    const outputT = num(usage.outputTokens);
    const totalT = num(usage.totalTokens);
    if (totalT !== void 0 && outputT !== void 0 && totalT >= outputT) return totalT - outputT;
    if (inputT === void 0) return void 0;
    return inputT + (num(usage.cacheReadTokens) ?? 0) + (num(usage.cacheWriteTokens) ?? 0);
  }
  var TURN_SCOPE_SEG = -1;
  function newGroupAccumulator() {
    return {
      toolCalls: 0,
      modelCalls: 0,
      retryCalls: 0,
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      reasoning: 0,
      liveDecodeMs: 0,
      liveOutputTokens: 0,
      liveTtftMs: 0,
      liveTtftSteps: 0,
      hasContent: false
    };
  }
  function accumulateNode(n, acc) {
    if (typeof n.time === "number" && isFinite(n.time)) {
      if (acc.firstEventTime === void 0 || n.time < acc.firstEventTime) acc.firstEventTime = n.time;
    }
    if (n.kind === "tool-call") {
      acc.toolCalls++;
      acc.hasContent = true;
      return;
    }
    if (n.kind === "model-retry") {
      const attempts = n.data?.attempts;
      if (Array.isArray(attempts)) {
        acc.retryCalls += attempts.filter((a) => a !== null && typeof a === "object" && a.retryState === "started").length;
      }
      return;
    }
    if (n.kind !== "assistant-step") return;
    if (!n.data || n.data.finalNode === void 0) return;
    acc.hasContent = true;
    if (n.data.status !== "interrupted" && n.data.finalNode.interrupted !== true) acc.modelCalls++;
    const stepTiming = n.data.finalNode?.timing ?? n.data.timing ?? n.timing;
    const firstToken = stepTiming !== null && typeof stepTiming === "object" && typeof stepTiming.firstTokenTime === "number" && isFinite(stepTiming.firstTokenTime) ? stepTiming.firstTokenTime : void 0;
    if (firstToken !== void 0 && (acc.firstTokenTime === void 0 || firstToken < acc.firstTokenTime)) {
      acc.firstTokenTime = firstToken;
    }
    const stepStart = typeof stepTiming?.stepStartTime === "number" && isFinite(stepTiming.stepStartTime) ? stepTiming.stepStartTime : void 0;
    if (stepStart !== void 0 && (acc.firstStepStart === void 0 || stepStart < acc.firstStepStart)) {
      acc.firstStepStart = stepStart;
    }
    const stepStatus = n.data.status;
    const settled = stepStatus === "settled" || stepStatus === "interrupted";
    if (settled && stepTiming !== null && typeof stepTiming === "object") {
      const stepStartForTtft = stepTiming.stepStartTime;
      if (typeof stepStartForTtft === "number" && isFinite(stepStartForTtft) && firstToken !== void 0) {
        acc.liveTtftMs += Math.max(0, firstToken - stepStartForTtft);
        acc.liveTtftSteps += 1;
      }
    }
    if (n.data.usage === null || typeof n.data.usage !== "object") return;
    const u = n.data.usage;
    const stepPrompt = promptTokensOf(u);
    if (stepPrompt !== void 0) acc.input += stepPrompt;
    if (settled && stepTiming !== null && typeof stepTiming === "object") {
      const completed = stepTiming.completedTime;
      const stepOut = u.outputTokens;
      if (firstToken !== void 0 && typeof completed === "number" && isFinite(completed) && typeof stepOut === "number" && isFinite(stepOut) && stepOut >= 0 && completed >= firstToken) {
        acc.liveDecodeMs += completed - firstToken;
        acc.liveOutputTokens += stepOut;
      }
    }
    if (typeof u.cacheReadTokens === "number" && isFinite(u.cacheReadTokens)) acc.cacheRead += u.cacheReadTokens;
    if (typeof u.cacheWriteTokens === "number" && isFinite(u.cacheWriteTokens)) acc.cacheWrite += u.cacheWriteTokens;
    if (typeof u.outputTokens === "number" && isFinite(u.outputTokens)) acc.output += u.outputTokens;
    if (typeof u.reasoningTokens === "number" && isFinite(u.reasoningTokens)) acc.reasoning += u.reasoningTokens;
    if (stepPrompt !== void 0 && stepPrompt > 0) acc.lastModelInput = stepPrompt;
  }
  function finalizeGroupMetrics(acc, durationMs, turnStartTime, turnEndTime, billed) {
    let input = acc.input;
    let output = acc.output;
    let cacheRead = acc.cacheRead;
    let cacheWrite = acc.cacheWrite;
    let reasoning = acc.reasoning;
    const tu = billed.usage;
    if (tu !== void 0 && tu !== null) {
      const num = (v) => typeof v === "number" && isFinite(v) ? v : void 0;
      const outputT = num(tu.outputTokens);
      if (outputT !== void 0) {
        const cacheReadT = num(tu.cacheReadTokens);
        const cacheWriteT = num(tu.cacheWriteTokens);
        const totalT = num(tu.totalTokens);
        if (totalT !== void 0 && totalT >= outputT) {
          input = totalT - outputT;
        } else {
          const uncached = num(tu.uncachedInputTokens);
          if (uncached !== void 0) input = uncached + (cacheReadT ?? 0) + (cacheWriteT ?? 0);
        }
        output = outputT;
        if (cacheReadT !== void 0) cacheRead = cacheReadT;
        if (cacheWriteT !== void 0) cacheWrite = cacheWriteT;
        const reasoningT = num(tu.reasoningTokens);
        if (reasoningT !== void 0) reasoning = reasoningT;
      }
    }
    let tokensPerSecond = acc.liveDecodeMs > 0 ? acc.liveOutputTokens / (acc.liveDecodeMs / 1e3) : void 0;
    if (tokensPerSecond === void 0) tokensPerSecond = billed.tokensPerSecond;
    let timeToFirstToken = acc.liveTtftSteps > 0 ? acc.liveTtftMs / acc.liveTtftSteps : void 0;
    if (timeToFirstToken === void 0) timeToFirstToken = billed.timeToFirstToken;
    return {
      durationMs,
      toolCalls: acc.toolCalls > 0 ? acc.toolCalls : void 0,
      modelCalls: acc.modelCalls > 0 ? acc.modelCalls : void 0,
      retryCalls: acc.retryCalls > 0 ? acc.retryCalls : void 0,
      inputTokens: input > 0 ? input : void 0,
      outputTokens: output > 0 ? output : void 0,
      cacheReadTokens: cacheRead > 0 ? cacheRead : void 0,
      cacheWriteTokens: cacheWrite > 0 ? cacheWrite : void 0,
      reasoningTokens: reasoning > 0 ? reasoning : void 0,
      tokensPerSecond,
      timeToFirstToken,
      lastModelInputTokens: acc.lastModelInput,
      turnStartTime,
      turnEndTime
    };
  }
  function buildTurnGroupMetrics(turn, order, nodes, turnTimings) {
    if (turn === void 0 || !order || !nodes) return /* @__PURE__ */ new Map();
    return buildGroupsFromIndex(turn, getTurnSegIndex(order, nodes), nodes, turnTimings);
  }
  function buildGroupsFromIndex(turn, segIndex, nodes, turnTimings) {
    const result = /* @__PURE__ */ new Map();
    let durationMs;
    let turnStartTime;
    let turnEndTime;
    const timing = turnTimings?.get(turn);
    if (timing) {
      if (typeof timing.startTime === "number") turnStartTime = timing.startTime;
      if (typeof timing.endTime === "number") turnEndTime = timing.endTime;
    }
    if (turnStartTime !== void 0 && turnEndTime !== void 0) {
      durationMs = Math.max(0, turnEndTime - turnStartTime);
    }
    const bucket = segIndex.keysByTurn.get(turn);
    const groups = /* @__PURE__ */ new Map();
    let turnTailUsage;
    let turnTailTps;
    let turnTailTtft;
    const num = (v) => typeof v === "number" && isFinite(v) ? v : void 0;
    let lastSeg = -1;
    let lastAcc = null;
    if (bucket !== void 0) for (const key of bucket) {
      const n = nodes.get(key);
      if (!n || !n.location) continue;
      if (n.kind === "turn-tail" && n.data) {
        const tps = num(n.data.tokensPerSecond);
        if (tps !== void 0) turnTailTps = tps;
        if (typeof n.data.ttftMs === "number" && isFinite(n.data.ttftMs) && n.data.ttftMs > 0) {
          turnTailTtft = n.data.ttftMs;
        }
        const tu = n.data.tokenUsage;
        if (tu !== null && typeof tu === "object") turnTailUsage = tu;
      }
      const seg = segIndex.segOf.get(key) ?? 0;
      let acc;
      if (seg === lastSeg && lastAcc !== null) {
        acc = lastAcc;
      } else {
        const existing = groups.get(seg);
        if (existing === void 0) {
          acc = newGroupAccumulator();
          groups.set(seg, acc);
        } else {
          acc = existing;
        }
        lastSeg = seg;
        lastAcc = acc;
      }
      accumulateNode(n, acc);
    }
    const allSegs = [...groups.keys()].sort((a, b) => a - b);
    const segs = allSegs.filter((seg) => groups.get(seg).hasContent);
    const groupCount = segs.length;
    let turnAcc;
    if (allSegs.length === 1) {
      turnAcc = groups.get(allSegs[0]);
    } else {
      turnAcc = newGroupAccumulator();
      for (const seg of allSegs) {
        const g = groups.get(seg);
        turnAcc.toolCalls += g.toolCalls;
        turnAcc.modelCalls += g.modelCalls;
        turnAcc.retryCalls += g.retryCalls;
        turnAcc.input += g.input;
        turnAcc.output += g.output;
        turnAcc.cacheRead += g.cacheRead;
        turnAcc.cacheWrite += g.cacheWrite;
        turnAcc.reasoning += g.reasoning;
        turnAcc.liveDecodeMs += g.liveDecodeMs;
        turnAcc.liveOutputTokens += g.liveOutputTokens;
        turnAcc.liveTtftMs += g.liveTtftMs;
        turnAcc.liveTtftSteps += g.liveTtftSteps;
        if (g.lastModelInput !== void 0) turnAcc.lastModelInput = g.lastModelInput;
      }
    }
    const groupStart = (index) => {
      if (index === 0) return turnStartTime;
      const g = groups.get(segs[index]);
      return g?.firstStepStart ?? g?.firstTokenTime ?? g?.firstEventTime;
    };
    for (let index = 0; index < segs.length; index++) {
      const acc = groups.get(segs[index]);
      const coversTurn = groupCount <= 1;
      let groupDurationMs = durationMs;
      if (!coversTurn) {
        const start = groupStart(index);
        const end = index < groupCount - 1 ? groupStart(index + 1) ?? turnEndTime : turnEndTime;
        groupDurationMs = start !== void 0 && end !== void 0 ? Math.max(0, end - start) : void 0;
      }
      result.set(segs[index], finalizeGroupMetrics(acc, groupDurationMs, turnStartTime, turnEndTime, {
        usage: coversTurn ? turnTailUsage : void 0,
        tokensPerSecond: coversTurn ? turnTailTps : void 0,
        // 首 token 时延是回合首次模型调用的时延，归属持有首个分组的那个分组。
        timeToFirstToken: index === 0 ? turnTailTtft : void 0
      }));
    }
    if (allSegs.length === 1 && segs.length === 1) {
      result.set(TURN_SCOPE_SEG, result.get(segs[0]));
    } else {
      result.set(TURN_SCOPE_SEG, finalizeGroupMetrics(turnAcc, durationMs, turnStartTime, turnEndTime, {
        usage: turnTailUsage,
        tokensPerSecond: turnTailTps,
        timeToFirstToken: turnTailTtft
      }));
    }
    return result;
  }
  function computeTurnMetrics(turn, order, nodes, turnTimings, nodeKey) {
    if (turn === void 0 || !order || !nodes) return null;
    const segIndex = getTurnSegIndex(order, nodes);
    const groups = buildGroupsFromIndex(turn, segIndex, nodes, turnTimings);
    const targetSeg = nodeKey === void 0 ? 0 : segIndex.segOf.get(nodeKey) ?? 0;
    const hit = groups.get(targetSeg);
    if (hit !== void 0) return hit;
    const scope = groups.get(TURN_SCOPE_SEG);
    if (scope === void 0) return null;
    return { durationMs: scope.durationMs, turnStartTime: scope.turnStartTime, turnEndTime: scope.turnEndTime };
  }
  var metricsCache = /* @__PURE__ */ new Map();
  var METRICS_CACHE_MAX = 512;
  function cachedTurnMetrics(sessionId, turn, segOrdinal, order, nodes, turnTimings, nodeKey) {
    if (sessionId === void 0 || sessionId === null || sessionId === "" || turn === void 0) {
      return computeTurnMetrics(turn, order, nodes, turnTimings, nodeKey);
    }
    if (nodes === void 0 || typeof nodes.values !== "function") {
      if (order === void 0) return computeTurnMetrics(turn, order, nodes, turnTimings, nodeKey);
      return buildTurnGroupMetrics(turn, order, nodes, turnTimings).get(segOrdinal) ?? null;
    }
    const timing = turnTimings?.get(turn);
    const turnStart = timing?.startTime;
    const turnEnd = timing?.endTime;
    const valuesEpoch = nodes.values();
    const key = sessionId + ":" + turn;
    const hit = metricsCache.get(key);
    if (hit !== void 0 && hit.order === order && hit.valuesEpoch === valuesEpoch && hit.turnStart === turnStart && hit.turnEnd === turnEnd) {
      return hit.groups.get(segOrdinal) ?? null;
    }
    const groups = buildTurnGroupMetrics(turn, order, nodes, turnTimings);
    metricsCache.delete(key);
    metricsCache.set(key, { order, valuesEpoch, turnStart, turnEnd, groups });
    if (metricsCache.size > METRICS_CACHE_MAX) {
      metricsCache.delete(metricsCache.keys().next().value);
    }
    return groups.get(segOrdinal) ?? null;
  }
  function cachedSegOrdinal(nodeKey, order, nodes) {
    return computeSegOrdinal(nodeKey, order, nodes);
  }
  function turnNumber(node) {
    if (!node || !node.location) return void 0;
    const loc = node.location;
    if (loc.kind !== "turn" && loc.kind !== "step") return void 0;
    if (!loc.turn) return void 0;
    return loc.turn.turn;
  }
  var turnSegIndexCache = /* @__PURE__ */ new WeakMap();
  function buildTurnSegIndex(order, nodes) {
    const segOf = /* @__PURE__ */ new Map();
    const keysByTurn = /* @__PURE__ */ new Map();
    let seg = 0;
    let currentTurn;
    for (const key of order) {
      const n = nodes.get(key);
      if (n === void 0 || n === null) continue;
      const loc = n.location;
      if (loc !== void 0 && loc !== null && (loc.kind === "turn" || loc.kind === "step") && loc.turn) {
        const t = loc.turn.turn;
        if (currentTurn !== void 0 && t !== currentTurn) seg = 0;
        currentTurn = t;
      }
      if (n.kind === "steering") {
        segOf.set(key, seg);
        if (currentTurn !== void 0) {
          let bucket = keysByTurn.get(currentTurn);
          if (bucket === void 0) {
            bucket = [];
            keysByTurn.set(currentTurn, bucket);
          }
          bucket.push(key);
        }
        seg++;
      } else {
        segOf.set(key, seg);
        if (loc !== void 0 && loc !== null && (loc.kind === "turn" || loc.kind === "step") && loc.turn && currentTurn !== void 0) {
          let bucket = keysByTurn.get(currentTurn);
          if (bucket === void 0) {
            bucket = [];
            keysByTurn.set(currentTurn, bucket);
          }
          bucket.push(key);
        }
      }
    }
    return { segOf, keysByTurn };
  }
  function getTurnSegIndex(order, nodes) {
    if (typeof nodes.values !== "function") {
      return buildTurnSegIndex(order, nodes);
    }
    const valuesEpoch = nodes.values();
    const hit = turnSegIndexCache.get(order);
    if (hit !== void 0 && hit.valuesEpoch === valuesEpoch) return hit.index;
    const index = buildTurnSegIndex(order, nodes);
    turnSegIndexCache.set(order, { valuesEpoch, index });
    return index;
  }
  function computeSegOrdinal(nodeKey, order, nodes) {
    if (nodeKey === void 0 || !order || !nodes) return 0;
    const index = getTurnSegIndex(order, nodes);
    return index.segOf.get(nodeKey) ?? 0;
  }
  var slotsService = null;
  var builtinAssistantComponent = null;
  var builtinAssistantInject;
  var builtinAssistantLocale;
  var registeredLocale;
  var shadowDispose = null;
  var localeFixScheduled = false;
  var FACE_FIX_MAX_ATTEMPTS = 3;
  var faceFixAttempts = 0;
  var faceFixScheduled = false;
  function shadowInjectFace(...args) {
    let inject2 = builtinAssistantInject;
    if (inject2 === void 0 && slotsService !== null) {
      try {
        resolveBuiltinAssistant();
        inject2 = builtinAssistantInject;
      } catch {
      }
    }
    if (inject2 === void 0) return {};
    try {
      const face = inject2(...args);
      if (face === null || typeof face !== "object") return {};
      const forwarded = { ...face };
      const hooks = forwarded.hooks;
      if (hooks !== void 0) {
        if (hooks === null || typeof hooks !== "object") {
          delete forwarded.hooks;
        } else {
          const safeHooks = {};
          for (const [name2, source] of Object.entries(hooks)) {
            const isKey = source !== null && typeof source === "object" || typeof source === "function";
            if (isKey) safeHooks[name2] = source;
          }
          if (Object.keys(safeHooks).length > 0) forwarded.hooks = safeHooks;
          else delete forwarded.hooks;
        }
      }
      const keyedHooks = forwarded.keyedHooks;
      if (keyedHooks !== void 0) {
        if (keyedHooks === null || typeof keyedHooks !== "object") {
          delete forwarded.keyedHooks;
        } else {
          const safeKeyedHooks = {};
          for (const [name2, factory] of Object.entries(keyedHooks)) {
            if (typeof factory === "function") safeKeyedHooks[name2] = factory;
          }
          if (Object.keys(safeKeyedHooks).length > 0) forwarded.keyedHooks = safeKeyedHooks;
          else delete forwarded.keyedHooks;
        }
      }
      return forwarded;
    } catch {
      return {};
    }
  }
  function registerShadow() {
    if (!slotsService) return null;
    builtinAssistantComponent = resolveBuiltinAssistant();
    const locale = builtinAssistantLocale ?? "conversation";
    registeredLocale = locale;
    let priority = -1;
    try {
      const entries = slotsService.entries("conversation.chat.node");
      let lowest;
      for (const e of entries) {
        if (e && e.options && e.options.key === "assistant-step") {
          const p = e.options.priority ?? 0;
          if (lowest === void 0 || p < lowest) lowest = p;
        }
      }
      if (lowest !== void 0) priority = Math.min(-1, lowest - 1);
    } catch {
    }
    try {
      const disposeInject = slotsService.inject("conversation.chat.node", () => {
        return slotsService.register({
          name: "conversation.chat.node",
          key: "assistant-step",
          priority,
          // 与内置 entry 相同的 locale NS：rc.1 词典注册在 'chat' 下，
          // 旧版在 'conversation' 下；跟随后者可两版通吃。
          locale,
          // 方案 C：把内置 entry 的 inject face 整体转发给框架——hooks 隔间由框架
          // 物化成一级 prop（usePresentation 等，renderer:424-439 + standardHookPropName），
          // 非 hook 键（0.2.2 的 resolveFilePath / fileMentions 等）原样作为 props
          // 透传，委托渲染内置组件时才不会缺 prop。详见 shadowInjectFace() 的
          // 说明（含非法 source 必须挡掉的原因与 0.2.2 适配背景）。
          inject: shadowInjectFace
        }, TurnMetricsNodeView);
      });
      return typeof disposeInject === "function" ? disposeInject : null;
    } catch (error) {
      console.error("[dsh-auto-collapse] metrics injector register failed", error);
      return null;
    }
  }
  function ensureCorrectLocale() {
    if (localeFixScheduled) return;
    localeFixScheduled = true;
    try {
      if (builtinAssistantLocale !== void 0 && builtinAssistantLocale !== registeredLocale) {
        if (typeof shadowDispose === "function") {
          try {
            shadowDispose();
          } catch {
          }
          shadowDispose = null;
        }
        registerShadow();
      }
    } finally {
      localeFixScheduled = false;
    }
  }
  function ensureShadowFace() {
    if (faceFixScheduled) return;
    faceFixScheduled = true;
    try {
      if (faceFixAttempts >= FACE_FIX_MAX_ATTEMPTS) return;
      if (typeof builtinAssistantInject !== "function") return;
      faceFixAttempts++;
      if (typeof shadowDispose === "function") {
        try {
          shadowDispose();
        } catch {
        }
        shadowDispose = null;
      }
      registerShadow();
    } finally {
      faceFixScheduled = false;
    }
  }
  function entryLocaleOf(e) {
    if (e && typeof e.locale === "string" && e.locale !== "") return e.locale;
    if (e && e.options && typeof e.options.locale === "string" && e.options.locale !== "") return e.options.locale;
    return void 0;
  }
  function resolveBuiltinAssistant() {
    if (!slotsService) return null;
    try {
      const entries = slotsService.entries("conversation.chat.node");
      for (const e of entries) {
        if (e && e.options && e.options.key === "assistant-step" && (e.options.priority || 0) === 0) {
          const nl = entryLocaleOf(e);
          if (nl !== void 0) builtinAssistantLocale = nl;
          builtinAssistantInject = typeof e.inject === "function" ? e.inject : void 0;
          return e.component;
        }
      }
    } catch {
    }
    return null;
  }
  function builtinAssistant(props) {
    const React = __require("react");
    const component = builtinAssistantComponent ?? resolveBuiltinAssistant();
    if (component !== null) {
      builtinAssistantComponent = component;
      if (builtinAssistantLocale !== void 0 && builtinAssistantLocale !== registeredLocale && !localeFixScheduled) {
        setTimeout(() => ensureCorrectLocale(), 0);
      }
      if (typeof props.usePresentation !== "function" && typeof builtinAssistantInject === "function" && !faceFixScheduled) {
        setTimeout(() => ensureShadowFace(), 0);
      }
      return React.createElement(component, props);
    }
    return React.createElement("div", { style: { display: "contents" } }, props.children ?? null);
  }
  function TurnMetricsNodeView(props) {
    const React = __require("react");
    const { useMemo, useEffect, useRef } = React;
    const node = props.node;
    const useSession = props.useSession;
    const useChat = props.useChat;
    if (typeof useSession !== "function" && typeof useChat !== "function") return builtinAssistant(props);
    const legacyOrder = typeof useSession === "function" ? useSession((s) => s?.chat?.order) : void 0;
    const legacyNodes = typeof useSession === "function" ? useSession((s) => s?.chat?.nodes) : void 0;
    const legacyTimings = typeof useSession === "function" ? useSession((s) => s?.turnTimings) : void 0;
    const legacySessionId = typeof useSession === "function" ? useSession((s) => s?.sessionId) : void 0;
    const chatOrder = typeof useChat === "function" ? useChat((s) => s?.order) : void 0;
    const chatNodes = typeof useChat === "function" ? useChat((s) => s?.nodes) : void 0;
    const chatTimings = typeof useChat === "function" ? useChat((s) => s?.legacy?.turnTimings) : void 0;
    const order = chatOrder ?? legacyOrder;
    const nodes = chatNodes ?? legacyNodes;
    const turnTimings = chatTimings ?? legacyTimings;
    const sessionIdProp = props.sessionId;
    const sessionId = typeof sessionIdProp === "string" && sessionIdProp !== "" ? sessionIdProp : legacySessionId;
    const turn = turnNumber(node);
    const nodeKey = node?.key;
    const segOrdinal = useMemo(
      () => cachedSegOrdinal(nodeKey, order, nodes),
      [nodeKey, order, nodes]
    );
    const metrics = useMemo(
      () => cachedTurnMetrics(sessionId, turn, segOrdinal, order, nodes, turnTimings, nodeKey),
      [turn, order, nodes, turnTimings, nodeKey]
    );
    const turnScopeMetrics = useMemo(
      () => turn !== void 0 ? cachedTurnMetrics(sessionId, turn, TURN_SCOPE_SEG, order, nodes, turnTimings, nodeKey) : null,
      [turn, order, nodes, turnTimings, nodeKey]
    );
    const scopeSpec = props.turnProcess?.spec;
    const nodeStep = node?.data?.step;
    const isTurnScopeHost = scopeSpec !== void 0 && scopeSpec !== null && typeof nodeStep === "number" && scopeSpec.answerStep === nodeStep;
    const ref = useRef(null);
    useEffect(() => {
      if (turn === void 0 || sessionId === void 0 || sessionId === null || sessionId === "") return;
      if (metrics === null) return;
      publishTurnMetrics(sessionId, turn, segOrdinal, metrics);
      if (turnScopeMetrics !== null && turnScopeMetrics !== void 0) {
        publishTurnMetrics(sessionId, turn, TURN_SCOPE_SEG, turnScopeMetrics);
      }
      const el = ref.current;
      if (el && typeof el.setAttribute === "function") {
        el.setAttribute("data-dshcf-turn-metrics", JSON.stringify(metrics));
        if (isTurnScopeHost && turnScopeMetrics !== null && turnScopeMetrics !== void 0) {
          el.setAttribute("data-dshcf-turn-scope-metrics", JSON.stringify(turnScopeMetrics));
        }
      }
    }, [turn, segOrdinal, metrics, turnScopeMetrics, sessionId, isTurnScopeHost]);
    return React.createElement(
      "div",
      {
        ref,
        "data-dshcf-turn-metrics-host": String(turn ?? ""),
        "data-dshcf-session": String(sessionId ?? ""),
        "data-dshcf-turn": String(turn ?? ""),
        "data-dshcf-seg": String(segOrdinal ?? 0),
        style: { display: "contents" }
      },
      builtinAssistant(props)
    );
  }
  function installTurnMetricsInjector(ctx) {
    ctx.inject(["slots"], (scope) => {
      slotsService = scope.slots;
      shadowDispose = registerShadow();
    });
    return disposeTurnMetricsInjector;
  }
  function disposeTurnMetricsInjector() {
    if (typeof shadowDispose === "function") {
      try {
        shadowDispose();
      } catch (error) {
        console.error("[dsh-auto-collapse] metrics shadow dispose failed", error);
      }
      shadowDispose = null;
    }
    slotsService = null;
    builtinAssistantComponent = null;
    builtinAssistantInject = void 0;
    builtinAssistantLocale = void 0;
    registeredLocale = void 0;
    localeFixScheduled = false;
    faceFixAttempts = 0;
    faceFixScheduled = false;
  }

  // src/locales.ts
  var SUMMARY_FIELDS = ["duration", "toolCalls", "modelCalls", "retryCalls", "inputTokens", "contextDelta", "outputTokens", "reasoningTokens", "cacheReadTokens", "cacheWriteTokens", "cacheHitRate", "timeToFirstToken", "tokensPerSecond"];
  var DEFAULT_SUMMARY_FIELDS_STRING = "duration,modelCalls(\u6B21\u6A21\u578B),toolCalls(\u6B21\u5DE5\u5177),inputTokens(\u8F93\u5165),cacheReadTokens(\u547D\u4E2D),cacheHitRate(\u547D\u4E2D\u7387),outputTokens(\u8F93\u51FA),contextDelta(\u4E0A\u4E0B\u6587)";
  var AUTO_COLLAPSE_NS = "dsh-auto-collapse";

  // src/settings.ts
  function summaryFieldsProvider(scope) {
    return () => {
      if (scope === void 0) return DEFAULT_SUMMARY_FIELDS_STRING;
      const snapshot = scope.getSnapshot();
      const value = snapshot.value;
      return typeof value?.summaryFields === "string" && value.summaryFields.trim() !== "" ? value.summaryFields : DEFAULT_SUMMARY_FIELDS_STRING;
    };
  }
  var CARD_CSS = `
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
`;
  var STYLE_ID = "dshcf-settings-style";
  function injectCardStyle() {
    if (typeof document === "undefined" || document.getElementById(STYLE_ID) !== null) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CARD_CSS;
    document.head.appendChild(style);
  }
  function AutoCollapseCard(props) {
    const React = __require("react");
    const scope = props.scope;
    const [, forceRender] = React.useState(0);
    const [pending, setPending] = React.useState(null);
    const [saving, setSaving] = React.useState(false);
    const [failed, setFailed] = React.useState(false);
    React.useEffect(() => {
      if (scope === void 0) return void 0;
      return scope.subscribe(() => forceRender((n) => n + 1));
    }, [scope]);
    if (props.view === "summary") {
      return React.createElement("span", { className: "dshcf-settings-summary" }, "\u914D\u7F6E\u6458\u8981\u680F\u6307\u6807");
    }
    const snapshot = scope?.getSnapshot();
    if (scope === void 0 || snapshot === void 0 || snapshot.status === "unavailable") {
      return React.createElement("p", { className: "dshcf-settings-unavailable", role: "status" }, "\u5F53\u524D\u90E8\u7F72\u672A\u63D0\u4F9B\u8BE5\u63D2\u4EF6\u7684\u53EF\u5199\u914D\u7F6E\u3002");
    }
    if (snapshot.status !== "ready") return null;
    const value = snapshot.value;
    const base = snapshot.base;
    const user = snapshot.user;
    const currentFields = typeof value?.summaryFields === "string" && value.summaryFields.trim() !== "" ? value.summaryFields : DEFAULT_SUMMARY_FIELDS_STRING;
    const defaultFields = typeof base?.summaryFields === "string" && base.summaryFields.trim() !== "" ? base.summaryFields : DEFAULT_SUMMARY_FIELDS_STRING;
    const fieldsText = pending !== null ? pending.text : currentFields;
    const userHasFields = user !== void 0 && Object.prototype.hasOwnProperty.call(user, "summaryFields");
    const fieldsOverridden = pending !== null ? !pending.reset : userHasFields;
    const fieldsDirty = pending !== null && (pending.reset ? userHasFields : pending.text.trim() !== currentFields);
    const writable = snapshot.writable;
    const dirty = fieldsDirty;
    const blocked = !dirty || saving;
    const edit = (next) => {
      setPending({ text: next, reset: false });
      setFailed(false);
    };
    const reset = () => {
      setPending({ text: defaultFields, reset: true });
      setFailed(false);
    };
    const discard = () => {
      setPending(null);
      setFailed(false);
    };
    const save = async () => {
      if (!dirty || pending === null) return;
      setSaving(true);
      setFailed(false);
      try {
        const next = pending.text.trim();
        const accepted = pending.reset || next === "" ? await scope.unset("summaryFields") : await scope.set("summaryFields", next);
        if (accepted === false) {
          setFailed(true);
          return;
        }
        setPending(null);
      } catch {
        setFailed(true);
      } finally {
        setSaving(false);
      }
    };
    const body = React.createElement("div", { className: "dshcf-settings-body" }, [
      !writable ? React.createElement("p", { className: "dshcf-settings-readOnly", role: "status" }, "\u672C\u90E8\u7F72\u7684\u8BBE\u7F6E\u4E3A\u53EA\u8BFB\u3002") : null,
      React.createElement("div", { className: "dshcf-settings-field" }, [
        React.createElement("div", { className: "dshcf-settings-fieldHead" }, [
          React.createElement("label", { className: "dshcf-settings-fieldLabel", htmlFor: "dshcf-summary-fields" }, "\u6458\u8981\u680F\u6307\u6807"),
          fieldsOverridden ? React.createElement("span", { className: "dshcf-settings-badges" }, [
            React.createElement("span", { className: "dshcf-settings-badge" }, "\u5DF2\u8986\u76D6"),
            React.createElement("button", { type: "button", className: "dshcf-settings-reset", disabled: !writable || saving, onClick: reset }, "\u6062\u590D\u9ED8\u8BA4")
          ]) : null
        ]),
        React.createElement("input", {
          id: "dshcf-summary-fields",
          className: "dshcf-settings-input",
          type: "text",
          value: fieldsText,
          placeholder: DEFAULT_SUMMARY_FIELDS_STRING,
          disabled: !writable || saving,
          onChange: (event) => edit(event.target.value)
        }),
        React.createElement("p", { className: "dshcf-settings-hint" }, "\u9017\u53F7\u5206\u9694\u5B57\u6BB5\u540D\uFF1B\u5B57\u6BB5\u540D\u540E\u53EF\u7528 (\u81EA\u5B9A\u4E49\u540D) \u8986\u76D6\u663E\u793A\u540D\uFF0C\u5982 inputTokens(\u8F93\u5165\u4E0A\u4E0B\u6587)\uFF1B\u5199\u7A7A\u62EC\u53F7 () \u8868\u793A\u53EA\u663E\u793A\u503C\u3001\u4E0D\u663E\u793A\u4EFB\u4F55\u6587\u5B57\uFF0C\u5982 contextDelta()\u3002\u53EF\u7528\u5B57\u6BB5\uFF1Aduration\u3001toolCalls\u3001modelCalls\u3001retryCalls\u3001inputTokens\u3001contextDelta\u3001outputTokens\u3001reasoningTokens\u3001cacheReadTokens\u3001cacheWriteTokens\u3001cacheHitRate\u3001timeToFirstToken\u3001tokensPerSecond")
      ]),
      React.createElement("div", { className: "dshcf-settings-footer" }, [
        failed ? React.createElement("p", { className: "dshcf-settings-failed", role: "status" }, "\u672C\u90E8\u7F72\u6CA1\u6709\u63A5\u53D7\u8FD9\u4E9B\u503C\uFF0C\u5DF2\u4FDD\u7559\u4F9B\u4F60\u4FEE\u6539\u3002") : null,
        React.createElement("button", { type: "button", className: "dshcf-settings-discard", disabled: !dirty || saving, onClick: discard }, "\u653E\u5F03\u4FEE\u6539"),
        React.createElement("button", { type: "button", className: "dshcf-settings-save", disabled: blocked, onClick: save }, saving ? "\u4FDD\u5B58\u4E2D\u2026" : "\u4FDD\u5B58")
      ])
    ]);
    return body;
  }
  function setupSettingsCard(ctx, scope) {
    injectCardStyle();
    let dispose;
    try {
      dispose = ctx.slots.inject("plugins.bundle.config", () => ctx.slots.register({
        name: "plugins.bundle.config",
        key: AUTO_COLLAPSE_NS,
        inject: () => ({ scope })
      }, AutoCollapseCard));
    } catch (error) {
      console.error("[dsh-auto-collapse] settings card register failed (fold continues)", error);
    }
    return () => {
      try {
        if (typeof dispose === "function") dispose();
      } catch (error) {
        console.error("[dsh-auto-collapse] settings card cleanup failed (continuing)", error);
      }
    };
  }

  // src/fold.ts
  var STYLE_ID2 = "dshcf-style";
  var FLOW_CONTENT_SLOT = "conversation.chat.flow";
  var FLOW_SELECTOR = "[data-chat-flow]:not([data-step-process-content]):not([data-chat-group-key])";
  var GROUP_DRIVE_MAX_ATTEMPTS = 3;
  var CHIP_CSS = `
/* \u6302\u8FDB DSH \u539F\u751F turn-process disclosure \u884C\u7684\u6307\u6807\u6458\u8981\u3002 */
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
/* \u5B98\u65B9\u7EC4\u6807\u9898\u6309\u94AE\u672B\u5C3E\u7684\u5DE5\u5177\u8BA1\u6570\u3002 */
.dshcf-group-count {
  flex: 0 0 auto;
  color: var(--dsw-alias-label-tertiary);
  font-size: 14px;
  line-height: 24px;
  font-weight: 400;
  white-space: nowrap;
}
/* \u539F\u751F turn-process \u884C\u56FA\u5B9A\u9AD8\u5EA6 33px\uFF1A\u6307\u6807\u6298\u884C\u65F6\u653E\u5F00\u9AD8\u5EA6\u3002 */
[data-turn-process] {
  height: auto;
  min-height: 33px;
}
/* \u8FD0\u884C\u4E2D\u5B9E\u65F6\u6458\u8981\u884C\uFF08\u975E\u4EA4\u4E92\uFF0C\u5E26\u8FD0\u884C\u547C\u5438\u70B9\uFF09\u3002 */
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
`;
  function getLocale() {
    if (typeof document === "undefined" || !document.documentElement) return "zh";
    const lang = document.documentElement.lang || "zh-CN";
    return lang.startsWith("en") ? "en" : "zh";
  }
  function parseSummaryFields(fields) {
    const specs = [];
    const seen = /* @__PURE__ */ new Set();
    for (const raw of fields.split(",")) {
      const part = raw.trim();
      if (part === "") continue;
      const m = part.match(/^([A-Za-z0-9_]+)\s*\(([^()]*)\)$/);
      const key = m !== null ? m[1] : part;
      if (key === "" || seen.has(key)) continue;
      seen.add(key);
      const label = m !== null ? m[2].trim() : void 0;
      specs.push(m !== null ? { key, label } : { key });
    }
    return specs;
  }
  function stripFieldFromSummary(fields, drop) {
    return fields.split(",").map((part) => part.trim()).filter((part) => {
      if (part === "") return false;
      const m = part.match(/^([A-Za-z0-9_]+)\s*(?:\(([^()]*)\))?$/);
      const key = m !== null ? m[1] : part;
      return key !== drop;
    }).join(",");
  }
  function buildMetricsSummary(duration, metrics, fields, running = false) {
    const parts = [];
    const orderedFields = fields ? parseSummaryFields(fields) : [];
    const fieldList = orderedFields.length > 0 ? orderedFields : [...SUMMARY_FIELDS].map((key) => ({ key }));
    for (const field of fieldList) {
      const part = renderMetricPart(field, duration, metrics, running);
      if (part !== null) parts.push(part);
    }
    return parts.length > 0 ? parts.join("  \xB7  ") : getLocale() === "zh" ? running ? "\u6B63\u5728\u5DE5\u4F5C" : "\u5DF2\u5904\u7406" : running ? "Working" : "Processed";
  }
  function renderMetricPart(field, duration, metrics, running = false) {
    const key = field.key;
    const custom = field.label;
    const zh = getLocale() === "zh";
    const suffix = (value, z, e) => {
      if (custom === "") return value;
      return custom !== void 0 ? value + " " + custom : value + (zh ? z : e);
    };
    switch (key) {
      case "duration": {
        if (duration === void 0) return null;
        const d = formatDuration(duration);
        if (custom === "") return d;
        if (custom !== void 0) return d + " " + custom;
        return running ? zh ? "\u5DF2\u5DE5\u4F5C " + d : "Working " + d : d;
      }
      case "toolCalls":
        return metrics !== void 0 && metrics.toolCalls !== void 0 && metrics.toolCalls > 0 ? suffix(String(metrics.toolCalls), "\u6B21\u5DE5\u5177\u8C03\u7528", " tool calls") : null;
      case "modelCalls":
        return metrics !== void 0 && metrics.modelCalls !== void 0 && metrics.modelCalls > 0 ? suffix(String(metrics.modelCalls), "\u6B21\u6A21\u578B\u8C03\u7528", " model calls") : null;
      case "retryCalls":
        return metrics !== void 0 && metrics.retryCalls !== void 0 && metrics.retryCalls > 0 ? suffix(String(metrics.retryCalls), "\u6B21\u91CD\u8BD5", " retries") : null;
      case "inputTokens":
        return metrics !== void 0 && metrics.inputTokens !== void 0 && metrics.inputTokens > 0 ? suffix(formatTokensShort(metrics.inputTokens), "\u8F93\u5165", " in") : null;
      case "contextDelta": {
        if (metrics === void 0 || typeof metrics.contextDelta !== "number" || metrics.contextDelta === 0) return null;
        const v = metrics.contextDelta;
        const text = (v > 0 ? "+" : "-") + formatTokensShort(Math.abs(v));
        if (custom === "") return text;
        return text + " " + (custom !== void 0 ? custom : zh ? "\u65B0\u589E\u4E0A\u4E0B\u6587" : "new context");
      }
      case "outputTokens":
        return metrics !== void 0 && metrics.outputTokens !== void 0 && metrics.outputTokens > 0 ? suffix(formatTokensShort(metrics.outputTokens), "\u8F93\u51FA", " out") : null;
      case "reasoningTokens":
        return metrics !== void 0 && metrics.reasoningTokens !== void 0 && metrics.reasoningTokens > 0 ? suffix(formatTokensShort(metrics.reasoningTokens), "\u63A8\u7406", " rsn") : null;
      case "cacheReadTokens":
        return metrics !== void 0 && metrics.cacheReadTokens !== void 0 && metrics.cacheReadTokens > 0 ? suffix(formatTokensShort(metrics.cacheReadTokens), "\u7F13\u5B58\u547D\u4E2D", " cache hit") : null;
      case "cacheWriteTokens":
        return metrics !== void 0 && metrics.cacheWriteTokens !== void 0 && metrics.cacheWriteTokens > 0 ? suffix(formatTokensShort(metrics.cacheWriteTokens), "\u7F13\u5B58\u5199\u5165", " cache write") : null;
      case "cacheHitRate": {
        const pct = cacheHitRatePct(metrics);
        if (pct === null) return null;
        if (custom === "") return pct + "%";
        if (custom !== void 0) return pct + "% " + custom;
        return formatCacheHitRate(metrics);
      }
      case "timeToFirstToken": {
        if (metrics === void 0 || metrics.timeToFirstToken === void 0 || metrics.timeToFirstToken <= 0) return null;
        const v = ttftValue(metrics.timeToFirstToken);
        if (custom === "") return v;
        if (custom !== void 0) return v + " " + custom;
        return formatTimeToFirstToken(metrics.timeToFirstToken);
      }
      case "tokensPerSecond": {
        if (metrics === void 0 || metrics.tokensPerSecond === void 0 || metrics.tokensPerSecond <= 0) return null;
        const v = formatTokensPerSecond(metrics.tokensPerSecond);
        if (custom === "") return v;
        return custom !== void 0 ? v + " " + custom : v + " tok/s";
      }
      default:
        return null;
    }
  }
  function cacheHitRatePct(metrics) {
    if (metrics === void 0) return null;
    const input = metrics.inputTokens;
    if (typeof input !== "number" || input <= 0) return null;
    const cacheRead = typeof metrics.cacheReadTokens === "number" ? metrics.cacheReadTokens : 0;
    const cacheWrite = typeof metrics.cacheWriteTokens === "number" ? metrics.cacheWriteTokens : 0;
    if (cacheRead === 0 && cacheWrite === 0) return null;
    const pct = cacheRead / input * 100;
    return pct >= 99.95 ? "100" : pct < 10 ? pct.toFixed(1) : String(Math.round(pct));
  }
  function formatCacheHitRate(metrics) {
    const pct = cacheHitRatePct(metrics);
    return pct === null ? null : pct + "%" + (getLocale() === "zh" ? "\u7F13\u5B58\u547D\u4E2D\u7387" : " cache hit rate");
  }
  function ttftValue(ms) {
    const secs = ms >= 1e4 ? Math.round(ms / 1e3) : Math.round(ms / 100) / 10;
    return getLocale() === "zh" ? secs + "\u79D2" : secs + "s";
  }
  function formatTimeToFirstToken(ms) {
    return getLocale() === "zh" ? "\u9996token " + ttftValue(ms) : "ttft " + ttftValue(ms);
  }
  function formatTokensShort(count) {
    if (count >= 1e6) return (count / 1e6).toFixed(1) + "M";
    if (count >= 1e3) return (count / 1e3).toFixed(1) + "K";
    return String(count);
  }
  function formatTokensPerSecond(value) {
    return String(Math.round(value));
  }
  function formatDuration(ms) {
    const s = Math.round(ms / 1e3);
    if (s < 60) return `${s}\u79D2`;
    const h = Math.floor(s / 3600);
    const m = Math.floor(s % 3600 / 60);
    const r = s % 60;
    if (h > 0) return m > 0 ? `${h}\u5C0F\u65F6${m}\u5206` : `${h}\u5C0F\u65F6`;
    if (r === 0) return `${m}\u5206`;
    return `${m}\u5206${String(r).padStart(2, "0")}\u79D2`;
  }
  function flowContentOf(flow) {
    const children = flow.children;
    if (children === void 0 || children === null) return flow;
    for (let i = 0; i < children.length; i++) {
      const el = children[i];
      if (el instanceof HTMLElement && el.getAttribute("data-slot") === FLOW_CONTENT_SLOT) return el;
    }
    return flow;
  }
  function findFlowCandidates() {
    if (typeof document === "undefined" || typeof document.querySelectorAll !== "function") return [];
    const candidates = [];
    const seen = /* @__PURE__ */ new Set();
    for (const column of document.querySelectorAll(FLOW_SELECTOR)) {
      const root = flowContentOf(column);
      if (root === null || root === void 0 || seen.has(root)) continue;
      seen.add(root);
      candidates.push(root);
    }
    return candidates;
  }
  function nodeWithin(node, ancestor) {
    for (let current = node; current !== null; current = current.parentNode) {
      if (current === ancestor) return true;
    }
    return false;
  }
  function isOfficialGroup(el) {
    return el.hasAttribute("data-step-process");
  }
  function groupHeaderButton(group) {
    return group.querySelector("button[data-process-activity]");
  }
  function groupBody(group) {
    return group.querySelector("[data-step-process-body]");
  }
  function groupCollapsibleMode(group) {
    return !group.hasAttribute("data-group-expanded-mode");
  }
  function parseTurnAttr(el) {
    const raw = el.getAttribute("data-chat-turn");
    if (raw === null || raw === "") return null;
    const n = Number(raw);
    return Number.isSafeInteger(n) && n >= 0 ? n : null;
  }
  function nativeTurnRowOpen(button) {
    const dataOpen = button.getAttribute("data-open");
    if (dataOpen !== null) return dataOpen !== "false";
    return button.getAttribute("aria-expanded") === "true";
  }
  function groupToolCountLabel(count) {
    return getLocale() === "zh" ? String(count) + " \u6B21\u5DE5\u5177" : String(count) + " tool call" + (count === 1 ? "" : "s");
  }
  function callRowsIn(el) {
    const rows = [];
    for (const row of el.querySelectorAll("[data-chat-call-id]")) {
      if (row.closest("[data-subcalls]") !== null) continue;
      if (row.closest("[data-chat-call-id]") !== row) continue;
      rows.push(row);
    }
    return rows;
  }
  function toolRootIn(row) {
    return row.querySelector("[data-tool], [data-sample][data-variant]") ?? row;
  }
  function toolNameOf(root) {
    const tool = root.getAttribute("data-tool");
    if (tool !== null && tool !== "") return tool;
    const sample = root.getAttribute("data-sample");
    return sample !== null && sample !== "" ? sample : "";
  }
  function groupToolCallCount(group) {
    const content = group.querySelector("[data-step-process-content]");
    if (content === null) return 0;
    const ownNode = (el) => {
      if (typeof el.closest !== "function") return true;
      return el.closest("[data-chat-flow]") === content;
    };
    let count = 0;
    for (const row of callRowsIn(content)) {
      if (!ownNode(row)) continue;
      if (toolNameOf(toolRootIn(row)) === "run_code") {
        const subs = [...row.querySelectorAll("[data-subcalls] [data-tool], [data-subcalls] [data-sample][data-variant]")].filter((sub) => {
          const name2 = toolNameOf(sub);
          return name2 !== "" && name2 !== "run_code" && ownNode(sub);
        });
        count += Math.max(1, subs.length);
      } else {
        count += 1;
      }
    }
    return count;
  }
  function syncGroupToolCounts(flow) {
    for (const child of [...flow.children]) {
      if (!(child instanceof HTMLElement) || !isOfficialGroup(child)) continue;
      const button = groupHeaderButton(child);
      if (button === null) continue;
      const count = groupToolCallCount(child);
      let badge = button.querySelector(".dshcf-group-count");
      if (count <= 0) {
        if (badge !== null) badge.remove();
        continue;
      }
      if (badge === null) {
        badge = document.createElement("span");
        badge.className = "dshcf-group-count";
        button.appendChild(badge);
      } else if (button.lastElementChild !== badge) {
        button.insertBefore(badge, null);
      }
      const text = "\xB7 " + groupToolCountLabel(count);
      if (badge.textContent !== text) badge.textContent = text;
    }
  }
  function driveGroupOnce(group, button, expanded) {
    const readOpen = () => button.getAttribute("aria-expanded") === "true";
    if (readOpen() === expanded) return true;
    if (expanded) {
      const body = groupBody(group);
      if (body !== null && typeof body.dispatchEvent === "function" && typeof Event === "function") {
        try {
          body.dispatchEvent(new Event("beforematch"));
        } catch {
        }
        if (readOpen() === expanded) return true;
      }
    }
    if (typeof button.click !== "function") return readOpen() === expanded;
    const hadOwnFocus = Object.prototype.hasOwnProperty.call(button, "focus");
    const previousFocus = button.focus;
    try {
      Object.defineProperty(button, "focus", { value: () => {
      }, configurable: true, writable: true });
    } catch {
    }
    try {
      button.click();
    } finally {
      try {
        if (hadOwnFocus) Object.defineProperty(button, "focus", { value: previousFocus, configurable: true, writable: true });
        else delete button.focus;
      } catch {
      }
    }
    return readOpen() === expanded;
  }
  var METRIC_KEYS = [
    "toolCalls",
    "modelCalls",
    "retryCalls",
    "inputTokens",
    "outputTokens",
    "reasoningTokens",
    "cacheReadTokens",
    "cacheWriteTokens",
    "tokensPerSecond",
    "timeToFirstToken",
    "durationMs",
    "lastModelInputTokens",
    "turnStartTime",
    "turnEndTime"
  ];
  function parseMetricsAttr(raw) {
    if (raw === null || raw === "") return void 0;
    try {
      const injected = JSON.parse(raw);
      const metrics = {};
      let hasAny = false;
      for (const key of METRIC_KEYS) {
        const value = injected[key];
        if (typeof value === "number" && Number.isFinite(value) && value > 0) {
          metrics[key] = value;
          hasAny = true;
        }
      }
      return hasAny ? metrics : void 0;
    } catch {
      return void 0;
    }
  }
  function withContextDelta(metrics, sessionId, turn) {
    if (metrics.contextDelta !== void 0) return metrics;
    if (metrics.lastModelInputTokens === void 0 || metrics.lastModelInputTokens <= 0) return metrics;
    if (sessionId !== void 0) {
      const prev = readPreviousTurnLastInput(sessionId, turn, 0);
      if (prev !== void 0) {
        metrics.contextDelta = metrics.lastModelInputTokens - prev;
        return metrics;
      }
    }
    if (turn === 1) metrics.contextDelta = metrics.lastModelInputTokens;
    return metrics;
  }
  function summaryMetricsFromData(data) {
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
      turnEndTime: data.turnEndTime
    };
  }
  function isOwnedDescendant(el, flow) {
    let cur = el.parentElement;
    while (cur !== null && cur !== flow) {
      if (cur.hasAttribute("data-chat-flow") && !cur.hasAttribute("data-step-process-content") && !cur.hasAttribute("data-chat-group-key")) return false;
      cur = cur.parentElement;
    }
    return cur === flow;
  }
  function nativeTurnButtonsOf(flow) {
    const out = [];
    for (const child of [...flow.children]) {
      if (!(child instanceof HTMLElement)) continue;
      const kind = child.getAttribute("data-chat-flow-kind");
      if (kind === "turn-process") {
        const btn = child.tagName.toLowerCase() === "button" ? child : child.querySelector("button[data-turn-process]");
        if (btn !== null && btn.hasAttribute("data-turn-process")) out.push(btn);
        continue;
      }
      if (child.tagName.toLowerCase() === "button" && child.hasAttribute("data-turn-process")) out.push(child);
    }
    return out;
  }
  function firstSessionId(flow) {
    if (typeof flow.querySelectorAll !== "function") return void 0;
    for (const host of flow.querySelectorAll("[data-dshcf-session]")) {
      if (!isOwnedDescendant(host, flow)) continue;
      const value = host.getAttribute("data-dshcf-session");
      if (value !== null && value !== "") return value;
    }
    return void 0;
  }
  function readDomMetrics(flow, turn, sessionId) {
    if (typeof flow.querySelectorAll !== "function") return void 0;
    const hosts = [...flow.querySelectorAll("[data-dshcf-turn-metrics-host]")].filter((host) => isOwnedDescendant(host, flow));
    const turnStr = String(turn);
    let fallback;
    for (const host of hosts) {
      if (host.isConnected === false) continue;
      const hostTurn = host.getAttribute("data-dshcf-turn");
      if (hostTurn !== turnStr) continue;
      if (sessionId !== void 0) {
        const hostSession = host.getAttribute("data-dshcf-session");
        if (hostSession !== null && hostSession !== "" && hostSession !== sessionId) continue;
      }
      const scoped = parseMetricsAttr(host.getAttribute("data-dshcf-turn-scope-metrics"));
      if (scoped !== void 0) return withContextDelta(scoped, sessionId, turn);
      const raw = host.getAttribute("data-dshcf-turn-metrics");
      const parsed = parseMetricsAttr(raw);
      if (parsed !== void 0) {
        const segRaw = host.getAttribute("data-dshcf-seg");
        const seg = segRaw === null ? 0 : Number(segRaw);
        const segValue = Number.isFinite(seg) ? seg : 0;
        if (fallback === void 0 || segValue >= fallback.seg) fallback = { seg: segValue, metrics: parsed };
      }
    }
    return fallback !== void 0 ? withContextDelta(fallback.metrics, sessionId, turn) : void 0;
  }
  function nativeCountsOf(button) {
    const raw = button.getAttribute("data-turn-process-tool-calls");
    if (raw === null || raw === "") return void 0;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? { toolCalls: n } : void 0;
  }
  var FoldController = class {
    constructor(summaryFieldsProvider2) {
      this.flow = null;
      this.observer = null;
      this.raf = 0;
      this.disposed = false;
      this.userOwnedGroups = /* @__PURE__ */ new WeakSet();
      this.boundGestureGroups = /* @__PURE__ */ new WeakSet();
      this.boundNativeButtons = /* @__PURE__ */ new WeakSet();
      this.groupAttempts = /* @__PURE__ */ new WeakMap();
      this.groupInert = /* @__PURE__ */ new WeakSet();
      this.liveRow = null;
      this.liveTurn = null;
      this.liveStartedAt = 0;
      this.liveTick = null;
      this.summaryFieldsProvider = summaryFieldsProvider2 ?? (() => DEFAULT_SUMMARY_FIELDS_STRING);
    }
    bind(flow) {
      this.flow = flow;
    }
    start() {
      if (this.flow === null || this.disposed) return;
      if (typeof MutationObserver === "function") {
        try {
          this.observer = new MutationObserver(() => this.schedule());
          this.observer.observe(this.flow, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: [
              "data-open",
              "hidden",
              "aria-expanded",
              "data-state",
              "data-group-expanded-mode",
              "data-chat-flow-kind",
              "data-chat-running",
              "data-holding",
              "disabled",
              "data-chat-turn"
            ]
          });
        } catch (error) {
          console.error("[dsh-auto-collapse] observer attach failed", error);
        }
      }
      this.schedule();
    }
    refresh() {
      this.schedule();
    }
    stop() {
      this.disposed = true;
      if (this.raf !== 0) {
        cancelAnimationFrame(this.raf);
        this.raf = 0;
      }
      this.observer?.disconnect();
      this.observer = null;
      this.clearLiveRow();
      const flow = this.flow;
      if (flow !== null) {
        if (typeof flow.querySelectorAll === "function") {
          const owned = (selector) => [...flow.querySelectorAll(selector)].filter((el) => isOwnedDescendant(el, flow));
          for (const badge of owned(".dshcf-group-count")) badge.remove();
          for (const span of owned(".dshcf-native-metrics")) span.remove();
          for (const row of owned(".dshcf-processing")) row.remove();
        }
      }
      this.flow = null;
    }
    schedule() {
      if (this.disposed || this.raf !== 0) return;
      if (typeof requestAnimationFrame !== "function") {
        this.pass();
        return;
      }
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        this.pass();
      });
    }
    pass() {
      if (this.disposed) return;
      const flow = this.flow;
      if (flow === null || flow.isConnected === false) return;
      syncGroupToolCounts(flow);
      this.syncGroups(flow);
      this.syncNativeDisclosures(flow);
      this.syncLiveRow(flow);
    }
    syncGroups(flow) {
      const drivable = [];
      for (const child of [...flow.children]) {
        if (!(child instanceof HTMLElement)) continue;
        if (!isOfficialGroup(child)) continue;
        if (!this.boundGestureGroups.has(child)) {
          this.boundGestureGroups.add(child);
          child.addEventListener("click", (event) => {
            if (event?.isTrusted !== true) return;
            const target = event.target;
            if (target === null || typeof target.closest !== "function") return;
            const button = target.closest("button[data-process-activity]");
            if (button === null) return;
            if (typeof child.contains === "function" && !child.contains(button)) return;
            this.userOwnedGroups.add(child);
          });
        }
        const turn = parseTurnAttr(child);
        if (turn === null) continue;
        if (typeof child.closest === "function" && child.closest("[hidden]") !== null) continue;
        if (!groupCollapsibleMode(child)) continue;
        if (groupHeaderButton(child) === null) continue;
        if (this.isTurnPassive(flow, turn)) continue;
        drivable.push({ group: child, turn });
      }
      if (drivable.length === 0) return;
      let expandIndex = -1;
      for (let i = drivable.length - 1; i >= 0; i--) {
        if (!this.isTurnEnded(flow, drivable[i].turn)) {
          expandIndex = i;
          break;
        }
      }
      for (let i = 0; i < drivable.length; i++) {
        this.driveGroup(drivable[i].group, i === expandIndex);
      }
    }
    nativeTurnButton(flow, turn) {
      const turnStr = String(turn);
      for (const button of nativeTurnButtonsOf(flow)) {
        if (button.getAttribute("data-turn-process") === turnStr) return button;
      }
      return null;
    }
    isTurnEnded(flow, turn) {
      return this.nativeTurnButton(flow, turn) !== null;
    }
    isTurnPassive(flow, turn) {
      const button = this.nativeTurnButton(flow, turn);
      return button !== null && nativeTurnRowOpen(button) && button.hasAttribute("disabled");
    }
    driveGroup(group, expanded) {
      if (this.groupInert.has(group) || this.userOwnedGroups.has(group)) return;
      const button = groupHeaderButton(group);
      if (button === null) return;
      if (typeof group.closest === "function" && group.closest("[hidden]") !== null) return;
      if (!groupCollapsibleMode(group)) return;
      const current = button.getAttribute("aria-expanded") === "true";
      if (current === expanded) {
        this.groupAttempts.delete(group);
        return;
      }
      try {
        driveGroupOnce(group, button, expanded);
      } catch {
        this.groupInert.add(group);
        return;
      }
      const after = button.getAttribute("aria-expanded") === "true";
      if (after === expanded) return;
      const attempts = (this.groupAttempts.get(group) ?? 0) + 1;
      this.groupAttempts.set(group, attempts);
      if (attempts > GROUP_DRIVE_MAX_ATTEMPTS) this.groupInert.add(group);
    }
    bindNativeButton(button, flow) {
      if (this.boundNativeButtons.has(button)) return;
      this.boundNativeButtons.add(button);
      button.addEventListener("click", (event) => {
        if (event?.shiftKey !== true || event?.isTrusted !== true) return;
        event.stopPropagation?.();
        event.preventDefault?.();
        this.toggleAllNative(flow);
      });
    }
    /** 展开/收起全部原生回合行（跳过 disabled 不可折叠行）。 */
    toggleAllNative(flow = this.flow) {
      if (flow === null) return;
      const buttons = nativeTurnButtonsOf(flow).filter((button) => !button.hasAttribute("disabled"));
      if (buttons.length === 0) return;
      const allOpen = buttons.every(nativeTurnRowOpen);
      const target = !allOpen;
      for (const button of buttons) {
        if (nativeTurnRowOpen(button) === target) continue;
        if (typeof button.click === "function") button.click();
      }
      this.schedule();
    }
    syncNativeDisclosures(flow) {
      if (typeof flow.querySelectorAll !== "function") return;
      const sessionId = firstSessionId(flow);
      for (const button of nativeTurnButtonsOf(flow)) {
        this.bindNativeButton(button, flow);
        const rawTurn = button.getAttribute("data-turn-process");
        const turn = rawTurn === null ? NaN : Number(rawTurn);
        if (!Number.isSafeInteger(turn)) {
          button.querySelector(".dshcf-native-metrics")?.remove();
          continue;
        }
        const rawFields = this.summaryFieldsProvider();
        const fields = stripFieldFromSummary(rawFields, "duration");
        if (rawFields.trim() !== "" && fields.trim() === "") {
          button.querySelector(".dshcf-native-metrics")?.remove();
          continue;
        }
        let metrics;
        if (sessionId !== void 0) {
          const data = readTurnMetrics(sessionId, turn, TURN_SCOPE_SEG);
          if (data !== void 0) metrics = withContextDelta(summaryMetricsFromData(data), sessionId, turn);
        }
        if (metrics === void 0) metrics = readDomMetrics(flow, turn, sessionId);
        if (metrics === void 0) metrics = nativeCountsOf(button);
        const label = buildMetricsSummary(void 0, metrics, fields);
        const bare = getLocale() === "zh" ? "\u5DF2\u5904\u7406" : "Processed";
        if (label === bare) {
          button.querySelector(".dshcf-native-metrics")?.remove();
          continue;
        }
        let span = button.querySelector(".dshcf-native-metrics");
        if (span === null) {
          span = document.createElement("span");
          span.className = "dshcf-native-metrics";
          const labelSpan = button.querySelector("span");
          if (labelSpan !== null && labelSpan.nextSibling !== null) button.insertBefore(span, labelSpan.nextSibling);
          else button.appendChild(span);
        }
        if (span.textContent !== label) span.textContent = label;
      }
    }
    syncLiveRow(flow) {
      const running = [...flow.children].some((child) => child instanceof HTMLElement && child.hasAttribute("data-chat-running") && !child.hasAttribute("data-holding"));
      if (!running) {
        this.clearLiveRow();
        return;
      }
      const openTurn = this.findOpenTurn(flow);
      const anchor = openTurn === null ? null : this.firstProcessItemOfTurn(flow, openTurn);
      if (openTurn === null || anchor === null) {
        this.clearLiveRow();
        return;
      }
      if (this.liveTurn !== openTurn) {
        this.liveTurn = openTurn;
        this.liveStartedAt = Date.now();
      }
      let row = this.liveRow;
      if (row === null || !row.isConnected) {
        row = createProcessingRowElement();
        this.liveRow = row;
      }
      const sessionId = firstSessionId(flow);
      let metrics;
      if (sessionId !== void 0) {
        const data = readTurnMetrics(sessionId, openTurn, TURN_SCOPE_SEG);
        if (data !== void 0) metrics = withContextDelta(summaryMetricsFromData(data), sessionId, openTurn);
      }
      if (metrics === void 0) metrics = readDomMetrics(flow, openTurn, sessionId);
      const publishedStart = metrics?.turnStartTime;
      const start = typeof publishedStart === "number" && publishedStart > 0 ? publishedStart : this.liveStartedAt;
      const duration = Math.max(0, Date.now() - start);
      const text = row.querySelector(".dshcf-processing-text");
      const label = buildMetricsSummary(duration, metrics, this.summaryFieldsProvider(), true);
      if (text !== null && text.textContent !== label) text.textContent = label;
      if (row.parentElement !== flow || row.nextElementSibling !== anchor) anchor.before(row);
      this.armLiveTick();
    }
    findOpenTurn(flow) {
      let openTurn = null;
      for (const child of [...flow.children]) {
        const turn = parseTurnAttr(child);
        if (turn === null) continue;
        if (this.isTurnEnded(flow, turn)) continue;
        if (openTurn === null || turn > openTurn) openTurn = turn;
      }
      return openTurn;
    }
    firstProcessItemOfTurn(flow, turn) {
      const turnStr = String(turn);
      for (const child of [...flow.children]) {
        if (!(child instanceof HTMLElement)) continue;
        if (child.getAttribute("data-chat-turn") !== turnStr) continue;
        if (isOfficialGroup(child)) return child;
        const kind = child.getAttribute("data-chat-flow-kind");
        if (kind === "assistant-step" || kind === "assistant" || kind === "tool-call") return child;
      }
      return null;
    }
    clearLiveRow() {
      if (this.liveTick !== null) {
        clearTimeout(this.liveTick);
        this.liveTick = null;
      }
      if (this.liveRow !== null) {
        this.liveRow.remove();
        this.liveRow = null;
      }
      this.liveTurn = null;
    }
    armLiveTick() {
      if (this.liveRow === null) {
        if (this.liveTick !== null) {
          clearTimeout(this.liveTick);
          this.liveTick = null;
        }
        return;
      }
      if (this.liveTick !== null) return;
      this.liveTick = setTimeout(() => {
        this.liveTick = null;
        this.schedule();
      }, 1e3);
    }
  };
  function createProcessingRowElement() {
    const div = document.createElement("div");
    div.className = "dshcf-processing";
    div.setAttribute("role", "status");
    const dot = document.createElement("span");
    dot.className = "dshcf-live-dot";
    const text = document.createElement("span");
    text.className = "dshcf-processing-text";
    div.append(dot, text);
    return div;
  }
  var FoldManager = class {
    constructor(makeController) {
      this.flows = /* @__PURE__ */ new Map();
      this.observer = null;
      this.raf = 0;
      this.timer = 0;
      this.disposed = false;
      this.rebuildScheduled = false;
      this.offMetrics = null;
      this.onKeydown = (event) => {
        if ((event.ctrlKey || event.metaKey) && event.shiftKey && (event.key === "E" || event.key === "e")) {
          if (event.repeat === true) return;
          const target = event.target;
          if (target !== null && typeof target.tagName === "string") {
            const tag = target.tagName.toUpperCase();
            if (tag === "INPUT" || tag === "TEXTAREA" || target.isContentEditable === true) return;
          }
          event.preventDefault?.();
          for (const controller of this.flows.values()) controller.toggleAllNative();
        }
      };
      this.makeController = makeController;
    }
    start() {
      if (this.disposed) return;
      injectStyle();
      try {
        if (typeof MutationObserver === "function") {
          this.observer = new MutationObserver((records) => {
            if (this.shouldRescan(records)) this.scheduleRebuild();
          });
          this.observer.observe(document.body, { childList: true, subtree: true });
        }
        this.offMetrics = subscribeTurnMetrics(() => this.refresh());
        document.addEventListener("keydown", this.onKeydown);
        this.syncFlows();
      } catch (error) {
        console.error("[dsh-auto-collapse] fold manager start failed", error);
        throw error;
      }
    }
    refresh() {
      for (const controller of this.flows.values()) controller.refresh();
    }
    stop() {
      this.disposed = true;
      if (this.raf !== 0) cancelAnimationFrame(this.raf);
      if (this.timer !== 0) clearTimeout(this.timer);
      document.removeEventListener("keydown", this.onKeydown);
      this.observer?.disconnect();
      this.observer = null;
      try {
        this.offMetrics?.();
      } catch {
      }
      this.offMetrics = null;
      for (const controller of this.flows.values()) controller.stop();
      this.flows.clear();
      removeStyle();
    }
    shouldRescan(records) {
      if (this.flows.size === 0) return true;
      if (records.length === 0) return true;
      for (const record of records) {
        let inside = false;
        for (const flow of this.flows.keys()) {
          if (nodeWithin(record.target, flow)) {
            inside = true;
            break;
          }
        }
        if (!inside) return true;
      }
      return false;
    }
    scheduleRebuild() {
      if (this.disposed || this.rebuildScheduled) return;
      this.rebuildScheduled = true;
      if (this.raf !== 0) cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame(() => {
        this.raf = 0;
        this.rebuildScheduled = false;
        this.syncFlows();
      });
      if (this.timer !== 0) clearTimeout(this.timer);
      this.timer = setTimeout(() => {
        this.timer = 0;
        if (!this.rebuildScheduled) return;
        if (this.raf !== 0) {
          cancelAnimationFrame(this.raf);
          this.raf = 0;
        }
        this.rebuildScheduled = false;
        this.syncFlows();
      }, 60);
    }
    syncFlows() {
      if (this.disposed) return;
      const live = findFlowCandidates().filter((flow) => flow.isConnected !== false);
      const liveSet = new Set(live);
      for (const [flow, controller] of [...this.flows]) {
        if (liveSet.has(flow) && flow.isConnected !== false) continue;
        this.flows.delete(flow);
        try {
          controller.stop();
        } catch (error) {
          console.error("[dsh-auto-collapse] fold controller stop failed for a flow (others continue)", error);
        }
      }
      for (const flow of live) {
        if (this.flows.has(flow)) continue;
        const controller = this.makeController();
        controller.bind(flow);
        this.flows.set(flow, controller);
        try {
          controller.start();
        } catch (error) {
          console.error("[dsh-auto-collapse] fold controller start failed for a flow (others continue)", error);
          this.flows.delete(flow);
          try {
            controller.stop();
          } catch {
          }
        }
      }
    }
  };
  function injectStyle() {
    if (document.getElementById(STYLE_ID2) !== null) return;
    const style = document.createElement("style");
    style.id = STYLE_ID2;
    style.setAttribute("data-dshcf-state", "active");
    style.textContent = CHIP_CSS;
    document.head.appendChild(style);
  }
  function removeStyle() {
    document.getElementById(STYLE_ID2)?.remove();
  }

  // src/client.ts
  var name = "dsh-auto-collapse";
  var inject = ["slots", "configForms"];
  function optionalService(ctx, name2) {
    if (typeof ctx.get === "function") {
      try {
        return ctx.get(name2);
      } catch (error) {
        console.error(`[dsh-auto-collapse] ctx.get("${name2}") failed (continues)`, error);
        return void 0;
      }
    }
    try {
      return ctx[name2];
    } catch {
      return void 0;
    }
  }
  function isScopeLike(candidate) {
    if (candidate === null || typeof candidate !== "object") return false;
    const c = candidate;
    return typeof c.getSnapshot === "function" && typeof c.subscribe === "function" && typeof c.set === "function" && typeof c.unset === "function";
  }
  function createLateScope() {
    let inner;
    let offInner;
    let disposed = false;
    const listeners = /* @__PURE__ */ new Set();
    const notify = () => {
      for (const listener of [...listeners]) {
        try {
          listener();
        } catch (error) {
          console.error("[dsh-auto-collapse] settings listener failed (continuing)", error);
        }
      }
    };
    const scope = {
      getSnapshot: () => inner?.getSnapshot() ?? { status: "unavailable", value: void 0, base: void 0, user: void 0, writable: false },
      subscribe(listener) {
        if (disposed) return () => {
        };
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      set: (field, value) => disposed || inner === void 0 ? Promise.resolve() : inner.set(field, value),
      unset: (field) => disposed || inner === void 0 ? Promise.resolve() : inner.unset(field)
    };
    return {
      scope,
      resolve(next) {
        if (disposed || next === inner) return;
        offInner?.();
        offInner = void 0;
        inner = next;
        if (inner !== void 0) offInner = inner.subscribe(notify);
        notify();
      },
      dispose() {
        disposed = true;
        offInner?.();
        offInner = void 0;
        inner = void 0;
        listeners.clear();
      }
    };
  }
  function resolveScope(ctx, late) {
    let resolved = false;
    const adopt = (configForms) => {
      if (configForms === void 0 || configForms === null || typeof configForms.get !== "function") return;
      try {
        const candidate = configForms.get(AUTO_COLLAPSE_NS);
        if (isScopeLike(candidate)) {
          late.resolve(candidate);
          resolved = true;
        }
      } catch (error) {
        console.error("[dsh-auto-collapse] configForms.get failed (defaults continue)", error);
      }
    };
    adopt(ctx.configForms ?? optionalService(ctx, "configForms"));
    if (resolved || typeof ctx.inject !== "function") return;
    try {
      ctx.inject(["configForms"], (child) => {
        adopt(child?.configForms);
        return () => {
        };
      });
    } catch (error) {
      console.error("[dsh-auto-collapse] configForms inject failed (defaults continue)", error);
    }
  }
  function apply(ctx) {
    ctx.effect(() => {
      try {
        return activate(ctx);
      } catch (error) {
        console.error("[dsh-auto-collapse] activation failed (isolated; DSH boot continues)", error);
        return () => {
        };
      }
    }, "dsh-auto-collapse: metrics + group helpers + settings card");
  }
  function activate(ctx) {
    const slots = ctx.slots ?? optionalService(ctx, "slots");
    let offMetrics = () => {
    };
    if (slots !== void 0) {
      try {
        offMetrics = installTurnMetricsInjector(ctx);
      } catch (error) {
        console.error("[dsh-auto-collapse] metrics injector install failed (fold continues)", error);
      }
    }
    const late = createLateScope();
    resolveScope(ctx, late);
    const manager = new FoldManager(() => new FoldController(summaryFieldsProvider(late.scope)));
    let offFold = () => {
    };
    try {
      manager.start();
      offFold = () => manager.stop();
    } catch (error) {
      console.error("[dsh-auto-collapse] fold manager start failed (metrics/settings continue)", error);
      try {
        manager.stop();
      } catch {
      }
    }
    const offScope = late.scope.subscribe(() => manager.refresh());
    const offSettings = slots === void 0 ? void 0 : setupSettingsCard({ slots }, late.scope);
    let offUnhandled = () => {
    };
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      const onUnhandledRejection = (event) => {
        console.warn("[dsh-auto-collapse] unhandledrejection (recorded only)", event?.reason);
      };
      window.addEventListener("unhandledrejection", onUnhandledRejection);
      offUnhandled = () => window.removeEventListener("unhandledrejection", onUnhandledRejection);
    }
    const cleanupSteps = [
      { name: "settings card", run: () => offSettings?.() },
      { name: "settings scope", run: offScope },
      { name: "late settings scope", run: () => late.dispose() },
      { name: "metrics injector", run: offMetrics },
      { name: "fold controller", run: offFold },
      { name: "unhandledrejection guard", run: offUnhandled }
    ];
    return () => {
      for (const step of cleanupSteps) {
        try {
          step.run();
        } catch (error) {
          console.error(`[dsh-auto-collapse] cleanup "${step.name}" failed (continuing)`, error);
        }
      }
    };
  }
  return __toCommonJS(client_exports);
})();
return __dshcfBundle;}});
