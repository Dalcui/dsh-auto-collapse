# Features (DSH 0.4+ slim edition)

- **Native turn-row metrics injection**: `.dshcf-native-metrics` appended inside
  `button[data-turn-process]`; data from shadow renderer module Map → DOM
  `data-dshcf-turn-scope-metrics` fallback → native `data-turn-process-tool-calls`.
  `duration` is stripped because the native row already shows duration.
- **Live running summary row**: `.dshcf-processing` anchored before the first process item of
  the open turn while `[data-chat-running]:not([data-holding])` exists; refreshed every second.
- **Group tool-count badge**: `.dshcf-group-count` appended to
  `button[data-process-activity]`; `run_code` counts sub-calls; nested flows/commands excluded.
- **Default-expand last official group while running**: for visible, collapsible, turn-owned,
  non-passive groups, expand the last group of a still-running turn (no native turn-process
  button) and collapse the rest; once the turn ends, all groups collapse to match native
  defaults; real user clicks take ownership; expand via `beforematch` channel; inert after 3
  failed drive attempts.
- **Shortcuts**: `Ctrl/Cmd+Shift+E` and native-row `Shift+click` toggle all foldable native rows.
- **Settings card**: `plugins.bundle.config` key `dsh-auto-collapse` with only
  `summaryFields` (custom labels, reset, read-only/unavailable/error states).

Removed: status-text replacement, self-built folding/chips/merged thinking,
`keepLastRows`, `keepLastBodySteps`, `codeDescription`, legacy DSH support, roster
watchdog/reload and remote-config fallback.
