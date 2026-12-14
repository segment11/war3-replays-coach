/**
 * 给语料里出现、但 `src/ids.ts` 没有中文名的 id 补上官方 zhCN 译名。
 *
 * 用法:
 *   node --import tsx scripts/sync-names.mts [scan.json ...] [--version 1.32.8] [--apply]
 *
 * 默认只打印建议；`--apply` 会把条目写进 `src/ids.ts` 的 ZH 表（放在「自动补全」注释段）。
 * 英雄技能沿用现有约定「英雄: 技能」；多级科技取第一级并把「专家级训练 / 大师级训练」归一成「训练」。
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { abilityToHero, hasZhName, heroName } from "../src/ids.js";
import { loadReplay } from "../src/replay.js";

const argv = process.argv.slice(2);
const apply = argv.includes("--apply");
const versionFlag = argv.indexOf("--version");
const version = versionFlag >= 0 ? argv[versionFlag + 1]! : "1.32.8";
const scanPaths = argv.filter((arg, i) => !arg.startsWith("--") && !(versionFlag >= 0 && i === versionFlag + 1));

interface ScanRow {
  file: string;
  ok: boolean;
}
interface Official {
  units: Record<string, { name?: string }>;
  abilities: Record<string, { name?: string }>;
  upgrades: Record<string, { name?: string }>;
  items: Record<string, { name?: string }>;
}

const SYNTHETIC = new Set(["item_give", "item_ground", "revive_cancel", "chat", "leave"]);

function loadOfficial(v: string): Official | null {
  for (const candidate of [v, "1.32.8", "1.24.4"]) {
    const path = `corpus/war3-data/${candidate}/war3-data.json`;
    if (existsSync(path)) return JSON.parse(readFileSync(path, "utf8")) as Official;
  }
  return null;
}

function officialName(official: Official, id: string): { name: string; kind: string } | null {
  for (const kind of ["units", "abilities", "upgrades", "items"] as const) {
    const entry = official[kind][id];
    if (entry?.name) return { name: entry.name, kind };
  }
  return null;
}

function normalize(name: string): string {
  const first = name.includes(",") ? name.split(",")[0]!.trim() : name.trim();
  return first.replace(/(专家级|大师级)训练$/, "训练");
}

const official = loadOfficial(version);
if (!official) {
  console.error("找不到 corpus/war3-data/*/war3-data.json，先跑 scripts/fetch-war3-data.py + war3-data-to-json.py");
  process.exit(1);
}

const ids = new Map<string, number>();
for (const scanPath of scanPaths.length ? scanPaths : ["corpus/scan.json"]) {
  if (!existsSync(scanPath)) continue;
  const rows = JSON.parse(readFileSync(scanPath, "utf8")) as ScanRow[];
  for (const row of rows) {
    if (!row.ok) continue;
    let replay;
    try {
      replay = await loadReplay(row.file);
    } catch {
      continue;
    }
    for (const event of replay.events) {
      if (!event.id || SYNTHETIC.has(event.id) || SYNTHETIC.has(event.kind)) continue;
      ids.set(event.id, (ids.get(event.id) ?? 0) + 1);
    }
  }
}

const proposals: { id: string; value: string; kind: string; count: number }[] = [];
const skipped: string[] = [];
for (const [id, count] of [...ids].sort((a, b) => b[1] - a[1])) {
  if (hasZhName(id)) continue;
  const found = officialName(official, id);
  if (!found) {
    skipped.push(`${id}（官方数据里没有）×${count}`);
    continue;
  }
  if (/^[\x00-\x7F]+$/.test(found.name)) {
    skipped.push(`${id}（官方无中文译名: ${found.name}）×${count}`);
    continue;
  }
  const base = normalize(found.name);
  const hero = abilityToHero[id];
  const value = hero ? `${heroName(hero)}: ${base}` : base;
  proposals.push({ id, value, kind: found.kind, count });
}

console.log(`语料里 ${ids.size} 个 id，缺中文名且能补 ${proposals.length} 个，跳过 ${skipped.length} 个`);
const byKind = new Map<string, typeof proposals>();
for (const p of proposals) byKind.set(p.kind, [...(byKind.get(p.kind) ?? []), p]);
for (const [kind, list] of byKind) {
  console.log(`\n=== ${kind}（${list.length}）===`);
  for (const p of list) console.log(`  ${p.id.padEnd(6)} ${p.value}  ×${p.count}`);
}
if (skipped.length) {
  console.log("\n=== 跳过 ===");
  for (const line of skipped) console.log(`  ${line}`);
}

if (apply && proposals.length) {
  const path = "src/ids.ts";
  let text = readFileSync(path, "utf8");
  const marker = "  // ---- 自动补全（scripts/sync-names.mts，官方 zhCN 译名）----";
  const entries = proposals.map((p) => `  ${p.id}: ${JSON.stringify(p.value)},`).join("\n");
  if (text.includes(marker)) {
    const start = text.indexOf(marker);
    const end = text.indexOf("\n};", start);
    const existing = text.slice(start, end);
    const kept = existing
      .split("\n")
      .filter((line) => line.startsWith("  ") && line.includes(":") && !proposals.some((p) => line.trim().startsWith(`${p.id}:`)));
    text = text.slice(0, start) + [marker, ...kept, entries].join("\n") + text.slice(end);
  } else {
    const end = text.indexOf("\n};", text.indexOf("const ZH: Mapping = {"));
    text = text.slice(0, end) + `\n${marker}\n${entries}` + text.slice(end);
  }
  writeFileSync(path, text, "utf8");
  console.log(`\n已写入 ${path}（${proposals.length} 条）`);
}
