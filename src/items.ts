import type { GameEvent, PlayerInfo, Replay } from "./types.js";

export type ItemCategory = "消耗品" | "装备" | "宝物" | "书" | "其他";

const CONSUMABLES = new Set([
  "治疗药膏",
  "加速卷轴",
  "清晰药水",
  "治疗卷轴",
  "显形尘土",
  "治疗药水",
  "强效治疗药水",
  "法力药水",
  "强效法力药水",
  "隐身药水",
  "强效隐身药水",
  "速度药水",
  "恢复药水",
  "无敌药水",
  "小无敌药水",
  "神圣药水",
  "法力卷轴",
  "保护卷轴",
  "恢复卷轴",
  "回城卷轴",
  "地雷",
  "驱散符文",
  "守望者符文",
]);

const EQUIPMENT = new Set([
  "速度之靴",
  "剧毒之球",
  "火焰之球",
  "冰霜之球",
  "闪电之球",
  "黑暗之球",
  "腐蚀之球",
  "再生戒指",
  "魔法面具",
  "真视宝石",
  "水晶球",
  "暗影斗篷",
  "召回护符",
  "重生护符",
  "逃脱匕首",
  "灵魂宝石",
  "战鼓",
  "否定权杖",
  "幻象权杖",
  "沉默权杖",
  "云之号角",
  "夜视镜",
  "守护戒指+2",
  "守护戒指+3",
  "守护戒指+4",
  "攻击之爪+3",
  "敏捷便鞋+3",
  "智力斗篷+3",
  "食人魔力量手套+3",
  "巨力腰带+6",
  "奎尔萨拉斯之靴+6",
  "法师长袍+6",
  "国王之冠+5",
  "生命宝石",
  "月晶石",
]);

const BOOKS = new Set(["力量之书", "敏捷之书", "智力之书", "经验之书", "能量之书"]);

/** 中立/掉落类物品在 w3gjs 里只有英文名，按关键词归类 */
const TREASURE_PATTERN = /Staff|Stone|Circlet|Rod|Skull|Moonstone|Tome|Mask|Cloak|Gem|Orb|Wand|Horn|Drums|Scope/i;
const CONSUMABLE_PATTERN = /Potion|Scroll|Salve|Dust|Elixir/i;

export function categorize(name: string): ItemCategory {
  if (CONSUMABLES.has(name)) return "消耗品";
  if (EQUIPMENT.has(name)) return "装备";
  if (BOOKS.has(name)) return "书";
  if (CONSUMABLE_PATTERN.test(name)) return "消耗品";
  if (TREASURE_PATTERN.test(name)) return "宝物";
  return "其他";
}

export interface ItemEvent {
  ms: number;
  name: string;
  category: ItemCategory;
}

export function itemEvents(replay: Replay, player: PlayerInfo): ItemEvent[] {
  return replay.events
    .filter((e) => e.playerId === player.id && e.kind === "item")
    .map((e) => ({ ms: e.ms, name: e.name, category: categorize(e.name) }));
}

export function handoverEvents(replay: Replay, player: PlayerInfo): GameEvent[] {
  return replay.events.filter(
    (e) => e.playerId === player.id && (e.kind === "item_give" || e.kind === "item_ground"),
  );
}

export interface PhaseDef {
  id: string;
  label: string;
  fromMs: number;
  toMs: number;
}

export const ITEM_PHASES: PhaseDef[] = [
  { id: "opening", label: "开局 <03:00", fromMs: 0, toMs: 180_000 },
  { id: "tier2", label: "二本期 03:00-06:00", fromMs: 180_000, toMs: 360_000 },
  { id: "mid", label: "中期 06:00-10:00", fromMs: 360_000, toMs: 600_000 },
  { id: "late", label: "后期 >10:00", fromMs: 600_000, toMs: Number.MAX_SAFE_INTEGER },
];

export interface ItemAggregate {
  games: number;
  /** 物品名 -> { 出现局数, 订单数, 首次时间中位数 } */
  items: Map<string, { games: number; orders: number; firstMs: number[] }>;
  handovers: number;
  groundItems: number;
}

const medianOf = (values: number[]): number | undefined => {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? Math.round((sorted[mid - 1] + sorted[mid]) / 2) : sorted[mid];
};

export const fmt = (ms: number | undefined): string => {
  if (ms === undefined) return "—";
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

export function aggregateItems(
  entries: { replay: Replay; me: PlayerInfo }[],
  phase?: PhaseDef,
): ItemAggregate {
  const items = new Map<string, { games: number; orders: number; firstMs: number[] }>();
  let handovers = 0;
  let groundItems = 0;
  for (const { replay, me } of entries) {
    const events = itemEvents(replay, me).filter(
      (e) => !phase || (e.ms >= phase.fromMs && e.ms < phase.toMs),
    );
    const firstByName = new Map<string, number>();
    for (const event of events) {
      const entry = items.get(event.name) ?? { games: 0, orders: 0, firstMs: [] };
      entry.orders += 1;
      items.set(event.name, entry);
      if (!firstByName.has(event.name)) firstByName.set(event.name, event.ms);
    }
    for (const [name, ms] of firstByName) {
      const entry = items.get(name)!;
      entry.games += 1;
      entry.firstMs.push(ms);
    }
    for (const event of handoverEvents(replay, me)) {
      if (phase && (event.ms < phase.fromMs || event.ms >= phase.toMs)) continue;
      if (event.kind === "item_give") handovers += 1;
      else groundItems += 1;
    }
  }
  return { games: entries.length, items, handovers, groundItems };
}

const topItems = (aggregate: ItemAggregate, limit = 8): string[] =>
  [...aggregate.items.entries()]
    .sort((a, b) => b[1].games - a[1].games || b[1].orders - a[1].orders)
    .slice(0, limit)
    .map(
      ([name, info]) =>
        `${name}(${info.games}/${aggregate.games}局, ${info.orders}次, 首${fmt(medianOf(info.firstMs))})`,
    );

export interface ItemReferenceInput {
  label: string;
  entries: { replay: Replay; me: PlayerInfo }[];
}

/** 生成完整参考表（markdown），用于 analysis/ 与知识库 [review] 段 */
export function renderItemReference(groups: ItemReferenceInput[]): string {
  const lines: string[] = [];
  for (const group of groups) {
    if (group.entries.length === 0) continue;
    lines.push(`### ${group.label}（${group.entries.length} 局）`, "");
    for (const phase of ITEM_PHASES) {
      const aggregate = aggregateItems(group.entries, phase);
      const top = topItems(aggregate);
      const perGame = (n: number): string => `${n} 次（每局 ${(n / Math.max(1, aggregate.games)).toFixed(1)}）`;
      lines.push(
        `- ${phase.label}: ${top.length ? top.join("、") : "无物品订单"}${
          aggregate.handovers || aggregate.groundItems
            ? `；交接 ${perGame(aggregate.handovers)}、地面物品 ${perGame(aggregate.groundItems)}`
            : ""
        }`,
      );
    }
    lines.push("");
  }
  return lines.join("\n");
}

/** 注入 prompt 的紧凑版 */
export function renderItemReferenceCompact(groups: ItemReferenceInput[]): string {
  const lines: string[] = [];
  for (const group of groups) {
    if (group.entries.length === 0) continue;
    const all = aggregateItems(group.entries);
    const top = topItems(all, 6);
    lines.push(`- ${group.label}（${group.entries.length} 局）常见: ${top.join("、") || "无"}`);
  }
  return lines.join("\n");
}
