# scripts/ — 语料分析与门槛重校工具

门槛阈值不是拍脑袋定的，是用一批公开录像统计出来的。这套脚本让「下载 → 扫描 → 统计 → 核对」可以复现。

**录像本身不进仓库**（体积大、来源各异），下载到 `corpus/`（已在 `.gitignore`）。

## 依赖

- Node ≥ 22.5（`node:sqlite`），仓库已 `npm install`
- `python3` + `curl` + `gh` CLI（已登录，`gh auth status`）—— 只有下载需要
- 代理走环境变量 `HTTPS_PROXY` / `https_proxy`（没设就直连）

## 流程

```bash
# 0. 找录像源：某个仓库里到底有多少 .w3g（GitHub 大仓库的 recursive tree 会被截断）
python3 scripts/list-repo-replays.py owner/name

# 1. 下载公开录像（默认 7 个仓库，按 sha1 去重）
python3 scripts/fetch-replays.py
#    -> corpus/replays/<owner>__<repo>/*.w3g + corpus/replays/manifest.json

# 1b. 经典时代语料：Wayback Machine 上某域名下的 .w3g（CDX API + 文件头校验 + sha1 去重）
python3 scripts/fetch-wayback.py --site w3g.replays.net --path-regex '.*\\.w3g' --max 2000
#    -> corpus/classic/<域名>/*.w3g + manifest.json（--list-only 只列不下载；--cdx-file 复用已抓好的 CDX）

# 1c. 地图录像：从已抓取的网页 / 直链清单里下载
python3 scripts/fetch-w3g-links.py --urls links.txt
#    -> corpus/map-replays/

# 2. 全量扫描：解析成功/失败、解析告警、版本、是否 1v1、指纹
node --import tsx scripts/scan-replays.mts          # 加 --by-map 额外输出「地图 × 版本」分组
#    -> corpus/scan.json

# 3. 门槛分布 + timing 中位数（默认暗夜 N 的 1v1）
node --import tsx scripts/gate-stats.mts
#    -> corpus/gate-stats.json

# 4. 核对单局：某个玩家的全部订单
node --import tsx scripts/inspect-player.mts corpus/classic/w3g.replays.net/xxx.w3g --race N --until 3
```

## 各脚本输出什么

| 脚本 | 用途 | 关键输出 |
|---|---|---|
| `fetch-replays.py` | 列 GitHub 文件树 → 并行下载 → sha1 去重 | `corpus/replays/`、`manifest.json` |
| `scan-replays.mts` | 逐个 `loadReplay`，记录失败原因与解析告警 | `corpus/scan.json`；终端给版本分布、失败与不完整清单；`--by-map` 额外输出「地图 × 版本」分组 |
| `gate-stats.mts` | 对 1v1 局跑 `buildDump`，聚合门槛状态 | 各门槛 pass/warn/fail/na、timing 中位数、祭坛→英雄间隔、分矿塔统计 |
| `inspect-player.mts` | 单局订单明细 | 按种类分组的订单首末时间与次数、完整事件流 |
| `fetch-wayback.py` | 从 Wayback Machine 枚举某域名下的 `.w3g` 并下载（CDX API + 文件头校验 + sha1 去重） | `corpus/classic/<域名>/` + `manifest.json` |
| `fetch-w3g-links.py` | 从已抓取的网页里提取 `.w3g` 直链并下载（sha1 去重） | `corpus/map-replays/` + `manifest.json` |
| `list-repo-replays.py` | 深度列某个 GitHub 仓库里的 `.w3g`（处理 recursive tree 被截断） | 每个仓库的文件数、总体积、前 15 个路径 |
| `fetch-war3-data.py` | 下载各版本原版游戏数据（SLK + 字符串 + func）到 `corpus/war3-data/` | 1.24.4 / 1.27.1 / 1.30.4 / 1.32.8 / 3.0 五份 |
| `war3-data-to-json.py` | SLK + 字符串 + func → 一个 JSON（单位 / 技能 / 科技 / 物品，按 FourCC 索引） | `corpus/war3-data/<版本>/war3-data.json` |
| `gen-gamedata-full.py` | 生成 `reference/gamedata-full.md`：四族建筑 / 单位 / 英雄 / 升级的造价、时间、护甲（含每级加成）、前置、升级效果、英雄技能、物品与出售商店、采集参数、中立可购买单位、人口建筑与维护费，含推导的二本/三本升级成本与跨版本差异 | 1,720 行全表 |
| `gen-gamedata-md.py` | 用游戏数据生成 `reference/gamedata.md`，并回写 `knowledge.md` 里的生成块 | 暗夜科技前置 / 单位数值 / 科技造价 / 对手前置 / 跨版本变化 |
| `sync-names.mts` | 给语料里出现但没中文名的 id 补官方 zhCN 译名（`--apply` 写进 `src/ids.ts`） | 建议列表 / 写入条数 |
| `check-data-model.mts` | 数据模型体检：事件 id 的中文名覆盖率与官方数据一致性、TS 模型字段覆盖、war3-data.json 不变量 | 终端报告 |
| `check-names.py` | 校对 `src/ids.ts` 的中文名与官方数据、检查 `src/war3data.ts` 分类集合 | 终端报告；`--markdown reference/names.md` 生成对照表 |

## 原版游戏数据（推荐）

```bash
python3 scripts/fetch-war3-data.py          # 下载 5 个版本的 SLK / 字符串 / func
python3 scripts/war3-data-to-json.py --summary   # 转 JSON 并打印样例
```

`corpus/war3-data/<版本>/war3-data.json` 结构：`{ meta, units, abilities, upgrades, items }`，按 FourCC 索引。
单位带 `stats`（含友好别名 `hp` / `armor` / `speed` / `buildTime` / `foodCost` / `attackCooldown` 等）、原始 `ui` / `balance` / `weapons` / `abilities` / `data` / `func`（`Requires` 等科技关系），`race` 取自 `unitdata.slk`。

用途：核验补丁改动（见 `reference/patches.md` 第 11 节）、补全 `src/ids.ts` 的名称、查各版本科技前置。
⚠️ 这些是暴雪的游戏数据文件，只放 `corpus/`（已 gitignore），不要提交进仓库。

## 排除规则（与 `src/gates.ts` 保持一致）

`gate-stats.mts` 会跳过：解析失败、**解析不完整**（`hasUnreliableData`）、非 1v1、**指纹重复**（同一局多个文件）、没有该种族玩家。跳过原因会打印出来，方便核对「是不是漏掉了本该统计的局」。

## 复现 1.27 基准统计（v11–v15）

`reference/knowledge.md` 现在的门槛与「门槛 ↔ 胜率」相关性来自这样一批语料：

- 暗夜 1v1 **1,479 局**（去重后），其中 1.27 基准（1.24–1.28）**1,096 局**，NE 胜率 47.1%
- 同批语料的 **3,204 个玩家样本**（四族），用于伐木机、人口维护费等跨族分析
- 来源：GitHub 公开仓库 + Wayback Machine 上的 w3g.replays.net（1,463 个文件，1.24:695 / 1.26:490 / 1.23:257）+ wcreplays.com（277 个，1.22）+ archive.toom.io 的地图录像
- 关键数字：英雄召唤 01:07、祭坛→英雄 63s、二本 03:06、首个科技兵 07:20、第二英雄 05:34；门槛 ↔ 胜率见 `reference/knowledge.md` 的对应表

历史（v8）：阈值最初来自 9 局样本，v8 用 145 个文件里的 41 局重校（G1 30/2/7、G3 22/4/9、G5 17/0/19、G7 23/4/10、G8 4/16/6）。那 41 局混着职业对局、w3arena 天梯和 3.00 现代天梯，只作历史记录。

重新跑一遍就能验证这些数字是否还成立（公开源内容变化或 w3gjs 升级都会让数字漂移）。

## 注意

- `gate-stats.mts` 的门槛状态来自 `src/gates.ts`，**不要在脚本里另写一套判定**，否则统计和实际报告会对不上。
- 语料里的版本从 1.01 到 3.00 都有，混着职业对局、w3arena 天梯和现代天梯；统计时留意 `--race` 和版本分布。当前门槛与胜率相关性只看 1.24–1.28（1.27 基准），跨族分析用同一批语料的四族样本。
