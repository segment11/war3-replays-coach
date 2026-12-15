# 四族基础数据全表（1.27 基准）

由 `scripts/gen-gamedata-full.py` 生成。数值与英文名取自 **1.27.1**，中文名取自 1.24.4（同一平衡环境，已核对只差火枪手 HP 505→535 与 3 个单位等级字段）。
来源是原版游戏数据文件（SLK），不是二手网页；`corpus/war3-data/` 里有 1.24.4 / 1.27.1 / 1.30.4 / 1.32.8 / 3.0 五份。
「前置」来自 `*func.txt` 的 `Requires`；建筑表里的「训练/研究」来自 `Trains` / `Builds` / `Researches`。
升级表的金/木/时间是**第一级**的造价，`/级` 是每升一级的增量。
中文名用 1.24.4 经典客户端译名；工具运行时用的是 1.32.8 官方译名（`src/ids.ts`），两者对照见 `reference/names.md`。

## 0. 二本 / 三本升级（推导值）

二本 / 三本升级不在 `upgradedata.slk` 里（四个版本都没有），按 **目标建筑造价 − 当前建筑造价** 推导，升级时间取目标建筑的建造时间。
两条独立验证：
1. 补丁说明「1.32.9 城堡研究金 360 → 320」与推导完全一致（1.27 城堡 1065−705=360；3.0 里城堡造价改成 1025，1025−705=320）；
2. 录像实测：1,350 局里「二本订单 → 第一个需要二本的建筑」的最短间隔是 **141 秒**，与推导的 140 秒升级时间吻合。

| 种族 | 升级 | 金 | 木 | 时间(s) | 目标建筑造价 |
|---|---|---|---|---|---|
| 人族 | Town Hall → Keep | 320 | 210 | 140 | 705/415 |
| 人族 | Keep → Castle | 360 | 210 | 140 | 1065/625 |
| 兽族 | Great Hall → Stronghold | 315 | 190 | 140 | 700/375 |
| 兽族 | Stronghold → Fortress | 325 | 190 | 140 | 1025/565 |
| 不死 | Necropolis → Halls of the Dead | 320 | 210 | 140 | 575/210 |
| 不死 | Halls of the Dead → Black Citadel | 325 | 230 | 140 | 900/440 |
| 暗夜 | Tree of Life → Tree of Ages | 320 | 180 | 140 | 660/365 |
| 暗夜 | Tree of Ages → Tree of Eternity | 330 | 200 | 140 | 990/565 |

## 1. 人族

**建筑**（46 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 | 训练/研究 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `halt` | 国王祭坛 | Altar of Kings | 180 | 50 | — | 60 | 900 | 5 | fort | — | — | — | — | — | — | Hamg,Hmkg,Hpal,Hblm |
| `harm` | 车间 | Workshop | 140 | 140 | — | 60 | 1200 | 5 | fort | — | — | — | — | — | hkee,hbla | hgyr,hmtm,hmtt,hrtt；Rhgb,Rhfl,Rhrt,Rhfc,Rhfs |
| `hars` | 神秘圣地 | Arcane Sanctum | 150 | 140 | — | 70 | 1050 | 5 | fort | — | — | — | — | — | hkee | hmpr,hsor,hspt；Rhpt,Rhst,Rhse,Rhss |
| `hatw` | 神秘之塔 | Arcane Tower | 100 | 70 | — | 50 | 500 | 5 | large | 8 | 10 | 800 | 1 | — | — | — |
| `hbar` | 兵营 | Barracks | 160 | 60 | — | 60 | 1500 | 5 | fort | — | — | — | — | — | — | hfoo,hrif,hkni；Rhde,Rhan,Rhri |
| `hbla` | 铁匠铺 | Blacksmith | 140 | 60 | — | 70 | 1200 | 5 | fort | — | — | — | — | — | htow | Rhme,Rhar,Rhla,Rhra |
| `hcas` | 城堡 | Castle | 1065 | 625 | — | 140 | 2500 | 5 | fort | — | — | — | — | — | halt | hpea；Rhpm |
| `hctw` | 炮塔 | Cannon Tower | 200 | 120 | — | 75 | 600 | 5 | fort | 90 | 111 | 800 | 2.5 | — | harm | — |
| `hgra` | 狮鹫笼 | Gryphon Aviary | 140 | 150 | — | 75 | 1200 | 5 | fort | — | — | — | — | — | hkee,hlum | hgry,hdhw；Rhhb,Rhcd |
| `hgtw` | 防御塔 | Guard Tower | 100 | 70 | — | 50 | 500 | 5 | large | 23 | 27 | 700 | 0.9 | — | hlum | — |
| `hhou` | 农场 | Farm | 80 | 20 | — | 35 | 500 | 5 | fort | — | — | — | — | — | — | — |
| `hkee` | 主城 | Keep | 705 | 415 | — | 140 | 2000 | 5 | fort | — | — | — | — | — | — | hpea；Rhpm |
| `hlum` | 伐木场 | Lumber Mill | 120 | 0 | — | 60 | 900 | 5 | fort | — | — | — | — | — | — | Rhac,Rhlh |
| `hshy` | 人族船坞 | Human Shipyard | 50 | 0 | — | 60 | 1200 | 5 | fort | — | — | — | — | — | — | — |
| `htow` | 城镇大厅 | Town Hall | 385 | 205 | — | 180 | 1500 | 5 | fort | — | — | — | — | — | — | hpea；Rhpm |
| `hvlt` | 神秘藏宝室 | Arcane Vault | 130 | 30 | — | 60 | 485 | 5 | fort | — | — | — | 0 | — | — | — |
| `hwtw` | 哨塔 | Scout Tower | 30 | 20 | — | 25 | 300 | 0 | small | — | — | — | — | — | — | — |
| `ngwr` | 谷仓 | Grain Warehouse | 0 | 0 | — | 3 | 400 | 0 | fort | — | — | — | 0 | — | — | — |
| `haro` | 神秘了望台 | Arcane Observatory | 240 | 100 | — | 80 | 1200 | 5 | fort | — | — | — | — | — | — | — |
| `nbt1` | 巨石之塔 | Boulder Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 90 | 111 | 800 | 2.5 | — | — | — |
| `nbt2` | 高级巨石之塔 | Advanced Boulder Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 90 | 111 | 800 | 2.5 | — | — | — |
| `ndgt` | 达拉然守卫塔 | Dalaran Guard Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 21 | 29 | 600 | 1 | — | — | — |
| `ndt1` | 冰霜之塔 | Cold Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 21 | 29 | 600 | 1 | — | — | — |
| `ndt2` | 高级冰霜之塔 | Advanced Cold Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 21 | 29 | 600 | 1 | — | — | — |
| `nef0` | 高等精灵农场 | High Elven Farm | 70 | 20 | — | 40 | 500 | 1 | fort | — | — | — | 0 | — | — | — |
| `nef1` | 高等精灵农场 | High Elven Farm | 70 | 20 | — | 40 | 500 | 1 | fort | — | — | — | 0 | — | — | — |
| `nef2` | 高等精灵农场 | High Elven Farm | 70 | 20 | — | 40 | 500 | 1 | fort | — | — | — | 0 | — | — | — |
| `nef3` | 高等精灵农场 | High Elven Farm | 70 | 20 | — | 40 | 500 | 1 | fort | — | — | — | 0 | — | — | — |
| `nef4` | 高等精灵农场 | High Elven Farm | 70 | 20 | — | 40 | 500 | 1 | fort | — | — | — | 0 | — | — | — |
| `nef5` | 高等精灵农场 | High Elven Farm | 70 | 20 | — | 40 | 500 | 1 | fort | — | — | — | 0 | — | — | — |
| `nef6` | 高等精灵农场 | High Elven Farm | 70 | 20 | — | 40 | 500 | 1 | fort | — | — | — | 0 | — | — | — |
| `nef7` | 高等精灵农场 | High Elven Farm | 70 | 20 | — | 40 | 500 | 1 | fort | — | — | — | 0 | — | — | — |
| `nefm` | 高等精灵农场 | High Elven Farm | 70 | 20 | — | 40 | 400 | 5 | fort | — | — | — | 0 | — | — | — |
| `negf` | 地怒之塔 | Earth-Fury Tower | 120 | 60 | — | 45 | 550 | 5 | fort | 21 | 29 | 600 | 1 | — | — | — |
| `negm` | 天怒之塔 | Sky-Fury Tower | 120 | 60 | — | 45 | 450 | 5 | fort | 21 | 29 | 700 | 1.2 | — | — | — |
| `negt` | 高等精灵防御塔 | High Elven Guard Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 21 | 29 | 600 | 1 | — | — | — |
| `net1` | 能量之塔 | Energy Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 21 | 29 | 600 | 1 | — | — | — |
| `net2` | 高级能量之塔 | Advanced Energy Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 21 | 29 | 600 | 1 | — | — | — |
| `nfrt` | 水果店 | Fruit Stand | 50 | 0 | — | 3 | 1200 | 0 | fort | — | — | — | 0 | — | — | — |
| `nft1` | 火焰之塔 | Flame Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 21 | 29 | 600 | 1 | — | — | — |
| `nft2` | 高级火焰之塔 | Advanced Flame Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 21 | 29 | 600 | 1 | — | — | — |
| `nheb` | 高等精灵兵营 | High Elven Barracks | 255 | 80 | — | 60 | 1200 | 5 | fort | — | — | — | 0 | — | — | hhes,nhea,nws1；Rhde |
| `nitb` | 冰之宝盒 | Icy Treasure Box | 50 | 0 | — | 3 | 500 | 0 | fort | — | — | — | 0 | — | — | — |
| `nmgv` | 魔法宝箱 | Magic Vault | 50 | 0 | — | 3 | 500 | 0 | fort | — | — | — | 0 | — | — | — |
| `ntt1` | 死亡之塔 | Death Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 21 | 29 | 600 | 1 | — | — | — |
| `ntx2` | 高级死亡之塔 | Advanced Death Tower | 120 | 60 | — | 45 | 500 | 5 | fort | 21 | 29 | 600 | 1 | — | — | — |

**单位**（42 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `hbot` | 人族运输船 | Human Transport Ship | 170 | 50 | 0 | 25 | 1500 | 0 | large | — | — | — | — | 320 | — |
| `hbsh` | 人族战舰 | Human Battleship | 500 | 200 | 0 | 35 | 1000 | 5 | large | 78 | 105 | 900 | 2 | 270 | — |
| `hdes` | 人族护卫舰 | Human Frigate | 250 | 100 | 0 | 30 | 575 | 0 | small | 55 | 69 | 600 | 1.5 | 350 | — |
| `hdhw` | 龙鹰骑士 | Dragonhawk Rider | 200 | 30 | 3 | 28 | 575 | 1 | small | 18 | 20 | 300 | 1.75 | 350 | hvlt |
| `hfoo` | 步兵 | Footman | 135 | 0 | 2 | 20 | 420 | 2 | large | 12 | 13 | 90 | 1.35 | 270 | — |
| `hgry` | 狮鹫骑士 | Gryphon Rider | 280 | 70 | 4 | 45 | 825 | 0 | small | 45 | 55 | 450 | 2.2 | 320 | hcas |
| `hgyr` | 飞行机器 | Flying Machine | 90 | 30 | 1 | 13 | 200 | 2 | large | 14 | 15 | 500 | 2 | 400 | — |
| `hkni` | 骑士 | Knight | 245 | 60 | 4 | 40 | 835 | 5 | large | 30 | 38 | 100 | 1.4 | 350 | hlum,hcas,hbla |
| `hmil` | 民兵 | Militia | 75 | 0 | 1 | 15 | 220 | 4 | large | 12 | 13 | 90 | 1.2 | 270 | — |
| `hmpr` | 牧师 | Priest | 135 | 10 | 2 | 28 | 290 | 0 | none | 8 | 9 | 600 | 2 | 270 | — |
| `hmtm` | 迫击炮小队 | Mortar Team | 180 | 70 | 3 | 32 | 360 | 0 | large | 52 | 64 | 1150 | 3.5 | 270 | — |
| `hmtt` | 蒸汽机车 | Siege Engine | 195 | 60 | 3 | 55 | 700 | 2 | fort | 45 | 55 | 192 | 2.1 | 220 | hcas |
| `hpea` | 农民 | Peasant | 75 | 0 | 1 | 15 | 220 | 0 | medium | 5 | 6 | 90 | 2 | 190 | — |
| `hphx` | 火凤凰 | Phoenix | 0 | 0 | — | 45 | 1250 | 1 | small | 61 | 75 | 600 | 1.4 | 320 | — |
| `hpxe` | 凤凰蛋 | Phoenix Egg | 0 | 0 | — | 45 | 200 | 0 | large | — | — | — | — | — | — |
| `hrif` | 矮人火枪手 | Rifleman | 205 | 30 | 3 | 26 | 535 | 0 | medium | 18 | 24 | 400 | 1.5 | 270 | hbla |
| `hrtt` | 蒸汽机车 | Siege Engine | 195 | 60 | 3 | 55 | 700 | 2 | fort | 45 | 55 | 192 | 2.1 | 220 | hcas |
| `hsor` | 女巫 | Sorceress | 155 | 20 | 2 | 30 | 325 | 0 | none | 10 | 12 | 600 | 1.75 | 270 | — |
| `hspt` | 魔法破坏者 | Spell Breaker | 215 | 30 | 3 | 28 | 600 | 3 | medium | 13 | 15 | 250 | 1.9 | 300 | hvlt,hkee |
| `hwat` | 水元素 | Water Elemental | 0 | 0 | — | 1 | 525 | 0 | large | 18 | 22 | 300 | 1.5 | 220 | — |
| `hwt2` | 水元素 | Water Elemental | 0 | 0 | — | 1 | 675 | 1 | large | 31 | 39 | 300 | 1.5 | 220 | — |
| `hwt3` | 水元素 | Water Elemental | 0 | 0 | — | 1 | 900 | 2 | large | 41 | 49 | 300 | 1.5 | 220 | — |
| `nws1` | 龙鹰 | Dragon Hawk | 350 | 70 | 4 | 45 | 700 | 1 | small | 41 | 50 | 600 | 2 | 270 | — |
| `nchp` | 牧师 | Chaplain | 135 | 10 | 2 | 28 | 370 | 0 | none | 8 | 9 | 600 | 2 | 270 | — |
| `nhym` | 术士 | Hydromancer | 155 | 20 | 2 | 30 | 405 | 0 | none | 8 | 10 | 600 | 1.75 | 270 | — |
| `hbew` | 车 | Wagon | 195 | 35 | — | 30 | 600 | 0 | large | — | — | — | 0 | 180 | — |
| `hcth` | 船长 | Captain | 130 | 0 | — | 18 | 600 | 3 | large | 20 | 21 | 100 | 1 | 270 | — |
| `hhdl` | 无人之马 | Riderless Horse | 240 | 40 | — | 30 | 100 | 0 | large | — | — | — | 0 | 320 | — |
| `hhes` | 剑士 | Swordsman | 135 | 0 | 2 | 20 | 420 | 2 | large | 12 | 13 | 90 | 1.35 | 270 | — |
| `hrdh` | 背负背包的马 | Pack Horse | 240 | 40 | — | 30 | 100 | 0 | large | — | — | — | 0 | 320 | — |
| `nbee` | 血精灵工程师 | Blood Elf Engineer | 75 | 0 | 1 | 15 | 220 | 0 | large | 7 | 8 | 90 | 3 | 240 | — |
| `nbel` | 血精灵中尉 | Blood Elf Lieutenant | 155 | 20 | 2 | 28 | 750 | 5 | large | 37 | 47 | 200 | 1.9 | 270 | — |
| `nemi` | 使者 | Emissary | 205 | 0 | 2 | 28 | 220 | 0 | medium | 8 | 13 | 600 | 2 | 270 | — |
| `nhea` | 弓箭手 | Archer | 130 | 10 | 2 | 20 | 310 | 0 | medium | 16 | 18 | 500 | 1.5 | 270 | — |
| `nhef` | 高等精灵 | High Elf | 0 | 0 | — | 10 | 15 | 0 | medium | — | — | — | 0 | 190 | — |
| `nhem` | 高等精灵 | High Elf | 0 | 0 | — | 10 | 15 | 0 | medium | — | — | — | 0 | 190 | — |
| `nhew` | 工人 | Worker | 75 | 0 | 1 | 15 | 220 | 0 | medium | 7 | 8 | 90 | 3 | 190 | — |
| `njks` | 监狱小卒 | Jailor Kassan | 85 | 0 | 1 | 20 | 240 | 0 | large | 39 | 44 | 100 | 1.35 | 270 | — |
| `nmdm` | 麦迪文 | Medivh | 185 | 0 | — | 22 | 280 | 0 | large | 9 | 24 | 600 | 1.1 | 240 | — |
| `nmed` | 麦迪文 | Medivh | 185 | 0 | — | 22 | 280 | 0 | large | 9 | 24 | 600 | 1.1 | 240 | — |
| `nser` | 西里诺克斯 | Searinox | 510 | 120 | 6 | 60 | 1250 | 0 | small | 25 | 100 | 500 | 1.1 | 280 | — |
| `hprt` | 传送门 | Portal | 0 | 0 | — | 1 | 100 | 0 | fort | — | — | — | 0 | — | — |

**英雄**（20 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `Hamg` | 大魔法师 | Archmage | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 8 | 600 | 2.13 | 320 | hkee, hcas |
| `Hblm` | bloodmage | Blood Mage | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 8 | 600 | 1.64 | 300 | hkee, hcas |
| `Hmkg` | 山丘之王 | Mountain King | 425 | 100 | 5 | 55 | 100 | 1 | hero | 2 | 12 | 100 | 2.22 | 270 | hkee, hcas |
| `Hpal` | 圣骑士 | Paladin | 425 | 100 | 5 | 55 | 100 | 2 | hero | 2 | 12 | 100 | 2.2 | 270 | hkee, hcas |
| `Hant` | 大魔法师 | Archmage | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 8 | 600 | 2.13 | 320 | hkee, hcas |
| `Hapm` | 圣骑士 | Paladin | 425 | 100 | — | 55 | 100 | 2 | hero | 24 | 34 | 100 | 2.2 | 270 | — |
| `Harf` | 圣骑士 | Paladin | 425 | 100 | — | 55 | 100 | 2 | hero | 24 | 34 | 100 | 2.2 | 270 | — |
| `Hart` | 圣骑士 | Paladin | 425 | 100 | — | 55 | 100 | 2 | hero | 2 | 12 | 100 | 2.2 | 270 | — |
| `Hdgo` | 圣骑士 | Paladin | 425 | 100 | — | 55 | 100 | 2 | hero | 2 | 12 | 100 | 2.2 | 270 | — |
| `Hhkl` | 圣骑士 | Paladin | 425 | 100 | — | 55 | 100 | 2 | hero | 2 | 12 | 100 | 2.2 | 270 | — |
| `Hjai` | 大魔法师 | Archmage | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 8 | 600 | 2.13 | 270 | — |
| `Hkal` | 血魔法师 | Blood Mage | 425 | 100 | — | 40 | 100 | 0 | hero | 2 | 8 | 600 | 2.13 | 270 | — |
| `Hlgr` | 黑暗骑士 | Dark Knight | 425 | 100 | — | 40 | 100 | 2 | hero | 2 | 12 | 100 | 2.2 | 270 | — |
| `Hmbr` | 山丘之王 | Mountain King | 425 | 100 | — | 55 | 100 | 1 | hero | 2 | 12 | 100 | 2.22 | 270 | — |
| `Hmgd` | 圣骑士 | Paladin | 425 | 100 | — | 55 | 100 | 2 | hero | 2 | 12 | 100 | 2.2 | 270 | — |
| `Hpb1` | 圣骑士 | Paladin | 425 | 100 | — | 55 | 100 | 2 | hero | 2 | 12 | 100 | 2.2 | 270 | — |
| `Hpb2` | 圣骑士 | Paladin | 425 | 100 | — | 55 | 100 | 2 | hero | 2 | 12 | 100 | 2.2 | 270 | — |
| `Huth` | 圣骑士 | Paladin | 425 | 100 | — | 55 | 100 | 2 | hero | 2 | 12 | 100 | 2.2 | 270 | — |
| `Hvwd` | 游侠 | Ranger | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 12 | 600 | 2.46 | 350 | — |
| `Hgam` | 幽灵大魔法师 | Ghostly Archmage | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 8 | 600 | 2.13 | 320 | — |

**升级**（21 个）

| id | 中文名 | 英文名 | 金 | 金/级 | 木 | 木/级 | 研究(s) | 研究/级 | 等级 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|
| `Rhme` | 铁剑术,钢剑术,毒剑术 | Iron Forged Swords,Steel Forged Swords,Mithril Forged Swords | 100 | 75 | 50 | 125 | 60 | 15 | 3 | hkee, hcas |
| `Rhra` | 黑火药,精练火药,终极火药 | Black Gunpowder,Refined Gunpowder,Imbued Gunpowder | 100 | 75 | 50 | 125 | 60 | 15 | 3 | hkee, hcas |
| `Rhhb` | 风暴战锤 | Storm Hammers | 125 | 0 | 225 | 0 | 45 | 0 | 1 | hcas |
| `Rhar` | 铁甲,钢甲,重金甲 | Iron Plating,Steel Plating,Mithril Plating | 125 | 25 | 75 | 100 | 60 | 15 | 3 | hkee, hcas |
| `Rhgb` | 飞行机器炸弹 | Flying Machine Bombs | 150 | 50 | 100 | 0 | 35 | 0 | 1 | hcas |
| `Rhac` | 加强型石工技术,高级石工技术,终极石工技术 | Improved Masonry,Advanced Masonry,Imbued Masonry | 100 | 25 | 25 | 25 | 60 | 15 | 3 | hkee, hcas |
| `Rhde` | 防御 | Defend | 150 | 0 | 100 | 0 | 45 | 0 | 1 | — |
| `Rhan` | 动物作战训练 | Animal War Training | 125 | 0 | 175 | 0 | 40 | 0 | 1 | hlum,hcas,hbla |
| `Rhpt` | 牧师专家训练,牧师大师训练 | Priest Adept Training,Priest Master Training | 100 | 0 | 50 | 100 | 60 | 15 | 2 | hcas |
| `Rhst` | 女巫专家训练,女巫大师训练 | Sorceress Adept Training,Sorceress Master Training | 100 | 0 | 50 | 100 | 60 | 15 | 2 | hcas |
| `Rhla` | 镶皮甲,加强型镶皮甲,龙甲 | Studded Leather Armor,Reinforced Leather Armor,Dragonhide Armor | 100 | 50 | 100 | 75 | 60 | 15 | 3 | hkee, hcas |
| `Rhri` | 长管火枪 | Long Rifles | 75 | 0 | 125 | 0 | 30 | 0 | 1 | hkee |
| `Rhlh` | 改进型伐木效率,高级伐木效率 | Improved Lumber Harvesting,Advanced Lumber Harvesting | 100 | 100 | 0 | 0 | 60 | 15 | 2 | hkee, hcas |
| `Rhse` | 魔法岗哨 | Magic Sentry | 50 | 0 | 50 | 0 | 30 | 0 | 1 | — |
| `Rhfl` | 照明弹 | Flare | 50 | 0 | 50 | 0 | 30 | 0 | 1 | hkee |
| `Rhss` | 控制魔法 | Control Magic | 75 | 0 | 75 | 0 | 45 | 0 | 1 | hvlt,hcas |
| `Rhrt` | 弹幕攻击 | Barrage | 50 | 0 | 150 | 0 | 40 | 0 | 1 | hcas |
| `Rhpm` | 背包技能 | Backpack | 50 | 0 | 25 | 0 | 20 | 0 | 1 | hvlt |
| `Rhfc` | 高射炮火 | Flak Cannons | 100 | 0 | 150 | 0 | 40 | 0 | 1 | hcas |
| `Rhfs` | 碎片攻击 | Fragmentation Shards | 50 | 0 | 100 | 0 | 40 | 0 | 1 | hcas |
| `Rhcd` | 乌云技能 | Cloud | 50 | 0 | 100 | 0 | 35 | 0 | 1 | hvlt |

## 2. 兽族

**建筑**（21 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 | 训练/研究 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `oalt` | altarofstorms | Altar of Storms | 180 | 50 | — | 60 | 900 | 5 | fort | — | — | — | — | — | — | Obla,Ofar,Otch,Oshd |
| `obar` | 兵营 | Barracks | 180 | 50 | — | 60 | 1200 | 5 | fort | — | — | — | — | — | — | ogru,ohun,otbk,ocat；Robs,Rotr,Robk,Robf |
| `obea` | 兽栏 | Beastiary | 145 | 140 | — | 60 | 1100 | 5 | fort | — | — | — | — | — | ostr | orai,okod,owyv,otbr；Roen,Rovs,Rwdm,Rolf |
| `ofor` | 战争磨坊 | War Mill | 205 | 0 | — | 70 | 1000 | 5 | fort | — | — | — | — | — | — | Rome,Roar,Rora,Rosp,Rorb |
| `ofrt` | 堡垒 | Fortress | 1025 | 565 | — | 140 | 2500 | 5 | fort | — | — | — | — | — | oalt | opeo；Ropg,Ropm |
| `ogre` | 大厅 | Great Hall | 385 | 185 | — | 150 | 1500 | 5 | fort | — | — | — | — | — | — | opeo；Ropg,Ropm |
| `oshy` | 兽族船坞 | Orc Shipyard | 50 | 0 | — | 60 | 1200 | 5 | fort | — | — | — | — | — | — | — |
| `osld` | 灵魂归宿 | Spirit Lodge | 150 | 150 | — | 70 | 800 | 5 | fort | — | — | — | — | — | ostr | oshm,odoc,ospm；Rowd,Rost,Rowt |
| `ostr` | 要塞 | Stronghold | 700 | 375 | — | 140 | 2000 | 5 | fort | — | — | — | — | — | — | opeo；Ropg,Ropm |
| `otrb` | 兽族地洞 | Orc Burrow | 160 | 40 | — | 50 | 600 | 5 | large | 23 | 27 | 700 | 4 | — | — | — |
| `otto` | 牛头人图腾 | Tauren Totem | 135 | 155 | — | 70 | 1200 | 5 | fort | — | — | — | — | — | ofrt,ofor | otau；Rows |
| `ovln` | 巫毒商店 | Voodoo Lounge | 130 | 30 | — | 60 | 500 | 5 | fort | — | — | — | 0 | — | — | — |
| `owtw` | 了望塔 | Watch Tower | 110 | 80 | — | 60 | 500 | 3 | large | 16 | 18 | 800 | 0.6 | — | ofor | — |
| `nbfl` | 血浴之泉 | Fountain of Blood | 50 | 0 | — | 3 | 150000 | 0 | fort | — | — | — | 0 | — | — | — |
| `ndfl` | 被污染的生命之泉 | Defiled Fountain of Life | 50 | 0 | — | 3 | 150000 | 0 | fort | — | — | — | 0 | — | — | — |
| `ndrb` | 龙之栖木 | Dragon Roost | 50 | 0 | — | 60 | 1200 | 5 | fort | — | — | — | 0 | — | — | nrwm |
| `npgf` | 猪圈农场 | Pig Farm | 115 | 40 | — | 45 | 500 | 5 | fort | — | — | — | 0 | — | — | — |
| `npgr` | 能量产生器 | Power Generator | 50 | 0 | — | 3 | 500 | 0 | fort | — | — | — | 0 | — | — | — |
| `nwc1` | 双足飞龙牢笼 | Wyvern Cage | 50 | 0 | — | 3 | 500 | 0 | fort | — | — | — | 0 | — | — | — |
| `nwc2` | 双足飞龙牢笼 | Wyvern Cage | 50 | 0 | — | 3 | 500 | 0 | fort | — | — | — | 0 | — | — | — |
| `ocbw` | 邪恶兽族地洞 | Fel Orc Burrow | 160 | 70 | — | 60 | 600 | 2 | large | 34 | 41 | 700 | 4 | — | — | — |

**单位**（47 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `nwad` | 观察守卫 | Watcher Ward | 0 | 0 | — | 1 | 200 | 0 | medium | — | — | — | — | — | — |
| `obot` | 兽族运输船 | Orc Transport Ship | 170 | 50 | 0 | 25 | 1500 | 0 | large | — | — | — | — | 320 | — |
| `ocat` | 粉碎者 | Demolisher | 220 | 50 | 4 | 40 | 425 | 2 | large | 72 | 89 | 1150 | 4.5 | 220 | ofor,ostr |
| `odes` | 兽族护卫舰 | Orc Frigate | 250 | 100 | 0 | 30 | 575 | 0 | small | 55 | 69 | 600 | 1.5 | 350 | — |
| `odoc` | 巨魔巫医 | Troll Witch Doctor | 145 | 25 | 2 | 30 | 315 | 0 | none | 10 | 14 | 600 | 1.75 | 270 | — |
| `oeye` | 岗哨守卫 | Sentry Ward | 0 | 0 | — | 1 | 200 | 0 | medium | — | — | — | — | — | — |
| `ogru` | 兽族步兵 | Grunt | 200 | 0 | 3 | 30 | 700 | 1 | large | 18 | 21 | 100 | 1.6 | 270 | — |
| `ohun` | 巨魔猎头者 | Troll Headhunter | 135 | 20 | 2 | 20 | 350 | 0 | medium | 23 | 27 | 450 | 2.31 | 270 | ofor |
| `ohwd` | 治疗守卫 | Healing Ward | 0 | 0 | — | 1 | 5 | 0 | medium | — | — | — | — | — | — |
| `okod` | 科多兽 | Kodo Beast | 255 | 60 | 4 | 30 | 1000 | 1 | none | 16 | 20 | 500 | 1.44 | 220 | ofor |
| `opeo` | 苦工 | Peon | 75 | 0 | 1 | 15 | 250 | 0 | medium | 7 | 8 | 90 | 3 | 190 | — |
| `orai` | 掠夺者 | Raider | 180 | 40 | 3 | 28 | 610 | 1 | medium | 23 | 27 | 100 | 1.85 | 350 | — |
| `oshm` | 萨满祭司 | Shaman | 130 | 20 | 2 | 30 | 335 | 0 | none | 8 | 9 | 600 | 2.1 | 270 | — |
| `osp1` | 毒蛇守卫 | Serpent Ward | 0 | 0 | — | 20 | 75 | 0 | large | 11 | 13 | 600 | 1.5 | 0 | — |
| `osp2` | 毒蛇守卫 | Serpent Ward | 0 | 0 | — | 20 | 135 | 0 | large | 23 | 26 | 600 | 1.5 | 0 | — |
| `osp3` | 毒蛇守卫 | Serpent Ward | 0 | 0 | — | 20 | 135 | 0 | large | 41 | 45 | 600 | 1.5 | 0 | — |
| `osp4` | 毒蛇守卫 | Serpent Ward | 0 | 0 | — | 20 | 135 | 0 | large | 41 | 45 | 600 | 1.5 | 0 | — |
| `ospm` | 灵魂行者 | Spirit Walker | 195 | 35 | 3 | 38 | 500 | 0 | none | — | — | — | — | 270 | — |
| `ospw` | 灵魂行者 | Spirit Walker | 195 | 35 | 3 | 38 | 500 | 0 | none | 17 | 22 | 400 | 1.75 | 270 | — |
| `osw1` | 幽魂之狼 | Spirit Wolf | 0 | 0 | — | 20 | 200 | 0 | large | 11 | 12 | 90 | 1 | 320 | — |
| `osw2` | 恐惧之狼 | Dire Wolf | 0 | 0 | — | 20 | 300 | 0 | large | 16 | 17 | 90 | 1 | 350 | — |
| `osw3` | 阴影之狼 | Shadow Wolf | 0 | 0 | — | 20 | 500 | 0 | large | 21 | 22 | 90 | 1 | 350 | — |
| `otau` | 牛头人 | Tauren | 280 | 80 | 5 | 44 | 1300 | 3 | large | 30 | 36 | 100 | 1.9 | 270 | otto |
| `otbk` | 巨魔狂暴战士 | Troll Berserker | 135 | 20 | 2 | 20 | 450 | 0 | medium | 23 | 27 | 450 | 2.31 | 270 | ofor |
| `otbr` | 巨魔蝙蝠骑士 | Troll Batrider | 160 | 40 | 2 | 28 | 325 | 0 | small | 13 | 15 | 300 | 1.8 | 320 | ovln |
| `otot` | 静止陷阱 | Stasis Trap | 0 | 0 | — | 1 | 100 | 0 | medium | — | — | — | — | — | — |
| `owyv` | 风骑士 | Wind Rider | 265 | 40 | 4 | 35 | 570 | 0 | small | 36 | 44 | 450 | 2 | 320 | — |
| `nchg` | 邪恶的兽族步兵 | Fel Orc Grunt | 200 | 0 | 3 | 28 | 780 | 1 | large | 23 | 27 | 100 | 1.2 | 270 | — |
| `nchr` | 邪恶的掠夺者 | Fel Orc Raider | 180 | 40 | 3 | 28 | 690 | 0 | small | 23 | 27 | 100 | 1.65 | 350 | — |
| `nchw` | 邪恶的巫师 | Fel Orc Warlock | 220 | 0 | 2 | 22 | 360 | 0 | medium | 21 | 29 | 600 | 1.75 | 270 | — |
| `nckb` | 邪恶的科多兽 | Fel Orc Kodo Beast | 255 | 60 | 4 | 40 | 900 | 1 | small | 16 | 20 | 500 | 1.2 | 220 | — |
| `ncpn` | 邪恶的苦工 | Fel Orc Peon | 70 | 0 | 1 | 15 | 320 | 0 | large | 7 | 8 | 90 | 3 | 190 | — |
| `negz` | 工程师加兹劳 | Engineer Gazlowe | 215 | 100 | 2 | 25 | 100 | 0 | large | — | — | — | 0 | 270 | — |
| `ngbl` | 地精爆破工 | Goblin Blaster | 375 | 100 | — | 50 | 600 | 3 | large | 34 | 61 | 200 | 1.4 | 240 | — |
| `nmsh` | 米纱 | Misha | 155 | 0 | 3 | 40 | 475 | 2 | large | 21 | 25 | 128 | 1.35 | 300 | — |
| `nspc` | 支柱 | Support Column | 50 | 0 | — | 3 | 50 | 0 | fort | — | — | — | 0 | — | — |
| `nw2w` | 兽族巫师 | Orc Warlock | 215 | 0 | 2 | 25 | 250 | 0 | large | 16 | 20 | 600 | 1.75 | 270 | — |
| `odkt` | 德拉克苏尔 | Drak'thul | 145 | 20 | 2 | 30 | 675 | 2 | medium | 28 | 37 | 600 | 1.8 | 270 | — |
| `ogrk` | 加索克 | Gar'thok | 200 | 0 | 3 | 30 | 700 | 1 | large | 18 | 21 | 100 | 1.6 | 270 | — |
| `ojgn` | 兽族魔力战舰 | Orc Juggernaught | 500 | 200 | 0 | 35 | 1000 | 5 | large | 78 | 105 | 900 | 2 | 270 | — |
| `omtg` | 马索格 | Mathog | 130 | 0 | 2 | 20 | 340 | 0 | large | 4 | 18 | 100 | 1.1 | 240 | — |
| `onzg` | 那滋盖尔 | Nazgrel | 180 | 40 | 3 | 28 | 610 | 0 | medium | 23 | 27 | 100 | 1.85 | 350 | — |
| `oosc` | 科多兽 | Kodo Beast | 195 | 35 | — | 30 | 330 | 0 | large | — | — | — | 0 | 180 | — |
| `oswy` | 灵魂飞龙 | Spirit Wyvern | 130 | 0 | 3 | 40 | 520 | 0 | small | — | — | — | 0 | 350 | — |
| `ovlj` | 沃尔京 | Vol'jin | 145 | 25 | 2 | 30 | 315 | 0 | none | 10 | 14 | 600 | 1.75 | 270 | — |
| `owar` | 兽族战争首领 | Orc Warchief | 130 | 0 | 2 | 20 | 340 | 0 | large | 4 | 18 | 100 | 1.1 | 240 | — |
| `ownr` | 双足飞龙 | Wyvern | 130 | 0 | 3 | 40 | 520 | 0 | small | 38 | 42 | 128 | 1.2 | 350 | — |

**英雄**（17 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `Obla` | 剑圣 | Blademaster | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 24 | 100 | 1.77 | 320 | ostr, ofrt |
| `Ofar` | 先知 | Far Seer | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 8 | 600 | 2.28 | 320 | ostr, ofrt |
| `Oshd` | 暗影猎手 | Shadow Hunter | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 8 | 600 | 2.28 | 320 | ostr, ofrt |
| `Otch` | 牛头人酋长 | Tauren Chieftain | 425 | 100 | 5 | 55 | 100 | 1 | hero | 2 | 12 | 128 | 2.05 | 270 | ostr, ofrt |
| `Nbbc` | 剑圣 | Blademaster | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 24 | 100 | 1.77 | 320 | — |
| `Nsjs` | 熊猫酒仙 | Pandaren Brewmaster | 425 | 100 | — | 55 | 100 | 1 | hero | 2 | 12 | 100 | 2.22 | 320 | — |
| `Ocbh` | 牛头人酋长 | Tauren Chieftain | 425 | 100 | — | 55 | 100 | 1 | hero | 2 | 12 | 128 | 2.05 | 250 | — |
| `Ocb2` | 牛头人酋长 | Tauren Chieftain | 425 | 100 | — | 55 | 100 | 1 | hero | 2 | 12 | 128 | 2.05 | 250 | — |
| `Odrt` | 先知 | Far Seer | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 8 | 600 | 2.28 | 320 | — |
| `Ogld` | 巫师 | Warlock | 425 | 100 | — | 55 | 100 | 2 | hero | 84 | 160 | 1500 | 2.28 | 270 | — |
| `Ogrh` | 剑圣 | Blademaster | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 24 | 100 | 1.77 | 320 | — |
| `Opgh` | 剑圣 | Blademaster | 425 | 100 | — | 55 | 100 | 0 | hero | 14 | 36 | 100 | 1.77 | 320 | — |
| `Orex` | 驯兽师 | Beastmaster | 425 | 100 | — | 40 | 100 | 1 | hero | 12 | 22 | 128 | 2.05 | 320 | — |
| `Orkn` | 暗影猎手 | Shadow Hunter | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 8 | 600 | 2.28 | 320 | — |
| `Osam` | 剑圣 | Blademaster | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 24 | 100 | 1.77 | 300 | — |
| `Otcc` | 牛头人酋长 | Tauren Chieftain | 425 | 100 | — | 55 | 100 | 1 | hero | 2 | 12 | 128 | 2.05 | 250 | — |
| `Othr` | 先知 | Far Seer | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 8 | 600 | 2.28 | 320 | — |

**升级**（19 个）

| id | 中文名 | 英文名 | 金 | 金/级 | 木 | 木/级 | 研究(s) | 研究/级 | 等级 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|
| `Rome` | 钢铁近战武器,金属近战武器,终极近战武器 | Steel Melee Weapons,Thorium Melee Weapons,Arcanite Melee Weapons | 100 | 50 | 75 | 100 | 60 | 15 | 3 | ostr, ofrt |
| `Rora` | 钢铁远程武器,金属远程武器,终极远程武器 | Steel Ranged Weapons,Thorium Ranged Weapons,Arcanite Ranged Weapons | 100 | 50 | 100 | 100 | 60 | 15 | 3 | ostr, ofrt |
| `Roar` | 钢铁护甲,金属护甲,终极护甲 | Steel Armor,Thorium Armor,Arcanite Armor | 150 | 75 | 75 | 150 | 60 | 15 | 3 | ostr, ofrt |
| `Rwdm` | 战鼓攻击力升级 | War Drums Damage Increase | 100 | 0 | 150 | 0 | 40 | 0 | 1 | ofrt,ofor |
| `Ropg` | 掠夺 | Pillage | 75 | 0 | 25 | 0 | 45 | 0 | 1 | — |
| `Robs` | 狂暴力量 | Berserker Strength | 50 | 0 | 150 | 0 | 40 | 0 | 1 | ostr |
| `Rows` | 粉碎 | Pulverize | 100 | 0 | 250 | 0 | 40 | 0 | 1 | — |
| `Roen` | 诱捕 | Ensnare | 50 | 0 | 75 | 0 | 40 | 0 | 1 | — |
| `Rovs` | 浸毒武器 | Envenomed Spears | 100 | 0 | 150 | 0 | 40 | 0 | 1 | ofrt |
| `Rowd` | 巫医专家训练,巫医大师训练 | Witch Doctor Adept Training,Witch Doctor Master Training | 100 | 0 | 50 | 100 | 60 | 15 | 2 | ofrt |
| `Rost` | 萨满祭司专家训练,萨满祭司大师训练 | Shaman Adept Training,Shaman Master Training | 100 | 0 | 50 | 100 | 60 | 15 | 2 | ofrt |
| `Rosp` | 尖刺障碍,中级尖刺障碍,高级尖刺障碍 | Spiked Barricades,Improved Spiked Barricades,Advanced Spiked Barricades | 25 | 25 | 75 | 100 | 60 | 15 | 3 | ostr, ofrt |
| `Rotr` | 巨魔再生,中级巨魔再生,高级巨魔再生 | Troll Regeneration,Improved Troll Regeneration,Advanced Troll Regeneration | 100 | 0 | 100 | 0 | 35 | 0 | 1 | ostr,ofor |
| `Rolf` | 液体炸弹 | Liquid Fire | 75 | 0 | 125 | 0 | 75 | 0 | 1 | ofrt,ovln |
| `Rowt` | 灵魂行者专家训练,灵魂行者大师训练 | Spirit Walker Adept Training,Spirit Walker Master Training | 100 | 0 | 50 | 100 | 60 | 15 | 2 | ofrt |
| `Rorb` | 加强型防御 | Reinforced Defenses | 50 | 0 | 200 | 0 | 60 | 0 | 1 | ofrt |
| `Robk` | 狂暴愤怒升级 | Berserker Upgrade | 75 | 0 | 175 | 0 | 40 | 0 | 1 | ofrt,ofor |
| `Ropm` | 背包技能 | Backpack | 50 | 0 | 25 | 0 | 20 | 0 | 1 | ovln |
| `Robf` | 燃烧之油 | Burning Oil | 50 | 0 | 150 | 0 | 30 | 0 | 1 | ofrt |

## 3. 不死

**建筑**（21 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 | 训练/研究 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `uaod` | 黑暗祭坛 | Altar of Darkness | 180 | 50 | — | 60 | 900 | 5 | fort | — | — | — | 0 | — | — | Udea,Ulic,Udre,Ucrl |
| `ubon` | 埋骨地 | Boneyard | 175 | 200 | — | 70 | 1500 | 5 | fort | — | — | — | 0 | — | unp2,usap | ufro；Rufb |
| `ugol` | 闹鬼金矿 | Haunted Gold Mine | 255 | 220 | — | 100 | 950 | 5 | fort | — | — | — | 0 | — | — | — |
| `ugrv` | 坟场 | Graveyard | 215 | 0 | — | 80 | 900 | 5 | fort | — | — | — | 0 | — | — | Rume,Ruar,Rura,Rucr |
| `unp1` | 亡者大厅 | Halls of the Dead | 575 | 210 | — | 140 | 1750 | 5 | fort | 11 | 12 | 800 | 1 | — | — | uaco；Rupm |
| `unp2` | 黑色城堡 | Black Citadel | 900 | 440 | — | 140 | 2000 | 5 | fort | 13 | 15 | 800 | 1 | — | uaod | uaco；Rupm |
| `unpl` | 大墓地 | Necropolis | 255 | 0 | — | 100 | 1500 | 5 | fort | — | — | — | — | — | — | uaco；Rupm |
| `usap` | 牺牲深渊 | Sacrificial Pit | 75 | 150 | — | 45 | 900 | 5 | fort | — | — | — | — | — | unp1 | — |
| `usep` | 地穴 | Crypt | 200 | 50 | — | 60 | 1300 | 5 | fort | — | — | — | — | — | — | ugho,ucry,ugar；Ruac,Ruwb,Rugf,Rusf,Rubu |
| `ushp` | 不死族船坞 | Undead Shipyard | 50 | 0 | — | 60 | 750 | 2 | fort | — | — | — | 0 | — | — | — |
| `uslh` | 屠宰场 | Slaughterhouse | 140 | 135 | — | 60 | 1200 | 5 | fort | — | — | — | — | — | unp1,ugrv | umtw,uabo,uobs；Rupc,Rusp,Ruex |
| `utod` | 诅咒神庙 | Temple of the Damned | 155 | 140 | — | 60 | 1100 | 5 | fort | — | — | — | — | — | unp1,ugrv | unec,uban；Rusl,Rusm |
| `utom` | 古墓废墟 | Tomb of Relics | 130 | 30 | — | 60 | 475 | 5 | fort | — | — | — | 0 | — | — | — |
| `uzg1` | 幽魂之塔 | Spirit Tower | 295 | 90 | — | 35 | 550 | 5 | fort | 27 | 32 | 700 | 1 | — | ugrv | — |
| `uzg2` | 蛛网怪塔 | Nerubian Tower | 250 | 70 | — | 30 | 550 | 5 | fort | 9 | 10 | 700 | 1 | — | — | — |
| `uzig` | 通灵塔 | Ziggurat | 150 | 50 | — | 50 | 550 | 5 | fort | — | — | — | — | — | — | — |
| `ngni` | 腐烂谷仓 | Infected Granary | 0 | 0 | — | 3 | 500 | 0 | fort | — | — | — | 0 | — | — | — |
| `nbsm` | 召唤底座之书 | Book of Summoning Pedestal | 50 | 0 | — | 3 | 50 | 0 | fort | — | — | — | 0 | — | — | — |
| `ndmg` | 恶魔之门 | Demon Gate | 50 | 0 | — | 3 | 2000 | 5 | fort | — | — | — | 0 | — | — | nfel,ninf,nbal |
| `nfrm` | 霜之哀伤底座 | Frostmourne Pedestal | 50 | 0 | — | 3 | 150000 | 0 | fort | — | — | — | 0 | — | — | — |
| `nshr` | 神殿 | Shrine | 50 | 0 | — | 3 | 1200 | 0 | fort | — | — | — | 0 | — | — | — |

**单位**（35 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `uabo` | 憎恶 | Abomination | 240 | 70 | 4 | 40 | 1175 | 2 | large | 33 | 39 | 128 | 1.9 | 270 | unp2 |
| `uaco` | 侍僧 | Acolyte | 75 | 0 | 1 | 15 | 220 | 0 | medium | 9 | 10 | 90 | 2.5 | 220 | — |
| `uban` | 女妖 | Banshee | 155 | 30 | 2 | 28 | 285 | 0 | none | 9 | 13 | 600 | 1.5 | 270 | — |
| `ubsp` | 破坏者 | Destroyer | 300 | 85 | 5 | 1 | 900 | 3 | small | 19 | 21 | 450 | 1.35 | 320 | — |
| `ucrm` | 钻入地下的穴居恶魔 | Burrowed Crypt Fiend | 215 | 40 | 3 | 30 | 550 | 0 | medium | — | — | — | 0 | — | ugrv |
| `ucry` | 穴居恶魔 | Crypt Fiend | 215 | 40 | 3 | 30 | 550 | 0 | medium | 26 | 31 | 550 | 2 | 270 | ugrv |
| `ucs1` | 腐尸甲虫 | Carrion Beetle | 0 | 0 | — | 20 | 140 | 2 | large | 8 | 9 | 90 | 1.5 | 270 | — |
| `ucs2` | 腐尸甲虫 | Carrion Beetle | 0 | 0 | — | 20 | 275 | 2 | large | 15 | 18 | 90 | 1.5 | 270 | — |
| `ucs3` | 腐尸甲虫 | Carrion Beetle | 0 | 0 | — | 20 | 410 | 2 | large | 22 | 27 | 90 | 1.5 | 270 | — |
| `ucsB` | 钻入地下的腐尸甲虫 | Burrowed Carrion Beetle | 0 | 0 | — | 20 | 275 | 2 | large | — | — | — | 0 | — | — |
| `ucsC` | 钻入地下的腐尸甲虫 | Burrowed Carrion Beetle | 0 | 0 | — | 20 | 410 | 2 | large | — | — | — | 0 | — | — |
| `ufro` | 冰霜巨龙 | Frost Wyrm | 385 | 120 | 7 | 65 | 1350 | 1 | small | 93 | 115 | 300 | 3 | 270 | — |
| `ugar` | 石像鬼 | Gargoyle | 185 | 30 | 2 | 35 | 410 | 3 | none | 61 | 70 | 128 | 1.4 | 350 | ugrv,unp1 |
| `ugho` | 食尸鬼 | Ghoul | 120 | 0 | 2 | 18 | 340 | 0 | large | 12 | 14 | 90 | 1.3 | 270 | — |
| `ugrm` | 石像形态下的石像鬼 | Stone Form Gargoyle | 185 | 30 | 2 | 35 | 410 | 15 | none | — | — | — | 0 | — | ugrv,unp2 |
| `uloc` | 蝗虫 | Locust | 0 | 0 | — | 20 | 65 | 0 | small | 13 | 14 | 10 | 1 | 400 | — |
| `umtw` | 绞肉车 | Meat Wagon | 230 | 50 | 4 | 36 | 380 | 2 | large | 71 | 88 | 1150 | 4 | 220 | — |
| `unec` | 不死族巫师 | Necromancer | 145 | 20 | 2 | 24 | 305 | 0 | none | 8 | 9 | 600 | 1.8 | 270 | — |
| `uobs` | 十胜石雕像 | Obsidian Statue | 200 | 35 | 3 | 35 | 550 | 4 | large | 7 | 8 | 575 | 2.1 | 270 | utom |
| `uplg` | 疾病云雾 | Disease Cloud | 0 | 0 | — | 1 | 100 | 0 | medium | — | — | — | 0 | — | — |
| `ushd` | 阴影 | Shade | 0 | 0 | 1 | 15 | 125 | 0 | medium | — | — | — | 0 | 350 | — |
| `uske` | 骷髅战士 | Skeleton Warrior | 0 | 0 | — | 18 | 180 | 1 | large | 14 | 15 | 90 | 2 | 270 | — |
| `uskm` | 骷髅魔法师 | Skeletal Mage | 0 | 0 | — | 30 | 230 | 0 | medium | 11 | 12 | 500 | 1.5 | 270 | — |
| `uubs` | 不死族战舰 | Undead Battleship | 500 | 200 | 0 | 35 | 1000 | 5 | large | 78 | 105 | 900 | 2 | 270 | — |
| `nzom` | 僵尸 | Zombie | 85 | 0 | 1 | 20 | 240 | 0 | medium | 10 | 11 | 100 | 1.35 | 270 | — |
| `uabc` | 憎恶 | Abomination | 240 | 70 | 4 | 45 | 1080 | 2 | small | 33 | 39 | 128 | 1.9 | 270 | unp2 |
| `uarb` | 飞艇 | Sky Barge | 240 | 60 | — | 30 | 500 | 0 | small | — | — | — | 0 | 270 | — |
| `ubdd` | 萨皮洛恩 | Sapphiron | 385 | 120 | 7 | 80 | 1100 | 0 | small | 85 | 105 | 300 | 3 | 270 | — |
| `ubdr` | 萨皮洛恩 | Sapphiron | 595 | 200 | 8 | 100 | 1800 | 6 | small | 48 | 81 | 500 | 1.5 | 300 | — |
| `ubot` | 不死族运输船 | Undead Transport Ship | 170 | 50 | 0 | 25 | 1500 | 0 | large | — | — | — | — | 320 | — |
| `udes` | 不死族族护卫舰 | Undead Frigate | 250 | 100 | 0 | 30 | 575 | 0 | small | 55 | 69 | 600 | 1.5 | 350 | — |
| `uktg` | 克尔苏加德 | Kel'Thuzad | 195 | 0 | — | 30 | 280 | 0 | large | — | — | — | 0 | 240 | — |
| `uktn` | 克尔苏加德 | Kel'Thuzad | 195 | 0 | — | 30 | 280 | 0 | large | 9 | 12 | 600 | 1.8 | 240 | — |
| `uswb` | 追风之西尔瓦娜斯 | Sylvanas Windrunner | 225 | 0 | 3 | 35 | 400 | 3 | medium | 21 | 29 | 500 | 1.4 | 270 | — |
| `nzlc` | 巫妖王 | Lich King | 0 | 0 | — | 1 | 100 | 0 | fort | — | — | — | 0 | — | — |

**英雄**（21 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `Ucrl` | cryptlord | Crypt Lord | 425 | 100 | 5 | 55 | 25 | 0 | hero | 2 | 8 | 128 | 1.9 | 270 | unp1, unp2 |
| `Udea` | 死亡骑士 | Death Knight | 425 | 100 | 5 | 55 | 100 | 1 | hero | 2 | 12 | 100 | 2.33 | 320 | unp1, unp2 |
| `Udre` | 恐惧魔王 | Dreadlord | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 12 | 100 | 1.8 | 270 | unp1, unp2 |
| `Ulic` | 巫妖 | Lich | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 8 | 600 | 1.9 | 270 | unp1, unp2 |
| `Nklj` | 巫师 | Warlock | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 12 | 100 | 1.8 | 270 | — |
| `Nkjx` | 巫师 | Warlock | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 12 | 100 | 1.8 | 270 | — |
| `Nmag` | 深渊魔王 | Pit Lord | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 12 | 200 | 2.05 | 270 | — |
| `Nman` | 深渊魔王 | Pit Lord | 425 | 100 | — | 60 | 4250 | 0 | hero | 15 | 22 | 200 | 1.3 | 250 | — |
| `Npld` | 深渊魔王 | Pit Lord | 425 | 100 | — | 55 | 100 | 0 | hero | 12 | 22 | 128 | 2.05 | 250 | — |
| `Uanb` | 地穴领主 | Crypt Lord | 425 | 100 | — | 55 | 25 | 0 | hero | 2 | 8 | 128 | 1.9 | 270 | — |
| `Ubal` | 恐惧魔王 | Dreadlord | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 12 | 100 | 1.8 | 270 | — |
| `Uclc` | 巫妖 | Lich | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 8 | 600 | 1.9 | 270 | — |
| `Udth` | 恐惧魔王 | Dreadlord | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 12 | 100 | 1.8 | 270 | — |
| `Uear` | 死亡骑士 | Death Knight | 425 | 100 | — | 40 | 100 | 2 | hero | 2 | 12 | 100 | 2.33 | 320 | — |
| `Uktl` | 巫妖 | Lich | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 8 | 600 | 1.9 | 270 | — |
| `Umal` | 恐惧魔王 | Dreadlord | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 12 | 100 | 1.8 | 270 | — |
| `Usyl` | 黑暗游侠 | Dark Ranger | 425 | 100 | — | 40 | 100 | 0 | hero | 2 | 12 | 600 | 2.46 | 320 | — |
| `Utic` | 恐惧魔王 | Dreadlord | 425 | 100 | — | 55 | 100 | 0 | divine | 2 | 12 | 100 | 1.8 | 270 | — |
| `Uvar` | 恐惧魔王 | Dreadlord | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 12 | 100 | 1.8 | 270 | — |
| `Uvng` | 恐惧魔王 | Dreadlord | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 12 | 100 | 1.8 | 270 | — |
| `Uwar` | 巫师 | Warlock | 425 | 100 | — | 55 | 2000 | 0 | divine | 6 | 120 | 600 | 2 | 320 | — |

**升级**（18 个）

| id | 中文名 | 英文名 | 金 | 金/级 | 木 | 木/级 | 研究(s) | 研究/级 | 等级 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|
| `Rume` | 邪恶力量,中级邪恶力量,高级邪恶力量 | Unholy Strength,Improved Unholy Strength,Advanced Unholy Strength | 125 | 75 | 50 | 100 | 60 | 15 | 3 | unp1, unp2 |
| `Rura` | 生物攻击,中级生物攻击,高级生物攻击 | Creature Attack,Improved Creature Attack,Advanced Creature Attack | 150 | 50 | 50 | 75 | 60 | 15 | 3 | unp1, unp2 |
| `Ruar` | 邪恶装甲,中级邪恶装甲,高级邪恶装甲 | Unholy Armor,Improved Unholy Armor,Advanced Unholy Armor | 125 | 75 | 50 | 100 | 60 | 15 | 3 | unp1, unp2 |
| `Ruac` | 吞食尸体 | Cannibalize | 75 | 0 | 0 | 0 | 30 | 0 | 1 | — |
| `Rugf` | 食尸鬼狂热 | Ghoul Frenzy | 100 | 0 | 150 | 0 | 45 | 0 | 1 | ugrv,unp2 |
| `Ruwb` | 蛛网 | Web | 150 | 0 | 150 | 0 | 30 | 0 | 1 | ugrv,unp1 |
| `Rusf` | 石像形态 | Stone Form | 75 | 0 | 150 | 0 | 40 | 0 | 1 | ugrv,unp2 |
| `Rune` | 不死族巫师专家训练,不死族巫师大师训练 | Necromancer Adept Training,Necromancer Master Training | 100 | 0 | 50 | 100 | 30 | 15 | 2 | unp2 |
| `Ruba` | 女妖专家训练,女妖大师训练 | Banshee Adept Training,Banshee Master Training | 100 | 0 | 50 | 100 | 60 | 15 | 2 | unp2 |
| `Rufb` | 冰冻喷吐 | Freezing Breath | 150 | 0 | 275 | 0 | 60 | 0 | 1 | — |
| `Rusl` | 骨质增强术 | Skeletal Longevity | 50 | 0 | 75 | 0 | 15 | 0 | 1 | — |
| `Rucr` | 生物甲壳,中级生物甲壳,高级生物甲壳 | Creature Carapace,Improved Creature Carapace,Advanced Creature Carapace | 150 | 50 | 75 | 125 | 60 | 15 | 3 | unp1, unp2 |
| `Rupc` | 疾病云雾 | Disease Cloud | 100 | 0 | 200 | 0 | 45 | 0 | 1 | unp2 |
| `Rusm` | 骷髅法术 | Skeletal Mastery | 125 | 0 | 150 | 0 | 30 | 0 | 1 | unp2 |
| `Rubu` | 钻地 | Burrow | 75 | 0 | 75 | 0 | 45 | 0 | 1 | unp1,ugrv |
| `Rusp` | Rusp | Destroyer Form | 75 | 0 | 150 | 0 | 60 | 0 | 1 | unp2,utom |
| `Ruex` | 挖掘尸体 | Exhume Corpses | 75 | 0 | 50 | 0 | 20 | 0 | 1 | unp1 |
| `Rupm` | 背包技能 | Backpack | 50 | 0 | 25 | 0 | 20 | 0 | 1 | utom |

## 4. 暗夜

**建筑**（31 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 | 训练/研究 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `eaoe` | 知识古树 | Ancient of Lore | 155 | 145 | — | 70 | 900 | 2 | fort | 41 | 50 | 128 | 2.5 | 40 | etoa,edob | edry,edoc,emtg；Resi,Redc,Rers,Rehs,Reeb |
| `eaom` | 战争古树 | Ancient of War | 150 | 60 | — | 60 | 1000 | 2 | fort | 45 | 55 | 128 | 2.5 | 40 | — | earc,esen,ebal；Resc,Reib,Remk,Remg,Repb |
| `eaow` | 风之古树 | Ancient of Wind | 150 | 140 | — | 60 | 900 | 2 | fort | 38 | 46 | 128 | 2.5 | 40 | etoa | ehip,edot,efdr；Redt,Reht,Reec |
| `eate` | 长者祭坛 | Altar of Elders | 180 | 50 | — | 60 | 900 | 5 | fort | — | — | — | — | — | — | Edem,Ekee,Emoo,Ewar |
| `eden` | 奇迹古树 | Ancient of Wonders | 90 | 30 | — | 60 | 450 | 2 | fort | 21 | 25 | 128 | 2.5 | 40 | — | — |
| `edob` | 猎手大厅 | Hunter's Hall | 210 | 100 | — | 60 | 1100 | 5 | fort | — | — | — | — | — | etol | Resm,Rema,Resw,Rerh,Reuv,Rews |
| `edos` | 奇美拉栖木 | Chimaera Roost | 140 | 190 | — | 80 | 1200 | 5 | fort | — | — | — | — | — | etoe,eaow | echm；Recb |
| `egol` | 被缠绕的金矿 | Entangled Gold Mine | 0 | 0 | — | 60 | 800 | 2 | fort | — | — | — | — | — | — | — |
| `emow` | 月亮井 | Moon Well | 180 | 40 | — | 50 | 600 | 5 | fort | — | — | — | — | — | — | — |
| `eshy` | 暗夜精灵族船坞 | Night Elf Shipyard | 50 | 0 | — | 60 | 1200 | 5 | fort | — | — | — | — | — | — | — |
| `etoa` | 远古之树 | Tree of Ages | 660 | 365 | — | 140 | 1700 | 2 | fort | 49 | 60 | 128 | 2.5 | 40 | — | ewsp；Renb,Repm |
| `etoe` | 永恒之树 | Tree of Eternity | 990 | 565 | — | 140 | 2000 | 2 | fort | 60 | 74 | 128 | 2.5 | 40 | eate | ewsp；Renb,Repm |
| `etol` | 生命之树 | Tree of Life | 340 | 185 | — | 120 | 1300 | 2 | fort | 41 | 50 | 128 | 2.5 | 40 | — | ewsp；Renb,Repm |
| `etrp` | 远古守护者 | Ancient Protector | 135 | 80 | — | 60 | 600 | 1 | fort | 26 | 33 | 128 | 1.5 | 40 | edob | — |
| `nbwd` | 兽穴 | Barrow Den | 210 | 100 | — | 60 | 1100 | 2 | fort | — | — | — | 0 | — | — | — |
| `ncap` | 远古守护者 | Corrupted Ancient Protector | 240 | 130 | — | 70 | 500 | 2 | fort | 34 | 41 | 128 | 1.5 | 40 | edob | — |
| `ncaw` | 战争古树 | Corrupted Ancient of War | 255 | 70 | — | 70 | 800 | 2 | fort | 45 | 55 | 128 | 2.5 | 40 | — | — |
| `ncta` | 远古之树 | Corrupted Tree of Ages | 270 | 80 | — | 60 | 2000 | 2 | fort | 49 | 60 | 128 | 2.5 | 40 | — | — |
| `ncte` | 永恒之树 | Corrupted Tree of Eternity | 995 | 200 | — | 80 | 2500 | 2 | fort | 60 | 74 | 128 | 2.5 | 40 | — | — |
| `nctl` | 生命之树 | Corrupted Tree of Life | 385 | 0 | — | 110 | 1500 | 2 | fort | 41 | 50 | 128 | 2.5 | 40 | — | — |
| `nfnp` | 威力之泉 | Fountain of Power | 50 | 0 | — | 3 | 150000 | 0 | fort | — | — | — | 0 | — | — | — |
| `nfv0` | 暗夜精灵族渔村 | Night Elf Fishing Village | 50 | 0 | — | 3 | 1200 | 0 | fort | — | — | — | 0 | — | — | — |
| `nfv1` | 暗夜精灵族渔村 | Night Elf Fishing Village | 50 | 0 | — | 3 | 1200 | 0 | fort | — | — | — | 0 | — | — | — |
| `nfv2` | 暗夜精灵族渔村 | Night Elf Fishing Village | 50 | 0 | — | 3 | 1200 | 0 | fort | — | — | — | 0 | — | — | — |
| `nfv3` | 暗夜精灵族渔村 | Night Elf Fishing Village | 50 | 0 | — | 3 | 1200 | 0 | fort | — | — | — | 0 | — | — | — |
| `nfv4` | 暗夜精灵族渔村 | Night Elf Fishing Village | 50 | 0 | — | 3 | 1200 | 0 | fort | — | — | — | 0 | — | — | — |
| `ngob` | 魔法宝石塔 | Enchanted Gemstone Obelisk | 50 | 0 | — | 3 | 150000 | 0 | fort | — | — | — | 0 | — | — | — |
| `nhcn` | 半神赛纳留斯之角 | Horn of Cenarius Pedestal | 50 | 0 | — | 3 | 150000 | 0 | fort | — | — | — | 0 | — | — | — |
| `nvr0` | 暗夜精灵族渔村 | Night Elf Fishing Village | 50 | 0 | — | 3 | 1200 | 0 | fort | — | — | — | 0 | — | — | — |
| `nvr1` | 暗夜精灵族渔村 | Night Elf Fishing Village | 50 | 0 | — | 3 | 1200 | 0 | fort | — | — | — | 0 | — | — | — |
| `nvr2` | 暗夜精灵族渔村 | Night Elf Fishing Village | 50 | 0 | — | 3 | 1200 | 0 | fort | — | — | — | 0 | — | — | — |

**单位**（30 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `earc` | 弓箭手 | Archer | 130 | 10 | 2 | 20 | 245 | 0 | medium | 16 | 18 | 500 | 1.5 | 270 | — |
| `ebal` | 投刃车 | Glaive Thrower | 210 | 65 | 3 | 48 | 300 | 2 | large | 36 | 53 | 1150 | 3.5 | 220 | edob |
| `ebsh` | 暗夜精灵族战舰 | Night Elf Battleship | 500 | 200 | 0 | 35 | 1000 | 5 | large | 78 | 105 | 900 | 2 | 270 | — |
| `echm` | 奇美拉 | Chimaera | 330 | 70 | 5 | 60 | 1000 | 2 | small | 45 | 55 | 850 | 2.5 | 250 | — |
| `edcm` | 利爪德鲁伊 | Druid of the Claw | 255 | 80 | 4 | 30 | 810 | 3 | large | 27 | 32 | 100 | 1.5 | 270 | etoa |
| `edes` | 暗夜精灵族护卫舰 | Night Elf Frigate | 250 | 100 | 0 | 30 | 575 | 0 | small | 55 | 69 | 600 | 1.5 | 350 | — |
| `edoc` | 利爪德鲁伊 | Druid of the Claw | 255 | 80 | 4 | 35 | 430 | 1 | large | 19 | 22 | 100 | 1.5 | 270 | etoa |
| `edot` | 猛禽德鲁伊 | Druid of the Talon | 135 | 20 | 2 | 22 | 300 | 0 | none | 11 | 13 | 600 | 1.6 | 270 | — |
| `edry` | 树妖 | Dryad | 145 | 60 | 3 | 30 | 435 | 0 | none | 17 | 19 | 500 | 2 | 350 | — |
| `edtm` | 猛禽德鲁伊 | Druid of the Talon | 135 | 20 | 2 | 22 | 300 | 0 | none | 35 | 41 | 600 | 1.75 | 350 | — |
| `efdr` | 精灵龙 | Faerie Dragon | 155 | 25 | 2 | 25 | 450 | 0 | small | 14 | 16 | 300 | 1.75 | 350 | eden |
| `efon` | 树人 | Treant | 0 | 0 | — | 30 | 300 | 0 | large | 15 | 17 | 100 | 1.75 | 220 | — |
| `ehip` | 角鹰兽 | Hippogryph | 160 | 20 | 2 | 30 | 525 | 0 | none | 50 | 57 | 128 | 1.05 | 400 | — |
| `ehpr` | 角鹰兽骑士 | Hippogryph Rider | 290 | 30 | 4 | 1 | 765 | 1 | small | 16 | 18 | 400 | 1.1 | 350 | — |
| `emtg` | 山岭巨人 | Mountain Giant | 425 | 100 | 7 | 50 | 1600 | 4 | medium | 28 | 40 | 128 | 2.5 | 270 | etoa,eden |
| `esen` | 女猎手 | Huntress | 195 | 20 | 3 | 30 | 600 | 2 | none | 16 | 18 | 225 | 1.8 | 350 | edob |
| `espv` | 复仇天神 | Avatar of Vengeance | 0 | 0 | — | 20 | 1200 | 2 | large | 25 | 36 | 450 | 1.35 | 320 | — |
| `even` | 复仇之魂 | Spirit of Vengeance | 0 | 0 | — | 20 | 500 | 5 | large | 17 | 21 | 450 | 1.35 | 270 | — |
| `ewsp` | 小精灵 | Wisp | 60 | 0 | 1 | 14 | 120 | 0 | medium | — | — | — | — | 270 | — |
| `now2` | 猫头鹰侦察者 | Owl Scout | 0 | 0 | — | 1 | 40 | 0 | medium | — | — | — | 0 | 350 | — |
| `now3` | 猫头鹰侦察者 | Owl Scout | 0 | 0 | — | 1 | 40 | 0 | medium | — | — | — | 0 | 400 | — |
| `nowl` | 猫头鹰侦察者 | Owl Scout | 0 | 0 | — | 1 | 40 | 0 | medium | — | — | — | 0 | 270 | — |
| `eilw` | 囚车 | Prison Wagon | 195 | 35 | — | 30 | 330 | 0 | large | — | — | — | 0 | 180 | — |
| `enec` | 暗夜精灵信使 | Night Elf Runner | 0 | 0 | — | 10 | 15 | 0 | medium | — | — | — | 0 | 190 | — |
| `ensh` | 娜萨 | Naisha | 195 | 20 | 3 | 30 | 700 | 3 | large | 27 | 31 | 225 | 1.8 | 350 | — |
| `eshd` | 塞恩德里斯 | Shandris | 215 | 20 | 2 | 20 | 450 | 0 | medium | 27 | 32 | 600 | 1.3 | 270 | — |
| `etrs` | 暗夜精灵族运输船 | Night Elf Transport Ship | 170 | 50 | 0 | 25 | 1500 | 0 | large | — | — | — | — | 320 | — |
| `nssn` | 守望者 | Warden | 195 | 20 | 3 | 30 | 550 | 2 | large | 9 | 16 | 650 | 1 | 300 | — |
| `nthr` | 萨里法斯 | Tharifas | 510 | 150 | 6 | 70 | 800 | 5 | small | 54 | 93 | 500 | 1.5 | 300 | — |
| `nwat` | 岗哨 | Sentry | 140 | 0 | 2 | 25 | 300 | 1 | large | 10 | 11 | 100 | 1.6 | 280 | — |

**英雄**（17 个）

| id | 中文名 | 英文名 | 金 | 木 | 口粮 | 建造(s) | HP | 护甲 | 护甲类型 | 最小伤害 | 最大伤害 | 射程 | 攻速(s) | 移速 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `Edem` | 恶魔猎手 | Demon Hunter | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 24 | 100 | 1.7 | 320 | etoa, etoe |
| `Edmm` | 恶魔猎手 | Demon Hunter | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 24 | 600 | 1.6 | 320 | etoa, etoe |
| `Ekee` | 丛林守护者 | Keeper of the Grove | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 8 | 600 | 2.18 | 320 | etoa, etoe |
| `Emoo` | 月之女祭司 | Priestess of the Moon | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 12 | 600 | 2.46 | 320 | etoa, etoe |
| `Ewar` | 守望者 | Warden | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 22 | 100 | 2.05 | 320 | etoa, etoe |
| `Ecen` | 半神人 | Demigod | 425 | 100 | — | 55 | 2675 | 0 | divine | 48 | 104 | 1000 | 2 | 400 | — |
| `Eevi` | 恶魔猎手 | Demon Hunter | 425 | 100 | — | 40 | 100 | 0 | hero | 2 | 24 | 100 | 1.7 | 320 | — |
| `Eevm` | 恶魔猎手 | Demon Hunter | 425 | 100 | — | 40 | 100 | 0 | hero | 14 | 36 | 600 | 1.6 | 320 | — |
| `Efur` | 丛林守护者 | Keeper of the Grove | 425 | 0 | — | 55 | 100 | 2 | hero | 2 | 8 | 600 | 2.18 | 270 | — |
| `Eidm` | 恶魔猎手 | Demon Hunter | 425 | 100 | — | 55 | 100 | 0 | hero | 14 | 36 | 600 | 1.6 | 320 | — |
| `Eill` | 恶魔猎手 | Demon Hunter | 425 | 100 | — | 55 | 100 | 0 | hero | 2 | 24 | 100 | 1.7 | 320 | — |
| `Eilm` | 恶魔猎手 | Demon Hunter | 425 | 100 | — | 55 | 100 | 0 | hero | 14 | 36 | 600 | 1.6 | 320 | — |
| `Ekgg` | 丛林守护者 | Keeper of the Grove | 425 | 100 | 5 | 55 | 100 | 0 | hero | 2 | 8 | 600 | 2.18 | 320 | — |
| `Emfr` | 丛林守护者 | Keeper of the Grove | 425 | 0 | — | 40 | 100 | 2 | hero | 2 | 8 | 600 | 2.18 | 320 | — |
| `Emns` | 丛林守护者 | Keeper of the Grove | 425 | 100 | — | 55 | 100 | 2 | hero | 2 | 8 | 600 | 2.18 | 270 | — |
| `Etyr` | 月之女祭司 | Priestess of the Moon | 425 | 100 | — | 40 | 100 | 0 | hero | 2 | 12 | 600 | 2.46 | 320 | — |
| `Ewrd` | 守望者 | Warden | 425 | 100 | — | 40 | 100 | 0 | hero | 2 | 22 | 100 | 2.05 | 320 | — |

**升级**（22 个）

| id | 中文名 | 英文名 | 金 | 金/级 | 木 | 木/级 | 研究(s) | 研究/级 | 等级 | 前置 |
|---|---|---|---|---|---|---|---|---|---|---|
| `Resm` | 月之力量,中级月之力量,高级月之力量 | Strength of the Moon,Improved Strength of the Moon,Advanced Strength of the Moon | 125 | 50 | 75 | 100 | 60 | 15 | 3 | etoa, etoe |
| `Resw` | 野性力量,中级野性力量,高级野性力量 | Strength of the Wild,Improved Strength of the Wild,Advanced Strength of the Wild | 100 | 75 | 75 | 100 | 60 | 15 | 3 | etoa, etoe |
| `Rema` | 月之护甲,中级月之护甲,高级月之护甲 | Moon Armor,Improved Moon Armor,Advanced Moon Armor | 150 | 50 | 75 | 75 | 60 | 15 | 3 | etoa, etoe |
| `Rerh` | 加强隐藏,中级加强隐藏,高级加强隐藏 | Reinforced Hides,Improved Reinforced Hides,Advanced Reinforced Hides | 150 | 50 | 50 | 100 | 60 | 15 | 3 | etoa, etoe |
| `Reuv` | 夜视能力 | Ultravision | 50 | 0 | 50 | 0 | 45 | 0 | 1 | — |
| `Renb` | 自然的祝福 | Nature's Blessing | 150 | 0 | 200 | 0 | 60 | 0 | 1 | etoa |
| `Resc` | 哨兵 | Sentinel | 100 | 0 | 100 | 0 | 20 | 0 | 1 | edob,etoa |
| `Remg` | 升级月刃 | Upgrade Moon Glaive | 100 | 0 | 150 | 0 | 35 | 0 | 1 | edob,etoe |
| `Reib` | 硬弓 | Improved Bows | 50 | 0 | 100 | 0 | 35 | 0 | 1 | etoa |
| `Remk` | 射击术 | Marksmanship | 100 | 0 | 175 | 0 | 40 | 0 | 1 | edob,etoe |
| `Redt` | 猛禽德鲁伊专家训练,猛禽德鲁伊大师训练 | Druid of the Talon Adept Training,Druid of the Talon Master Training | 100 | 0 | 50 | 100 | 60 | 15 | 2 | etoe |
| `Redc` | 利爪德鲁伊专家训练,利爪德鲁伊大师训练 | Druid of the Claw Adept Training,Druid of the Claw Master Training | 100 | 0 | 50 | 100 | 25 | 10 | 2 | etoe |
| `Resi` | 驱逐魔法 | Abolish Magic | 50 | 0 | 50 | 0 | 45 | 0 | 1 | — |
| `Recb` | 腐蚀喷吐 | Corrosive Breath | 125 | 0 | 225 | 0 | 40 | 0 | 1 | — |
| `Reht` | 驯服角鹰兽 | Hippogryph Taming | 75 | 0 | 75 | 0 | 30 | 0 | 1 | — |
| `Repb` | 穿刺剑刃 | Vorpal Blades | 125 | 0 | 100 | 0 | 60 | 0 | 1 | etoa,edob |
| `Rers` | 抗性皮肤 | Resistant Skin | 50 | 0 | 100 | 0 | 75 | 0 | 1 | etoe,eden |
| `Rehs` | 硬化皮肤 | Hardened Skin | 100 | 0 | 175 | 0 | 40 | 0 | 1 | etoe,eden |
| `Reeb` | 利爪之痕 | Mark of the Claw | 25 | 0 | 100 | 0 | 20 | 0 | 1 | Redc |
| `Reec` | 猛禽之痕 | Mark of the Talon | 25 | 0 | 100 | 0 | 20 | 0 | 1 | Redt |
| `Rews` | 月井之春 | Well Spring | 75 | 0 | 150 | 0 | 30 | 0 | 1 | etoe |
| `Repm` | 背包技能 | Backpack | 50 | 0 | 25 | 0 | 20 | 0 | 1 | eden |

## 5. 其他版本相对 1.27 的差异

### 1.30.4 相对 1.27 的差异

（该版本的数据源没有 `*func.txt`，前置差异不比较）

- `Hmkg` Mountain King：移速 270 → 290
- `Hpal` Paladin：攻速(s) 2.2 → 2；移速 270 → 290
- `hgyr` Flying Machine：金 90 → 100；HP 200 → 250；最小伤害 14 → 18；最大伤害 15 → 19
- `hmtt` Siege Engine：口粮 3 → 4
- `hrif` Rifleman：攻速(s) 1.5 → 1.35
- `hrtt` Siege Engine：口粮 3 → 4
- `hwat` Water Elemental：HP 525 → 500；最小伤害 18 → 19；最大伤害 22 → 23
- `hwt2` Water Elemental：HP 675 → 625；最小伤害 31 → 33；最大伤害 39 → 41
- `hwt3` Water Elemental：HP 900 → 825；最小伤害 41 → 44；最大伤害 49 → 52
- `hctw` Cannon Tower：金 200 → 150；建造(s) 75 → 65
- `Otch` Tauren Chieftain：移速 270 → 290
- `ohun` Troll Headhunter：金 135 → 140；HP 350 → 375；射程 450 → 550
- `oshm` Shaman：HP 335 → 350；最小伤害 8 → 10；最大伤害 9 → 11
- `osp1` Serpent Ward：HP 75 → 90；最小伤害 11 → 14；最大伤害 13 → 16
- `osp2` Serpent Ward：HP 135 → 165；最小伤害 23 → 27；最大伤害 26 → 30
- `osp3` Serpent Ward：HP 135 → 200；最小伤害 41 → 48；最大伤害 45 → 52
- `osw1` Spirit Wolf：HP 200 → 250
- `osw2` Dire Wolf：HP 300 → 350
- `otbk` Troll Berserker：金 135 → 140；HP 450 → 475；射程 450 → 550
- `otbr` Troll Batrider：最小伤害 13 → 16；最大伤害 15 → 18
- `osld` Spirit Lodge：木 150 → 135
- `otto` Tauren Totem：HP 1200 → 900
- `Emoo` Priestess of the Moon：攻速(s) 2.46 → 2.33
- `earc` Archer：HP 245 → 260
- `ebal` Glaive Thrower：最小伤害 36 → 45；最大伤害 53 → 62
- `edcm` Druid of the Claw：最小伤害 27 → 23；最大伤害 32 → 28
- `edot` Druid of the Talon：金 135 → 145
- `efon` Treant：最小伤害 15 → 16；最大伤害 17 → 18
- `ehpr` Hippogryph Rider：HP 765 → 780
- `emtg` Mountain Giant：金 425 → 350
- `eaom` Ancient of War：HP 1000 → 900；最小伤害 45 → 37；最大伤害 55 → 47
- `etrp` Ancient Protector：建造(s) 60 → 55；攻速(s) 1.5 → 1.4
- `Ucrl` Crypt Lord：移速 270 → 290
- `Udre` Dreadlord：移速 270 → 290
- `Ulic` Lich：移速 270 → 290
- `uaco` Acolyte：HP 220 → 230；护甲 0 → 1；移速 220 → 235
- `ubsp` Destroyer：HP 900 → 850
- `ucs1` Carrion Beetle：HP 140 → 170；移速 270 → 290
- `ucs2` Carrion Beetle：HP 275 → 330；移速 270 → 290
- `ucs3` Carrion Beetle：HP 410 → 490；移速 270 → 290
- `ucsB` Burrowed Carrion Beetle：HP 275 → 330
- `ucsC` Burrowed Carrion Beetle：HP 410 → 490
- `unec` Necromancer：HP 305 → 315；最小伤害 8 → 10；最大伤害 9 → 11
- `uobs` Obsidian Statue：HP 550 → 500
- `uske` Skeleton Warrior：HP 180 → 190
- `uskm` Skeletal Mage：HP 230 → 240
- `ugol` Haunted Gold Mine：金 255 → 225；木 220 → 210
- `unp1` Halls of the Dead：金 575 → 545
- `unp2` Black Citadel：金 900 → 870
- `unpl` Necropolis：金 255 → 225；建造(s) 100 → 90
- `uzg1` Spirit Tower：HP 550 → 600
- `uzg2` Nerubian Tower：HP 550 → 600
- `uzig` Ziggurat：HP 550 → 600
- `Nngs` Naga Sea Witch：移速 270 → 290
- `Npbm` Pandaren Brewmaster：移速 270 → 290
- `Nalc` Alchemist：移速 270 → 290
- `Ntin` Tinker：护甲 2 → 1；移速 270 → 290
- `Nrob` Tinker：护甲 2 → 1；移速 270 → 290
- `nfac` Pocket Factory：护甲类型 medium → large
- `nfa1` Pocket Factory：护甲类型 medium → large
- `nfa2` Pocket Factory：护甲类型 medium → large
- `nska` Skeleton Archer：HP 180 → 190
- `nske` Skeleton Warrior：HP 180 → 190
- `nsca` Skeleton Archer：HP 180 → 190
- `nsce` Skeleton Warrior：HP 180 → 190
- `nowl` Owl Scout：移速 270 → 300
- `Rhac` Improved Masonry,Advanced Masonry,Imbued Masonry：金 100 → 125；木 25 → 50
- `Rosp` Spiked Barricades,Improved Spiked Barricades,Advanced Spiked Barricades：木/级 100 → 25
- `Rorb` Reinforced Defenses：金 50 → 75；木 200 → 175
- `Rusl` Skeletal Longevity：金 50 → 75
- `Rusm` Skeletal Mastery：金 125 → 200；木 150 → 175

### 1.32.8 相对 1.27 的差异

- `Hmkg` Mountain King：移速 270 → 290
- `Hpal` Paladin：攻速(s) 2.2 → 2；移速 270 → 290
- `hdhw` Dragonhawk Rider：HP 575 → 625
- `hgry` Gryphon Rider：HP 825 → 875
- `hgyr` Flying Machine：金 90 → 100；HP 200 → 250；最小伤害 14 → 18；最大伤害 15 → 19
- `hkni` Knight：HP 835 → 885
- `hmtt` Siege Engine：口粮 3 → 4
- `hrif` Rifleman：攻速(s) 1.5 → 1.4
- `hrtt` Siege Engine：口粮 3 → 4
- `hwat` Water Elemental：HP 525 → 500；最小伤害 18 → 19；最大伤害 22 → 23
- `hwt2` Water Elemental：HP 675 → 625；最小伤害 31 → 33；最大伤害 39 → 41
- `hwt3` Water Elemental：HP 900 → 825；最小伤害 41 → 44；最大伤害 49 → 52
- `hctw` Cannon Tower：金 200 → 150；建造(s) 75 → 65
- `Otch` Tauren Chieftain：移速 270 → 290
- `ohun` Troll Headhunter：金 135 → 140；HP 350 → 375；射程 450 → 550
- `oshm` Shaman：HP 335 → 350；最小伤害 8 → 10；最大伤害 9 → 11
- `osp1` Serpent Ward：HP 75 → 90；最小伤害 11 → 14；最大伤害 13 → 16
- `osp2` Serpent Ward：HP 135 → 165；最小伤害 23 → 27；最大伤害 26 → 30
- `osp3` Serpent Ward：HP 135 → 200；最小伤害 41 → 48；最大伤害 45 → 52
- `osw1` Spirit Wolf：HP 200 → 250
- `osw2` Dire Wolf：HP 300 → 350
- `otau` Tauren：前置 otto → ofor,ofrt
- `otbk` Troll Berserker：金 135 → 140；HP 450 → 475；射程 450 → 550
- `otbr` Troll Batrider：最小伤害 13 → 16；最大伤害 15 → 18
- `osld` Spirit Lodge：木 150 → 135
- `otto` Tauren Totem：HP 1200 → 900；前置 ofrt,ofor → ostr
- `Emoo` Priestess of the Moon：攻速(s) 2.46 → 2.33
- `earc` Archer：HP 245 → 260
- `ebal` Glaive Thrower：最小伤害 36 → 45；最大伤害 53 → 62
- `edcm` Druid of the Claw：最小伤害 27 → 25；最大伤害 32 → 30
- `ehpr` Hippogryph Rider：HP 765 → 785
- `emtg` Mountain Giant：金 425 → 350
- `eaom` Ancient of War：HP 1000 → 900；最小伤害 45 → 37；最大伤害 55 → 47
- `edos` Chimaera Roost：前置 etoe,eaow → etoe
- `etrp` Ancient Protector：建造(s) 60 → 55；攻速(s) 1.5 → 1.4
- `Ucrl` Crypt Lord：移速 270 → 290
- `Udre` Dreadlord：移速 270 → 290
- `Ulic` Lich：移速 270 → 290
- `uaco` Acolyte：HP 220 → 230；护甲 0 → 1；移速 220 → 235
- `ubsp` Destroyer：HP 900 → 850
- `ucs1` Carrion Beetle：HP 140 → 170；移速 270 → 290
- `ucs2` Carrion Beetle：移速 270 → 290
- `ucs3` Carrion Beetle：移速 270 → 290
- `ugar` Gargoyle：金 185 → 175；移速 350 → 375
- `unec` Necromancer：HP 305 → 315；最小伤害 8 → 10；最大伤害 9 → 11
- `uobs` Obsidian Statue：HP 550 → 500
- `uskm` Skeletal Mage：HP 230 → 240
- `ugol` Haunted Gold Mine：金 255 → 225；木 220 → 210
- `unp1` Halls of the Dead：金 575 → 545
- `unp2` Black Citadel：金 900 → 870
- `unpl` Necropolis：金 255 → 225；建造(s) 100 → 90
- `uzg1` Spirit Tower：HP 550 → 600
- `uzg2` Nerubian Tower：HP 550 → 600
- `uzig` Ziggurat：HP 550 → 600
- `Nngs` Naga Sea Witch：移速 270 → 290
- `Npbm` Pandaren Brewmaster：移速 270 → 290
- `Nalc` Alchemist：移速 270 → 290
- `Ntin` Tinker：护甲 2 → 1；移速 270 → 290
- `Nrob` Tinker：护甲 2 → 1；移速 270 → 290
- `nfac` Pocket Factory：护甲类型 medium → large
- `nfa1` Pocket Factory：护甲类型 medium → large
- `nfa2` Pocket Factory：护甲类型 medium → large
- `nass` Assassin：金 250 → 260
- `nbdw` Blue Dragonspawn Warrior：金 255 → 300；木 30 → 0
- `nbot` Transport Ship：建造(s) 25 → 30；HP 1500 → 900；护甲类型 large → small
- `ndtb` Dark Troll Berserker：金 255 → 245
- `ndtp` Dark Troll Shadow Priest：金 195 → 175
- `nfgb` Bloodfiend：金 170 → 240
- `ngnb` Gnoll Brute：金 215 → 140；木 20 → 0
- `ngnw` Gnoll Warden：金 215 → 180
- `nitp` Ice Troll Priest：金 195 → 175
- `nkog` Kobold Geomancer：金 255 → 215
- `nkot` Kobold Tunneler：金 215 → 150；木 20 → 0
- `nmbg` Mur'gul Blood-Gill：金 105 → 195；木 0 → 10
- `nmsn` Mur'gul Snarecaster：金 215 → 265；木 20 → 30
- `nnwa` Nerubian Warrior：金 215 → 205
- `nska` Skeleton Archer：HP 180 → 190
- `nske` Skeleton Warrior：HP 180 → 190
- `nsca` Skeleton Archer：HP 180 → 190
- `nsce` Skeleton Warrior：HP 180 → 190
- `nsrh` Stormreaver Hermit：金 180 → 190
- `nssp` Spitting Spider：金 215 → 235；木 20 → 30
- `nsts` Satyr Shadowdancer：金 255 → 200；木 30 → 20
- `ntkh` Tuskarr Healer：木 20 → 10
- `nubw` Unbroken Darkweaver：金 255 → 320；木 30 → 50
- `nvdw` Voidwalker：金 155 → 245；木 15 → 30
- `nwlg` Giant Wolf：金 255 → 215；木 30 → 0
- `nzof` 僵尸：1.27 数据里没有这个条目（新增）
- `nowl` Owl Scout：移速 270 → 300
- `Oths` 先知：1.27 数据里没有这个条目（新增）
- `ndrm` Draenei Disciple：金 155 → 195；木 15 → 10
- `nwc3` 驭风者牢笼：1.27 数据里没有这个条目（新增）
- `nwc4` 驭风者牢笼：1.27 数据里没有这个条目（新增）
- `Nmsr` 鱼人巫师：1.27 数据里没有这个条目（新增）
- `Nswt` 海巫：1.27 数据里没有这个条目（新增）
- `ntn3` 帐篷：1.27 数据里没有这个条目（新增）
- `nggm` 覆苔花岗岩魔像：1.27 数据里没有这个条目（新增）
- `nggg` 守护魔像：1.27 数据里没有这个条目（新增）
- `nggd` 防卫魔像：1.27 数据里没有这个条目（新增）
- `ngow` 豺狼人督军：1.27 数据里没有这个条目（新增）
- `nwzw` 血巫师：1.27 数据里没有这个条目（新增）
- `ngos` 沥血者斯纳麦恩：1.27 数据里没有这个条目（新增）
- `ngog` 看门狗：1.27 数据里没有这个条目（新增）
- `nwar` 战车：1.27 数据里没有这个条目（新增）
- `nccd` 迪亚波罗赛车：1.27 数据里没有这个条目（新增）
- `ncco` 兽人赛车：1.27 数据里没有这个条目（新增）
- `nccu` 亡灵赛车：1.27 数据里没有这个条目（新增）
- `nccr` 矮人赛车：1.27 数据里没有这个条目（新增）
- `Hjnd` 游侠：1.27 数据里没有这个条目（新增）
- `nmg2` 鱼人小屋：1.27 数据里没有这个条目（新增）
- `nhn2` 鹰身人巢穴：1.27 数据里没有这个条目（新增）
- `obai` 贝恩：1.27 数据里没有这个条目（新增）
- `hrrh` 信使：1.27 数据里没有这个条目（新增）
- `Haah` 高等精灵大法师：1.27 数据里没有这个条目（新增）
- `Hssa` 至高王：1.27 数据里没有这个条目（新增）
- `Hddt` 大师级剑士：1.27 数据里没有这个条目（新增）
- `owad` 奴隶主：1.27 数据里没有这个条目（新增）
- `Rhac` Improved Masonry,Advanced Masonry,Imbued Masonry：金 100 → 125；木 25 → 50
- `Rhan` Animal War Training：木 175 → 125
- `Rhss` Control Magic：前置 hvlt,hcas → hvlt,hkee
- `Rhfc` Flak Cannons：前置 hcas → hkee
- `Rhcd` Cloud：前置 hvlt → hcas,hvlt
- `Rhsb` 裂甲之刃：1.27 数据里没有这个条目（新增）
- `Rows` Pulverize：木 250 → 225；前置 — → ofor,ofrt
- `Rosp` Spiked Barricades,Improved Spiked Barricades,Advanced Spiked Barricades：木/级 100 → 25；等级 3 → 2
- `Rorb` Reinforced Defenses：金 50 → 75；木 200 → 175；前置 ofrt → ostr
- `Rusl` Skeletal Longevity：金 50 → 75；前置 — → unp2
- `Rusm` Skeletal Mastery：金 125 → 200；木 150 → 175；前置 unp2 → unpl
- `Resc` Sentinel：前置 edob,etoa → edob
- `Remg` Upgrade Moon Glaive：前置 edob,etoe → edob,etoa

### 3.0 相对 1.27 的差异

- `Hamg` Archmage：金 425 → 400
- `Hblm` Blood Mage：金 425 → 400
- `Hmkg` Mountain King：金 425 → 400；移速 270 → 290
- `Hpal` Paladin：金 425 → 400；攻速(s) 2.2 → 2；移速 270 → 300
- `hdhw` Dragonhawk Rider：HP 575 → 625；最小伤害 18 → 20；最大伤害 20 → 22；前置 hvlt → —
- `hgry` Gryphon Rider：HP 825 → 875
- `hgyr` Flying Machine：金 90 → 100；HP 200 → 250；最小伤害 14 → 18；最大伤害 15 → 19；移速 400 → 375
- `hkni` Knight：HP 835 → 885；前置 hlum,hcas,hbla → hcas,hbla
- `hmil` Militia：HP 220 → 240；护甲 4 → 3
- `hmtt` Siege Engine：口粮 3 → 4
- `hpea` Peasant：HP 220 → 240
- `hrif` Rifleman：攻速(s) 1.5 → 1.4
- `hrtt` Siege Engine：口粮 3 → 4
- `hwat` Water Elemental：HP 525 → 500；最小伤害 18 → 19；最大伤害 22 → 23
- `hwt2` Water Elemental：HP 675 → 625；最小伤害 31 → 32；最大伤害 39 → 40
- `hwt3` Water Elemental：HP 900 → 825；最小伤害 41 → 44；最大伤害 49 → 52
- `hbla` Blacksmith：木 60 → 40
- `hcas` Castle：金 1065 → 1025
- `hctw` Cannon Tower：金 200 → 150；建造(s) 75 → 65
- `Obla` Blademaster：金 425 → 400
- `Ofar` Far Seer：金 425 → 400
- `Oshd` Shadow Hunter：金 425 → 400
- `Otch` Tauren Chieftain：金 425 → 400；移速 270 → 290
- `nwad` Watcher Ward：HP 200 → 50
- `ocat` Demolisher：移速 220 → 240
- `oeye` Sentry Ward：HP 200 → 50
- `ohun` Troll Headhunter：金 135 → 140；建造(s) 20 → 22；HP 350 → 375；射程 450 → 550
- `oshm` Shaman：HP 335 → 350；最小伤害 8 → 10；最大伤害 9 → 11
- `osp1` Serpent Ward：HP 75 → 90；最小伤害 11 → 14；最大伤害 13 → 16
- `osp2` Serpent Ward：HP 135 → 165；最小伤害 23 → 27；最大伤害 26 → 30
- `osp3` Serpent Ward：HP 135 → 200；最小伤害 41 → 46；最大伤害 45 → 50
- `ospm` Spirit Walker：建造(s) 38 → 35
- `ospw` Spirit Walker：建造(s) 38 → 35
- `osw1` Spirit Wolf：HP 200 → 250
- `osw2` Dire Wolf：HP 300 → 350
- `otau` Tauren：金 280 → 300；木 80 → 100；建造(s) 44 → 39；移速 270 → 290；前置 otto → ofor,ofrt
- `otbk` Troll Berserker：金 135 → 140；建造(s) 20 → 22；HP 450 → 475；射程 450 → 550
- `otbr` Troll Batrider：最小伤害 13 → 16；最大伤害 15 → 18
- `otot` Stasis Trap：HP 100 → 25
- `owyv` Wind Rider：移速 320 → 310
- `ogre` Great Hall：建造(s) 150 → 135
- `osld` Spirit Lodge：木 150 → 135
- `otto` Tauren Totem：HP 1200 → 900；前置 ofrt,ofor → ostr
- `Edem` Demon Hunter：金 425 → 400
- `Edmm` Demon Hunter：金 425 → 400
- `Ekee` Keeper of the Grove：金 425 → 400
- `Emoo` Priestess of the Moon：金 425 → 400；攻速(s) 2.46 → 2.33
- `Ewar` Warden：金 425 → 400
- `earc` Archer：HP 245 → 275
- `ebal` Glaive Thrower：建造(s) 48 → 42；最小伤害 36 → 45；最大伤害 53 → 62；移速 220 → 240
- `echm` Chimaera：移速 250 → 270
- `edcm` Druid of the Claw：最小伤害 27 → 26；最大伤害 32 → 31
- `edtm` Druid of the Talon：建造(s) 22 → 25；最小伤害 35 → 27；最大伤害 41 → 33
- `efdr` Faerie Dragon：最小伤害 14 → 13；最大伤害 16 → 15
- `efon` Treant：攻速(s) 1.75 → 1.65
- `ehpr` Hippogryph Rider：HP 765 → 800
- `emtg` Mountain Giant：金 425 → 350；护甲 4 → 6
- `esen` Huntress：移速 350 → 340
- `ewsp` Wisp：HP 120 → 125
- `eaom` Ancient of War：HP 1000 → 900；最小伤害 45 → 37；最大伤害 55 → 47
- `edos` Chimaera Roost：前置 etoe,eaow → etoe
- `etrp` Ancient Protector：建造(s) 60 → 55；攻速(s) 1.5 → 1.4
- `Ucrl` Crypt Lord：金 425 → 400；移速 270 → 290
- `Udea` Death Knight：金 425 → 400
- `Udre` Dreadlord：金 425 → 400；移速 270 → 300
- `Ulic` Lich：金 425 → 400；移速 270 → 290
- `uabo` Abomination：最小伤害 33 → 35；最大伤害 39 → 41
- `uaco` Acolyte：HP 220 → 230；护甲 0 → 1；移速 220 → 235
- `ubsp` Destroyer：HP 900 → 850
- `ucs1` Carrion Beetle：HP 140 → 170；移速 270 → 280
- `ucs2` Carrion Beetle：HP 275 → 300；移速 270 → 280
- `ucs3` Carrion Beetle：HP 410 → 440；移速 270 → 280
- `ucsB` Burrowed Carrion Beetle：HP 275 → 300
- `ucsC` Burrowed Carrion Beetle：HP 410 → 440
- `ufro` Frost Wyrm：建造(s) 65 → 60；射程 300 → 375
- `ugar` Gargoyle：金 185 → 175
- `ugho` Ghoul：攻速(s) 1.3 → 1.35
- `umtw` Meat Wagon：移速 220 → 240
- `unec` Necromancer：HP 305 → 315；最小伤害 8 → 10；最大伤害 9 → 11
- `uobs` Obsidian Statue：HP 550 → 500
- `uskm` Skeletal Mage：HP 230 → 240
- `ubon` Boneyard：金 175 → 150；前置 unp2,usap → unp2
- `ugol` Haunted Gold Mine：金 255 → 225；木 220 → 210；建造(s) 100 → 105
- `unp1` Halls of the Dead：金 575 → 545
- `unp2` Black Citadel：金 900 → 870
- `unpl` Necropolis：金 255 → 225；建造(s) 100 → 90
- `uzg1` Spirit Tower：HP 550 → 600
- `uzg2` Nerubian Tower：HP 550 → 600；攻速(s) 1 → 1.15
- `uzig` Ziggurat：HP 550 → 600
- `Nngs` Naga Sea Witch：移速 270 → 290
- `Npbm` Pandaren Brewmaster：移速 270 → 290
- `Nalc` Alchemist：移速 270 → 290
- `Ntin` Tinker：护甲 2 → 1；移速 270 → 290
- `Nrob` Tinker：护甲 2 → 1；移速 270 → 290
- `nfac` Pocket Factory：护甲类型 medium → large
- `nfa1` Pocket Factory：护甲类型 medium → large
- `nfa2` Pocket Factory：护甲类型 medium → large
- `nane` Arachnathid Earth-borer：HP 400 → 450
- `nass` Assassin：金 250 → 260；移速 300 → 270
- `nbdw` Blue Dragonspawn Warrior：金 255 → 300；木 30 → 0
- `nbot` Transport Ship：建造(s) 25 → 30；HP 1500 → 900；护甲类型 large → small
- `ncea` Centaur Archer：护甲类型 large → medium
- `ncim` Centaur Impaler：HP 350 → 400；护甲类型 large → medium
- `ncks` Centaur Sorcerer：护甲类型 large → medium
- `ndtb` Dark Troll Berserker：金 255 → 245
- `ndtp` Dark Troll Shadow Priest：金 195 → 175
- `ndtt` Dark Troll Trapper：移速 300 → 270
- `nenf` Enforcer：HP 500 → 600
- `nenp` Poison Treant：HP 290 → 350
- `nfgb` Bloodfiend：金 170 → 240
- `ngnb` Gnoll Brute：金 215 → 140；木 20 → 0
- `ngnw` Gnoll Warden：金 215 → 180
- `nhfp` Fallen Priest：最小伤害 7 → 9；最大伤害 10 → 12
- `nina` Infernal Juggernaut：移速 180 → 200
- `ninc` Infernal Contraption：移速 180 → 200
- `ninm` Infernal Machine：移速 180 → 200
- `nith` Ice Troll High Priest：移速 300 → 270
- `nitp` Ice Troll Priest：金 195 → 175
- `nits` Ice Troll Berserker：移速 300 → 270
- `nkog` Kobold Geomancer：金 255 → 215
- `nkot` Kobold Tunneler：金 215 → 150；木 20 → 0
- `nltl` Lightning Lizard：HP 280 → 300；护甲类型 large → medium；最大伤害 22 → 16
- `nmbg` Mur'gul Blood-Gill：金 105 → 195；木 0 → 10
- `nmsn` Mur'gul Snarecaster：金 215 → 265；木 20 → 30；HP 375 → 400；最小伤害 28 → 27；最大伤害 37 → 36
- `nnwa` Nerubian Warrior：金 215 → 205
- `nsgt` Giant Spider：HP 550 → 500
- `nska` Skeleton Archer：HP 180 → 190
- `nske` Skeleton Warrior：HP 180 → 190
- `nsca` Skeleton Archer：HP 180 → 190
- `nsce` Skeleton Warrior：HP 180 → 190
- `nslh` Salamander Hatchling：护甲类型 large → medium；最小伤害 21 → 20；最大伤害 28 → 27
- `nsrh` Stormreaver Hermit：金 180 → 190
- `nssp` Spitting Spider：金 215 → 235；木 20 → 30；HP 400 → 350；护甲类型 large → medium
- `nsts` Satyr Shadowdancer：金 255 → 200；木 30 → 20
- `ntkh` Tuskarr Healer：木 20 → 10
- `ntor` Tornado：移速 75 → 150
- `nubw` Unbroken Darkweaver：金 255 → 320；木 30 → 50
- `nvdw` Voidwalker：金 155 → 245；木 15 → 30
- `nwiz` Apprentice Wizard：HP 180 → 200；最小伤害 7 → 9；最大伤害 10 → 12
- `nwlg` Giant Wolf：金 255 → 215；木 30 → 0
- `nzep` Goblin Zeppelin：口粮 — → 1
- `nzof` Zombie：1.27 数据里没有这个条目（新增）
- `nowl` Owl Scout：移速 270 → 300
- `nskk` Skink：移速 200 → 100
- `Oths` Far Seer：1.27 数据里没有这个条目（新增）
- `ndrm` Draenei Disciple：金 155 → 195；木 15 → 10
- `nwc3` Wind Rider Cage：1.27 数据里没有这个条目（新增）
- `nwc4` Wind Rider Cage：1.27 数据里没有这个条目（新增）
- `Nmsr` Murloc Sorcerer：1.27 数据里没有这个条目（新增）
- `Nswt` Sea Witch：1.27 数据里没有这个条目（新增）
- `ntn3` Tent：1.27 数据里没有这个条目（新增）
- `nggm` Moss Covered Granite Golem：1.27 数据里没有这个条目（新增）
- `nggg` Guardian Golem：1.27 数据里没有这个条目（新增）
- `nggd` Defender Golem：1.27 数据里没有这个条目（新增）
- `ngow` Gnoll Warlord：1.27 数据里没有这个条目（新增）
- `nwzw` Blood Wizard：1.27 数据里没有这个条目（新增）
- `ngos` Snarlmane the Bloodgorger：1.27 数据里没有这个条目（新增）
- `ngog` Guard Dog：1.27 数据里没有这个条目（新增）
- `nwar` War Wagon：1.27 数据里没有这个条目（新增）
- `nccd` Diablo Cart：1.27 数据里没有这个条目（新增）
- `ncco` Orc Cart：1.27 数据里没有这个条目（新增）
- `nccu` Undead Cart：1.27 数据里没有这个条目（新增）
- `nccr` Dwarf Cart：1.27 数据里没有这个条目（新增）
- `Hjnd` Ranger：1.27 数据里没有这个条目（新增）
- `nmg2` Murloc Hut：1.27 数据里没有这个条目（新增）
- `nhn2` Harpy Nest：1.27 数据里没有这个条目（新增）
- `obai` Baine：1.27 数据里没有这个条目（新增）
- `hrrh` Runner：1.27 数据里没有这个条目（新增）
- `Haah` High Elf Archmage：1.27 数据里没有这个条目（新增）
- `Hssa` High King：1.27 数据里没有这个条目（新增）
- `Hddt` Master Swordsman：1.27 数据里没有这个条目（新增）
- `owad` Slave Master：1.27 数据里没有这个条目（新增）
- `hctg` City Guard：1.27 数据里没有这个条目（新增）
- `Hctr` Guard Lieutenant：1.27 数据里没有这个条目（新增）
- `Hct1` Guard Lieutenant：1.27 数据里没有这个条目（新增）
- `ublw` Blightweaver：1.27 数据里没有这个条目（新增）
- `uass` Assassin：1.27 数据里没有这个条目（新增）
- `ucze` Brute：1.27 数据里没有这个条目（新增）
- `Hctl` Guard Captain：1.27 数据里没有这个条目（新增）
- `Ubtr` Death Knight：1.27 数据里没有这个条目（新增）
- `Hjsm` Cleric：1.27 数据里没有这个条目（新增）
- `ndum` Dummy：1.27 数据里没有这个条目（新增）
- `Uany` Dark Ranger：1.27 数据里没有这个条目（新增）
- `Ugrk` Forsaken：1.27 数据里没有这个条目（新增）
- `Uarf` Death Knight：1.27 数据里没有这个条目（新增）
- `sfoo` Footman：1.27 数据里没有这个条目（新增）
- `scru` Crusader：1.27 数据里没有这个条目（新增）
- `sarc` Marksman：1.27 数据里没有这个条目（新增）
- `scle` Cleric：1.27 数据里没有这个条目（新增）
- `sinq` Inquisitor：1.27 数据里没有这个条目（新增）
- `fdkr` Forsaken Ranger：1.27 数据里没有这个条目（新增）
- `fdtg` Deathguard：1.27 数据里没有这个条目（新增）
- `fapo` Apothecary：1.27 数据里没有这个条目（新增）
- `flab` Laborer：1.27 数据里没有这个条目（新增）
- `Hleo` Warrior：1.27 数据里没有这个条目（新增）
- `Uctl` Fallen Captain：1.27 数据里没有这个条目（新增）
- `Ujsm` Shadow Priest：1.27 数据里没有这个条目（新增）
- `fvil` Forsaken Villager：1.27 数据里没有这个条目（新增）
- `fvlw` Forsaken Villager：1.27 数据里没有这个条目（新增）
- `fber` Bernd：1.27 数据里没有这个条目（新增）
- `Npal` Forsaken Paladin：1.27 数据里没有这个条目（新增）
- `uigh` Infectious Ghoul：1.27 数据里没有这个条目（新增）
- `ufr2` Banshee：1.27 数据里没有这个条目（新增）
- `ufrb` Banshee：1.27 数据里没有这个条目（新增）
- `Uput` Grand Apothecary：1.27 数据里没有这个条目（新增）
- `iomw` Totem of Battle：1.27 数据里没有这个条目（新增）
- `hcta` Lordaeron Banner：1.27 数据里没有这个条目（新增）
- `Sswm` High Inquisitor：1.27 数据里没有这个条目（新增）
- `Srmg` Scarlet Commander：1.27 数据里没有这个条目（新增）
- `Ubru` Death Knight：1.27 数据里没有这个条目（新增）
- `Scth` Scarlet Captain：1.27 数据里没有这个条目（新增）
- `oimd` Item Moonglaive Dummy：1.27 数据里没有这个条目（新增）
- `oigs` Gravelight Soul：1.27 数据里没有这个条目（新增）
- `oie1` Item Essencium Blizzard：1.27 数据里没有这个条目（新增）
- `oie2` Item Essencium Rain of Fire：1.27 数据里没有这个条目（新增）
- `oie3` Item Essencium Chain Lightning：1.27 数据里没有这个条目（新增）
- `oie4` Item Essencium Crushing Wave：1.27 数据里没有这个条目（新增）
- `oirf` Roaming Fireball：1.27 数据里没有这个条目（新增）
- `oidb` Forsaken Banshee：1.27 数据里没有这个条目（新增）
- `ugbo` Garithos Abomination：1.27 数据里没有这个条目（新增）
- `Htmx` Paladin：1.27 数据里没有这个条目（新增）
- `Nglx` Merchant：1.27 数据里没有这个条目（新增）
- `Uzkm` Death Knight：1.27 数据里没有这个条目（新增）
- `Uzrm` Deathcharger：1.27 数据里没有这个条目（新增）
- `Uzkf` Death Knight：1.27 数据里没有这个条目（新增）
- `Ugr2` Forsaken：1.27 数据里没有这个条目（新增）
- `Ugr3` Forsaken：1.27 数据里没有这个条目（新增）
- `Urfm` Hedge Mage：1.27 数据里没有这个条目（新增）
- `Urff` Hedge Mage：1.27 数据里没有这个条目（新增）
- `Urfu` Lich：1.27 数据里没有这个条目（新增）
- `oisk` Skeleton Warrior：1.27 数据里没有这个条目（新增）
- `oisp` Spitting Spider：1.27 数据里没有这个条目（新增）
- `oidg` Deathguard：1.27 数据里没有这个条目（新增）
- `oifr` Forsaken Ranger：1.27 数据里没有这个条目（新增）
- `oism` Skeletal Marksman：1.27 数据里没有这个条目（新增）
- `oisg` Giant Skeleton Warrior：1.27 数据里没有这个条目（新增）
- `Rhac` Improved Masonry,Advanced Masonry,Imbued Masonry：金 100 → 125；木 25 → 50
- `Rhde` Defend：金 150 → 125；木 100 → 75；研究(s) 45 → 40
- `Rhan` Animal War Training：木 175 → 125；前置 hlum,hcas,hbla → hlum,hbla,hcas
- `Rhpt` Priest Adept Training,Priest Master Training：研究/级 15 → 0
- `Rhst` Sorceress Adept Training,Sorceress Master Training：研究/级 15 → 0
- `Rhlh` Improved Lumber Harvesting,Advanced Lumber Harvesting：前置 hkee, hcas → hkee
- `Rhpm` Backpack：前置 hvlt → —
- `Rhfc` Flak Cannons：前置 hcas → hkee
- `Rhcd` Cloud：前置 hvlt → hcas
- `Rhsb` Sundering Blades：1.27 数据里没有这个条目（新增）
- `Rome` Steel Melee Weapons,Thorium Melee Weapons,Arcanite Melee Weapons：木/级 100 → 75
- `Rora` Steel Ranged Weapons,Thorium Ranged Weapons,Arcanite Ranged Weapons：木/级 100 → 75
- `Roar` Steel Armor,Thorium Armor,Arcanite Armor：木/级 150 → 125
- `Rows` Pulverize：木 250 → 175；前置 — → ofor,ofrt
- `Rowd` Witch Doctor Adept Training,Witch Doctor Master Training：研究/级 15 → 0
- `Rost` Shaman Adept Training,Shaman Master Training：研究/级 15 → 0
- `Rosp` Spiked Barricades,Improved Spiked Barricades,Advanced Spiked Barricades：木/级 100 → 25；等级 3 → 2
- `Rowt` Spirit Walker Adept Training,Spirit Walker Master Training：研究(s) 60 → 50；研究/级 15 → 10
- `Rorb` Reinforced Defenses：金 50 → 75；木 200 → 175；前置 ofrt → ostr
- `Ropm` Backpack：前置 ovln → —
- `Ruac` Cannibalize：金 75 → 50；研究(s) 30 → 15
- `Rugf` Ghoul Frenzy：研究(s) 45 → 50
- `Ruwb` Web：金 150 → 100；木 150 → 100
- `Ruba` Banshee Adept Training,Banshee Master Training：研究/级 15 → 0
- `Rufb` Freezing Breath：木 275 → 225
- `Rusl` Skeletal Longevity：金 50 → 75；前置 — → unp2
- `Rusm` Skeletal Mastery：金 125 → 150；木 150 → 100；前置 unp2 → unpl
- `Rubu` Burrow：研究(s) 45 → 30
- `Rupm` Backpack：前置 utom → —
- `Reuv` Ultravision：前置 — → etoa
- `Resc` Sentinel：金 100 → 50；木 100 → 50；前置 edob,etoa → edob
- `Remg` Upgrade Moon Glaive：金 100 → 125；木 150 → 175；研究(s) 35 → 50；前置 edob,etoe → edob,etoa
- `Redt` Druid of the Talon Adept Training,Druid of the Talon Master Training：研究/级 15 → 0
- `Repb` Vorpal Blades：研究(s) 60 → 45
- `Repm` Backpack：前置 eden → —

