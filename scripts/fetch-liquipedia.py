#!/usr/bin/env python3
"""抓取 Liquipedia (/warcraft) 的基础页面并结构化成 JSON。

用法:
    python3 scripts/fetch-liquipedia.py --all                 # 内置默认分类全跑
    python3 scripts/fetch-liquipedia.py --categories Category:Units Category:Heroes
    python3 scripts/fetch-liquipedia.py --titles Archer Demon_Hunter
    python3 scripts/fetch-liquipedia.py --all --limit 20      # 先试跑

限速: 全局令牌桶，任意 1 秒窗口内最多 --rate 次请求（默认 3，硬上限 10），并发 --jobs（默认 4）。
      遇到 429 会全局冷却 + 速率减半（自适应），成功后缓慢恢复；404 这类「页面不存在」不重试。

⚠️ 合规提醒: Liquipedia 的服务条款明确写了「不允许爬虫」，被限流时会返回 429 并临时封 IP，
   官方支持的获取方式是他们带 API key 的 API（https://liquipedia.net/warcraft/api.php 文档）。
   要长期、大量抓取请先申请 API key；本脚本只适合小规模、低频、可控的抓取。
   另外 Liquipedia 内容是 CC BY-SA，保存/再分发必须署名并保留同类许可。

输出:
    reference/liquipedia/<category>.json   每个分类一个文件（对象，按页面标题索引）
    reference/liquipedia/index.json        分类清单、页数、抓取时间（多次运行会增量合并）
    corpus/liquipedia/html/<title>.html    原始 HTML 缓存（已 gitignore，重复抓取会复用）

为什么是 JSON 而不是 YAML:
    - Node/TS 里 JSON.parse 零依赖、零歧义；项目目前没有 YAML 依赖
    - YAML 有隐式类型（no/on/日期）、缩进敏感，机器生成的数据容易踩坑
    - 这份数据是「机器抓取 + 机器加载」，不需要手写注释；给人看的内容在 markdown 里
"""

from __future__ import annotations

import argparse
import html
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.parse
from collections import deque
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

UA = "war3-replays-coach/0.1 (research; https://github.com/segment11/war3-replays-coach; dingyong87@163.com)"
PROXY = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
BASE = "https://liquipedia.net/warcraft/index.php?title="

DEFAULT_CATEGORIES = [
    "Category:Units",
    "Category:Heroes",
    "Category:Neutral_Heroes",
    "Category:Buildings",
    "Category:Abilities",
    "Category:Items",
    "Category:Upgrades",
    "Category:Maps",
    "Category:Game_Mechanics",
]

NAMESPACES = ("File", "Category", "Special", "Liquipedia", "Template", "User", "Help", "MediaWiki", "Module", "Portal", "Draft", "Talk")

# 资源图标 → 语义字段（Cost 行里按图标顺序取数字）。
# 图标的 title/alt 经常缺失或写错（Lumber 的 title 是 "15}px"），所以按图片文件名识别。
ICON_FIELDS = {
    "Gold_WC3_Icon": "gold",
    "Lumber_WC3_Icon": "lumber",
    "Food_WC3_Icon": "food",
    "Cooldown_Clock": "buildTime",
    "Icon_Hitpoints": "hitPointsIcon",
    "Icon_Mana": "manaIcon",
}


class RateLimiter:
    """自适应限速：任意 1 秒窗口内最多 rate 次请求；被 429 就冷却 + 减半，成功后缓慢恢复。"""

    def __init__(self, per_second: int) -> None:
        self.max_rate = max(1, min(per_second, 10))
        self.rate = float(self.max_rate)
        self._lock = threading.Lock()
        self._stamps: deque[float] = deque()
        self._cooldown_until = 0.0
        self._successes = 0

    def acquire(self) -> None:
        while True:
            with self._lock:
                now = time.monotonic()
                if now < self._cooldown_until:
                    wait = self._cooldown_until - now
                else:
                    while self._stamps and now - self._stamps[0] >= 1.0:
                        self._stamps.popleft()
                    if len(self._stamps) < self.rate:
                        self._stamps.append(now)
                        return
                    wait = 1.0 - (now - self._stamps[0])
            time.sleep(max(min(wait, 1.0), 0.005))

    def on_success(self) -> None:
        with self._lock:
            self._successes += 1
            if self._successes % 40 == 0 and self.rate < self.max_rate:
                self.rate = min(self.max_rate, self.rate * 1.25)

    def on_throttle(self, seconds: float = 30.0) -> None:
        with self._lock:
            self.rate = max(0.5, self.rate / 2)
            self._cooldown_until = time.monotonic() + seconds
            self._successes = 0


def icon_key(img_tag: str) -> str:
    src = re.search(r'src="([^"]+)"', img_tag)
    name = ""
    if src:
        name = os.path.basename(src.group(1).split("?")[0])
        name = re.sub(r"^\d+px-", "", name)
        name = os.path.splitext(name)[0]
    title = re.search(r'(?:title|alt)="([^"]*)"', img_tag)
    return name or (title.group(1) if title else "")


def fetch(title: str, cache_dir: str, limiter: RateLimiter, refresh: bool = False, offline: bool = False) -> tuple[str | None, str]:
    os.makedirs(cache_dir, exist_ok=True)
    safe = re.sub(r"[^A-Za-z0-9._-]+", "_", title)[:120]
    path = os.path.join(cache_dir, f"{safe}.html")
    if os.path.exists(path) and not refresh:
        with open(path, encoding="utf-8") as f:
            return f.read(), "cache"
    if offline:
        return None, "offline: 无缓存"

    url = BASE + urllib.parse.quote(title.replace(" ", "_"))
    cmd = ["curl", "-sL", "-A", UA, "--max-time", "60", "-w", "\n%{http_code}"]
    if PROXY:
        cmd[1:1] = ["-x", PROXY]
    cmd.append(url)

    last = ""
    for attempt in range(4):
        limiter.acquire()
        out = subprocess.run(cmd, capture_output=True, text=True)
        body, _, code = out.stdout.rpartition("\n")
        code = code.strip()
        if code == "200" and len(body) >= 2000:
            with open(path, "w", encoding="utf-8") as f:
                f.write(body)
            limiter.on_success()
            return body, "fetched"
        last = f"HTTP {code or '?'} ({len(body)} bytes)"
        if code == "429":
            limiter.on_throttle(30.0 * (attempt + 1))  # 被限流：全局冷却并降速
            continue
        if code in ("403", "000", ""):
            time.sleep(2.0 * (attempt + 1))  # 连接失败：退避后重试
            continue
        break  # 404 之类不用重试
    return None, last


def clean(fragment: str) -> str:
    s = re.sub(r"(?is)<(script|style).*?</\1>", " ", fragment)
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    s = s.replace("\u00a0", " ")
    return re.sub(r"\s+", " ", s).strip()


def tokens(fragment: str) -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []
    for m in re.finditer(r"<img[^>]*>|<[^>]+>|[^<]+", fragment):
        tok = m.group(0)
        if tok.startswith("<img"):
            out.append(("icon", icon_key(tok)))
        elif tok.startswith("<"):
            continue
        else:
            text = html.unescape(tok).replace("\u00a0", " ").strip()
            if text:
                out.append(("text", text))
    return out


def parse_value(fragment: str) -> dict:
    toks = tokens(fragment)
    icons: list[str] = []
    numbers: list[float] = []
    fields: dict[str, float] = {}
    pending_field: str | None = None
    for kind, val in toks:
        if kind == "icon":
            icons.append(val)
            pending_field = ICON_FIELDS.get(val)
            continue
        for num in re.findall(r"-?\d+(?:\.\d+)?", val):
            n = float(num)
            numbers.append(n)
            if pending_field and pending_field not in fields:
                fields[pending_field] = n
                pending_field = None
    value: dict = {"text": clean(fragment)}
    if icons:
        value["icons"] = icons
    if numbers:
        value["numbers"] = numbers
    if fields:
        value["fields"] = fields
    return value


def parse_infobox(page_html: str) -> dict | None:
    start = page_html.find("fo-nttax-infobox-wrapper")
    if start < 0:
        return None
    end_candidates = [page_html.find(m, start) for m in ("<h2", 'id="footer"', "printfooter")]
    end = min([e for e in end_candidates if e > 0] or [len(page_html)])
    region = page_html[start:end]

    race = None
    m = re.search(r'<img[^>]*alt="(Night Elf|Human|Orc|Undead|Creep|Neutral)"', region)
    if m:
        race = m.group(1)

    sections: list[dict] = [{"name": "General", "rows": []}]
    current = sections[0]
    for m in re.finditer(
        r'<div class="infobox-header[^"]*">(.*?)</div>'
        r'|<div class="infobox-cell-2 infobox-description">(.*?)</div>\s*<div>(.*?)</div>',
        region,
        re.S,
    ):
        if m.group(1) is not None:
            current = {"name": clean(m.group(1)), "rows": []}
            sections.append(current)
            continue
        key = clean(m.group(2)).rstrip(":")
        if key:
            current["rows"].append({"key": key, **parse_value(m.group(3))})

    return {"race": race, "sections": [s for s in sections if s["rows"]]}


def parse_page(title: str, page_html: str) -> dict:
    content_start = page_html.find('id="mw-content-text"')
    if content_start < 0:
        content_start = 0
    ends = [page_html.find(m, content_start) for m in ("printfooter", "catlinks", 'id="footer"')]
    end = min([e for e in ends if e > 0] or [len(page_html)])
    body = page_html[content_start:end]

    text = clean(re.sub(r"(?is)<table.*?</table>", " ", re.sub(r"(?is)<(script|style).*?</\1>", " ", body)))
    headings = [clean(h) for h in re.findall(r"(?is)<h[23][^>]*>(.*?)</h[23]>", body)]
    links = sorted(
        {
            urllib.parse.unquote(m.group(1)).replace("_", " ")
            for m in re.finditer(r'href="/warcraft/([^"#?]+)"', body)
            if "/" not in m.group(1) and not m.group(1).startswith(NAMESPACES_PREFIXES)
        }
    )
    infobox = parse_infobox(page_html)
    return {
        "title": title,
        "kind": "entity" if infobox else "article",
        "url": f"https://liquipedia.net/warcraft/{urllib.parse.quote(title.replace(' ', '_'))}",
        "race": (infobox or {}).get("race"),
        "infobox": infobox,
        "headings": headings,
        "text": text,
        "links": links,
    }


NAMESPACES_PREFIXES = tuple(f"{ns}:" for ns in NAMESPACES) + ("index.php",)


def category_members(category: str, cache_dir: str, limiter: RateLimiter, offline: bool = False) -> list[str]:
    body, status = fetch(category, cache_dir, limiter, False, offline)
    if body is None:
        print(f"  分类读取失败 {category}: {status}", file=sys.stderr)
        return []
    members: list[str] = []
    own = category.split(":", 1)[-1]
    for m in re.finditer(r'href="/warcraft/([^"#?]+)"', body):
        raw = m.group(1)
        if "/" in raw:  # rest.php/v1/search 之类的路径不是页面
            continue
        name = urllib.parse.unquote(raw).replace("_", " ")
        if name == own or (":" in name and name.split(":", 1)[0] in NAMESPACES):
            continue
        if name not in members:
            members.append(name)
    return members


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--categories", nargs="*", default=None, help="Category:xxx 列表")
    parser.add_argument("--titles", nargs="*", default=None, help="直接指定页面标题")
    parser.add_argument("--all", action="store_true", help="抓内置默认分类")
    parser.add_argument("--cache", default="corpus/liquipedia/html")
    parser.add_argument("--out", default="reference/liquipedia")
    parser.add_argument("--rate", type=int, default=3, help="全局限速：每秒最多请求数（默认 3，硬上限 10）")
    parser.add_argument("--jobs", type=int, default=4, help="并发线程数（默认 4）")
    parser.add_argument("--limit", type=int, default=0, help="每个分类最多抓多少页（调试用）")
    parser.add_argument("--refresh", action="store_true", help="忽略缓存重新抓")
    parser.add_argument("--offline", action="store_true", help="只用缓存，不发任何网络请求")
    args = parser.parse_args()

    jobs: list[tuple[str, list[str]]] = []
    if args.titles:
        jobs.append(("Custom", args.titles))
    categories = args.categories or (DEFAULT_CATEGORIES if args.all else [])
    if not jobs and not categories:
        parser.print_help()
        return 1

    os.makedirs(args.out, exist_ok=True)
    limiter = RateLimiter(args.rate)
    index_path = os.path.join(args.out, "index.json")
    index: dict = {"source": "https://liquipedia.net/warcraft", "fetchedAt": "", "categories": {}}
    if os.path.exists(index_path):
        with open(index_path, encoding="utf-8") as f:
            index["categories"] = json.load(f).get("categories", {})

    def write_category(name: str, category: str, members: list[str]) -> None:
        pages: dict[str, dict] = {}
        failed: list[dict] = []

        def work(title: str) -> tuple[str, dict | None, str]:
            body, status = fetch(title, args.cache, limiter, args.refresh, args.offline)
            if body is None:
                return title, None, status
            try:
                return title, parse_page(title, body), status
            except Exception as ex:  # noqa: BLE001
                return title, None, f"parse: {ex}"

        print(f"{category}: {len(members)} 页（限速 {args.rate}/s，并发 {args.jobs}）", flush=True)
        with ThreadPoolExecutor(max_workers=args.jobs) as pool:
            for i, (title, page, status) in enumerate(pool.map(work, members), 1):
                if page is None:
                    failed.append({"title": title, "error": status})
                else:
                    pages[title] = page
                if i % 50 == 0:
                    print(f"  [{i}/{len(members)}] 成功 {len(pages)} 失败 {len(failed)}", flush=True)

        payload = {
            "meta": {
                "source": "https://liquipedia.net/warcraft",
                "category": category,
                "fetchedAt": datetime.now(timezone.utc).isoformat(),
                "count": len(pages),
                "failed": failed,
            },
            "pages": pages,
        }
        path = os.path.join(args.out, f"{name}.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=1)
        size = os.path.getsize(path)
        index["categories"][name] = {"category": category, "pages": len(pages), "failed": len(failed), "bytes": size}
        print(f"  -> {path} ({size / 1e6:.2f}MB, 失败 {len(failed)})", flush=True)
        for item in failed[:10]:
            print(f"     失败: {item['title']} ({item['error']})", flush=True)

    for category in categories:
        members = category_members(category, args.cache, limiter, args.offline)
        if args.limit:
            members = members[: args.limit]
        write_category(category.split(":", 1)[-1].replace(" ", "_"), category, members)

    for name, titles in jobs:
        write_category(name, "custom", titles)

    index["fetchedAt"] = datetime.now(timezone.utc).isoformat()
    with open(index_path, "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)
    print(f"索引 -> {index_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
