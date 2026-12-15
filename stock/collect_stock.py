#!/usr/bin/env python3
"""Stock terminal collector (rebuilt 2026-12-11, gp-repo original lost).

Usage:
    python3 collect_stock.py <data_dir> [--candles auto|force|skip]

Reads the previous JSON files in <data_dir> (if any) and keeps their values
for any item whose sources fail -- never overwrites with blanks, never
invents or adjusts values.

Sources
-------
* Yahoo Finance chart API (query1, fallback query2):
  quotes for all 16 tickers, 6 indices, daily candles (range=2y).
* Naver m.stock integration API (m.stock.naver.com/api/stock/<code>/integration):
  KR fundamentals (PER/PBR/EPS/BPS/consensus PER/dividend yield/foreign rate/
  market value string), KR quote extras (trading value, market value, 52w high/low),
  and investor flows (dealTrendInfos[0]: foreign/organ/individual net buys).
* Yahoo quoteSummary with a crumb (fc.yahoo.com -> /v1/test/getcrumb):
  US fundamentals (trailing PER/PBR/EPS, market cap, dividend yield, 52w, beta).

Candles rule
------------
-- auto (default): rewrite candle files only in the early-morning window
  (04:00-08:59 KST), i.e. after both markets closed and before KR opens.
  Outside that window the existing candle files are left untouched.
-- force: always rewrite (use for the first run / backfill).
-- skip: never touch candles.

Output: quotes.json, indices.json, fundamentals.json, flows.json,
candles/<ticker>.json, status.json -- same schema as the live site.
status.json carries generatedAt (Asia/Seoul), errors, sources, candleMode,
elapsedSec.
"""

import argparse
import base64
import datetime
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

KST = ZoneInfo("Asia/Seoul")
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"}

KR_TICKERS = [
    ("000660", "SK하이닉스"), ("005380", "현대차"), ("005930", "삼성전자"),
    ("010120", "LS ELECTRIC"), ("012450", "한화에어로스페이스"),
    ("035420", "NAVER"), ("047810", "한국항공우주"), ("064350", "현대로템"),
    ("267260", "HD현대일렉트릭"), ("298040", "효성중공업"),
]
US_TICKERS = [
    ("AAPL", "Apple"), ("AMZN", "Amazon"), ("MSFT", "Microsoft"),
    ("NVDA", "NVIDIA"), ("PLTR", "Palantir"), ("TSLA", "Tesla"),
]
# ticker -> (name, market, currency, yahoo symbol)
TICKERS = ([(t, n, "KR", "KRW", t + ".KS") for t, n in KR_TICKERS]
           + [(t, n, "US", "USD", t) for t, n in US_TICKERS])

INDICES = [
    # (site ticker, name, market, currency, yahoo symbol, include prevClose)
    ("KOSDAQ", "코스닥", "KR", "PT", "^KQ11", False),
    ("KOSPI", "코스피", "KR", "PT", "^KS11", False),
    ("KRW=X", "원/달러", "FX", "KRW", "KRW=X", True),
    ("^GSPC", "S&P 500", "US", "USD", "^GSPC", True),
    ("^IXIC", "나스닥", "US", "USD", "^IXIC", True),
    ("^VIX", "VIX", "US", "USD", "^VIX", True),
]


def now_kst():
    return datetime.datetime.now(KST)


def iso_now():
    return now_kst().isoformat(timespec="seconds")


def http_get(url, timeout=20, tries=2):
    last = None
    for _ in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001 - record and retry / fall through
            last = e
            time.sleep(1)
    raise last


def http_get_json(url, timeout=20, tries=2):
    return json.loads(http_get(url, timeout=timeout, tries=tries).decode("utf-8"))


def num(s):
    """Parse a number out of a Naver-style string like '1,268,000', '4.47배',
    '49.29%', '261,625원', '+84,115', '-410,549'."""
    if s is None:
        return None
    if isinstance(s, (int, float)):
        return float(s)
    s = str(s).replace(",", "").replace("배", "").replace("%", "") \
        .replace("원", "").strip()
    if s in ("", "-", "--"):
        return None
    try:
        return float(s)
    except ValueError:
        return None


def fmt_kr_won(n):
    """Format KRW amount like the old collector: '836조 8,501억' / '1,116억'."""
    if n is None:
        return None
    n = int(round(n))
    if n >= 10 ** 12:
        jo, rest = divmod(n, 10 ** 12)
        eok = rest // 10 ** 8
        return f"{jo:,}조 {eok:,}억" if eok else f"{jo:,}조"
    return f"{n // 10 ** 8:,}억"


def load_json(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return None


def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(tmp, path)


# ---------------------------------------------------------------- Yahoo chart
_CHART_FAILS = {"n": 0}  # consecutive full failures (outage guard)


def yahoo_chart(symbol, range_="1d", interval="1d", retry_wait=5):
    """query1 -> query2; if both fail (rate limit / transient), wait and
    retry the pair once more. After 3 symbols in a row fail completely,
    assume an outage and skip the extra retry to keep the run short."""
    hosts = ["query1.finance.yahoo.com", "query2.finance.yahoo.com"]
    if _CHART_FAILS["n"] < 3:
        hosts += [None] + hosts
    for host in hosts:
        if host is None:
            time.sleep(retry_wait)
            continue
        url = (f"https://{host}/v8/finance/chart/{symbol}"
               f"?range={range_}&interval={interval}&includePrePost=false")
        try:
            data = http_get_json(url)
            res = data.get("chart", {}).get("result")
            if res:
                _CHART_FAILS["n"] = 0
                return res[0]
        except Exception:
            continue
    _CHART_FAILS["n"] += 1
    raise RuntimeError(f"yahoo chart failed for {symbol}")


def chart_quote(symbol):
    """One-day quote from the chart API: meta + today's OHLC bar."""
    res = yahoo_chart(symbol, "1d", "1d")
    meta = res.get("meta", {})
    quote = (res.get("indicators", {}).get("quote") or [{}])[0]
    price = meta.get("regularMarketPrice")
    prev = meta.get("chartPreviousClose", meta.get("previousClose"))
    if price is None or prev is None:
        raise RuntimeError(f"yahoo chart missing price for {symbol}")
    opens = quote.get("open") or [None]
    highs = quote.get("high") or [None]
    lows = quote.get("low") or [None]
    vols = quote.get("volume") or [None]
    change = price - prev
    return {
        "price": float(price),
        "prevClose": float(prev),
        "change": float(change),
        "changePct": round(change / prev * 100, 2) if prev else None,
        "open": float(opens[0]) if opens[0] is not None else None,
        "dayHigh": float(highs[0]) if highs[0] is not None
                   else meta.get("regularMarketDayHigh"),
        "dayLow": float(lows[0]) if lows[0] is not None
                  else meta.get("regularMarketDayLow"),
        "volume": float(vols[0]) if vols[0] is not None
                  else meta.get("regularMarketVolume"),
        "high52w": meta.get("fiftyTwoWeekHigh"),
        "low52w": meta.get("fiftyTwoWeekLow"),
        "marketCap": meta.get("marketCap"),
    }


def yahoo_candles(symbol):
    res = yahoo_chart(symbol, "2y", "1d")
    ts = res.get("timestamp") or []
    quote = (res.get("indicators", {}).get("quote") or [{}])[0]
    adj = (res.get("indicators", {}).get("adjclose") or [{}])[0].get("adjclose")
    bars = []
    for i, t in enumerate(ts):
        closes = adj if adj else quote.get("close")
        o = (quote.get("open") or [None])[i]
        h = (quote.get("high") or [None])[i]
        lo = (quote.get("low") or [None])[i]
        c = (closes or [None])[i]
        v = (quote.get("volume") or [None])[i]
        if None in (o, h, lo, c):
            continue
        day = datetime.datetime.fromtimestamp(t, KST).strftime("%Y%m%d")
        bars.append([day, float(o), float(h), float(lo), float(c),
                     int(v) if v is not None else 0])
    if not bars:
        raise RuntimeError(f"no candle bars for {symbol}")
    return bars


# ---------------------------------------------------------------- Naver (KR)
def naver_integration(code):
    url = f"https://m.stock.naver.com/api/stock/{code}/integration"
    return http_get_json(url)


def naver_total_info(data, code):
    out = {}
    for item in data.get("totalInfos") or []:
        out[item.get("code")] = item.get("value")
    return out


# ---------------------------------------------------------------- Yahoo crumb
class CrumbSession:
    """quoteSummary needs a crumb + cookies from fc.yahoo.com.

    NOTE: Python urllib is blocked by Yahoo's bot check on fc.yahoo.com /
    quoteSummary ("404 on Accelerator" / 401), while curl with the same
    User-Agent passes. So this session shells out to curl for the crumb
    flow only. Chart API and Naver calls still use urllib.
    """

    def __init__(self):
        self.cookie_file = None
        self.crumb = None

    def _curl(self, args, timeout=25):
        import subprocess
        out = subprocess.run(
            ["curl", "-s", "-m", str(timeout), "-A", UA["User-Agent"]] + args,
            capture_output=True, timeout=timeout + 5)
        if out.returncode != 0:
            raise RuntimeError(f"curl failed rc={out.returncode}: "
                               f"{out.stderr.decode(errors='replace')[:200]}")
        return out.stdout.decode("utf-8", errors="replace")

    def init(self):
        import tempfile
        fd, self.cookie_file = tempfile.mkstemp(prefix="yahoo_cookies_")
        os.close(fd)
        self._curl(["-c", self.cookie_file, "https://fc.yahoo.com/",
                    "-o", "/dev/null"])
        self.crumb = self._curl(
            ["-b", self.cookie_file,
             "https://query1.finance.yahoo.com/v1/test/getcrumb"]).strip()
        # A real crumb is a short token (may contain / . + etc). An HTML or
        # JSON error body here means Yahoo refused us -- don't put it in a URL.
        if not self.crumb or len(self.crumb) > 64 or any(
                c.isspace() or c in "<>{}\"" for c in self.crumb):
            bad = self.crumb[:60]
            self.crumb = None
            raise RuntimeError(f"bad crumb: {bad!r}")

    def quote_summary(self, symbol, modules):
        if self.crumb is None:
            self.init()
        for attempt in range(2):
            url = ("https://query1.finance.yahoo.com/v10/finance/quoteSummary/"
                   f"{symbol}?modules={modules}"
                   f"&crumb={urllib.parse.quote(self.crumb, safe='')}")
            body = self._curl(["-b", self.cookie_file, url])
            data = json.loads(body)
            res = (data.get("quoteSummary") or {}).get("result")
            if res:
                return res[0]
            err = (data.get("quoteSummary") or {}).get("error") or data
            if attempt == 0:  # crumb may have gone stale; refresh once
                self.init()
                continue
            raise RuntimeError(f"quoteSummary failed for {symbol}: {err}")


def raw(module_dict, key):
    v = (module_dict or {}).get(key)
    if isinstance(v, dict):
        return v.get("raw")
    return v


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("data_dir")
    ap.add_argument("--candles", choices=["auto", "force", "skip"],
                    default="auto")
    args = ap.parse_args()
    data_dir = args.data_dir
    candle_dir = os.path.join(data_dir, "candles")
    t0 = time.time()
    errors = []
    stamp = iso_now()

    prev_quotes = load_json(os.path.join(data_dir, "quotes.json")) or {}
    prev_indices = load_json(os.path.join(data_dir, "indices.json")) or {}
    prev_fund = load_json(os.path.join(data_dir, "fundamentals.json")) or {}
    prev_flows = load_json(os.path.join(data_dir, "flows.json")) or {}
    prev_q = {i["ticker"]: i for i in prev_quotes.get("items", [])}
    prev_f = {i["ticker"]: i for i in prev_fund.get("items", [])}
    prev_fl = {i["ticker"]: i for i in prev_flows.get("items", [])}

    # --- Naver integration for all KR tickers (fundamentals + flows + strings)
    naver = {}
    for code, _name in KR_TICKERS:
        try:
            naver[code] = naver_integration(code)
        except Exception as e:  # noqa: BLE001
            errors.append(f"{code}:naver: {e}")

    # --- quotes ------------------------------------------------------------
    quote_items = []
    for ticker, name, market, currency, symbol in TICKERS:
        try:
            q = chart_quote(symbol)
        except Exception as e:  # noqa: BLE001
            errors.append(f"{ticker}:yahoo-quote: {e}")
            if ticker in prev_q:
                quote_items.append(prev_q[ticker])
            continue
        item = {
            "ticker": ticker, "name": name, "market": market,
            "currency": currency, "price": q["price"],
            "change": q["change"], "changePct": q["changePct"],
            "volume": q["volume"],
        }
        if market == "KR":
            info = naver_total_info(naver[ticker], ticker) if ticker in naver else {}
            item["tradingValue"] = (
                info.get("accumulatedTradingValue")
                or (fmt_kr_won(q["price"] * q["volume"]) if q["volume"] else None)
                or (prev_q.get(ticker) or {}).get("tradingValue"))
            item["marketValue"] = (
                info.get("marketValue")
                or (fmt_kr_won(q["marketCap"]) if q["marketCap"] else None)
                or (prev_q.get(ticker) or {}).get("marketValue"))
            item["high52w"] = (num(info.get("highPriceOf52Weeks"))
                               or q["high52w"])
            item["low52w"] = (num(info.get("lowPriceOf52Weeks"))
                              or q["low52w"])
            item["prevClose"] = q["prevClose"]
            item["open"] = q["open"]
            item["dayHigh"] = q["dayHigh"]
            item["dayLow"] = q["dayLow"]
        else:
            item["prevClose"] = q["prevClose"]
            item["open"] = q["open"]
            item["dayHigh"] = q["dayHigh"]
            item["dayLow"] = q["dayLow"]
        # drop None-valued optional fields so a failed sub-field never
        # writes a blank over a previous value
        prev = prev_q.get(ticker, {})
        for k in ("open", "dayHigh", "dayLow", "volume", "high52w", "low52w",
                  "tradingValue", "marketValue"):
            if item.get(k) is None and prev.get(k) is not None:
                item[k] = prev[k]
        quote_items.append(item)

    # --- indices -----------------------------------------------------------
    index_items = []
    for ticker, name, market, currency, symbol, with_prev in INDICES:
        try:
            q = chart_quote(symbol)
        except Exception as e:  # noqa: BLE001
            errors.append(f"{ticker}:yahoo-index: {e}")
            continue
        item = {"ticker": ticker, "name": name, "market": market,
                "currency": currency, "price": q["price"],
                "change": q["change"], "changePct": q["changePct"]}
        if with_prev:
            item["prevClose"] = q["prevClose"]
        index_items.append(item)
    if not index_items:  # keep previous file rather than writing an empty one
        index_items = prev_indices.get("items", [])

    # --- fundamentals ------------------------------------------------------
    fund_items = []
    crumb = CrumbSession()
    for ticker, name, market, currency, symbol in TICKERS:
        if market == "KR":
            if ticker not in naver:
                if ticker in prev_f:
                    fund_items.append(prev_f[ticker])
                continue
            info = naver_total_info(naver[ticker], ticker)
            cons = naver[ticker].get("consensusInfo") or {}
            item = {
                "ticker": ticker, "market": "KR",
                "per": num(info.get("per")),
                "pbr": num(info.get("pbr")),
                "eps": num(info.get("eps")),
                "bps": num(info.get("bps")),
                "cnsPer": num(info.get("cnsPer")),
                "divYield": num(info.get("dividendYieldRatio")),
                "foreignRate": num(info.get("foreignRate")),
                "targetPrice": num(cons.get("priceTargetMean")),
                "recommend": cons.get("recommMean"),
                "marketValue": info.get("marketValue"),
            }
        else:
            try:
                qs = crumb.quote_summary(
                    symbol, "defaultKeyStatistics,financialData,"
                            "summaryDetail,price")
                ks = qs.get("defaultKeyStatistics") or {}
                sd = qs.get("summaryDetail") or {}
                pr = qs.get("price") or {}
                dy = raw(sd, "dividendYield")
                item = {
                    "per": raw(ks, "trailingPE"),
                    "pbr": raw(ks, "priceToBook"),
                    "eps": raw(ks, "trailingEps"),
                    "marketCap": raw(pr, "marketCap"),
                    # Yahoo returns a fraction (0.0032); the old file stores
                    # percent (0.31) and null for non-payers.
                    "divYield": (round(dy * 100, 2) if dy else None),
                    "high52w": raw(sd, "fiftyTwoWeekHigh"),
                    "low52w": raw(sd, "fiftyTwoWeekLow"),
                    "beta": raw(ks, "beta"),
                    "ticker": ticker, "market": "US",
                }
            except Exception as e:  # noqa: BLE001
                errors.append(f"{ticker}:yahoo-fundamentals: {e}")
                if ticker in prev_f:
                    fund_items.append(prev_f[ticker])
                continue
        prev = prev_f.get(ticker, {})
        for k, v in list(item.items()):
            if v is None and prev.get(k) is not None:
                item[k] = prev[k]
        fund_items.append(item)

    # --- flows (KR only, from Naver dealTrendInfos[0]) ----------------------
    flow_items = []
    for code, _name in KR_TICKERS:
        if code not in naver:
            if code in prev_fl:
                flow_items.append(prev_fl[code])
            continue
        trends = naver[code].get("dealTrendInfos") or []
        if not trends:
            errors.append(f"{code}:naver-flows: no dealTrendInfos")
            if code in prev_fl:
                flow_items.append(prev_fl[code])
            continue
        t0d = trends[0]
        flow_items.append({
            "ticker": code,
            "date": t0d.get("bizdate"),
            "market": "KR",
            "foreign": num(t0d.get("foreignerPureBuyQuant")),
            "organ": num(t0d.get("organPureBuyQuant")),
            "individual": num(t0d.get("individualPureBuyQuant")),
            "foreignHoldRatio": num(t0d.get("foreignerHoldRatio")),
        })
    if not flow_items:
        flow_items = prev_flows.get("items", [])

    # --- write quotes / indices / fundamentals / flows ----------------------
    save_json(os.path.join(data_dir, "quotes.json"),
              {"updated": stamp, "items": quote_items})
    save_json(os.path.join(data_dir, "indices.json"),
              {"updated": stamp, "items": index_items})
    save_json(os.path.join(data_dir, "fundamentals.json"),
              {"updated": stamp, "items": fund_items})
    save_json(os.path.join(data_dir, "flows.json"),
              {"updated": stamp, "items": flow_items})

    # --- candles ------------------------------------------------------------
    hour = now_kst().hour
    in_window = 4 <= hour < 9
    do_candles = args.candles == "force" or (args.candles == "auto" and in_window)
    candle_mode = args.candles
    if do_candles:
        for ticker, _name, market, _cur, symbol in TICKERS:
            try:
                bars = yahoo_candles(symbol)
                # KR files use YYYYMMDD, US files YYYY-MM-DD
                if market == "KR":
                    out_bars = bars
                else:
                    out_bars = [[
                        datetime.datetime.strptime(b[0], "%Y%m%d")
                        .strftime("%Y-%m-%d"), b[1], b[2], b[3], b[4], b[5]]
                        for b in bars]
                save_json(os.path.join(candle_dir, ticker + ".json"),
                          {"ticker": ticker, "updated": stamp,
                           "bars": out_bars})
            except Exception as e:  # noqa: BLE001
                errors.append(f"{ticker}:yahoo-candles: {e}")
    else:
        candle_mode = f"{args.candles} (skipped, KST {hour:02d}:00 outside 04-09 window)"

    # --- status --------------------------------------------------------------
    elapsed = round(time.time() - t0, 1)
    save_json(os.path.join(data_dir, "status.json"), {
        "generatedAt": stamp,
        "errors": errors,
        "sources": {},
        "candleMode": candle_mode,
        "elapsedSec": elapsed,
    })
    print(json.dumps({
        "quotes": len(quote_items),
        "indices": len(index_items),
        "fundamentals": len(fund_items),
        "flows": len(flow_items),
        "errors": errors,
        "elapsedSec": elapsed,
    }, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
