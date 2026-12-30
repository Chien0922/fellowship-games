#!/bin/zsh
set -eu
cd "${0:A:h}/../.."
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
url=http://127.0.0.1:4310/compare
ready() {
  curl -fs --max-time 2 "$url" | grep -q '天選之夜 · 雙版本試玩' &&
  curl -fs --max-time 2 http://127.0.0.1:4320/ | grep -q 'app.js'
}
if ! ready; then
  npm run build
  (cd ../claude && npm run build)
  node prototypes/compare/local.mjs ../claude/dist &
  server=$!
  trap 'kill "$server" 2>/dev/null || true' EXIT
  for n in {1..30}; do
    kill -0 "$server"
    if ready; then break; fi
    sleep .25
  done
  ready || { echo "無法啟動，請檢查 4310–4312、4320–4322 和 8789 連接埠"; exit 1; }
fi
if [[ "${1:-}" == "--iphone" ]]; then
  node prototypes/compare/phone-test.mjs --play "$2"
  exit
fi
open "$url"
if [[ -n "${server:-}" ]]; then
  echo '試玩時請保留這個視窗。結束時按 Control + C。'
  wait "$server"
fi
