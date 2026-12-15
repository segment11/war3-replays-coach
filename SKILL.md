---
name: war3-replay-review
description: Use when reviewing a Warcraft III (.w3g) replay after a match — build-order timing, tech path, opponent route, item pacing, gate/benchmark checks — or when comparing several replays or summarizing recurring mistakes across games.
---

# War3 Replay Review

## Overview

Post-game analysis of Warcraft III 1v1 replays. **Scripts extract, you judge.** The CLI
parses `.w3g` files into deterministic facts (order timeline, gate verdicts, key timings,
opponent state at scouting windows, item timeline); you write the review from those facts
plus `reference/knowledge.md`. Never invent data the replay does not contain.

Not for live-match coaching: input is always a finished replay.

## Prerequisites

Node ≥ 22.5 (`node:sqlite`). In the skill directory run `npm install` once (skip if `node_modules` already
exists). No API key needed for `dump` / `stats` / `items` / `db`; the `review` / `ask`
fallback commands call an LLM and need one.

## Quick Reference

| Command | Output | Use for |
|---|---|---|
| `npm run coach -- dump <replay.w3g> --me <name> [--json]` | gates, key timings, scouting-window truth (route verdict included), item timeline, full order timeline, this replay's Q&A state, history profile; `--json` adds raw events with positions | the single source for one review; **read-only** |
| `npm run coach -- dump <replay.w3g> --players` | player list | when you don't know which player is "me" |
| `npm run coach -- stats [--race N] [--last 20]` | gate violation rates, matchup win rates, timing medians, unanswered questions | cross-replay patterns |
| `npm run coach -- items <replays...> [--race N]` | item pacing reference by result × phase | item benchmarks |
| `npm run coach -- batch <replays...> [--race N]` | one report per replay into `analysis/`; **writes** DB | bulk runs without an agent |
| `npm run coach -- ask <replay.w3g> --me <name>` | built-in LLM Q&A on one replay; **writes** DB | fallback when you should not answer yourself |
| `npm run coach -- db [--reset]` | row counts / wipe | housekeeping |
| `npm run coach -- review <replay.w3g>` | full report from a built-in LLM call; **writes** to the DB and answers file | only when the user explicitly asks for a one-shot report and no agent should write it |

Always pass `--me <name substring>` — without it the CLI prompts and will hang in a
non-interactive session. `--players` lists the players first. `--hide-opponent` drops all
opponent data (fog view). `dump` / `stats` / `items` / `db` are read-only except `db --reset`;
`review` / `batch` / `ask` write to `data/coach.db` and `analysis/*.review-answers.json`.

## Workflow

1. Read `reference/knowledge.md` — gate meanings, race-specific rules, benchmark tables,
   data limits, 口径备注. Sections tagged `[review]` are for humans/auditors; `[prompt]`
   sections are the rules you must follow.
2. Run `dump --me <name>` for the replay. If you don't know which player is "me", run
   `--players` first (never let the CLI prompt).
3. Check whether this replay appears in the reference's 证据表（9 局）. If it does, say so in
   本局结论: quoting sample numbers about this game is circular — that applies to the evidence
   table, the history profile, the item reference and any rule that cites this game.
4. Write the report with these sections:
   - **本局结论** — 1-2 sentences, mark uncertain causality as 推测
   - **门槛自检** — copy the 3-column table from `dump` verbatim (gate / result / evidence);
     you may add an 证据强度 column from the reference's gate list, written as 强 / 中 / 弱
     (not ✅/⚠️, which would clash with the result column); then explain the 1-2 worst violations.
     If a row's evidence contradicts the timeline, copy it anyway and add one line noting the
     discrepancy — never re-grade it.
   - **最该改的 3 条** — `触发时间 → 当时应该做什么`, past tense
   - **侦察窗口与对手路线** — per window: opponent's real state → route → what you should have done
   - **物品节奏** — compare with the benchmark numbers in the reference
   - **可复用知识** — 2-4 rules of the form 「如果看到 X，就做 Y，最晚 Z」
   - APM and control-group stats are observation items: leave them out unless the user asks
     about mechanics.
5. Optionally ask up to 5 clarifying questions (intent / what you saw / how it felt), each
   with a default assumption, and say the review stands without answers. Never re-ask a
   question already listed in the dump's 复盘追问状态 (that state is per replay; the
   cross-replay counts in the history profile are informational only).
6. Deliver the report in your reply. Write it to `analysis/<slug>.md` only if the user asks;
   never overwrite an existing report without asking.
7. For cross-replay questions, run `stats` and cite the profile numbers.

## Hard Rules

- The gate table and the opponent-route verdicts are computed by code. Copy them; never
  re-grade a gate or re-judge a route yourself.
- 「不适用」 means the gate's precondition failed (no tier 2, game too short, no expansion…),
  not that the player did well.
- Every claim cites a timestamp or an order count from the dump.
- The replay has no gold, lumber, supply, army size, deaths, positions, or fight results.
  Do not state them, estimate them, or imply them; write 「录像里没有」 instead.
- Anything about fights or economy must be labelled 推测 and tied to an order timestamp.
- Item orders cannot distinguish buying from using; say 订单, not 购买.
- Gate list applies to Night Elf only; other races get 不适用.
- Write in past tense about the finished game; no "现在立刻做 X".
- Do not reuse an existing report for the same replay in `analysis/` — write it fresh, unless
  the user asks to compare against the old one.
- Order counts are 下单数, not completed units.

## Common Mistakes

| Mistake | Fix |
|---|---|
| Re-grading gates after seeing the result | Copy the table; explain, don't re-judge |
| "经济崩了 / 被压制" | Not in the data — use 推测 + the order that suggests it |
| Inventing item timings | Only quote numbers present in the dump or reference |
| Treating a 生命之树 order as tier-1 base | Multiple 生命之树 orders = expansions; tier 2 is 纪元之树 |
| Saying "开了三处矿" from the timeline | Expansion count is position-based; trust the dump's 分矿 number and explain the gap |
| Quoting sample numbers about a replay that is itself in the sample | Flag the circularity |
| Hanging on a prompt | Always pass `--me`; use `--players` to discover names |
| Advising the player's race to build another race's units | Stay inside the roster in the dump |

## Files

- `reference/README.md` — index of all knowledge docs; the knowledge baseline is patch **1.27** (1.24-1.28 share one balance environment), later patches are deviations
- `reference/knowledge.md` — gates, benchmarks, race notes, evidence tables, open questions
- `reference/gamedata.md` — per-version unit stats, upgrade costs and tech requirements (generated from the official game data)
- `reference/tactics.md` — Night Elf tactics per matchup: idea, build order, versions/maps, counters, what to check in a review
- `PROMPTS.md` — user-facing prompt templates for the `ask` mode and for auditing
- `src/` — CLI implementation (`dump`, `gates`, `metrics`, `items`, `scout`, `db`)
- `analysis/` — generated reports and `<slug>.review-answers.json` (asked questions + player answers)
- `data/coach.db` — SQLite: replays, sessions, questions, gate results, turns
