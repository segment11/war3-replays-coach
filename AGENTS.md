# AGENTS.md

给在这个仓库里干活的 AI agent（和人类）看的操作手册。**先读这个再动代码。**

## 这个项目是什么

Warcraft III 录像（`.w3g`）复盘分析工具 + AI agent skill。

- 确定性部分由 CLI 算：解析订单时间线、门槛判定、关键 timing、侦察窗口真值、物品时间线。
- 判断部分由 agent 写：读 `SKILL.md` + `reference/knowledge.md`，把 `dump` 的输出写成复盘报告。
- **不做**实时对局教练，不做经济 / 兵力 / 战损推断（录像里没有这些数据）。

## 命令

```bash
npm install                       # Node ≥ 22.5（node:sqlite）
npm test                          # node --import tsx --test test/*.test.ts
npm run typecheck                 # tsc --noEmit

npm run coach -- dump   <replay.w3g> --me <名字> [--players] [--json] [--hide-opponent]
npm run coach -- stats  [--race N] [--last 20]
npm run coach -- items  <录像或目录>... [--race N]
npm run coach -- review <replay.w3g> --me <名字>      # 需要 LLM key（fallback 路径）
npm run coach -- ask    <replay.w3g> --me <名字>      # 需要 LLM key
npm run coach -- db     [--reset]
```

`dump` / `stats` / `items` / `db` 不需要任何 API key。

## 目录地图

| 路径 | 职责 |
|---|---|
| `src/replay.ts` | w3gjs → 统一事件模型；建筑去重；解析告警计数；指纹；`ReplayParseError` |
| `src/gates.ts` | 暗夜 1v1 门槛 G1-G10 的**代码判定**（阈值常量都在文件顶部） |
| `src/ids.ts` | FourCC → 中文名（主名 = 1.32.8 官方 zhCN 译名，旧名 / 社区叫法在 `ZH_ALIASES` + `aliasesOf()`） |
| `src/war3data.ts` | 跨模块共用的 FourCC 分类（各族的二本 / 三本 / 科技建筑 / 关键兵种 / 暗夜科技兵） |
| `src/metrics.ts` | 单局关键 timing 与投入结构（入库、跨局中位数） |
| `src/scout.ts` | 侦察窗口真值与对手路线判定 |
| `src/items.ts` | 物品事件、分类、跨局聚合与参考表渲染 |
| `src/dump.ts` | 无 LLM 的结构化复盘素材（`buildDump` / `renderDump`） |
| `src/db.ts` | SQLite 持久化、历史画像、门槛结果、指纹去重 |
| `src/cli.ts` | 命令入口、参数解析、追问交互 |
| `src/knowledge.ts` | 读取 `reference/knowledge.md` 并按 `[prompt]` / `[review]` 段切分 |
| `reference/README.md` | 知识文档索引（先看这个）；**文档基准版本是 1.27**，1.29 之后按 `patches.md` 的偏离表叠加 |
| `reference/knowledge.md` | **单一事实来源**：门槛定义、基准表、证据表、待验证问题、修订记录 |
| `reference/patches.md` | 各版本平衡改动清单 + 对 timing / 门槛的影响判断（版本分组依据） |
| `reference/names.md` | `src/ids.ts` 中文名与官方译名的对照表（`scripts/check-names.py` 生成） |
| `reference/gamedata.md` | 各版本单位数值 / 科技造价 / 科技前置（`scripts/gen-gamedata-md.py` 生成） |
| `reference/gamedata-full.md` | 四族全部建筑 / 单位 / 英雄 / 升级 / 技能 / 物品 / 采集 / 人口与维护费（`scripts/gen-gamedata-full.py` 生成，1,720 行） |
| `reference/tactics.md` | 暗夜对四族的战术手册（思路、节奏、版本地图、反制）+ 伐木机 / 人口维护费等跨族实测（标 `[数据]` / `[语料]` / `[社区]`） |
| `SKILL.md` / `PROMPTS.md` | skill 主文件 / 给人用的提示词手册 |
| `SUMMARY.md` | 构建者视角总结：设计决策、证据基础、被数据纠正的判断、下一步 |
| `test/` | 36 个测试（门槛、侦察、物品、db、健壮性、知识库结构） |
| `scripts/` | 语料工具：下载录像、全量扫描、门槛分布统计、单局订单核对（见 `scripts/README.md`） |

## 硬规则

1. **阈值只在 `src/gates.ts` 改**，而且必须同步 `reference/knowledge.md` 的「暗夜门槛速查」+「门槛与口径备注」+「暗夜 1v1 门槛清单（定义与证据）」+ 修订记录，然后 `npm test`。两边不一致时以代码为准，但知识库会误导 agent。改阈值前先看 `reference/patches.md`：1.30 科技树、1.35 祭坛降价、2.0.3 穿甲削弱这类改动会让 timing 整体漂移。
2. **`dump` 必须保持无 LLM、纯确定性**。任何新增字段都要能从录像数据直接算出来。
3. **不要编造录像里没有的数据**：金钱、木材、人口、兵力、战损、战斗结果、单位位置。报告里涉及这些的因果必须标「推测」。
4. **生成物不进仓库**：`node_modules/`、`data/`、`analysis/`、`corpus/` 已在 `.gitignore`；`.w3g` 是二进制，`.gitattributes` 已标 `binary`（防 Windows CRLF 改坏）。
5. **不要改 git config、不要 force push、不要提交密钥**。LLM key 只走环境变量（`DASHSCOPE_API_KEY` / `MINIMAX_API_KEY` / `LLM_API_KEY`）。
6. 新增任何判定逻辑，先想清楚三种情况怎么表现：**非暗夜 / 非 1v1 / 解析不完整**。

## 数据完整性护栏

w3gjs 遇到未知 action id 会 `console.error` 告警并**丢弃该命令块剩余内容**，解析不会抛错——结果是订单缺一块，门槛算出「全程无英雄 / 无二本」这种假失败。护栏：

- `loadReplay` 在解析期间接管 console，统计告警 → `meta.parseWarnings` / `meta.commandBlocks`。
- `hasUnreliableData()`：告警 ≥ 20 或占比 > 1% → 门槛**整表不适用**（只留一行说明）、`dump` 顶部打横幅、DB 记 `result = unreliable`、`computeStats` 与 `items` 都跳过。
- `meta.fingerprint`：对局内容指纹（地图 / 版本 / 时长 / 玩家 / 事件流）。同一局的多个文件（改名、改校验和）指纹相同 → `upsertReplay` 按 `sha1 OR fingerprint` 去重。
- 解析失败抛 `ReplayParseError`（可读文案：找不到文件 / 0 字节 / 损坏或版本不支持），CLI 不吐堆栈。

## 常见坑

- `node:sqlite` 是实验特性（需 Node ≥ 22.5），`openDb` 里接管了 `process.warning` 保持输出干净。
- `npm test` 的 `test/*.test.ts` 由 **Node 自己展开**（加引号也跑得通），不依赖 shell 通配。
- 非 TTY 读 stdin 用 `process.stdin` 异步迭代；`readFileSync(0)` 在部分 Windows shell 会 `EBADF` / `EINVAL`。
- 科技兵判定按 **FourCC ID**（`NE_TECH_UNIT_IDS`），不要退回按中文名匹配（漏映射会误判「无科技兵」）。
- 英雄按「不同英雄」去重（`distinctHeroSummons`）：同一英雄重复召唤订单不算第二英雄。
- `0x14` 动作的 `orderId2` **不是订单**，拿它建事件会造出归属错误的假订单。
- 建筑订单要去重（`dedupeBuildings`）；分矿按位置判定（`expansionOrders`，锚点 = 祭坛或第一座产能建筑）。
- **G1 / G10 是观察项**（`status = "info"`，图标 ℹ️）：只输出数据、不判 pass/warn/fail；`computeStats` 与 `items` 的统计跳过 `info` 和 `na`。报告里可以提，但不要当成「这局的问题」。
- **G5 分三档**：90 秒内应对 ✅、90–180 秒 ⚠️、180 秒内完全没有 ❌（关键兵种触发最多 ⚠️）；证据文案带窗口内战斗单位订单数与我方二本时间。
- **名称口径**：`src/ids.ts` 主名是 1.32.8 官方 zhCN 译名，旧名 / 社区叫法在 `ZH_ALIASES` + `aliasesOf()`；生成文档里显示的是 1.24.4 经典译名，对照见 `reference/names.md`。
- **判断「控人口」只能用口粮上限曲线**（人口建筑订单累加）：录像没有阵亡事件，累计单位口粮只会上偏（1.27 语料 3,204 个样本里 2,631 人累计超上限）。
- **建筑去重只合并「同一落点（<100 单位）且 10 秒内」的重复点击**；不要只按距离判重——人口建筑常常紧贴着摆（中心间距 150-200 单位），旧规则会把一排井 / 兽栏 / 地穴 / 农舍合并掉，直接影响井数、G8、G10 与口粮上限（已修，见 `reference/knowledge.md` 修订记录 v17）。
- 算口粮上限时：**开局主基地 +10（人族 +12）、人口建筑累加、带落点的新主基地 = 分矿 +10、升本（无落点）不加**；累计单位口粮因缺阵亡事件只会上偏。
- 伐木机 `ngir` 不在 `WORKER_IDS` 里，会被算进「战斗单位订单」（影响 G8 的兵力 ≥6 与侦察窗口的「主力订单」）；它确实能打，保留这个口径。

## 改门槛 / 加门槛的流程

1. 改 `src/gates.ts` 顶部常量与证据文案。
2. 同步 `reference/knowledge.md`（速查 + 口径备注 + review 表 + 修订记录）。
3. 补 / 改 `test/gates.test.ts`（每条门槛至少一个正例 + 一个反例）。
4. `npm run typecheck && npm test`。
5. 用真实录像冒烟：一局正常局 + 一局解析不完整的（验证横幅与整表不适用）。

## 提交前检查

```bash
npm run typecheck && npm test
git status --porcelain        # 不应出现 node_modules / data / analysis / *.w3g 新文件
```

## 已知缺口

- 语料本身不入库（`corpus/` 已 gitignore）：当前是暗夜 1v1 1,479 局（1.27 基准 1,096 局）+ 3,204 个玩家样本；`scripts/` 可以重新抓取，但公开源内容变化会让数字漂移。
- 门槛只覆盖暗夜 1v1；其他种族只有基准表、战术手册和跨族统计，没有代码判定。
- 录像没有阵亡事件：兵力、当前人口、战损都拿不到；累计单位口粮只会上偏。
- 维护费（50 / 80 口粮的 30% / 60% 金币税）是引擎常量，文档按手册值标注，无法用数据核对。
- w3gjs 4.3.0 是 npm 最新版，对部分 3.00 录像直接解析失败（抛错），暂无升级空间。
