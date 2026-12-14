/** 跨模块共用的 War3 实体分类（按 FourCC），避免各模块各写一份导致漂移 */

export const TIER2_IDS = new Set(["hkee", "etoa", "ostr", "unp1"]);
export const TIER3_IDS = new Set(["hcas", "etoe", "ofrt", "unp2"]);
export const BASE_IDS = new Set(["htow", "etol", "ogre", "unpl"]);
export const PRODUCTION_IDS = new Set(["hbar", "eaom", "obar", "usep"]);
export const SUPPLY_IDS = new Set(["hhou", "emow", "otrb", "uzig"]);
/** 纯防御塔（不含通灵塔：它是 UD 的常规人口建筑，计入会导致「龟缩」误判） */
export const TOWER_IDS = new Set(["hwtw", "hgtw", "hatw", "hctw", "etrp", "owtw", "uzg1", "uzg2"]);
/** 通灵塔：既是人口建筑也常被玩家口头算作「塔」，核对时按区间处理 */
export const ZIGGURAT_IDS = new Set(["uzig"]);
export const ALTAR_IDS = new Set(["halt", "eate", "oalt", "uaod"]);
export const SHOP_IDS = new Set(["hvlt", "eden", "ovln", "utom"]);
export const TECH_BUILDING_IDS = new Set([
  "hbla",
  "hars",
  "harm",
  "hgra",
  "edob",
  "eaoe",
  "eaow",
  "edos",
  "obea",
  "osld",
  "otto",
  "uslh",
  "utod",
  "ugrv",
  "ubon",
]);
export const WORKER_IDS = new Set(["hpea", "ewsp", "opeo", "uaco"]);

/** 各族「关键兵种」：出现即代表对手在执行某种 timing，用作 G5 的辅助触发点 */
export const KEY_UNIT_IDS = new Set([
  "hrif", "hmpr", "hsor", "hspt", "hkni", "hmtm", "hgry", "hdhw",
  "orai", "okod", "otau", "oshm", "ospw", "ospm", "ocat", "owyv", "otbr",
  "ucry", "uobs", "ubsp", "uabo", "umtw", "uban", "ufro", "unec", "ugar",
  "edry", "edoc", "edot", "ehip", "efdr", "echm", "emtg", "ebal", "esen",
]);

/** 暗夜攻防科技（排除超视距 / 哨兵 / 井泉 / 背包这类非攻防研究） */
export const NE_COMBAT_UPGRADE_IDS = new Set([
  "Resm", "Resw", "Rema", "Rerh", "Reib", "Remk", "Remg",
  "Redt", "Redc", "Resi", "Rehs", "Rers", "Reeb", "Reec",
  "Reht", "Recb", "Repb", "Renb",
]);

/**
 * 暗夜「科技兵」的 FourCC：判定一律按 ID 匹配，中文名只用于展示，
 * 避免某个 ID 没映射到中文名时门槛被误判成「全程无科技兵」。
 */
export const NE_TECH_UNIT_IDS = new Set(["edry", "edoc", "edot", "ehip", "efdr", "echm", "emtg", "ebal"]);

/** 暗夜「科技兵」：二本 / 三本才能出的单位 */
export const NE_TECH_UNIT_NAMES = new Set([
  "树妖",
  "利爪德鲁伊",
  "猛禽德鲁伊",
  "角鹰兽",
  "仙女龙",
  "奇美拉",
  "山岭巨人",
  "投刃车",
]);

export interface OrderLike {
  playerId: number;
  kind: string;
  id: string;
  name: string;
  ms: number;
  pos?: [number, number];
}

/**
 * 分矿订单：基地建筑订单里离主基地足够远的那些。
 * 主基地位置用祭坛（或第一座产能建筑）近似；录像里主基地本身通常没有订单，
 * 所以不能简单地把「第一棵基地建筑」当成主基地。
 */
export function expansionOrders(
  events: OrderLike[],
  playerId: number,
  untilMs = Number.MAX_SAFE_INTEGER,
): OrderLike[] {
  const mine = events.filter((e) => e.playerId === playerId && e.kind === "building" && e.ms <= untilMs);
  const anchor =
    mine.find((e) => ALTAR_IDS.has(e.id) && e.pos) ?? mine.find((e) => PRODUCTION_IDS.has(e.id) && e.pos);
  const bases = mine.filter((e) => BASE_IDS.has(e.id));
  const anchorPos = anchor?.pos;
  if (!anchorPos) return bases;
  // 有锚点时，无坐标的基地订单无法判定位置，保守起见不算分矿
  const far = bases.filter(
    (e) => e.pos !== undefined && Math.hypot(e.pos[0] - anchorPos[0], e.pos[1] - anchorPos[1]) > 1500,
  );
  // 同一处重复下单只算一处（600 单位内视为同一矿位）
  const unique: OrderLike[] = [];
  for (const order of far) {
    const duplicate = unique.some(
      (u) => u.pos && order.pos && Math.hypot(u.pos[0] - order.pos[0], u.pos[1] - order.pos[1]) < 600,
    );
    if (!duplicate) unique.push(order);
  }
  return unique;
}

export function countOrders(
  events: OrderLike[],
  playerId: number,
  ids: Set<string>,
  untilMs = Number.MAX_SAFE_INTEGER,
): number {
  return events.filter((e) => e.playerId === playerId && e.kind === "building" && ids.has(e.id) && e.ms <= untilMs)
    .length;
}

export function firstOrderMs(
  events: OrderLike[],
  playerId: number,
  ids: Set<string>,
  untilMs = Number.MAX_SAFE_INTEGER,
): number | undefined {
  return events.find((e) => e.playerId === playerId && e.kind === "building" && ids.has(e.id) && e.ms <= untilMs)?.ms;
}

export interface HeroLike {
  playerId: number;
  kind: string;
  heroId?: string;
  name: string;
  ms: number;
}

/**
 * 每个不同英雄只取第一次召唤订单。
 * 录像里同一英雄可能被重复下单（取消重下 / 误点），直接数事件会把第一英雄当成第二英雄。
 */
export function distinctHeroSummons<T extends HeroLike>(
  events: T[],
  playerId: number,
  untilMs = Number.MAX_SAFE_INTEGER,
): { id: string; name: string; ms: number }[] {
  const first = new Map<string, { id: string; name: string; ms: number }>();
  for (const event of events) {
    if (event.playerId !== playerId || event.kind !== "hero" || !event.heroId || event.ms > untilMs) continue;
    const prev = first.get(event.heroId);
    if (!prev || event.ms < prev.ms) first.set(event.heroId, { id: event.heroId, name: event.name, ms: event.ms });
  }
  return [...first.values()].sort((a, b) => a.ms - b.ms);
}
