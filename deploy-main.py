#!/usr/bin/env python3
"""캐시 무효화 버전을 붙여 작은 성당을 GitHub Pages로 배포한다."""
import re
import subprocess
import sys
import time
from pathlib import Path

DIST = Path(__file__).resolve().parent
VERSION = time.strftime("%y%m%d%H%M%S")

for path in DIST.glob("*.js"):
    source = path.read_text()
    updated = re.sub(
        r"(from\s+'\./[a-z0-9-]+\.js)(\?v=[^']*)?'",
        lambda m: m.group(1) + "?v=" + VERSION + "'",
        source,
    )
    updated = re.sub(
        r"(import\('\./vendor/three\.module\.js)(\?v=[^']*)?'\)",
        lambda m: m.group(1) + "?v=" + VERSION + "')",
        updated,
    )
    if updated != source:
        path.write_text(updated)

html_path = DIST / "index.html"
html = html_path.read_text()
html = re.sub(r'(href="style\.css)(\?v=[^"]*)?"', lambda m: m.group(1) + "?v=" + VERSION + '"', html)
html = re.sub(r'(src="app\.js)(\?v=[^"]*)?"', lambda m: m.group(1) + "?v=" + VERSION + '"', html)
html_path.write_text(html)

message = sys.argv[1] if len(sys.argv) > 1 else "deploy"
subprocess.run(["git", "add", "-A"], cwd=DIST, check=True)
subprocess.run(
    ["git", "-c", "user.name=sangja8412-lang", "-c", "user.email=sangja8412@gmail.com", "commit", "-qm", message],
    cwd=DIST,
    check=True,
)
subprocess.run(["git", "push", "-q"], cwd=DIST, check=True)
print(VERSION)
