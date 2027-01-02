#!/usr/bin/env python3
"""Fetch public market data into a bounded, static GitHub Pages snapshot."""
from __future__ import annotations

import argparse
import concurrent.futures
import datetime as dt
import json
import logging
import math
import os
import subprocess
import sys
from pathlib import Path
import tempfile
import time
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent.parent
SYMBOLS = "BTC ETH XRP SOL ADA DOGE TRX AVAX DOT LINK MATIC LTC BCH ATOM NEAR APT ARB OP SUI SEI".split()
EXCHANGES = ("upbit", "bithumb", "coinone", "korbit", "binance", "okx")
CURRENCY = {**dict.fromkeys(EXCHANGES[:4], "KRW"), **dict.fromkeys(EXCHANGES[4:], "USDT")}
KST = dt.timezone(dt.timedelta(hours=9))
MAX_RESPONSE = 12 * 1024 * 1024
MAX_SNAPSHOT = 500_000
LOGGER = logging.getLogger("crypto_collect")


def now_iso() -> str:
    return dt.datetime.now(KST).isoformat(timespec="seconds")


def number(value, *, positive=False, nonnegative=False):
    """Finite numeric fields only; unknown fields stay null (never zero-filled)."""
    try:
        if isinstance(value, bool):
            return None
        n = float(value)
        if not math.isfinite(n) or (positive and n <= 0) or (nonnegative and n < 0):
            return None
        return n
    except (TypeError, ValueError, OverflowError):
        return None


def timestamp_ms(value):
    n = number(value, positive=True)
    return int(n) if n is not None and 1_000_000_000_000 <= n <= time.time()*1000 + 60_000 else None


def pct(last, first):
    p, base = number(last, positive=True), number(first, positive=True)
    return (p / base - 1) * 100 if p is not None and base is not None else None


def ticker(symbol, price, currency, change, basis, volume=None, quote_volume=None, timestamp=None):
    p = number(price, positive=True)
    if symbol not in SYMBOLS or p is None:
        return None
    c = number(change)
    return {
        "price": p, "currency": currency, "change_24h": c if basis == "rolling_24h" else None,
        "change_pct": c, "change_basis": basis,
        "volume_24h": number(volume, nonnegative=True), "volume_unit": symbol,
        "quote_volume_24h": number(quote_volume, nonnegative=True),
        "quote_volume_unit": currency, "timestamp_ms": timestamp_ms(timestamp),
    }


class Fetch:
    """Each source gets a shared 30s budget; retry transient failures twice."""
    def __init__(self, name):
        self.name = name
        self.deadline = time.monotonic() + 30
        self.endpoints = []

    def get(self, url):
        self.endpoints.append(url)
        last = None
        for attempt in range(3):
            remaining = self.deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError(f"{self.name} 30-second budget exceeded")
            try:
                req = Request(url, headers={"Accept": "application/json", "User-Agent": "CryptoTerminalSnapshot/1.0"})
                with urlopen(req, timeout=min(8, remaining)) as response:
                    raw = response.read(MAX_RESPONSE + 1)
                    if len(raw) > MAX_RESPONSE:
                        raise ValueError("response exceeds size limit")
                    return json.loads(raw)
            except (OSError, ValueError, HTTPError) as exc:
                last = exc
                if isinstance(exc, HTTPError) and 400 <= exc.code < 500 and exc.code not in (408, 429):
                    break
                if attempt < 2:
                    delay = min(0.5 * (2 ** attempt), max(0, self.deadline - time.monotonic()))
                    LOGGER.warning("%s transient request error (%s), retry %s/2", self.name, str(exc)[:120], attempt + 1)
                    time.sleep(delay)
        raise RuntimeError(f"{self.name} request failed: {last}")


def require_rows(result):
    if not isinstance(result, dict) or not result:
        raise ValueError("no valid tickers for requested symbols")
    return result


def upbit(fetch):
    # Official all-KRW endpoint avoids a delisted symbol invalidating the entire batch.
    rows = fetch.get("https://api.upbit.com/v1/ticker/all?quote_currencies=KRW")
    if not isinstance(rows, list):
        raise ValueError("unexpected Upbit response")
    out = {}
    for x in rows:
        if not isinstance(x, dict) or not str(x.get("market", "")).startswith("KRW-"):
            continue
        symbol = x["market"][4:]
        change = number(x.get("signed_change_rate"))
        item = ticker(symbol, x.get("trade_price"), "KRW", None if change is None else change*100,
                      "previous_daily_close_utc", x.get("acc_trade_volume_24h"), x.get("acc_trade_price_24h"),
                      x.get("timestamp") or x.get("trade_timestamp"))
        if item:
            out[symbol] = item
    return require_rows(out)


def bithumb(fetch):
    # Batched official legacy endpoint provides actual rolling 24h fields.
    try:
        j = fetch.get("https://api.bithumb.com/public/ticker/ALL_KRW")
        if j.get("status") != "0000" or not isinstance(j.get("data"), dict):
            raise ValueError("unexpected Bithumb response")
        data = j["data"]
        out = {}
        for symbol in SYMBOLS:
            x = data.get(symbol)
            if not isinstance(x, dict):
                continue
            item = ticker(symbol, x.get("closing_price"), "KRW", x.get("fluctate_rate_24H"), "rolling_24h",
                          x.get("units_traded_24H"), x.get("acc_trade_value_24H"), data.get("date"))
            if item:
                out[symbol] = item
        return require_rows(out)
    except Exception as exc:
        LOGGER.warning("Bithumb legacy endpoint unavailable: %s", str(exc)[:150])
    # Current v1 Public API, filter by listed markets first.
    markets = fetch.get("https://api.bithumb.com/v1/market/all")
    chosen = [x["market"] for x in markets if isinstance(x, dict) and x.get("market") in {"KRW-"+s for s in SYMBOLS}]
    if not chosen:
        raise ValueError("no requested Bithumb markets")
    rows = fetch.get("https://api.bithumb.com/v1/ticker?" + urlencode({"markets": ",".join(chosen)}))
    out = {}
    for x in rows:
        if not isinstance(x, dict) or not str(x.get("market", "")).startswith("KRW-"):
            continue
        symbol = x["market"][4:]
        change = number(x.get("signed_change_rate"))
        item = ticker(symbol, x.get("trade_price"), "KRW", None if change is None else change*100,
                      "previous_daily_close_kst", x.get("acc_trade_volume_24h"), x.get("acc_trade_price_24h"),
                      x.get("timestamp") or x.get("trade_timestamp"))
        if item:
            out[symbol] = item
    return require_rows(out)


def coinone(fetch):
    j = fetch.get("https://api.coinone.co.kr/public/v2/ticker_new/KRW")
    if str(j.get("error_code")) != "0" or not isinstance(j.get("tickers"), list):
        raise ValueError("unexpected Coinone response")
    out = {}
    for x in j["tickers"]:
        if not isinstance(x, dict):
            continue
        symbol = str(x.get("target_currency", "")).upper()
        if str(x.get("quote_currency", "")).upper() != "KRW":
            continue
        item = ticker(symbol, x.get("last"), "KRW", pct(x.get("last"), x.get("first")), "rolling_24h",
                      x.get("target_volume"), x.get("quote_volume"), x.get("timestamp"))
        if item:
            out[symbol] = item
    return require_rows(out)


def korbit(fetch):
    j = fetch.get("https://api.korbit.co.kr/v2/tickers")
    if j.get("success") is not True or not isinstance(j.get("data"), list):
        raise ValueError("unexpected Korbit response")
    out = {}
    for x in j["data"]:
        if not isinstance(x, dict):
            continue
        pair = str(x.get("symbol", "")).upper()
        if not pair.endswith("_KRW"):
            continue
        symbol = pair[:-4]
        item = ticker(symbol, x.get("close"), "KRW", x.get("priceChangePercent"), "rolling_24h",
                      x.get("volume"), x.get("quoteVolume"), x.get("lastTradedAt"))
        if item:
            out[symbol] = item
    return require_rows(out)


def binance(fetch):
    try:
        rows = fetch.get("https://api.binance.com/api/v3/ticker/24hr")
        if not isinstance(rows, list):
            raise ValueError("unexpected Binance response")
    except Exception as exc:
        LOGGER.warning("Binance canonical public API unavailable: %s", str(exc)[:150])
        rows = fetch.get("https://data-api.binance.vision/api/v3/ticker/24hr")
    if not isinstance(rows, list):
        raise ValueError("unexpected Binance response")
    out = {}
    for x in rows:
        if not isinstance(x, dict):
            continue
        pair = str(x.get("symbol", ""))
        if not pair.endswith("USDT"):
            continue
        symbol = pair[:-4]
        item = ticker(symbol, x.get("lastPrice"), "USDT", x.get("priceChangePercent"), "rolling_24h",
                      x.get("volume"), x.get("quoteVolume"), x.get("closeTime"))
        if item:
            out[symbol] = item
    return require_rows(out)


def okx(fetch):
    j = fetch.get("https://www.okx.com/api/v5/market/tickers?instType=SPOT")
    if str(j.get("code")) != "0" or not isinstance(j.get("data"), list):
        raise ValueError("unexpected OKX response")
    out = {}
    for x in j["data"]:
        if not isinstance(x, dict):
            continue
        pair = str(x.get("instId", ""))
        if not pair.endswith("-USDT") or x.get("instType") != "SPOT":
            continue
        symbol = pair[:-5]
        item = ticker(symbol, x.get("last"), "USDT", pct(x.get("last"), x.get("open24h")), "rolling_24h",
                      x.get("vol24h"), x.get("volCcy24h"), x.get("ts"))
        if item:
            out[symbol] = item
    return require_rows(out)


def fx(fetch):
    j = fetch.get("https://open.er-api.com/v6/latest/USD")
    rate = number(j.get("rates", {}).get("KRW"), positive=True)
    if j.get("result") != "success" or j.get("base_code") != "USD" or rate is None:
        raise ValueError("invalid USD/KRW exchange rate")
    seconds = number(j.get("time_last_update_unix"), positive=True)
    if seconds is None or seconds > time.time() + 60:
        raise ValueError("invalid FX observation time")
    return {"usd_krw": rate, "updated_at": dt.datetime.fromtimestamp(seconds, KST).isoformat(timespec="seconds"),
            "timestamp": int(seconds), "source": "ExchangeRate-API open rate; indicative USD/KRW, not live FX"}


def fear_greed(fetch):
    j = fetch.get("https://api.alternative.me/fng/?limit=30")
    if not isinstance(j.get("data"), list):
        raise ValueError("unexpected fear/greed response")
    history = []
    categories = {"Extreme Fear", "Fear", "Neutral", "Greed", "Extreme Greed"}
    for x in j["data"]:
        if not isinstance(x, dict):
            continue
        value, stamp = number(x.get("value")), number(x.get("timestamp"), positive=True)
        category = x.get("value_classification")
        if value is None or value != int(value) or not 0 <= value <= 100 or stamp is None or stamp > time.time() + 60 or category not in categories:
            continue
        history.append({"value": int(value), "timestamp": int(stamp), "classification": category})
    history = sorted({x["timestamp"]: x for x in history}.values(), key=lambda x:x["timestamp"], reverse=True)[:30]
    if not history:
        raise ValueError("no valid fear/greed entries")
    latest = history[0]
    return {"current": latest["value"], "classification": latest["classification"], "history": history,
            "updated_at": dt.datetime.fromtimestamp(latest["timestamp"], KST).isoformat(timespec="seconds"),
            "source": "Alternative.me"}


FUNCTIONS = {"upbit": upbit, "bithumb": bithumb, "coinone": coinone, "korbit": korbit,
             "binance": binance, "okx": okx, "fx": fx, "fear_greed": fear_greed}


def collect_source(name, func):
    requester = Fetch(name)
    try:
        data = func(requester)
        if not data:
            raise ValueError("empty result")
        status = {"ok": True, "fetched_at": now_iso(), "endpoints": requester.endpoints}
        if name in EXCHANGES:
            status.update(count=len(data), missing=[s for s in SYMBOLS if s not in data])
            # Provider quote may be old; observation timestamps are passed through.
        LOGGER.info("%s OK%s", name, f" ({len(data)} tickers)" if name in EXCHANGES else "")
        return name, data, status
    except Exception as exc:
        message = str(exc)[:240]
        LOGGER.error("%s FAILED: %s", name, message)
        return name, {}, {"ok": False, "fetched_at": now_iso(), "endpoints": requester.endpoints, "error": message}


def run_source(name):
    # A subprocess bounds wall-clock time even if the network slowly drips data
    # or DNS never returns. All 8 sources run independently and in parallel.
    try:
        r = subprocess.run([sys.executable, str(Path(__file__).resolve()), "--source", name],
                           capture_output=True, text=True, timeout=30, check=True)
        for line in r.stderr.splitlines():
            LOGGER.info("[%s] %s", name, line[:300])
        result = json.loads(r.stdout)
        if not isinstance(result, list) or len(result) != 3 or result[0] != name:
            raise ValueError("invalid collector output")
        return result
    except (OSError, ValueError, subprocess.SubprocessError) as exc:
        message = str(exc)[:240]
        LOGGER.error("%s FAILED: %s", name, message)
        return name, {}, {"ok": False, "fetched_at": now_iso(), "endpoints": [], "error": message}


def collect():
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(FUNCTIONS)) as executor:
        results = list(executor.map(run_source, FUNCTIONS))
    values = {name: data for name, data, _ in results}
    status = {name: result for name, _, result in results}
    if not any(v["ok"] for v in status.values()):
        raise RuntimeError("Every source failed; preserving previous snapshot")
    exchanges = {name: values[name] for name in EXCHANGES}
    return {
        "schema_version": 1, "updated_at": now_iso(), "symbols": SYMBOLS,
        "fx": values["fx"] or {"usd_krw": None, "updated_at": None, "timestamp": None},
        "fear_greed": values["fear_greed"] or {"current": None, "classification": None, "history": [], "updated_at": None},
        "exchanges": exchanges, "currencies": CURRENCY,
        "prices": {symbol: {ex: exchanges[ex][symbol]["price"] for ex in EXCHANGES if symbol in exchanges[ex]} for symbol in SYMBOLS},
        "sources": status, "partial": not all(v["ok"] for v in status.values()) or any(status[ex].get("missing") for ex in EXCHANGES),
        "note": "지연될 수 있는 공개 참고 시세입니다. 실시간 체결가 또는 투자 조언이 아닙니다. USDT는 USD와 동일하지 않습니다."
    }


def write_snapshot(snapshot, output: Path):
    raw = json.dumps(snapshot, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8") + b"\n"
    if len(raw) > MAX_SNAPSHOT:
        raise RuntimeError(f"snapshot exceeds {MAX_SNAPSHOT} bytes")
    output.parent.mkdir(parents=True, exist_ok=True)
    # Atomic write: failed collection cannot truncate previous JSON.
    fd, temp = tempfile.mkstemp(prefix=".crypto_", dir=output.parent)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(raw)
        os.replace(temp, output)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)
    LOGGER.info("Snapshot saved: %s (%d bytes)", output, len(raw))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT/"data/crypto_snapshot.json")
    parser.add_argument("--logs", type=Path, default=ROOT/"logs")
    parser.add_argument("--source", choices=list(FUNCTIONS), help=argparse.SUPPRESS)
    args = parser.parse_args()
    if args.source:
        logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
        print(json.dumps(collect_source(args.source, FUNCTIONS[args.source]), ensure_ascii=False, allow_nan=False))
        return 0
    args.logs.mkdir(parents=True, exist_ok=True)
    # Rotated by KST date; expire local logs after 7 calendar days.
    day = dt.datetime.now(KST).strftime("%Y-%m-%d")
    for item in args.logs.glob("crypto_collect_*.log"):
        if item.is_file() and time.time() - item.stat().st_mtime > 7*86400:
            item.unlink()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s",
                        handlers=[logging.FileHandler(args.logs/f"crypto_collect_{day}.log", encoding="utf-8"), logging.StreamHandler()])
    try:
        snapshot = collect()
        write_snapshot(snapshot, args.output)
        return 0
    except Exception:
        LOGGER.exception("Collection failed")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
