#!/usr/bin/env python3
"""Gói nến vào docs/nen: file .zip của data.binance.vision, hoặc .csv <mã>-<khung>-<tên>.csv (giờ ms, mở, cao, thấp, đóng, khối lượng).
Dùng: python3 dong-goi-nen.py <thư mục zip>"""
import array, collections, glob, gzip, io, json, os, sys, zipfile
from concurrent.futures import ProcessPoolExecutor

IV = {"1m": 60000, "5m": 300000, "1h": 3600000}
MA = {"XAUUSD": ("Vàng giao ngay (XAUUSD)", 3, 0), "XAUUSDT": ("Vàng hợp đồng Binance (XAUUSDT)", 2, 3), "PAXGUSDT": ("Vàng dài hạn (PAXG)", 2, 3), "BTCUSDT": ("Bitcoin", 1, 1), "ETHUSDT": ("Ethereum", 2, 1)}
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "docs/nen")

def goi(viec):
    (s, iv), files = viec
    d = {}
    for f in files:
        with (open(f, "rb") if f.endswith(".csv") else (z := zipfile.ZipFile(f)).open(z.namelist()[0])) as r:
            for ln in io.TextIOWrapper(r):
                x = ln.split(",")
                if not x[0].isdigit():
                    continue
                t = int(x[0])
                t = t // 1000 if t > 10**14 else t  # kho spot từ 2025 ghi micro giây
                d[t] = tuple(map(float, x[1:6]))
    ten, dp, vd = MA[s]
    p, v = 10**dp, 10**vd
    cols = [array.array("i") for _ in range(6)]
    ts = sorted(d)
    pt, pc, ho = ts[0] - IV[iv], 0, 0
    for t in ts:
        o, h, l, c = (round(x * p) for x in d[t][:4])
        assert l <= min(o, c) and h >= max(o, c), (s, iv, t)
        assert (t - pt) % IV[iv] == 0, (s, iv, t)
        n = (t - pt) // IV[iv]
        ho += n - 1
        for k, x in enumerate((n, o - pc, c - o, h - max(o, c), min(o, c) - l, min(round(d[t][4] * v), 2**31 - 1))):
            cols[k].append(x)
        pt, pc = t, c
    raw = b"".join(c.tobytes() for c in cols)
    # tách 4 byte của mỗi số ra 4 dải để nén gọn hơn
    gz = gzip.compress(b"".join(raw[i::4] for i in range(4)), 9, mtime=0)
    with open(f"{out}/{s}-{iv}.bin", "wb") as f:
        f.write(gz)
    print(s, iv, len(ts), "nến, thiếu", ho, "|", len(gz) // 1024, "KB")
    return s, iv, {"n": len(ts), "t0": ts[0], "t1": ts[-1]}


if __name__ == "__main__":
    nhom = collections.defaultdict(list)
    for f in sorted(glob.glob(os.path.join(sys.argv[1], "*.zip")) + glob.glob(os.path.join(sys.argv[1], "*.csv"))):
        nhom[tuple(os.path.basename(f).split("-")[:2])].append(f)
    muc = {}
    with ProcessPoolExecutor(4) as ex:
        for s, iv, m in ex.map(goi, sorted(nhom.items())):
            ten, dp, vd = MA[s]
            muc.setdefault(s, {"ten": ten, "dp": dp, "vd": vd, "goc": {}, **({"ny": True} if s == "XAUUSD" else {})})["goc"][iv] = m
    muc = {s: muc[s] for s in MA if s in muc}
    json.dump(muc, open(f"{out}/muc-luc.json", "w"), ensure_ascii=False, indent=1)
