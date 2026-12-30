#!/bin/sh
# 浏览器测试。默认全部；也可以指定段名：sh test_ui.sh 目录 fill2 asm2
d="${1:-校样}"; mkdir -p "$d"; [ $# -gt 0 ] && shift
[ $# -gt 0 ] || set -- fill asm bad small fill2 asm2 bad2 small2 switch marks marks2 guide guide2
for t in "$@"; do python3 test_ui.py $t "$d" > "$d/$t.log" 2>&1 & done; wait
for t in "$@"; do cat "$d/$t.log"; done
