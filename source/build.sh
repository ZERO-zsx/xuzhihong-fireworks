#!/usr/bin/env bash
# 重新打包：main.js -> main.bundle.js -> dist.js -> 烟花.html（单文件离线版）
set -euo pipefail
cd "$(dirname "$0")"
python3 - <<'PY'
s = open('main.js').read()
s = s.replace("from 'three/addons/", "from './vendor/jsm/").replace("from 'three';", "from './vendor/three.module.js';")
open('main.bundle.js', 'w').write(s)
PY
npx --yes esbuild main.bundle.js --bundle --format=iife --alias:three=./vendor/three.module.js --outfile=dist.js
python3 - <<'PY'
import re
h = open('index.html').read()
js = open('dist.js').read()
h = re.sub(r'<script type="importmap">.*?</script>\s*', '', h, flags=re.S)
payload = '<script>\n' + js.replace('</script>', '<\\/script>') + '\n</script>'
h = re.sub(r'<script type="module" src="\./main\.js"></script>', lambda m: payload, h, flags=re.S)
open('烟花.html', 'w').write(h)
print('烟花.html', len(h), 'bytes')
PY
