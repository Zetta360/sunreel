#!/usr/bin/env python3
"""Makes the small web font of the page: python3 tools/font.py IBMPlexMono-Regular.ttf web/mono-400.woff "Sunreel Mono" Regular

Keeps only the signs below. The font licence wants another name for a changed font, so it gets one."""
import struct, sys, zlib

source, out, family, style = sys.argv[1:]
KEEP = set(range(0x20, 0x7F)) | {ord(c) for c in "°×·±½²éüöäßăâîșțĂÂÎȘȚ–’‘“”…→↗←↑↓≤≥≈−©"}
d = open(source, "rb").read()
T = {}
for i in range(struct.unpack(">H", d[4:6])[0]):
    tag, _, at, n = struct.unpack(">4sIII", d[12 + i * 16:28 + i * 16])
    T[tag.decode()] = d[at:at + n]

# Which glyph draws which sign, from the table for the basic plane.
cmap = T["cmap"]
at = next(o for k in range(struct.unpack(">H", cmap[2:4])[0]) for p, e, o in [struct.unpack(">HHI", cmap[4 + k * 8:12 + k * 8])] if (p, e) == (3, 1))
n = struct.unpack(">H", cmap[at + 6:at + 8])[0] // 2
row = lambda k: struct.unpack(f">{n}H", cmap[at + 14 + k * n * 2 + (2 if k else 0):at + 14 + k * n * 2 + (2 if k else 0) + n * 2])
ends, starts, deltas, offsets = row(0), row(1), row(2), row(3)
signs = {}
for c in sorted(KEEP):
    k = next(k for k in range(n) if ends[k] >= c)
    if starts[k] > c: continue
    if offsets[k]:
        p = at + 16 + 6 * n + 2 * k + offsets[k] + 2 * (c - starts[k])
        g = struct.unpack(">H", cmap[p:p + 2])[0]
        g = (g + deltas[k]) & 0xFFFF if g else 0
    else: g = (c + deltas[k]) & 0xFFFF
    if g: signs[c] = g

count = struct.unpack(">H", T["maxp"][4:6])[0]
long = struct.unpack(">h", T["head"][50:52])[0]
loca = struct.unpack(f">{count + 1}{'I' if long else 'H'}", T["loca"][:(count + 1) * (4 if long else 2)])
glyph = lambda g: T["glyf"][loca[g] * (1 if long else 2):loca[g + 1] * (1 if long else 2)]
need, todo = {0}, set(signs.values())
while todo:
    g = todo.pop(); need.add(g); b = glyph(g)
    if len(b) > 10 and struct.unpack(">h", b[:2])[0] < 0:
        p, more = 10, True
        while more:
            flags, part = struct.unpack(">HH", b[p:p + 4])
            p += 4 + (4 if flags & 1 else 2) + (2 if flags & 8 else 4 if flags & 0x40 else 8 if flags & 0x80 else 0)
            more = flags & 0x20
            if part not in need: todo.add(part)

# The kept glyphs get new numbers without gaps.
order = sorted(need); new = {g: i for i, g in enumerate(order)}
metrics = struct.unpack(">H", T["hhea"][34:36])[0]
def width(g):
    k = min(g, metrics - 1); a = T["hmtx"][k * 4:k * 4 + 2]
    side = T["hmtx"][g * 4 + 2:g * 4 + 4] if g < metrics else T["hmtx"][metrics * 4 + (g - metrics) * 2:][:2]
    return a + side
glyf, places = b"", [0]
for g in order:
    b = bytearray(glyph(g))
    if len(b) > 10 and struct.unpack(">h", b[:2])[0] < 0:
        p, more = 10, True
        while more:
            flags, part = struct.unpack(">HH", b[p:p + 4]); b[p + 2:p + 4] = struct.pack(">H", new[part])
            p += 4 + (4 if flags & 1 else 2) + (2 if flags & 8 else 4 if flags & 0x40 else 8 if flags & 0x80 else 0)
            more = flags & 0x20
    glyf += bytes(b) + b"\0" * (-len(b) % 4); places.append(len(glyf))

runs = []
for c, g in sorted(signs.items()):
    if runs and runs[-1][1] == c - 1 and runs[-1][2] == (new[g] - c) & 0xFFFF: runs[-1][1] = c
    else: runs.append([c, c, (new[g] - c) & 0xFFFF])
runs.append([0xFFFF, 0xFFFF, 1]); m = len(runs); power = 1
while power * 2 <= m: power *= 2
low = power.bit_length() - 1
body = b"".join([struct.pack(f">{m}H", *[r[1] for r in runs]), b"\0\0", struct.pack(f">{m}H", *[r[0] for r in runs]), struct.pack(f">{m}H", *[r[2] for r in runs]), b"\0\0" * m])
sub = struct.pack(">7H", 4, 14 + len(body), 0, m * 2, power * 2, low, m * 2 - power * 2) + body

says = {0: "Copyright 2017 IBM Corp. All rights reserved. Changed: fewer signs and another name.", 1: family, 2: style, 3: f"{family} {style} 1", 4: f"{family} {style}", 5: "Version 1.0", 6: f"{family} {style}".replace(" ", ""),
        13: "This Font Software is licensed under the SIL Open Font License, Version 1.1.", 14: "https://openfontlicense.org"}
rows, text = b"", b""
for k, v in says.items():
    e = v.encode("utf-16-be"); rows += struct.pack(">6H", 3, 1, 0x409, k, len(e), len(text)); text += e

table = {k: T[k] for k in ("OS/2", "cvt ", "fpgm", "gasp", "prep") if k in T}
head = bytearray(T["head"]); head[50:52] = struct.pack(">h", 1); head[8:12] = b"\0" * 4
table.update({"head": bytes(head), "hhea": T["hhea"][:34] + struct.pack(">H", len(order)), "maxp": T["maxp"][:4] + struct.pack(">H", len(order)) + T["maxp"][6:],
              "hmtx": b"".join(width(g) for g in order), "glyf": glyf, "loca": struct.pack(f">{len(places)}I", *places), "cmap": struct.pack(">HHHHI", 0, 1, 3, 1, 12) + sub,
              "name": struct.pack(">HHH", 0, len(says), 6 + len(rows)) + rows + text, "post": struct.pack(">I", 0x30000) + T["post"][4:32]})
tags = sorted(table); pad = lambda b: b + b"\0" * (-len(b) % 4)
check = lambda b: sum(struct.unpack(f">{len(pad(b)) // 4}I", pad(b))) & 0xFFFFFFFF
k = len(tags); p2 = 1
while p2 * 2 <= k: p2 *= 2
start = struct.pack(">IHHHH", 0x10000, k, p2 * 16, p2.bit_length() - 1, k * 16 - p2 * 16); where = 12 + 16 * k; listing = b""
for t in tags: listing += struct.pack(">4sIII", t.encode(), check(table[t]), where, len(table[t])); where += len(pad(table[t]))
total = (check(start + listing) + sum(check(table[t]) for t in tags)) & 0xFFFFFFFF
table["head"] = table["head"][:8] + struct.pack(">I", (0xB1B0AFBA - total) & 0xFFFFFFFF) + table["head"][12:]
offset = 44 + 20 * k; listing = data = b""
for t in tags:
    raw = table[t]; z = zlib.compress(raw, 9); z = z if len(z) < len(raw) else raw
    sum_ = check(raw[:8] + b"\0" * 4 + raw[12:]) if t == "head" else check(raw)
    listing += struct.pack(">4sIIII", t.encode(), offset + len(data), len(z), len(raw), sum_); data += pad(z)
open(out, "wb").write(struct.pack(">4sIIHHIHHIIIII", b"wOFF", 0x10000, offset + len(data), k, 0, where, 1, 0, 0, 0, 0, 0, 0) + listing + data)
print(f"{out}: {len(signs)} signs, {offset + len(data)} bytes")
