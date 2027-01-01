import hashlib
import struct
import sys

data = open(sys.argv[1], "rb").read()
assert data[:4] == b"ICF1"
count, root, meta_len = struct.unpack(">IIH", data[4:14])
meta = data[14:14 + meta_len]
pos = 14 + meta_len

LITERAL, CONCAT, REPEAT, REVERSE, XOR, INTERLEAVE, MASK = 0, 1, 2, 3, 5, 6, 8


def u32():
    global pos
    pos += 4
    return int.from_bytes(data[pos - 4:pos], "big")


def varint():
    global pos
    value = 0
    while True:
        b = data[pos]
        pos += 1
        value = value << 7 | b & 127
        if b < 128:
            return value


nodes = []
size = []
for _ in range(count):
    kind = data[pos]
    pos += 1
    if kind == LITERAL:
        n = u32()
        nodes.append((kind, data[pos:pos + n]))
        size.append(n)
        pos += n
    elif kind == CONCAT:
        children = [u32() for _ in range(u32())]
        nodes.append((kind, children))
        size.append(sum(size[c] for c in children))
    elif kind == REPEAT:
        child = u32()
        nodes.append((kind, child))
        size.append(size[child] * varint())
    elif kind == REVERSE:
        child = u32()
        nodes.append((kind, child))
        size.append(size[child])
    elif kind in (XOR, MASK):
        child = u32()
        nodes.append((kind, child, varint()))
        size.append(size[child])
    elif kind == INTERLEAVE:
        a, b = u32(), u32()
        nodes.append((kind, a, b, varint()))
        size.append(size[a] + size[b])
    else:
        raise ValueError(f"unknown node type {kind}")


def at(n, i):
    kind, *a = nodes[n]
    if kind == LITERAL:
        return a[0][i]
    if kind == CONCAT:
        for child in a[0]:
            if i < size[child]:
                return at(child, i)
            i -= size[child]
    if kind == REPEAT:
        return at(a[0], i % size[a[0]])
    if kind == REVERSE:
        return at(a[0], size[n] - 1 - i)
    if kind == XOR:
        return at(a[0], i) ^ a[1]
    if kind == INTERLEAVE:
        i = (i + a[2]) % size[n]
        return at(a[i & 1], i >> 1)
    if kind == MASK:
        return at(a[0], i) ^ ((a[1] * i + (i >> 8)) & 255)


total = size[root]
h = hashlib.sha256(meta + total.to_bytes((total.bit_length() + 7) // 8, "big")).digest()
s = int.from_bytes(h, "big")
flag = ""
for i in range(64):
    s = (s * 0x100000001B3 + h[i % 32] + i + 0x9E3779B97F4A7C15) % 2**256
    flag += chr(at(root, s % total))

print(total, "bytes")
print(flag)
