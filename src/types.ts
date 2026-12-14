export type EventKind =
  | "building"
  | "unit"
  | "upgrade"
  | "item"
  | "item_give"
  | "item_ground"
  | "hero"
  | "hero_skill"
  | "retrain"
  | "revive_cancel"
  | "chat"
  | "leave";

export interface GameEvent {
  ms: number;
  /** 回放里的 playerId；0 表示系统/未知 */
  playerId: number;
  kind: EventKind;
  /** FourCC id（未知时为原始串） */
  id: string;
  /** 可读名称（优先中文） */
  name: string;
  heroId?: string;
  pos?: [number, number];
  /** 该订单来自 0x11（带落点的建造 / 训练下单），pos 才是建筑落位 */
  placed?: boolean;
  text?: string;
}

export interface HeroSkillEvent {
  ms: number;
  id: string;
  name: string;
}

export interface HeroInfo {
  id: string;
  name: string;
  /** 召唤（训练）下单时间 */
  summonMs?: number;
  /** 已学技能点数（≈等级，w3gjs 推断值优先） */
  level: number;
  skills: Record<string, number>;
  skillOrder: HeroSkillEvent[];
}

export interface PlayerInfo {
  id: number;
  name: string;
  team: number;
  race: string;
  apm: number;
  /** 每分钟 APM（w3gjs 的 timed 数组） */
  apmPerMinute: number[];
  actionCounts: Record<string, number>;
  heroes: HeroInfo[];
}

export interface ReplayMeta {
  map: string;
  version: string;
  buildNumber: number;
  durationMs: number;
  matchup: string;
  winningTeam: number;
  gameType: string;
  observers: string[];
  /** w3gjs 解析期间打印的告警条数（unknown action id 等）；>0 说明可能有命令块被整块丢弃 */
  parseWarnings: number;
  /** 解析到的命令块总数，用来估算告警占比 */
  commandBlocks: number;
  /** 对局内容指纹：同一局的不同文件（改名 / 改校验和）指纹相同，用于去重 */
  fingerprint: string;
}

export interface Replay {
  file: string;
  meta: ReplayMeta;
  players: PlayerInfo[];
  /** 按时间升序 */
  events: GameEvent[];
}
