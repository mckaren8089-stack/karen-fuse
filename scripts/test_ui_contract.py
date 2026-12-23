#!/usr/bin/env python3
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
app = (root / "app.js").read_text("utf-8")
html = (root / "index.html").read_text("utf-8")
css = (root / "style.css").read_text("utf-8")

m = re.search(r"const\s+ids\s*=\s*\[(.*?)\];", app, re.S)
assert m, "app.js ids registry not found"
required = set(re.findall(r"['\"]([^'\"]+)['\"]", m.group(1)))
present = set(re.findall(r'\bid=["\']([^"\']+)["\']', html))
missing = sorted(required - present)
assert not missing, "index.html missing ids used by app.js: " + ", ".join(missing)

calc_tag = re.search(r'<script src="calc\.js(?:\?v=[^"]+)?"', html)
app_tag = re.search(r'<script src="app\.js(?:\?v=[^"]+)?"', html)
assert calc_tag and app_tag and calc_tag.start() < app_tag.start(), "calc.js must load before app.js"

version = re.search(r"const VERSION = '([^']+)'", app).group(1)
sw = (root / "sw.js").read_text("utf-8")
for asset in ("calc.js", "app.js"):
    assert f'{asset}?v={version}' in html and f'{asset}?v={version}' in sw, "versioned script must match the offline shell"
assert f"karen-fuse-v{version}" in sw, "service worker cache must match the app version"
assert not {"calBuy", "calSell", "manualRef", "saveCalibration", "calcReference"} & present, "retired Blu controls must stay absent"
assert not re.search(r"\bBlu\b", html + app, re.I), "retired Blu functionality must stay absent from the UI"
assert {"calcFee", "calcGold", "calcToman", "invoiceFinal"} <= present, "market calculator must stay available"

for value in ("1", "6", "24", "72", "168", "720", "2160", "8760"):
    assert f'data-hours="{value}"' in html, f"missing chart range {value}"

print("ui-contract-test: ok")

assert ".chart-empty[hidden]" in css, "hidden chart overlay must have an explicit CSS override"
assert "asset-source-group" in app, "source rendering must be grouped by asset"

assert "setLineDash([6,6])" in app, "intraday collection gaps must render as dashed bridges"
assert "Mark every real observation" in app, "sparse chart windows must show real observation markers"

invoice = (root / "invoice.html").read_text("utf-8")
invoice_js = (root / "invoice.js").read_text("utf-8")
assert 'href="./invoice.html"' in html
assert "connect-src https://raw.githubusercontent.com/mckaren8089-stack/karen-fuse/main/data/latest.json" in invoice and 'form-action \'none\'' in invoice
invoice_assets = re.findall(r'(?:src|href)="(\./invoice\.(?:js|css)\?v=\d+)"', invoice)
assert len(invoice_assets) == 2
assert all(asset in sw for asset in ('./invoice.html', *invoice_assets))
assert all(term not in invoice_js for term in ('localStorage', 'innerHTML', 'indexedDB', 'sendBeacon'))

assert invoice_js.count('fetch(')==1
assert "const quoteUrl = 'https://raw.githubusercontent.com/mckaren8089-stack/karen-fuse/main/data/latest.json';" in invoice_js
assert "fetch(quoteUrl,{method:'GET',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})" in invoice_js
assert re.findall(r'sessionStorage\.(\w+)', invoice_js) == ['getItem', 'removeItem'], 'invoice may only consume the one-time calculator handoff'
