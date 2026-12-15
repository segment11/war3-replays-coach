# reference/ — 知识文档索引

复盘 agent 的知识都在这里。**`knowledge.md` 是唯一注入 prompt 的 coaching 事实来源**，其余是它的支撑材料。

## 基准版本：1.27（经典时代）

- 1.24–1.28 是**同一个平衡环境**（官方 SLK 核对：1.24.4 与 1.27.1 只差火枪手 HP 505→535 与 3 个单位等级字段）。
- 所有门槛、基准表、战术都以 **1.27** 为基准书写；数值以 `gamedata.md` 的 **1.24.4** 数据为准（同一平衡环境，且有中文译名）。
- 复盘 1.29 之后的录像时，按 `patches.md` 的「相对 1.27 基准的偏离速查」叠加。

| 文件 | 作用 | 谁看 | 怎么维护 |
|---|---|---|---|
| `knowledge.md` | 复盘规则、门槛定义与证据、物品节奏、追问规则、修订记录 | agent（`[prompt]` 段）+ 审阅者（`[review]` / `[meta]` 段） | 手工；改阈值要同步 `src/gates.ts` 并跑 `npm test` |
| `samples.json` | 9 局样本的 sha1，用于循环性警告 | 代码 | 手工 |
| `patches.md` | 1.24 → 3.0.1 的平衡改动 + 对 timing / 门槛的影响 | 审阅者 / 玩家 | 手工；数值用 `gamedata.md` 核对 |
| `gamedata.md` | 暗夜相关的数值速查（单位造价、科技前置、跨版本变化） | 审阅者 / agent | 生成：`python3 scripts/gen-gamedata-md.py` |
| `gamedata-full.md` | 四族全部建筑 / 单位 / 英雄 / 升级的造价、时间、护甲（含每级加成）、前置、升级效果、英雄技能、物品、采集参数（1.27 基准 + 其他版本差异） | 审阅者 / 玩家 | 生成：`python3 scripts/gen-gamedata-full.py` |
| `tactics.md` | 暗夜对四族的战术手册（思路 / 节奏 / 版本地图 / 反制 / 复盘看什么） | 玩家 / agent | 手工；每条标 `[数据]` / `[语料]` / `[社区]` |
| `names.md` | id ↔ 官方译名 / 旧名对照 | 开发者 | 生成：`python3 scripts/check-names.py --markdown reference/names.md` |

## 阅读顺序

1. 想知道复盘规则怎么定的 → `knowledge.md`
2. 想查某个单位数值 / 科技前置 → `gamedata.md`
3. 想知道某个版本改了什么 → `patches.md`
4. 想知道这局可能打的是什么战术 → `tactics.md`
5. 名称对不上（社区叫法 vs 官方译名）→ `names.md`

## 约定

- **来源标注**：`[数据]` 用官方游戏数据核验；`[语料]` 我们录像里观察到；`[社区]` 社区攻略，未核验。
- **证据强度**（`knowledge.md` 门槛表）：✅ 强 / ⚠️ 中 / 🔸 弱。
- **生成类文档不要手改**（`gamedata.md`、`names.md`，以及 `knowledge.md` 里 `BEGIN/END GENERATED` 之间的块），改脚本后重新生成。
- **数据模型体检**：`node --import tsx scripts/check-data-model.mts` —— 检查事件 id 的中文名覆盖率与官方数据一致性、TS 模型字段覆盖、`corpus/war3-data` 的不变量。
