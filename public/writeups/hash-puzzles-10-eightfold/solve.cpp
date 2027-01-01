#include <CommonCrypto/CommonDigest.h>

#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <random>
#include <set>
#include <string>
#include <vector>
using namespace std;

typedef unsigned __int128 u128;

struct Node {
    u128 v;
    uint32_t left, right;
};
typedef vector<Node> List;

u128 H(string msg, int lane, uint32_t n, int bytes) {
    msg += char(lane);
    for (int s = 24; s >= 0; s -= 8)
        msg += char(n >> s);
    uint8_t digest[32];
    CC_SHA256(msg.data(), (CC_LONG)msg.size(), digest);
    u128 v = 0;
    for (int i = 0; i < bytes; i++)
        v = v << 8 | digest[i];
    return v;
}

u128 low_bits(int n) {
    return ((u128)1 << n) - 1;
}

List join(const List &A, const List &B, u128 mask, u128 want) {
    vector<pair<u128, uint32_t>> s(B.size());
    for (uint32_t i = 0; i < B.size(); i++)
        s[i] = {B[i].v & mask, i};
    sort(s.begin(), s.end());

    List out;
    for (uint32_t i = 0; i < A.size(); i++) {
        u128 k = (A[i].v ^ want) & mask;
        auto it = lower_bound(s.begin(), s.end(), make_pair(k, 0u));
        for (; it != s.end() && it->first == k; ++it)
            out.push_back({A[i].v ^ B[it->second].v, i, it->second});
    }
    return out;
}

vector<uint32_t> nonces(const vector<vector<List>> &levels, uint32_t root) {
    vector<uint32_t> idx{root};
    for (size_t d = levels.size() - 1; d > 0; d--) {
        vector<uint32_t> next;
        for (size_t i = 0; i < idx.size(); i++) {
            const Node &node = levels[d][i][idx[i]];
            next.push_back(node.left);
            next.push_back(node.right);
        }
        idx = next;
    }
    return idx;
}

int main(int argc, char **argv) {
    int lanes = 8, bits = 18, bytes = 9;
    string tag = "HP10|lane|";
    u128 target = 0;
    if (argc > 1 && atoi(argv[1]) == 11) {
        lanes = 16;
        bits = 20;
        bytes = 12;
        tag = "HP11|lane|";
        target = (u128)0x817e51a5 << 64 | 0x89d2db3b84a483daULL;
    }

    vector<List> base(lanes);
    for (int i = 0; i < lanes; i++)
        for (uint32_t n = 0; n < 1u << bits; n++)
            base[i].push_back({H(tag, i, n, bytes), n, 0});

    mt19937_64 rng(1);
    for (int attempt = 1;; attempt++) {
        vector<vector<List>> levels{base};
        for (int done = 0; levels.back().size() > 1; done += bits) {
            auto &cur = levels.back();
            size_t m = cur.size() / 2;
            u128 mask = low_bits(m == 1 ? 8 * bytes : done + bits);
            u128 low = low_bits(done);
            u128 acc = 0;
            vector<List> next;
            for (size_t i = 0; i < m; i++) {
                List &a = cur[2 * i], &b = cur[2 * i + 1];
                u128 want = acc ^ target;
                if (i + 1 < m)
                    want = (u128)rng() << 64 | rng();
                want &= mask;
                if (done)
                    want = (want & ~low) | ((a[0].v ^ b[0].v) & low);
                acc ^= want;
                next.push_back(join(a, b, mask, want));
            }
            printf("attempt %d: %zu lists, first has %zu\n", attempt, m, next[0].size());
            levels.push_back(std::move(next));
        }

        for (uint32_t r = 0; r < levels.back()[0].size(); r++) {
            auto n = nonces(levels, r);
            if (set<uint32_t>(n.begin(), n.end()).size() != n.size())
                continue;
            for (size_t i = 0; i < n.size(); i++)
                printf("%s%05x", i ? "," : "", n[i]);
            puts("");
            return 0;
        }
    }
}
