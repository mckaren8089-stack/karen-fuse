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

version = re.search(r"const VERSION = '(\d+\.\d+\.\d+)';", app).group(1)
sw = (root / "sw.js").read_text("utf-8")
assert f"const CACHE='karen-fuse-v{version}'" in sw
assert f"V{version}" in html
for asset in ("style.css", "calc.js", "app.js"):
    resource = f"{asset}?v={version}"
    assert f'"{resource}"' in html and f"'./{resource}'" in sw, "release resources must agree with offline cache"
calc_pos = html.index(f'<script src="calc.js?v={version}"></script>')
app_pos = html.index(f'<script src="app.js?v={version}"></script>')
assert calc_pos < app_pos, "calc.js must load before app.js"

for value in ("1", "6", "24", "72", "168", "720", "2160", "8760"):
    assert f'data-hours="{value}"' in html, f"missing chart range {value}"

print("ui-contract-test: ok")

assert ".chart-empty[hidden]" in css, "hidden chart overlay must have an explicit CSS override"
assert "asset-source-group" in app, "source rendering must be grouped by asset"

assert "setLineDash([6,6])" in app, "intraday collection gaps must render as dashed bridges"
assert "Mark every real observation" in app, "sparse chart windows must show real observation markers"

for id_ in ("estimateSheet", "estimateRows", "estimateTotals", "estimatePrint", "estimateMarkdown", "calcManualPrice"):
    assert id_ in present, f"missing estimate element {id_}"
assert 'aria-pressed="true"' in html
assert "#calculatorPanel> :not(#estimateSheet)" in css, "PDF must exclude the live calculator"
assert 'window.print()' in app
assert not re.search(r"\b(localStorage|sessionStorage|indexedDB)\b", app), "invoice must stay only in current page memory"
assert not re.search(r"\bblu\b|بلو", html + app, re.I), "discontinued price source must not ship"
assert 'estimate-table thead{display:table-header-group}' in css, "multi-page PDF needs repeated column headers"
print("invoice-ui-contract: ok")

assert app.count("fetch(") == 1, "market snapshot reader must be the only network gateway"
assert "credentials:'omit',referrerPolicy:'no-referrer'" in app
assert set(re.findall(r"fetchJson\(RAW_BASE\+'(/[^']+)'\)", app)) == {"/latest.json", "/history.json", "/consensus_history.json", "/tgju_history.json"}
assert "let estimateRows=[]" in app and "estimateRows=rows" in app
assert 'toman: null' in app and 'gold: null' in app and 'manualPrice: null' in app
print("invoice-privacy-network-contract: ok")

for dynamic_label in ('invoiceFeeLabel', 'invoiceFinalLabel'):
    assert dynamic_label in present, f"missing transaction label target {dynamic_label}"
    assert f"els.{dynamic_label}.textContent" in app, f"transaction label must be updated: {dynamic_label}"
for expected_label in ('افزوده', 'کسرشده', 'پرداختی', 'دریافتی'):
    assert expected_label in app, f"missing fee direction or amount label: {expected_label}"
print("invoice-direction-label-contract: ok")
assert app.count("groupRowsLabel(total)") == 2, "screen/print and Markdown must show the same row grouping"
assert "ردیف‌های این جمع" in app
print("invoice-transaction-row-group-contract: ok")
