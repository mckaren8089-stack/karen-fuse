#!/usr/bin/env python3
"""Replay real collector adapters with a fixed clock and no provider requests."""
from datetime import datetime
import json
from pathlib import Path
import sys
from unittest.mock import patch

import collect_prices as collector


class Clock(datetime):
    observed = datetime.fromisoformat("2026-12-10T01:38:46+00:00")

    @classmethod
    def now(cls, tz=None):
        return cls.observed.replace(tzinfo=None) if tz is None else cls.observed.astimezone(tz)


def run(state):
    seen = set()
    written = {}

    def replay(url):
        if url.endswith("/price/XAU"):
            seen.add("gold_api")
            return json.dumps({"price": 3780.0, "updatedAt": "2026-12-10T01:38:37Z"})
        slug = url.rsplit("/", 1)[-1]
        prices = {"ons": "3740", "geram18": "250000000", "price_dollar_rl": "2500000"}
        if url.startswith("https://api.tgju.org/") and slug in prices:
            seen.add(slug)
            if state == collector.STATUS_ERROR:
                raise TimeoutError("simulated provider outage")
            day = "۱۸ آذر" if state == collector.STATUS_STALE else "۱۹ آذر"
            return json.dumps({"response": {
                "summary": {"price": {"plain": prices[slug]}},
                "info": {"datetime": "2026-12-10 05:07:33", "time": day},
            }})
        raise OSError("provider not in fixture")

    def fallback():
        seen.add("alanchand")
        return collector.source_result("alanchand", "AlanChand", ("gold18", "usd"),
                                       gold=25_200_000, usd=252_000)

    with patch.multiple(collector, datetime=Clock, fetch=replay, collect_alanchand=fallback,
                        load_json=lambda path, default: default,
                        write_json=lambda path, document: written.__setitem__(path, document),
                        maybe_refresh_tgju_history=lambda: None):
        result = collector.collect()

    assert {"ons", "geram18", "price_dollar_rl", "alanchand", "gold_api"} <= seen
    sources = result["sources"]
    assert sources["tgju_xau"]["xau_status"] == state
    assert sources["tgju"]["gold18_status"] == sources["tgju"]["usd_status"] == state
    assert sources["gold_api"]["xau_status"] == sources["alanchand"]["gold18_status"] == "OK"
    n = 2 if state == "OK" else 1
    assert result["source_counts"] == dict.fromkeys(("gold", "usd", "xau"), n)
    assert result["consensus"] == (
        {"gold18_toman": 25_100_000, "usd_toman": 251_000, "xau_usd": 3760.0}
        if state == "OK" else
        {"gold18_toman": 25_200_000, "usd_toman": 252_000, "xau_usd": 3780.0}
    )
    assert written[collector.LATEST] == result
    assert written[collector.HISTORY]["points"][-1]["source_counts"] == result["source_counts"]
    if len(sys.argv) == 2:
        dest = Path(sys.argv[1]) / state
        dest.mkdir(parents=True, exist_ok=True)
        for path, obj in written.items():
            (dest / path.name).write_text(json.dumps(obj, ensure_ascii=False), encoding="utf-8")
    print(f"TGJU {state}: counts={result['source_counts']}; healthy providers retained")


if __name__ == "__main__":
    for state in ("OK", "STALE", "ERROR"):
        run(state)
