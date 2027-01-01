#include <stdint.h>
#include <stdio.h>
#include <string.h>

#define STEPS 0x15100
#define EDGE_ROUNDS 0x561268
#define BIT(i) ((v >> (63 - (i))) & 1)

typedef uint64_t u64;
typedef uint8_t u8;

static inline u64 F(u64 v) {
    u64 x = BIT(8) ^ BIT(6);
    u64 n = (BIT(9) & BIT(6)) ^ (BIT(61) | BIT(6));
    u64 d = BIT(8) & BIT(6);
    u64 c = (BIT(55) | BIT(35) | BIT(23) | (BIT(3) & BIT(47))) ^ (BIT(12) & BIT(25));

    u64 a = (((x ^ n) | (c & d)) ^ BIT(36)) & ((BIT(45) ^ n) & BIT(51));
    a ^= (BIT(6) | BIT(50) | (BIT(10) ^ BIT(0))) ^ BIT(45);

    u64 b = ((BIT(16) | BIT(31) | (BIT(0) ^ BIT(32))) ^ x) | (d & n);
    b = ((b ^ BIT(36)) & (c ^ BIT(45))) ^ BIT(36);

    return (a & b) ^ BIT(63) ^ BIT(62) ^ BIT(60);
}

static u64 forward(u64 v, uint32_t rounds) {
    while (rounds--)
        v = v >> 1 | F(v) << 63;
    return v;
}

static u64 backward(u64 v, uint32_t rounds) {
    while (rounds--) {
        u64 o = v << 1;
        v = o | ((v >> 63) ^ F(o));
    }
    return v;
}

static uint32_t rounds_for(uint32_t k) {
    return ((((2 * k) ^ k) ^ 0x51) * 0xfa6eu) ^ 0x7b8;
}

static void shift_registers(u8 *s, int inv) {
    u64 (*run)(u64, uint32_t) = inv ? backward : forward;
    u64 v;
    u8 edge[8];

    for (int k = 0; k < 7; k++) {
        memcpy(&v, s + 3 + 8 * k, 8);
        v = run(v, rounds_for(k));
        memcpy(s + 3 + 8 * k, &v, 8);
    }

    memcpy(edge, s, 3);
    memcpy(edge + 3, s + 59, 5);
    memcpy(&v, edge, 8);
    v = run(v, EDGE_ROUNDS);
    memcpy(edge, &v, 8);
    memcpy(s, edge, 3);
    memcpy(s + 59, edge + 3, 5);
}

static void swap(u8 *a, u8 *b) {
    u8 t = *a;
    *a = *b;
    *b = t;
}

static void critters(u8 *s, int inv) {
    u8 g[64][8];
    for (int i = 0; i < 64; i++)
        for (int j = 0; j < 8; j++)
            g[i][j] = s[i] >> (7 - j) & 1;

    for (int t = 0; t < STEPS; t++) {
        int off = (inv ? STEPS - 1 - t : t) & 1;
        for (int r = off; r < 64 + off; r += 2) {
            for (int c = off; c < 8 + off; c += 2) {
                int r2 = (r + 1) & 63, c2 = (c + 1) & 7;
                u8 *p = &g[r][c], *q = &g[r][c2];
                u8 *d = &g[r2][c], *e = &g[r2][c2];
                int n = *p + *q + *d + *e;
                if (n == 2)
                    continue;
                *p ^= 1;
                *q ^= 1;
                *d ^= 1;
                *e ^= 1;
                if (n == (inv ? 1 : 3)) {
                    swap(p, e);
                    swap(q, d);
                }
            }
        }
    }

    for (int i = 0; i < 64; i++) {
        s[i] = 0;
        for (int j = 0; j < 8; j++)
            s[i] |= g[i][j] << (7 - j);
    }
}

int main(int argc, char **argv) {
    u8 out[64], s[65] = {0};
    FILE *f = argc > 1 ? fopen(argv[1], "r") : NULL;
    if (!f) {
        puts("usage: ./solve output.txt");
        return 1;
    }
    for (int i = 0; i < 64; i++)
        if (fscanf(f, "%2hhx", &out[i]) != 1)
            return 1;

    memcpy(s, out, 64);
    critters(s, 1);
    shift_registers(s, 1);
    printf("%s\n", s);

    shift_registers(s, 0);
    critters(s, 0);
    puts(memcmp(s, out, 64) ? "MISMATCH" : "re-encode OK");
}
