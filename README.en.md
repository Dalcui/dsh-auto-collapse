# dsh-auto-collapse (DSH 0.4+ slim edition)

DeepSeek Harness Web client plugin. **Starting at 0.4.0 it targets DSH 0.4+ only**:
turn-process folding and tool grouping are now native in 0.4, so this plugin keeps only
the meaningful additions on top of them:

- **Native turn-row metrics injection**: append configurable metrics (model/tool calls,
  input/output/reasoning tokens, cache hit rate, context delta, tok/s, TTFT, ...) to
  `button[data-turn-process]`.
- **Live running summary row**: a `Working Xs · metrics…` line at the top of the running turn.
- **Group tool-count badge**: append `· N tool calls` to official process group headers
  (`run_code` counts sub-calls).
- **Default-expand last group while running**: expand the last collapsible official tool group
  and collapse the rest while a turn is running; once the turn ends, all groups collapse to
  match native defaults; user gestures are respected and passive / hidden / non-collapsible
  groups are skipped.
- **Shortcuts**: `Ctrl/Cmd+Shift+E` and `Shift+click` on a native turn row toggle all native rows.
- **Settings card**: Settings → Plugins → Installed → dsh-auto-collapse → Settings, with a
  single `摘要栏指标` (`summaryFields`) field via `plugins.bundle.config`.

Removed since 0.3.x: status text replacement, self-built first/second-level folding and chips,
merged thinking, `keepLastBodySteps`, `keepLastRows`, `codeDescription`, legacy DSH support,
roster reload watchdog and remote config fallback.

## Install

```bash
dsh plugin --profile web add "github:Dalcui/dsh-auto-collapse#main"
```

See [docs/features.en.md](docs/features.en.md), [docs/changelog.md](docs/changelog.md),
[docs/host-contract.md](docs/host-contract.md), [docs/architecture.md](docs/architecture.md).
