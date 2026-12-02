#!/usr/bin/env bash
# Brug: scripts/commit.sh <id> "<besked>"
set -euo pipefail
npm run build >/dev/null
npm test >/dev/null
node scripts/done.mjs "$1"
git add -A
git commit -q -m "$2" -m "PRD-opgave $1" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_016nP8Jek3xgh7tsE9TKQvCG"
git log --oneline -1
