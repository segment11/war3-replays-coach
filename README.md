# war3-replays-coach

An AI-agent skill that turns your Warcraft III replays into actionable post-game analysis.

只做**录像复盘**：输入打完的 `.w3g`，输出复盘报告、跨局画像和物品参考表。不做实时对局教练。

## 基准版本

知识库以 **1.27（经典时代）** 为基准：1.24–1.28 是同一个平衡环境，门槛、基准表与战术都按它写；1.29 之后的版本按 `reference/patches.md` 的偏离速查叠加。

## 它怎么工作

**脚本算，agent 写。** 确定性部分（解析录像、门槛判定、关键 timing、对手状态、物品时间线）由 CLI 完成；
判断部分（报告怎么写、哪三条最该改、问哪几个澄清问题）由 AI agent 读 `SKILL.md` + `reference/knowledge.md` 完成。

```
replays/xxx.w3g ──► npm run coach -- dump ──► 门槛表 / timing / 侦察窗口真值 / 物品时间线
                                                   │
                          SKILL.md + reference/knowledge.md ──► agent 写复盘报告
```

## 快速开始

```bash
npm install                      # Node ≥ 22.5（node:sqlite）
```

**交给 AI agent（推荐）**

```
请按 SKILL.md 复盘 replays/xxx.w3g，我方是暗夜（名字含 Trunks）
```

**自己跑**

```bash
npm run coach -- dump   replays/xxx.w3g --players          # 先看玩家列表
npm run coach -- dump   replays/xxx.w3g --me Trunks        # 无 LLM，输出全部复盘素材
npm run coach -- stats  --race N --last 20                 # 跨局画像
npm run coach -- items  replays --race N                   # 物品节奏参考表
npm run coach -- review replays/xxx.w3g --me Trunks        # 内置 LLM 一次性生成报告（fallback）
npm run coach -- db     --reset                            # 查看 / 清空本地数据库
```

`dump` / `stats` / `items` / `db` 不需要 API key；`review` / `batch` / `ask` 会调 LLM，需要设置
`LLM_PROVIDER`（`dashscope` 或 `minimax`）与对应的 `DASHSCOPE_API_KEY` / `MINIMAX_API_KEY`。

## 报告内容

1. **本局结论** — 胜负关键，不确定的因果标注「推测」
2. **门槛自检** — G2-G9 由代码判定（`src/gates.ts`），G1 / G10 是观察项（ℹ️ 只给数据、不判通过），agent 原样照抄并解释
3. **最该改的 3 条** — `触发时间 → 当时应该做什么`
4. **侦察窗口与对手路线** — 每个窗口对手的真实状态 → 路线 → 当时该做什么
5. **物品节奏** — 对比样本基准
6. **可复用知识** — 「如果看到 X，就做 Y，最晚 Z」

## 目录

```
SKILL.md                 skill 主文件（工作流 + 硬规则 + 常见错误）
reference/README.md      知识文档索引
reference/knowledge.md   门槛定义、基准表、证据表、待验证问题（单一事实来源）
reference/samples.json   9 局样本的 sha1，用于循环性警告
reference/patches.md     各版本平衡改动 + 对 timing / 门槛的影响（版本分组依据）
reference/gamedata.md    各版本单位数值 / 科技造价 / 科技前置（脚本生成）
reference/gamedata-full.md  四族全部建筑 / 单位 / 英雄 / 升级 / 技能 / 物品 / 采集 / 人口与维护费（脚本生成，1.27 基准）
reference/tactics.md     暗夜对四族的战术手册（思路 / 节奏 / 版本地图 / 反制）+ 伐木机、人口维护费的实测分析
reference/names.md       id 与官方译名 / 旧名对照表
PROMPTS.md               给人用的提示词手册
AGENTS.md                给 AI agent 的操作手册（硬规则、常见坑、改门槛流程）
SUMMARY.md               构建者视角总结（设计决策、证据、被数据纠正的判断、下一步）
scripts/                 语料抓取 / 扫描 / 门槛统计 / 游戏数据转换 / 文档生成（见 scripts/README.md）
src/                     CLI 实现：replay / gates / metrics / items / scout / db / dump
test/                    36 个测试
replays/                 9 局暗夜 vs 非暗夜样本（4 胜 5 负）+ 1 局测试用
corpus/                  本地语料与官方游戏数据（gitignore，不随仓库分发）
```

## 作为 skill 安装

把整个目录复制或软链到 agent 的 skills 目录：

```bash
ln -s ~/ws/war3-replays-coach ~/.claude/skills/war3-replay-review
# 或 ~/.agents/skills/war3-replay-review
```

## 数据边界（重要）

录像里**有**：订单时间线（建造 / 训练 / 科技 / 物品 / 英雄召唤 / 学技能 / 取消复活）、聊天、APM、胜负。

录像里**没有**：金钱、木材、人口、兵力、战损、单位位置、战斗结果、掉落表、物品栏。
所以本工具只分析建造顺序、timing、科技路线、英雄加点、物品节奏与操作结构；涉及经济与战况的结论必须标注「推测」。

两个可以从订单推出来的近似量（口径见 `reference/knowledge.md` 的「人口与维护费」）：

- **口粮上限** = 人口建筑订单累加（农舍 +6、兽栏 / 地穴 / 月亮井 +10、主基地 +10，人族主基地 +12）。这是玩家的主动决策，可以用来判断是不是刻意控在 50- / 80- 以及什么时候爆人口。
- **累计单位口粮** 只能当上界：录像里没有阵亡事件，累计值只会上偏（1.27 语料 3,204 个玩家样本里有 2,631 人累计口粮超过口粮上限）。

门槛清单目前只对暗夜（Night Elf）生效，其他种族判为「不适用」。

## 开发

```bash
npm test            # 36 个测试
npm run typecheck   # tsc --noEmit
```

改门槛阈值时，`src/gates.ts` 与 `reference/knowledge.md` 的「门槛与口径备注」要一起改（流程见 `AGENTS.md`）。

## 样本录像来源

`replays/` 里的对局来自 [PBug90/w3gjs](https://github.com/PBug90/w3gjs) 的公开测试录像（1.26-2.0 时代），
对手包含 Changer、FoCuS、DeMusliM、Moon 等选手。仓库只带这 9 局样本（4 胜 5 负）+ 1 局测试用。

门槛与基准**已经在更大的语料上复核过**（不在仓库里，见 `scripts/README.md` 的抓取流程）：

- 1.27 基准的 **1,096 局暗夜 1v1**（w3g.replays.net / wcreplays.com / GitHub 公开录像，去重后）
- 同一批语料的 **3,204 个玩家样本**（四族），用于跨族分析（伐木机、人口维护费等）

证据表（`reference/knowledge.md` 的「证据表」）仍然只列 9 局样本的 timing；大语料的结论写在 `reference/tactics.md` 并标注 `[数据]`。

## 已知限制

- 练级路线、宝物刷新 / 掉落表需要地图数据（营地坐标、掉落表），尚未接入
- 资源（金币 / 木材）参考无法从录像获得，只能做订单投入结构
- 物品订单无法区分「购买」与「使用」
- 录像里没有阵亡事件：兵力、当前人口、战损都拿不到，累计单位口粮只会上偏
- 维护费（50 / 80 口粮的 30% / 60% 金币税）是引擎常量，不在游戏数据里，文档里按手册值标注，无法用数据核对
