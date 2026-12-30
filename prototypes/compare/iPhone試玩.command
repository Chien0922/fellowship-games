#!/bin/zsh
set -eu
cd "${0:A:h}"
port=$(osascript -e 'set chosen to button returned of (display dialog "以 USB 連接並解鎖 iPhone。Mac 將開啟主持視窗，Safari 會出現兩個玩家席位。" buttons {"取消", "A 極光觀星台", "B 彩窗紙劇場"} default button 2 cancel button 1 with title "天選之夜")' -e 'if chosen starts with "A" then return 4310' -e 'return 4320')
exec ./開啟雙版本.command --iphone "$port"
