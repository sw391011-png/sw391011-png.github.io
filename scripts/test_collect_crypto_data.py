"""Offline fixture tests. Values here are synthetic, never deployed as data."""
import datetime as dt
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import collect_crypto_data as c


class Stub:
    def __init__(self, value): self.value = value
    def get(self, url):
        if isinstance(self.value, Exception): raise self.value
        return self.value


class CollectorTests(unittest.TestCase):
    def test_numeric(self):
        self.assertIsNone(c.number(float("nan")))
        self.assertIsNone(c.number(True))
        self.assertIsNone(c.number(0, positive=True))
        self.assertIsNone(c.number(-1, nonnegative=True))
        self.assertAlmostEqual(c.pct(120, 100), 20)
        self.assertIsNone(c.pct(100, 0))

    def test_upbit_daily_basis(self):
        d = c.upbit(Stub([{"market":"KRW-BTC","trade_price":100,"signed_change_rate":.01,"acc_trade_volume_24h":3}]))
        self.assertEqual(d["BTC"]["currency"],"KRW")
        self.assertIsNone(d["BTC"]["change_24h"])
        self.assertEqual(d["BTC"]["change_pct"],1)
        self.assertEqual(d["BTC"]["volume_unit"],"BTC")
        self.assertNotIn("LTC", d)

    def test_coinone_volume_and_change(self):
        d = c.coinone(Stub({"error_code":"0","tickers":[{"quote_currency":"krw","target_currency":"btc","last":"110","first":"100","target_volume":"3","quote_volume":"330"}]}))
        self.assertAlmostEqual(d["BTC"]["change_24h"],10)
        self.assertEqual(d["BTC"]["volume_24h"],3)
        self.assertEqual(d["BTC"]["quote_volume_24h"],330)

    def test_binance_and_okx_units(self):
        b = c.binance(Stub([{"symbol":"BTCUSDT","lastPrice":"40","priceChangePercent":"1.2","volume":"2","quoteVolume":"80"}]))
        o = c.okx(Stub({"code":"0","data":[{"instType":"SPOT","instId":"BTC-USDT","last":"40","open24h":"50","vol24h":"2","volCcy24h":"80"}]}))
        self.assertEqual(b["BTC"]["currency"],"USDT")
        self.assertEqual(o["BTC"]["quote_volume_unit"],"USDT")
        self.assertAlmostEqual(o["BTC"]["change_24h"],-20)

    def test_failure_isolation_and_atomic_preservation(self):
        def source(name):
            if name == "upbit":
                return name, {"BTC":{"price":100,"currency":"KRW"}}, {"ok":True,"missing":c.SYMBOLS[1:]}
            return name, {}, {"ok":False}
        with patch.object(c,"run_source", side_effect=source):
            data = c.collect()
        self.assertEqual(data["exchanges"]["bithumb"],{})
        self.assertEqual(data["prices"]["BTC"],{"upbit":100})
        self.assertEqual(data["prices"]["MATIC"],{})
        self.assertIsNone(data["fx"]["usd_krw"])
        self.assertTrue(data["partial"])
        with tempfile.TemporaryDirectory() as directory:
            target=Path(directory)/"snapshot.json"
            c.write_snapshot(data,target)
            old=target.read_bytes()
            with patch.object(c,"run_source",side_effect=lambda name:(name,{},{"ok":False})):
                with self.assertRaises(RuntimeError): c.collect()
            self.assertEqual(target.read_bytes(),old)
            with self.assertRaises(RuntimeError): c.write_snapshot({"huge":"a"*c.MAX_SNAPSHOT},target)
            self.assertEqual(target.read_bytes(),old)


if __name__=="__main__":
    unittest.main()
