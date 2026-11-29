#!/bin/sh
# Installs Crawl4AI (Apache-2.0) into .venv. Does NOT run crawl4ai-setup or playwright install:
# scripts/crawl.py drives the preinstalled Chromium (/opt/pw-browsers/chromium) over CDP instead.
set -e
cd "$(dirname "$0")/.."
[ -x .venv/bin/python ] || python3 -m venv .venv
.venv/bin/pip install -q -r scripts/crawl-requirements.txt
echo "crawl4ai ready: .venv/bin/python scripts/crawl.py https://example.com"
