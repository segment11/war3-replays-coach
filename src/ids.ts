import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { EventKind } from "./types.js";

type Mapping = Record<string, string>;

interface W3GMappings {
  units: Mapping;
  buildings: Mapping;
  upgrades: Mapping;
  items: Mapping;
  heroAbilities: Mapping;
  abilityToHero: Mapping;
  itemIds: string[];
}

interface ObjectId {
  type: "alphanumeric" | "stringencoded";
  value: string | number[];
}

// w3gjs 的 exports 映射只暴露了根入口，mappings / formatters 需要按绝对路径加载
const requireCjs = createRequire(import.meta.url);
const w3gCjsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../node_modules/w3gjs/dist/cjs");
const mappings = requireCjs(path.join(w3gCjsDir, "mappings.js")) as W3GMappings;
const { objectIdFormatter } = requireCjs(path.join(w3gCjsDir, "parsers/formatters.js")) as {
  objectIdFormatter: (arr: number[]) => ObjectId;
};

export const units = mappings.units;
export const buildings = mappings.buildings;
export const upgrades = mappings.upgrades;
export const items = mappings.items;
export const heroAbilities = mappings.heroAbilities;
export const abilityToHero = mappings.abilityToHero;

/** 中文名覆盖表；没覆盖的 id 回退到 w3gjs 的英文名 */
const ZH: Mapping = {
  // ---- 暗夜（玩家主族）----
  ewsp: "小精灵",
  earc: "弓箭手",
  edry: "树妖",
  esen: "女猎手",
  ebal: "投刃车",
  edoc: "利爪德鲁伊",
  edot: "猛禽德鲁伊",
  ehip: "角鹰兽",
  echm: "奇美拉",
  emtg: "山岭巨人",
  efdr: "精灵龙",
  etol: "生命之树",
  etoa: "纪元之树[二本]",
  etoe: "永恒之树[三本]",
  eate: "长者祭坛",
  edob: "猎手大厅",
  eaow: "风之古树",
  eaom: "战争古树",
  eaoe: "知识古树",
  eden: "奇迹古树",
  edos: "奇美拉栖木",
  emow: "月亮井",
  etrp: "守护古树",
  Resm: "月之力量",
  Resw: "野性力量",
  Rema: "月之护甲",
  Rerh: "强化外皮",
  Reuv: "夜视能力",
  Renb: "自然祝福",
  Reib: "强弓",
  Remk: "箭术",
  Resc: "哨兵",
  Remg: "升级月刃",
  Redt: "猛禽德鲁伊训练",
  Redc: "利爪德鲁伊训练",
  Resi: "驱除魔法",
  Reht: "角鹰兽训练",
  Recb: "腐蚀吐息",
  Repb: "锐锋之刃",
  Rers: "抗性体肤",
  Rehs: "硬化体肤",
  Reeb: "利爪之印",
  Reec: "猛禽之印",
  Rews: "月井之春",
  Repm: "背包",
  // ---- 英雄 ----
  Hamg: "大法师",
  Hmkg: "山丘之王",
  Hpal: "圣骑士",
  Hblm: "血法师",
  Edem: "恶魔猎手",
  Ekee: "丛林守护者",
  Emoo: "月之女祭司",
  Ewar: "守望者",
  Obla: "剑圣",
  Ofar: "先知",
  Otch: "牛头人酋长",
  Oshd: "暗影猎手",
  Udea: "死亡骑士",
  Udre: "恐惧魔王",
  Ulic: "巫妖",
  Ucrl: "地穴领主",
  // ---- 中立英雄 ----
  Npbm: "酒仙",
  Nbrn: "黑暗游侠",
  Nngs: "海巫",
  Nplh: "深渊领主",
  Nbst: "兽王",
  Ntin: "修补匠",
  Nfir: "炎魔领主",
  Nalc: "炼金术士",
  // 3.0 新增酒馆英雄 Forsaken Paladin（用 3.0 游戏数据核验：unitdata race=creeps）
  Npal: "被遗忘的圣骑士",
  // ---- 中立英雄技能 ----
  ANbf: "酒仙: 火焰之息",
  ANdb: "酒仙: 醉拳",
  ANdh: "酒仙: 酩酊酒雾",
  ANef: "酒仙: 风火雷电",
  ANdr: "黑暗游侠: 生命吸取",
  ANsi: "黑暗游侠: 沉默",
  ANba: "黑暗游侠: 黑蚀箭",
  ANch: "黑暗游侠: 蛊惑",
  ANms: "海巫: 法力护盾",
  ANfa: "海巫: 冰霜箭",
  ANfl: "海巫: 叉状闪电",
  ANto: "海巫: 龙卷风",
  ANrf: "深渊领主: 火焰之雨",
  ANca: "深渊领主: 顺劈斩",
  ANht: "深渊领主: 恐惧嚎叫",
  ANdo: "深渊领主: 末日降临",
  ANsg: "兽王: 召唤巨熊",
  ANsq: "兽王: 召唤豪猪",
  ANsw: "兽王: 召唤战鹰",
  ANst: "兽王: 群兽奔腾",
  ANeg: "修补匠: 工程学升级",
  ANcs: "修补匠: 集束火箭",
  ANc1: "修补匠: 集束火箭",
  ANc2: "修补匠: 集束火箭",
  ANc3: "修补匠: 集束火箭",
  ANsy: "修补匠: 口袋工厂",
  ANs1: "修补匠: 口袋工厂",
  ANs2: "修补匠: 口袋工厂",
  ANs3: "修补匠: 口袋工厂",
  ANrg: "修补匠: 机械地精",
  ANg1: "修补匠: 机械地精",
  ANg2: "修补匠: 机械地精",
  ANg3: "修补匠: 机械地精",
  ANic: "炎魔领主: 焚身化骨",
  ANia: "炎魔领主: 焚身化骨",
  ANso: "炎魔领主: 灵魂燃烧",
  ANlm: "炎魔领主: 召唤熔岩爪牙",
  ANvc: "炎魔领主: 火山爆发",
  ANhs: "炼金术士: 治疗喷雾",
  ANab: "炼金术士: 酸液炸弹",
  ANcr: "炼金术士: 化学狂暴",
  ANtm: "炼金术士: 点金术",
  ANcp: "被遗忘的圣骑士: 神圣愤怒",
  AHcr: "被遗忘的圣骑士: 奉献",
  AHpa: "被遗忘的圣骑士: 圣光光环",
  AHcl: "被遗忘的圣骑士: 净化之火",
  // ---- 中立 / 掉落物品（w3gjs 只有英文名，按 FourCC 映射）----
  rnec: "通灵魔棒",
  moon: "月亮石",
  spre: "保存法杖",
  sreg: "恢复卷轴",
  stel: "传送法杖",
  pams: "反魔法药剂",
  skul: "献祭之颅",
  cnob: "贵族头环",
  // ---- 暗夜英雄技能 ----
  AEmb: "法力燃烧",
  AEim: "献祭",
  AEev: "闪避",
  AEme: "恶魔变形",
  AEer: "纠缠根须",
  AEfn: "自然之力",
  AEah: "荆棘光环",
  AEtq: "宁静",
  AEst: "斥候",
  AHfa: "灼热之箭",
  AEar: "强击光环",
  AEsf: "星辰坠落",
  AEbl: "闪现",
  AEfk: "刀扇",
  AEsh: "暗影突袭",
  AEsv: "复仇",
  // ---- 人族 ----
  hpea: "农夫",
  hfoo: "步兵",
  hrif: "火枪手",
  hkni: "骑士",
  hmpr: "牧师",
  hsor: "女巫",
  hmtm: "迫击炮小队",
  hmtt: "攻城坦克",
  hgry: "狮鹫骑士",
  hgyr: "飞行器",
  hspt: "破法者",
  hdhw: "龙鹰骑士",
  hhou: "农场",
  halt: "列王祭坛",
  harm: "车间",
  hars: "奥秘圣殿",
  hbar: "兵营",
  hbla: "铁匠铺",
  hgra: "狮鹫巢",
  hwtw: "哨塔",
  hvlt: "奥秘宝库",
  hlum: "伐木场",
  htow: "议政厅",
  hkee: "要塞",
  hcas: "城堡",
  hctw: "火炮塔",
  hgtw: "警戒塔",
  hatw: "奥术塔",
  Rhme: "剑术",
  Rhra: "火药",
  Rhar: "金属甲",
  Rhla: "铠甲",
  Rhac: "砖石",
  // ---- 兽族 ----
  opeo: "苦工",
  ogru: "兽人步兵",
  ohun: "猎头者",
  otbk: "狂战士",
  okod: "科多兽",
  orai: "狼骑兵",
  oshm: "萨满祭司",
  otau: "牛头人",
  owyv: "驭风者",
  ospw: "灵魂行者",
  ospm: "灵魂行者",
  otbr: "蝙蝠骑士",
  ocat: "投石车",
  odoc: "巫医",
  oalt: "风暴祭坛",
  obar: "兵营",
  obea: "兽栏",
  ofor: "战争磨坊",
  ogre: "大厅",
  osld: "灵魂小屋",
  otrb: "地洞",
  orbr: "加固地洞",
  otto: "牛头人图腾",
  ovln: "巫毒小屋",
  owtw: "瞭望塔",
  ofrt: "堡垒",
  ostr: "据点",
  Rome: "近战武器",
  Rora: "远程武器",
  Roar: "护甲",
  Robs: "野蛮之力",
  Roen: "诱捕",
  Rovs: "毒矛",
  Rorb: "加强型防御",
  Ropg: "掠夺",
  // ---- 不死 ----
  uaco: "侍僧",
  ugho: "食尸鬼",
  ucry: "地穴恶魔",
  uabo: "憎恶",
  uban: "女妖",
  ufro: "冰霜巨龙",
  ugar: "石像鬼",
  unec: "通灵师",
  umtw: "清道夫",
  ushd: "影魔",
  uobs: "黑曜石雕像",
  ubsp: "毁灭者",
  uaod: "黑暗祭坛",
  unpl: "浮空城",
  usep: "地穴",
  utod: "诅咒神殿",
  utom: "遗物陵墓",
  ugol: "闹鬼金矿",
  uzig: "通灵塔",
  ubon: "埋骨地",
  usap: "献祭深渊",
  uslh: "屠宰场",
  ugrv: "坟场",
  unp1: "亡者大厅",
  unp2: "黑色城堡",
  uzg1: "幽魂之塔",
  uzg2: "蛛魔塔",
  Rume: "邪恶力量",
  Rura: "生物攻击",
  Ruar: "邪恶护甲",
  Rucr: "生物甲壳",
  Rugf: "食尸鬼狂暴",
  Ruwb: "蛛网",
  Rusf: "石像形态",
  Rusp: "毁灭形态",
  Rubu: "钻地",
  // ---- 常用物品 ----
  hslv: "治疗药膏",
  shas: "速度卷轴",
  plcl: "次级明澈药水",
  shea: "治疗卷轴",
  dust: "显影之尘",
  bspd: "速度之靴",
  tstr: "力量之书",
  tdex: "敏捷之书",
  tint: "智力之书",
  texp: "经验之书",
  tkno: "威能之书",
  stwp: "城镇传送卷轴",
  phea: "治疗药水",
  pghe: "强效治疗药水",
  pman: "法力药水",
  pgma: "强效法力药水",
  pinv: "隐形药水",
  pgin: "强效隐形药水",
  pspd: "速度药水",
  pres: "复原药水",
  pnvu: "无敌药水",
  pnvl: "次级无敌药水",
  pdiv: "神圣药水",
  sman: "法力卷轴",
  spro: "保护卷轴",
  sres: "复原卷轴",
  rlif: "再生之戒",
  rwiz: "艺人面罩",
  gemt: "真视宝石",
  crys: "水晶球",
  clsd: "暗影斗篷",
  amrc: "召回护符",
  ankh: "重生十字章",
  desc: "凯伦的逃脱匕首",
  gsou: "灵魂宝石",
  ofir: "火焰宝珠",
  ofro: "冰霜宝珠",
  olig: "闪电宝珠",
  oven: "毒液宝珠",
  odef: "黑暗宝珠",
  ocor: "腐蚀宝珠",
  ward: "战歌军鼓",
  wneg: "虚无魔杖",
  will: "幻象魔杖",
  ssil: "沉默法杖",
  sfog: "乌云号角",
  tels: "地精夜视镜",
  gobm: "地精地雷",
  rde1: "防护之戒+2",
  rde2: "防护之戒+3",
  rde3: "防护之戒+4",
  rat3: "攻击之爪+3",
  rag1: "敏捷便鞋+3",
  rin1: "智力斗篷+3",
  rst1: "食人魔力量护手+3",
  bgst: "巨人力量腰带+6",
  belv: "奎尔萨拉斯之靴+6",
  ciri: "法师长袍+6",
  ckng: "列王之冠+5",
  rhth: "卡德加的生命宝石",
  k3m1: "月亮水晶",
  fgrd: "红色幼龙蛋",
  fgsk: "亡者之书",
  gfor: "强固雕文",
  guvi: "夜视雕文",
  rdis: "驱魔符文",
  rwat: "监视符文",
  // ---- 自动补全（scripts/sync-names.mts，官方 zhCN 译名）----
  AHab: "大法师: 辉煌光环",
  AHwe: "大法师: 召唤水元素",
  AUdc: "死亡骑士: 凋零缠绕",
  AUfn: "巫妖: 冰霜新星",
  AUau: "死亡骑士: 邪恶光环",
  AHtb: "山丘之王: 风暴之锤",
  nftb: "森林巨魔狂战士",
  AOhw: "暗影猎手: 治疗波",
  AHhb: "圣骑士: 圣光术",
  ssan: "庇护法杖",
  Rhpt: "牧师训练",
  AOsf: "先知: 野性之魂",
  nfsp: "森林巨魔暗影祭司",
  AOcr: "剑圣: 致命一击",
  ngir: "伐木机",
  AOae: "牛头人酋长: 坚韧光环",
  AHbz: "大法师: 暴风雪",
  AOwk: "剑圣: 疾风步",
  Rhlh: "改良伐木技术",
  AOcl: "先知: 闪电链",
  AHds: "圣骑士: 圣盾术",
  ngsp: "工兵",
  AHbh: "山丘之王: 猛击",
  AOws: "牛头人酋长: 战争践踏",
  AUdr: "巫妖: 黑暗仪式",
  AOhx: "暗影猎手: 妖术",
  Rhde: "防御",
  Rhst: "女巫训练",
  Ruba: "女妖训练",
  Rost: "萨满祭司训练",
  hrtt: "攻城坦克",
  AUfu: "巫妖: 霜甲术",
  Rhri: "长管火枪",
  AHtc: "山丘之王: 雷霆一击",
  mcri: "机械小动物",
  Rhan: "坐骑作战训练",
  oli2: "闪电宝珠",
  Rowt: "灵魂行者训练",
  Rowd: "巫医训练",
  AHdr: "血法师: 法力虹吸",
  tsct: "象牙塔",
  AHfs: "血法师: 烈焰风暴",
  Rupc: "疾病之云",
  Rwdm: "战鼓伤害强化",
  AHad: "圣骑士: 虔诚光环",
  nzep: "飞艇",
  AOsw: "暗影猎手: 毒蛇结界",
  Robk: "狂战士升级",
  Rhfc: "对空机炮",
  Rhse: "魔法岗哨",
  AHmt: "大法师: 群体传送",
  AUim: "地穴领主: 穿刺",
  Rune: "通灵师训练",
  tret: "重修之书",
  AOmi: "剑圣: 镜像",
  Rhhb: "风暴战锤",
  AOsh: "牛头人酋长: 震荡波",
  tgrh: "迷你大厅",
  Rotr: "巨魔再生",
  Rupm: "背包",
  AUcb: "地穴领主: 腐尸甲虫",
  Rosp: "尖刺障碍",
  Rhgb: "飞行器炸弹",
  AHbn: "血法师: 放逐",
  Rows: "粉碎伤害强化",
  AUsl: "恐惧魔王: 沉睡",
  ngrk: "泥土魔像",
  AOww: "剑圣: 剑刃风暴",
  Rhfs: "破片榴弹",
  Rhss: "控制魔法",
  Rusm: "骷髅精通",
  AUts: "地穴领主: 尖刺甲壳",
  prvt: "活力护身符",
  Ruac: "食尸",
  Rolf: "火油瓶",
  Rhrt: "火箭弹幕",
  AUcs: "恐惧魔王: 腐臭蝠群",
  AUav: "恐惧魔王: 吸血光环",
  AUdp: "死亡骑士: 天灾契约",
  Rhcd: "迷雾之云",
  AOeq: "先知: 地震术",
  AOfs: "先知: 视界术",
  nogm: "食人魔重殴者",
  AHav: "山丘之王: 天神下凡",
  Rufb: "冰冻吐息",
  AOre: "牛头人酋长: 重生",
  rat6: "攻击之爪+6",
  AUdd: "巫妖: 枯萎凋零",
  AHpx: "血法师: 凤凰",
  Robf: "燃油",
  oslo: "减速宝珠",
  Rhfl: "照明弹",
  AOvd: "暗影猎手: 巫毒狂舞",
  rat9: "攻击之爪+9",
  lgdh: "军团末日号角",
  spsh: "法盾护符",
  AHre: "圣骑士: 复活术",
  AUan: "死亡骑士: 亡者再临",
  Ropm: "背包",
  evtl: "闪避护符",
  sror: "野兽卷轴",
  nsts: "萨特影舞者",
  nfrs: "熊怪萨满",
  nthl: "雷霆蜥蜴",
  gcel: "急速手套",
  Ruex: "发掘尸体",
  Rhpm: "背包",
  AUls: "地穴领主: 虫群风暴",
  kpin: "卡德加的洞察烟斗",
  hval: "勇气头盔",
  penr: "能量垂饰",
  ajen: "远古坚韧杖鼓",
  mcou: "勇气勋章",
  ratc: "攻击之爪+12",
  nfps: "北极熊怪萨满",
  nanm: "尖刺蛛蝎",
  Rusl: "骷髅持久术",
};

/** 旧名 / 社区叫法 / 1.24 官方译名，用于搜索与对照；主名以 1.32.8 官方译名为准 */
const ZH_ALIASES: Record<string, string[]> = {
  esen: ["月之女猎手"],
  efdr: ["仙女龙"],
  etoa: ["战争之树[二本]", "远古之树"],
  etoe: ["永恒之树"],
  etrp: ["远古守护者"],
  Reuv: ["超视距"],
  Renb: ["自然的祝福"],
  Reib: ["改良弓箭", "硬弓"],
  Remk: ["精准射击", "射击术"],
  Remg: ["月刃升级"],
  Resi: ["废除魔法", "驱逐魔法"],
  Reht: ["驯服角鹰兽"],
  Recb: ["腐蚀喷吐"],
  Repb: ["锋刃", "穿刺剑刃"],
  Rers: ["抗性皮肤"],
  Rehs: ["硬化皮肤"],
  Reeb: ["爪之印记", "利爪之痕"],
  Reec: ["猛禽印记", "猛禽之痕"],
  Rews: ["井泉"],
  Repm: ["背包技能"],
  Hamg: ["大魔法师"],
  Npbm: ["熊猫酒仙"],
  Nngs: ["娜迦海妖", "娜迦女海巫"],
  Nplh: ["深渊魔王"],
  Nbst: ["驯兽师"],
  Ntin: ["地精修补匠"],
  Nfir: ["火焰领主", "火焰巨魔"],
  ANbf: ["熊猫酒仙: 火焰呼吸", "火焰呼吸"],
  ANdb: ["熊猫酒仙: 醉拳", "醉拳"],
  ANdh: ["熊猫酒仙: 酒雾", "醉酒云雾"],
  ANef: ["熊猫酒仙: 风火雷电", "火土风暴"],
  ANdr: ["黑暗游侠: 生命汲取", "生命汲取"],
  ANsi: ["沉默魔法"],
  ANba: ["黑暗游侠: 黑箭", "黑暗之箭"],
  ANch: ["黑暗游侠: 魅惑", "符咒"],
  ANms: ["娜迦海妖: 魔法护盾", "魔法护盾"],
  ANfa: ["娜迦海妖: 霜冻之箭", "霜冻之箭"],
  ANfl: ["娜迦海妖: 叉状闪电", "叉状闪电"],
  ANto: ["娜迦海妖: 龙卷风", "龙卷风"],
  ANrf: ["深渊魔王: 火焰雨", "火焰雨"],
  ANca: ["深渊魔王: 顺劈斩", "分裂攻击"],
  ANht: ["深渊魔王: 恐怖嚎叫", "恐怖嚎叫"],
  ANdo: ["深渊魔王: 末日降临", "魔鬼缠身"],
  ANsg: ["兽王: 召唤熊", "召唤熊"],
  ANsq: ["召唤豪猪"],
  ANsw: ["召唤战鹰"],
  ANst: ["惊吓"],
  ANeg: ["地精修补匠: 工程升级", "工程升级"],
  ANcs: ["地精修补匠: 集束火箭", "火箭群"],
  ANc1: ["地精修补匠: 集束火箭", "火箭群"],
  ANc2: ["地精修补匠: 集束火箭", "火箭群"],
  ANc3: ["地精修补匠: 集束火箭", "火箭群"],
  ANsy: ["地精修补匠: 口袋工厂", "口袋工厂"],
  ANs1: ["地精修补匠: 口袋工厂", "口袋工厂"],
  ANs2: ["地精修补匠: 口袋工厂", "口袋工厂"],
  ANs3: ["地精修补匠: 口袋工厂", "口袋工厂"],
  ANrg: ["地精修补匠: 机械地精", "机器人地精"],
  ANg1: ["地精修补匠: 机械地精", "机器人地精"],
  ANg2: ["地精修补匠: 机械地精", "机器人地精"],
  ANg3: ["地精修补匠: 机械地精", "机器人地精"],
  ANic: ["火焰领主: 焚身化骨", "燃灰"],
  ANia: ["火焰领主: 焚身化骨", "燃灰"],
  ANso: ["火焰领主: 灵魂燃烧", "灵魂燃烧"],
  ANlm: ["火焰领主: 召唤熔岩生物", "召唤炎魔"],
  ANvc: ["火焰领主: 火山", "火山爆发"],
  ANhs: ["医疗气雾"],
  ANab: ["炼金术士: 酸性炸弹", "酸性炸弹"],
  ANcr: ["化学风暴"],
  ANtm: ["点金术"],
  rnec: ["死灵法杖", "巫术妖棍"],
  spre: ["保存权杖"],
  sreg: ["再生卷轴"],
  stel: ["传送权杖"],
  pams: ["抗魔药水", "抗体药水"],
  skul: ["献祭骷髅", "献祭头骨"],
  cnob: ["贵族圆环"],
  AEme: ["变身"],
  AEer: ["缠绕根须"],
  AEst: ["侦察"],
  AEsf: ["群星坠落"],
  AEbl: ["闪烁"],
  AEfk: ["刀阵旋风"],
  AEsv: ["复仇之魂"],
  hpea: ["农民"],
  hrif: ["步枪兵", "矮人火枪手"],
  hmtt: ["攻城车", "蒸汽机车"],
  hgyr: ["飞行机器"],
  hspt: ["魔法破坏者"],
  halt: ["国王祭坛"],
  hars: ["神秘圣地"],
  hgra: ["狮鹫笼"],
  hvlt: ["神秘宝库", "神秘藏宝室"],
  htow: ["城镇大厅"],
  hkee: ["主城"],
  hctw: ["炮塔"],
  hgtw: ["守卫塔", "防御塔"],
  hatw: ["魔法塔", "神秘之塔"],
  ogru: ["兽族步兵"],
  ohun: ["巨魔猎头者"],
  otbk: ["狂暴猎头者", "巨魔狂暴战士"],
  orai: ["掠夺者"],
  oshm: ["萨满"],
  owyv: ["风骑士"],
  otbr: ["巨魔蝙蝠骑士"],
  ocat: ["粉碎者"],
  odoc: ["巨魔巫医"],
  osld: ["灵魂归宿"],
  otrb: ["兽族地洞"],
  ovln: ["巫毒商店"],
  owtw: ["了望塔"],
  ostr: ["要塞"],
  Robs: ["狂暴力量"],
  Rovs: ["浸毒武器"],
  Rorb: ["加固防御"],
  ucry: ["穴居恶魔"],
  unec: ["死灵法师", "不死族巫师"],
  umtw: ["绞肉车"],
  ushd: ["阴影"],
  uobs: ["十胜石雕像"],
  ubsp: ["破坏者"],
  unpl: ["大墓地"],
  utod: ["诅咒神庙"],
  utom: ["遗物之墓", "古墓废墟"],
  usap: ["牺牲深渊"],
  ugrv: ["墓地"],
  unp1: ["死亡大厅"],
  uzg2: ["蛛网怪塔"],
  Rugf: ["食尸鬼狂热"],
  hslv: ["医疗剂"],
  shas: ["加速卷轴"],
  plcl: ["清晰药水", "小净化药水"],
  shea: ["医疗卷轴"],
  dust: ["显形尘土", "尘土之影"],
  tkno: ["能量之书"],
  stwp: ["回城卷轴"],
  phea: ["生命药水"],
  pghe: ["大生命药水"],
  pman: ["魔法药水"],
  pgma: ["大魔法药水"],
  pinv: ["隐身药水"],
  pgin: ["强效隐身药水", "大隐形药水"],
  pres: ["恢复药水"],
  pnvl: ["小无敌药水", "较小的无敌药水"],
  sman: ["魔法卷轴"],
  spro: ["守护卷轴"],
  sres: ["恢复卷轴"],
  rlif: ["再生戒指", "恢复指环"],
  rwiz: ["魔法面具"],
  gemt: ["显形宝石"],
  clsd: ["影子风衣"],
  amrc: ["召唤护身符"],
  ankh: ["重生护符"],
  desc: ["逃脱匕首", "科勒恩的逃脱匕首"],
  ofir: ["火焰之球"],
  ofro: ["冰霜之球", "霜冻之球"],
  olig: ["闪电之球"],
  oven: ["剧毒之球", "毒液之球"],
  odef: ["黑暗之球"],
  ocor: ["腐蚀之球"],
  ward: ["战鼓", "战歌之鼓"],
  wneg: ["否定权杖", "否决权杖"],
  will: ["幻象权杖"],
  ssil: ["沉默权杖"],
  sfog: ["云之号角"],
  tels: ["夜视镜"],
  gobm: ["地雷"],
  rde1: ["守护戒指+2", "守护指环 +2"],
  rde2: ["守护戒指+3", "守护指环 +3"],
  rde3: ["守护戒指+4", "守护指环 +4"],
  rat3: ["攻击之爪 +3"],
  rag1: ["敏捷便鞋  +3"],
  rin1: ["智力斗篷 +3"],
  rst1: ["食人魔力量手套+3", "食人鬼手套 +3"],
  bgst: ["巨力腰带+6"],
  belv: ["奎尔萨拉斯之靴 +6"],
  ciri: ["法师长袍 +6"],
  ckng: ["国王之冠+5", "国王之冠 +5"],
  rhth: ["生命宝石", "卡嘉医疗宝石"],
  k3m1: ["月晶石"],
  fgrd: ["红龙蛋", "红龙之卵"],
  fgsk: ["亡灵之书", "死亡之书"],
  gfor: ["城防符文", "防御浮雕"],
  guvi: ["超视距符文", "夜视浮雕"],
  rdis: ["驱散符文", "驱魔神符"],
  rwat: ["守望者符文", "岗哨神符"],
};

const cleanEnglish = (raw: string): string => {
  const stripped = raw.replace(/^[a-z]_/, "");
  if (stripped.includes(":")) {
    const [hero, skill] = stripped.split(":");
    return `${hero}: ${skill}`;
  }
  return stripped;
};

export function decodeOrderId(arr: number[]): string | null {
  const decoded = objectIdFormatter(arr);
  return decoded.type === "stringencoded" ? (decoded.value as string) : null;
}

export function classify(id: string): EventKind | null {
  if (abilityToHero[id]) return "hero_skill";
  if (units[id]) return "unit";
  if (items[id]) return "item";
  if (buildings[id]) return "building";
  if (upgrades[id]) return "upgrade";
  return null;
}

/** 去掉「[二本]」这类等级标注，用于文本匹配（模型和玩家通常只说「战争之树」） */
export function baseName(name: string): string {
  return name.replace(/\[[^\]]*\]/g, "").trim();
}

/** 是否有中文名覆盖（没有的话 nameOf 会回退到 w3gjs 的英文名） */
export function hasZhName(id: string): boolean {
  return id in ZH;
}

/** 该 id 的旧名 / 社区叫法 / 1.24 官方译名（主名见 nameOf） */
export function aliasesOf(id: string): string[] {
  return ZH_ALIASES[id] ?? [];
}

export function nameOf(id: string): string {
  if (ZH[id]) return ZH[id];
  // 英雄技能：w3gjs 的 heroAbilities 对中立英雄的「英雄名」标注有误，改用 abilityToHero 反查
  if (abilityToHero[id] && heroAbilities[id]) {
    const skill = cleanEnglish(heroAbilities[id]).split(":").pop()?.trim() ?? heroAbilities[id];
    return `${heroName(abilityToHero[id])}: ${skill}`;
  }
  const raw =
    units[id] ?? buildings[id] ?? upgrades[id] ?? items[id] ?? heroAbilities[id] ?? abilityToHero[id];
  return raw ? cleanEnglish(raw) : id;
}

export function heroName(heroId: string): string {
  return ZH[heroId] ?? units[heroId] ?? heroId;
}

const HERO_UNIT_IDS = new Set(Object.values(abilityToHero));

/** 英雄单位 id（如 Edem），用于识别祭坛召唤订单 */
export function isHeroUnit(id: string): boolean {
  return HERO_UNIT_IDS.has(id);
}

export function raceName(race: string): string {
  switch (race) {
    case "H":
      return "人族";
    case "N":
      return "暗夜";
    case "O":
      return "兽族";
    case "U":
      return "不死";
    case "R":
      return "随机";
    default:
      return race || "未知";
  }
}

const RACE_PREFIX: Record<string, string> = { H: "h", N: "e", O: "o", U: "u" };

/** 某个种族可用的单位 / 建筑 / 科技清单（来自 w3gjs mappings），用于约束模型不要编造 */
export function raceRoster(race: string): { units: string[]; buildings: string[]; upgrades: string[] } {
  const prefix = RACE_PREFIX[race];
  if (!prefix) return { units: [], buildings: [], upgrades: [] };
  const pick = (table: Mapping, match: (id: string) => boolean): string[] =>
    Object.keys(table)
      .filter(match)
      .map((id) => nameOf(id))
      .filter((name, index, list) => list.indexOf(name) === index);
  return {
    units: pick(units, (id) => id[0] === prefix),
    buildings: pick(buildings, (id) => id[0] === prefix),
    upgrades: pick(upgrades, (id) => id[0] === "R" && id[1] === prefix),
  };
}

export function fmtTime(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}
