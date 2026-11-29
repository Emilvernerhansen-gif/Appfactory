"""Crawl one or more URLs to markdown with Crawl4AI, using the preinstalled Chromium.

Usage: .venv/bin/python scripts/crawl.py URL [URL ...] [--depth N] [--max-pages N] [--out DIR] [--wait SEC]
Without --out, markdown is printed to stdout. Setup: sh scripts/setup-crawl.sh
"""
import argparse, asyncio, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request
from pathlib import Path

from crawl4ai import AsyncWebCrawler, BrowserConfig, CacheMode, CrawlerRunConfig
from crawl4ai.deep_crawling import BFSDeepCrawlStrategy

CHROMIUM = os.environ.get("CRAWL_CHROMIUM", "/opt/pw-browsers/chromium")
PORT = 9333
os.environ.setdefault("CRAWL4AI_NO_CLOUD_NOTICE", "1")


def start_chromium():
    profile = tempfile.mkdtemp(prefix="crawl-profile-")
    args = [CHROMIUM, "--headless=new", "--no-sandbox", f"--remote-debugging-port={PORT}",
            f"--user-data-dir={profile}", "--disable-gpu", "--no-first-run",
            "--disable-background-networking", "--disable-component-update"]
    proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
    if proxy:
        args.append(f"--proxy-server={proxy}")
        no_proxy = os.environ.get("NO_PROXY") or os.environ.get("no_proxy")
        if no_proxy:
            args.append(f"--proxy-bypass-list={no_proxy.replace(',', ';')}")
    proc = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(50):
        try:
            with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(
                    f"http://127.0.0.1:{PORT}/json/version", timeout=1) as r:
                return proc, profile, json.load(r)["webSocketDebuggerUrl"]
        except OSError:
            time.sleep(0.2)
    proc.kill()
    sys.exit(f"Chromium did not start: {CHROMIUM}")


def slug(url):
    return re.sub(r"[^a-zA-Z0-9]+", "_", url.split("://", 1)[-1]).strip("_")[:120] or "page"


async def crawl(urls, depth, max_pages, out, wait):
    proc, profile, ws = start_chromium()
    try:
        browser = BrowserConfig(browser_mode="custom", cdp_url=ws, headless=True, verbose=False)
        run = CrawlerRunConfig(cache_mode=CacheMode.BYPASS, verbose=False, delay_before_return_html=wait,
                               deep_crawl_strategy=BFSDeepCrawlStrategy(max_depth=depth, max_pages=max_pages)
                               if depth > 0 else None)
        failed = 0
        async with AsyncWebCrawler(config=browser) as crawler:
            for url in urls:
                results = await crawler.arun(url, config=run)
                for r in results if isinstance(results, list) else [results]:
                    if not r.success:
                        failed += 1
                        print(f"FAIL {r.url}: {r.error_message}", file=sys.stderr)
                        continue
                    md = str(r.markdown or "")
                    if out:
                        Path(out).mkdir(parents=True, exist_ok=True)
                        (Path(out) / f"{slug(r.url)}.md").write_text(md, encoding="utf-8")
                    else:
                        print(f"\n<!-- {r.url} -->\n{md}")
                    print(f"OK {r.status_code} {r.url} ({len(md)} chars)", file=sys.stderr)
        return 1 if failed else 0
    finally:
        proc.terminate()
        proc.wait(timeout=10)
        shutil.rmtree(profile, ignore_errors=True)


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("urls", nargs="+")
    p.add_argument("--depth", type=int, default=0, help="follow same-site links this many levels (0 = only given URLs)")
    p.add_argument("--max-pages", type=int, default=20)
    p.add_argument("--out", help="directory for .md files")
    p.add_argument("--wait", type=float, default=0, help="seconds to wait before reading each page (bot checks, JS)")
    a = p.parse_args()
    sys.exit(asyncio.run(crawl(a.urls, a.depth, a.max_pages, a.out, a.wait)))
