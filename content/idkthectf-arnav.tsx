import { A, C, Code, Diagram, H2, Img, LI, P, Q, UL } from "@/components/writeup";
import { Flag } from "@/components/Flag";
import type { Writeup } from "./writeups";

const author = { name: "Arnav Garg", url: "https://arnavgarg.in" };

/** Where these were first published, under the same slugs. */
const original = "https://arnavgarg.in/blog/idkthectf";

/** idktheCTF 2026, written by Arnav Garg. Images and solvers are in public/writeups/<slug>/. */
export const arnav: Writeup[] = [
    {
        slug: "handoff",
        title: "handoff",
        category: "Pwn",
        author,
        original: `${original}/handoff`,
        excerpt: "a pwn challenge with no binary, just a port and a side channel.",
        description:
            "Writeup for handoff, an idktheCTF 2026 pwn challenge with no binary: the HOF2 protocol, a race and a Flush+Reload cache timing side channel.",
        body: (
            <>
                <Q>{`Nothing gets lost in the handoff.`}</Q>
                <P>pwn, 400. there was no binary, just a host and a port.</P>

                <H2>finding the protocol</H2>
                <P>connecting gives you a banner:</P>
                <Code>{`HANDOFF remote protocol v1
Send bounded HOF2 frames; no native code is executed.`}</Code>
                <P>
                    so frames start with <C>HOF2</C>. if the server doesn&apos;t like something it just
                    hangs up, so i kept guessing until it stopped doing that. the header is this, all
                    little-endian:
                </P>
                <Code>{`"HOF2" | u16 version = 1 | u16 opcode | u32 seq | u32 length (max 256) | payload`}</Code>
                <P>replies come back with a u16 status and then a message. sweeping the opcodes found these:</P>
                <Code>{`op  payload     reply
1   none        MAP_READY or RACE_MISSED
2   u16 rounds  rounds × 8 u32 numbers
3   u8 slot     CALLBACK_ARMED
4   u8 slot     CALLBACK_OVERWRITTEN
5   u8 slot     the flag
16  none        PONG`}</Code>
                <P>op 1 is a race. you just reconnect until it says <C>MAP_READY</C>.</P>
                <Diagram
                    src="/writeups/handoff/path-to-the-flag.png"
                    alt="the whole run, from connecting to the flag"
                    width={3200}
                    height={2000}
                />

                <H2>the numbers are timings</H2>
                <P>
                    ops 3, 4 and 5 need a slot from 0 to 7, and a wrong guess seems to lock the session. so
                    the slot has to come from op 2.
                </P>
                <P>
                    op 2 sends back 8 numbers per round, one per slot. most are around 280, a few are around
                    100. those are cpu cycles. if something is already in the cache it reads fast, otherwise
                    it&apos;s slow. this is a flush+reload side channel, except the server does the
                    measuring for you.
                </P>
                <P>so i asked for 64 rounds, 3 times, and counted the fast reads per slot:</P>
                <Code>{`hits = [0] * 8
for _ in range(3):
    b = c.cmd(2, struct.pack("<H", 64))[1]
    v = struct.unpack("<512I", b[2:])
    for i, t in enumerate(v):
        hits[i % 8] += t < 170
slot = max(range(8), key=hits.__getitem__)`}</Code>
                <P>only slot 7 ever came back fast.</P>
                <Diagram
                    src="/writeups/handoff/cache-timings.png"
                    alt="slot 7 is the only one that reads fast"
                    width={3200}
                    height={2000}
                />

                <H2>firing it</H2>
                <P>then it&apos;s the same slot to 3, 4 and 5, in that order:</P>
                <Code>{`for op in (3, 4, 5):
    print(c.cmd(op, bytes([slot])))
# CALLBACK_ARMED
# CALLBACK_OVERWRITTEN
# dk{...}`}</Code>

                <H2>nothing got lost</H2>
                <P>
                    every other flag in this ctf starts with <C>{`idk{`}</C>, so i assumed the server had
                    dropped the <C>i</C> and added it back. that got rejected. the flag really does start
                    with <C>{`dk{`}</C>. the description did say nothing gets lost.
                </P>
                <P>the full script is <A href="/writeups/handoff/solve.py">solve.py</A>.</P>
                <P>flag:</P>
                <Flag>{`dk{n0th1ng_g3t5_l0st_1n_th3_h4nd0ff_u6xRbd-F55dWNHrUZZiJRLu9HSGoGbjA2h__LIgERHk}`}</Flag>
            </>
        ),
    },
    {
        slug: "annoying-notes",
        title: "Annoying Notes",
        category: "Web",
        author,
        original: `${original}/annoying-notes`,
        excerpt: "web cache deception, crlf injection and a bot that kept closing the page.",
        description:
            "Writeup for Annoying Notes, an idktheCTF 2026 web challenge: web cache deception, CRLF header injection to XSS past nosniff, and leaking data through the cache.",
        body: (
            <>
                <Q>{`a little notes app, very very happy very very easy to solve trust trust

https://idkthectf-annoying-notes.chals.io`}</Q>
                <P>
                    web, 567. a flask notes app with a login (<C>alice</C> / <C>alice123</C>, printed on the
                    login page) and a <C>/report</C> form that makes an admin bot open your link.
                </P>

                <H2>two apps</H2>
                <P><C>/notes</C> doesn&apos;t render your notes itself. it puts each one in an iframe:</P>
                <Code>{`http://127.0.0.1:5001/raw/alice/0?fmt=txt`}</Code>
                <P>
                    so there&apos;s a second service on port 5001 that serves raw notes. it&apos;s a 404
                    from outside, only the bot can reach it. anything i did to it had to be blind.
                </P>
                <Diagram
                    src="/writeups/annoying-notes/who-can-reach-what.png"
                    alt="only the admin bot can reach port 5001"
                    width={3200}
                    height={2000}
                />

                <H2>a cache that remembers the admin</H2>
                <P>
                    <C>/profile/anything.js</C> returns your profile page, and the cache in front
                    sees <C>.js</C> and stores it. after that anyone can read it with no cookie (this is
                    called web cache deception).
                </P>
                <P>so if the bot opens this:</P>
                <Code>{`http://127.0.0.1:5000/profile/abc123.js`}</Code>
                <P>
                    i can fetch <C>/profile/abc123.js</C> myself and get the admin&apos;s page, with the
                    username (<C>admin</C>) and csrf token in it.
                </P>
                <P>
                    i didn&apos;t end up needing the token, but i could use the cache to see what the bot
                    was doing. if a made-up <C>{`/profile/<tag>.js`}</C> is cached as admin, the bot loaded
                    it, so i could check if my blind xss was running.
                </P>

                <H2>fmt goes into a header</H2>
                <P>
                    the author hinted at two articles, one on cache deception and one on turning crlf
                    injection into xss past <C>nosniff</C>. the second one pointed at <C>fmt</C>.
                </P>
                <P>
                    setting <C>fmt=html</C> did nothing. but <C>fmt</C> ends up in
                    the <C>Content-Type</C> header, and it doesn&apos;t strip newlines, so i could write my
                    own headers and body:
                </P>
                <Code>{`fmt=txt%0d%0a
Content-Type:%20%0d%0a
X-Content-Type-Options:test%0d%0a
%0d%0a
<h1><img src=x onerror="...">`}</Code>
                <UL>
                    <LI>
                        the empty <C>Content-Type</C> leaves chrome without a type, so it wants to guess
                        from the body.
                    </LI>
                    <LI>
                        <C>nosniff</C> normally stops that, but a second <C>X-Content-Type-Options</C> with
                        a junk value makes chrome ignore it.
                    </LI>
                    <LI>
                        the body starts with <C>{`<h1>`}</C>, so chrome guesses html and
                        the <C>onerror</C> runs.
                    </LI>
                </UL>
                <Diagram
                    src="/writeups/annoying-notes/splitting-the-header.png"
                    alt="what fmt does to the response"
                    width={3200}
                    height={2000}
                />
                <P>
                    i kept the url short by putting the real payload in one of alice&apos;s notes and only
                    loading it from there, since it&apos;s the same origin:
                </P>
                <Code>{`<h1><img src=x onerror="fetch('/raw/alice/0?fmt=txt').then(r=>r.text()).then(eval)"></h1>`}</Code>
                <P>
                    the first thing the payload does is request a <C>{`/profile/<tag>_start.js`}</C>. it
                    showed up in the cache about 40s after i reported the link.
                </P>

                <H2>getting data out</H2>
                <P>
                    my first version leaked the result one bit per request through the same cache. the bot
                    closes the page quickly, so about 8 bytes made it out.
                </P>
                <P>
                    one request per character worked much better. the payload
                    requests <C>{`/profile/<tag>_<position>_<charcode>.js`}</C>, and i try every char code
                    from my side to see which one got cached. i also sent everything to a webhook in a
                    single post.
                </P>
                <Diagram
                    src="/writeups/annoying-notes/leaking-the-flag.png"
                    alt="reading the result out of the cache, one character per column"
                    width={3200}
                    height={2000}
                />
                <P>then the bot died and the organizers had to restart it.</P>

                <H2>it wasn&apos;t in a note</H2>
                <P>
                    i&apos;d assumed the flag was in one of the admin&apos;s notes, but the admin
                    didn&apos;t have any. the pages on port 5000 are a different origin, so i couldn&apos;t
                    read those either.
                </P>
                <P>so i dumped everything else the page could see, and it was in <C>document.cookie</C>:</P>
                <Flag>{`flag=idk{wcdcsrfxsscrlfveryvery67amazing}`}</Flag>
                <P>
                    the cookie wasn&apos;t <C>HttpOnly</C>. the full script
                    is <A href="/writeups/annoying-notes/solve6.py">solve6.py</A>.
                </P>
                <P>flag:</P>
                <Flag>{`idk{wcdcsrfxsscrlfveryvery67amazing}`}</Flag>
            </>
        ),
    },
    {
        slug: "hash-puzzles-10-eightfold",
        title: "Hash Puzzles 10 Eightfold",
        category: "Hash Puzzles",
        author,
        original: `${original}/hash-puzzles-10-eightfold`,
        excerpt: "8 hashes that xor to 0, with wagner's algorithm.",
        description:
            "Writeup for Hash Puzzles 10 (Eightfold) from idktheCTF 2026: finding 8 truncated SHA-256 hashes that XOR to zero with Wagner's generalised birthday algorithm.",
        body: (
            <>
                <Q>{`Eight different inputs.

Eight different hashes.

One impossible-looking equation.

You've reached the final hash puzzle. Your objective is to find eight integers that satisfy a 72-bit XOR constraint.

Brute force is not going to be your friend.

Hash function

There are eight independent input domains called lanes, numbered 0 through 7.

For each lane i and nonce n, define:

H(i, n) = SHA256(
    b"HP10|lane|" +
    bytes([i]) +
    BE32(n)
)[:9]

Where:

- i is an integer between 0 and 7.
- n is an unsigned integer between 0 and 262143.
- bytes([i]) is one raw byte containing the lane index, not its ASCII decimal representation.
- BE32(n) is the nonce encoded as four unsigned big-endian bytes.
- [:9] takes the first nine raw digest bytes, giving a 72-bit value.

Interpret each resulting nine-byte value as an unsigned big-endian integer.

Objective

Find eight integers:

n0, n1, n2, n3, n4, n5, n6, n7

Such that:

H(0,n0) XOR
H(1,n1) XOR
H(2,n2) XOR
H(3,n3) XOR
H(4,n4) XOR
H(5,n5) XOR
H(6,n6) XOR
H(7,n7) = 0

Every nonce must satisfy:

0 <= n < 262144

All eight nonce values must be distinct.

The operation is bitwise XOR, not addition.

All 72 bits of the result must equal zero.

Submission format

Submit exactly eight comma-separated nonce values.

Every nonce must be encoded using exactly five lowercase hexadecimal characters.

Example format:

00001,00002,00003,00004,00005,00006,00007,00008

This is only a formatting example and is not a valid solution.

The nonces must appear in lane order, from lane 0 through lane 7.

Restrictions

- Exactly one nonce per lane.
- No duplicate nonce values.
- All nonce values must be within the specified range.
- No extra spaces, text, or prefixes.
- The XOR of all eight 72-bit hash values must be exactly zero.

Your objective

Find a valid eight-element solution.

You are not required to find a full SHA-256 collision. This challenge uses a deliberately truncated hash and an eight-way XOR constraint.

Eight inputs. Seventy-two bits.

Make them disappear.`}</Q>
                <P>so: pick one nonce per lane so that all 8 hashes xor to 0, with no nonce used twice.</P>

                <H2>there are too many answers</H2>
                <P>
                    each lane has 2^18 nonces, so there are 2^144 ways to pick 8. only 72 bits have to
                    match, so about 2^72 of those are valid. the problem is finding one without looking at
                    2^72 things.
                </P>
                <P>
                    a normal meet in the middle (4 lanes against the other 4) needs lists of 2^36 or so,
                    which is too much memory. but there are so many solutions that you can throw most of
                    them away and still find one.
                </P>

                <H2>the tree</H2>
                <P>
                    this is the generalised birthday problem, and wagner&apos;s algorithm solves it. merge
                    the lists in pairs, and only keep pairs that already agree on some bits:
                </P>
                <Code>{`8 lists of 2^18     join pairs on bits 0-17
4 lists of ~2^18    join pairs on bits 18-35
2 lists of ~2^18    join on the last 36 bits
1 list              everything left xors to 0`}</Code>
                <Diagram
                    src="/writeups/hash-puzzles-10-eightfold/the-tree.png"
                    alt="8 lists joined down to 1"
                    width={3200}
                    height={2000}
                />
                <P>
                    joining two lists of 2^18 gives 2^36 pairs, and 1 in 2^18 matches on 18 bits. so you get
                    about 2^18 back and the lists stay the same size.
                </P>
                <Diagram
                    src="/writeups/hash-puzzles-10-eightfold/one-join.png"
                    alt="one join: 2^36 pairs in, 2^18 out"
                    width={3200}
                    height={2000}
                />
                <P>
                    the last join has 2^36 pairs and 36 bits left to match, so it should give about 1
                    solution.
                </P>

                <H2>the join</H2>
                <P>sort one list by the bits you care about, then look up each entry of the other:</P>
                <Code>{`for (i in B) s[i] = {B[i].v & mask, i};
sort(s);
for (i in A) {
    k = (A[i].v ^ want) & mask;
    for (each match j of k in s)
        out.push_back({A[i].v ^ B[j].v, i, j});
}`}</Code>
                <P>
                    every entry remembers which two it came from, so you can walk back down to the 8 nonces
                    at the end.
                </P>
                <P>
                    <C>want</C> doesn&apos;t have to be 0. pairs in the lower levels can agree on any value,
                    as long as those values cancel out across the tree. so if a run finds nothing, you pick
                    new random values and go again.
                </P>

                <H2>running it</H2>
                <Code>{`% ./solve 10
attempt 1: 4 lists, first has 261934
attempt 1: 2 lists, first has 261623
attempt 1: 1 lists, first has 2`}</Code>
                <P>
                    2 solutions on the first attempt, in about a second. the solver
                    is <A href="/writeups/hash-puzzles-10-eightfold/solve.cpp">solve.cpp</A>, and it
                    does <A href="/writeups/hash-puzzles-11-sixteen-lanes/">sixteen lanes</A> too.
                </P>
                <P>there are loads of valid answers, this is one of them:</P>
                <Flag>{`269aa,07bd4,3ace0,34615,0a2f9,15fa1,23f68,3b7d1`}</Flag>
            </>
        ),
    },
    {
        slug: "hash-puzzles-11-sixteen-lanes",
        title: "Hash Puzzles 11 Sixteen Lanes",
        category: "Hash Puzzles",
        author,
        original: `${original}/hash-puzzles-11-sixteen-lanes`,
        excerpt: "twice the lanes and more bits, but easier than eightfold.",
        description:
            "Writeup for Hash Puzzles 11 (Sixteen Lanes) from idktheCTF 2026: a 16-list generalised birthday problem over 96-bit hashes with a non-zero XOR target.",
        body: (
            <>
                <Q>{`Eight wasn't enough.

Sixteen independent hash domains. Ninety-six bits. One exact target.

Your objective is to construct a 16-element solution satisfying a 96-bit XOR equation.

Every element must originate from a different input domain. You may select only one integer from each domain.

Hash function

There are 16 lanes, numbered 0 through 15.

For lane i and nonce n, define:

H(i, n) = SHA256(
    b"HP11|lane|" +
    bytes([i]) +
    BE32(n)
)[:12]

Where:

- bytes([i]) represents one raw byte containing the lane index.
- BE32(n) encodes the integer as exactly four unsigned big-endian bytes.
- SHA256 produces a 32-byte digest.
- [:12] selects the first 12 raw bytes, producing a 96-bit value.

Interpret each 12-byte result as an unsigned big-endian integer.

Objective

Find 16 integers:

n0, n1, ..., n15

Such that:

H(0,n0) XOR H(1,n1) XOR
H(2,n2) XOR H(3,n3) XOR
H(4,n4) XOR H(5,n5) XOR
H(6,n6) XOR H(7,n7) XOR
H(8,n8) XOR H(9,n9) XOR
H(10,n10) XOR H(11,n11) XOR
H(12,n12) XOR H(13,n13) XOR
H(14,n14) XOR H(15,n15)

equals the following exact 96-bit hexadecimal value:

817e51a589d2db3b84a483da

Restrictions

Every nonce must satisfy:

0 <= n < 1048576

All 16 nonces must be distinct.

The operation is bitwise XOR, not integer addition.

All 96 bits must match the target exactly.

Submission format

Submit exactly 16 comma-separated hexadecimal values.

Each nonce must be represented using exactly five lowercase hexadecimal characters.

The nonces must appear in lane order, from lane 0 through lane 15.

Example format:

00001,00002,00003,...

The example is incomplete and is not a solution.

Do not include spaces, 0x prefixes, newlines, or additional text.

Objective

Find any valid 16-element solution.

There is no requirement to discover a particular predetermined set of nonces.

Sixteen inputs. One fingerprint. No shortcuts.`}</Q>
                <P>
                    same idea as <A href="/writeups/hash-puzzles-10-eightfold/">eightfold</A>, but
                    bigger: 16 lanes, 2^20 nonces each, 96-bit hashes. this time the xor has to
                    equal <C>817e51a589d2db3b84a483da</C> instead of 0.
                </P>

                <H2>one more level</H2>
                <P>
                    wagner&apos;s algorithm again: join lists in pairs, keep only the pairs that agree on
                    the next few bits, repeat. 16 lists means 4 levels instead of 3:
                </P>
                <Code>{`16 lists of 2^20    join on bits 0-19
8 lists of ~2^20    join on bits 20-39
4 lists of ~2^20    join on bits 40-59
2 lists of ~2^20    join on the last 36 bits`}</Code>
                <P>
                    2^20 × 2^20 pairs filtered on 20 bits gives 2^20 back, so the lists stay the same size
                    all the way up. the last join has 2^40 pairs and only 36 bits to match, so it should
                    give about 16 solutions.
                </P>
                <P>
                    so this one is easier than eightfold even though it&apos;s bigger, because eightfold
                    only expected 1 solution per run.
                </P>
                <Diagram
                    src="/writeups/hash-puzzles-11-sixteen-lanes/why-bigger-is-easier.png"
                    alt="eightfold expects 1 solution, sixteen lanes expects 16"
                    width={3200}
                    height={2000}
                />

                <H2>the target</H2>
                <P>
                    the target isn&apos;t 0, but that barely changes anything. each join looks for pairs
                    that xor to some chosen value on its bits. pick those values at random, except the last
                    one on each level, which is set so they all xor to the target:
                </P>
                <Code>{`for (size_t i = 0; i < m; i++) {
    u128 w = i + 1 < m ? random() & mask : (acc ^ target) & mask;
    acc ^= w;
    next.push_back(join(cur[2*i], cur[2*i+1], mask, w));
}`}</Code>
                <P>(the real code also keeps the bits that were already fixed one level down.)</P>
                <Diagram
                    src="/writeups/hash-puzzles-11-sixteen-lanes/splitting-the-target.png"
                    alt="random values for every pair except the last"
                    width={3200}
                    height={2000}
                />
                <P>you could also xor the target into every hash in lane 0 and solve for 0.</P>

                <H2>running it</H2>
                <Code>{`% ./solve 11
attempt 1: 8 lists, first has 1048313
attempt 1: 4 lists, first has 1049675
attempt 1: 2 lists, first has 1049003
attempt 1: 1 lists, first has 18`}</Code>
                <P>
                    18 solutions in about 8 seconds. the only other rule is that the nonces are distinct, so
                    it prints the first one with no repeats. the solver
                    is <A href="/writeups/hash-puzzles-10-eightfold/solve.cpp">solve.cpp</A>.
                </P>
                <P>one valid answer:</P>
                <Flag>{`017e4,2b25f,5f977,a2b29,ac75e,57ee9,a2055,479fc,d471f,9e751,d591b,1554f,01007,af249,b13d1,c044d`}</Flag>
            </>
        ),
    },
    {
        slug: "m1crosoft",
        title: "M1cro$oft",
        category: "Rev",
        author,
        original: `${original}/m1crosoft`,
        excerpt: "a spreadsheet that turned out to be a circuit with 14266 gates.",
        description:
            "Writeup for M1cro$oft (m1crosoft.xlsx), an idktheCTF 2026 rev challenge: a spreadsheet that is really a logic circuit, solved by simulating it in C.",
        body: (
            <>
                <Q>{`The hardware simulator license has expired, but the spreadsheet still holds a trace of the transmission. Recover it. Flag format: idk{<64 lowercase hexadecimal characters>}`}</Q>
                <P>
                    the only file was <C>m1crosoft.xlsx</C>, a spreadsheet with one sheet
                    called <C>Terminal</C>. it looked like a tiny control panel: reset, target, lane, batch,
                    a status cell, an empty session cell and a 64 letter route string of <C>A</C>s.
                </P>

                <H2>it&apos;s not a spreadsheet</H2>
                <P>
                    an xlsx is just a zip, so i listed it. no shared strings, no macros, just one sheet
                    that&apos;s 1.6mb of xml:
                </P>
                <Img
                    src="/writeups/m1crosoft/unzip.png"
                    alt="unzipping the xlsx"
                    width={970}
                    height={458}
                />
                <P>
                    grouping the formulas by shape (numbers replaced with <C>#</C>) made it obvious what it
                    was:
                </P>
                <Img
                    src="/writeups/m1crosoft/formulas.png"
                    alt="formula shapes"
                    width={1642}
                    height={458}
                />
                <P>
                    6681 nand gates, 6474 nor gates, 1111 not gates and 692 pairs of <C>IF</C>s that hold
                    their own value. it&apos;s a gate-level circuit, and the workbook has iterative
                    calculation turned on so each recalculation is a clock tick.
                </P>

                <H2>reading the wiring</H2>
                <P>a few cells run the whole thing:</P>
                <Img
                    src="/writeups/m1crosoft/cells.png"
                    alt="the control cells"
                    width={1782}
                    height={488}
                />
                <UL>
                    <LI>
                        <C>B18</C> is the clock. it counts up by 1 each recalculation, 162 ticks per symbol.
                    </LI>
                    <LI>
                        <C>B20</C> reads the next symbol out of <C>J22:J3703</C>, 3682 symbols of 3 bits
                        each.
                    </LI>
                    <LI>
                        <C>B29:B720</C> are master latches (load when <C>{`MOD(B18,162)>=83`}</C>)
                        and <C>B721:B1412</C> are slaves (load when it&apos;s under 78). so 692 flip-flops.
                    </LI>
                    <LI>
                        <C>B28</C> is the lane bit. with batch on, it picks the character of the route
                        string for the current frame (<C>INT((symbol-1)/57)</C>), and <C>B</C> means 1.
                    </LI>
                    <LI>
                        <C>K22:K55</C> capture the output bytes near the end, only if a valid flag bit and a
                        tag of 167 are set. the session cell joins them once all 32 are there.
                    </LI>
                </UL>
                <P>
                    so 64 frames of 57 symbols, and each frame carries two bit streams. the route picks one
                    per frame, so there are 64 a or b choices to get right.
                </P>
                <Diagram
                    src="/writeups/m1crosoft/the-route.png"
                    alt="the route that works, one switch per frame"
                    width={3200}
                    height={2000}
                />
                <P>
                    recalculating 600k times in excel was not happening, so i parsed every gate into python,
                    sorted them topologically and ran one symbol per step.
                </P>

                <H2>everything passes and nothing happens</H2>
                <P>
                    first i ran the default all-<C>A</C> route and the all-<C>B</C> route side by side,
                    tracking the frame ok flag, the drain flag and anything that looked like an error bit:
                </P>
                <Img
                    src="/writeups/m1crosoft/latch.png"
                    alt="frame flags for both constant routes"
                    width={914}
                    height={518}
                />
                <P>
                    every frame passes its checksum on both lanes, so the checksum tells you nothing. but
                    drain never fires, and without drain the valid bit never goes high and no bytes come
                    out.
                </P>
                <P>
                    the interesting one is register 690. it never changes during frames 0 to 47, then
                    latches to 1 during frames 48 to 63 and stays there. those last 16 frames look different
                    too: their header byte goes <C>c0 c2 c4 c6 c0 c2 ...</C> instead of random. so frames 0
                    to 47 load state and frames 48 to 63 check it, and 690 is a sticky error flag. drain
                    needs it at 0.
                </P>
                <P>
                    all-<C>A</C> survives check 48 and dies at 49. all-<C>B</C> dies at 48. so i can tell
                    how far a route got from which check it fails.
                </P>

                <H2>making it fast</H2>
                <P>
                    python was fine for poking but way too slow for search. i turned the netlist into
                    straight-line c, one <C>uint64_t</C> per wire, so each bit is a different route and one
                    pass simulates 64 routes:
                </P>
                <Img
                    src="/writeups/m1crosoft/cgen.png"
                    alt="generating and compiling the c"
                    width={1474}
                    height={278}
                />
                <P>
                    the output is the route, the first check it failed (49 here), the drain flag and the
                    bytes. a full 64 route batch takes about 20ms. <C>par.sh</C> just splits a list of
                    routes across every core and counts what passes.
                </P>

                <H2>one check at a time</H2>
                <P>
                    check 48 can only depend on things before it, so i tried every combination of frames 0
                    to 15 plus frame 48&apos;s own lane, leaving the rest on <C>A</C>:
                </P>
                <Img
                    src="/writeups/m1crosoft/brute48.png"
                    alt="brute forcing check 48"
                    width={914}
                    height={848}
                />
                <P>
                    exactly one setting of 9 frames passes, and the other 8 don&apos;t matter to this check.
                    same idea for check 49 with frames 16 to 23: 128 survivors. check 50 found a fix in
                    frames 32 to 39.
                </P>

                <H2>it was not one block per check</H2>
                <P>
                    then check 51 had no solutions at all. not with frames 24 to 31, not 40 to 47, not both
                    at once:
                </P>
                <Code>{`% ./par.sh c50.txt "list(range(24,32))+list(range(40,48))+[51]" 51 c51_try.txt
       0`}</Code>
                <P>that&apos;s 8m routes and 3 minutes on every core for nothing.</P>
                <P>
                    so i flipped one frame at a time from a route that passed check 50 and looked at which
                    check broke:
                </P>
                <Img
                    src="/writeups/m1crosoft/deps.png"
                    alt="which frames each check depends on"
                    width={1362}
                    height={308}
                />
                <P>
                    check 50 also depends on frames 24 to 31. i&apos;d found a check 50 fix while those were
                    pinned to <C>A</C>, and that fix was just one of several. no two of these checks read
                    the same frame, but their ranges are mixed together, so if you freeze a block too early
                    you lose the real answer.
                </P>
                <Diagram
                    src="/writeups/m1crosoft/what-each-check-reads.png"
                    alt="the frames checks 48, 49 and 50 read"
                    width={3200}
                    height={2000}
                />
                <P>
                    redoing check 50 with frames 24 to 35 searched together gave 80 survivors, and then
                    check 51 over frames 36 to 47 worked:
                </P>
                <Img
                    src="/writeups/m1crosoft/fixed.png"
                    alt="check 50 redone, then check 51"
                    width={1810}
                    height={248}
                />

                <H2>the last 12 lanes</H2>
                <P>
                    by then every data frame was decided except 7 that no check cared about yet. the
                    remaining checks 52 to 63 only add their own lane, so i ran every survivor with all 4096
                    settings of those lanes, all the way through the drain:
                </P>
                <Img
                    src="/writeups/m1crosoft/final-hidden.png"
                    alt="the final sweep"
                    width={1698}
                    height={248}
                />
                <P>
                    524288 routes reached the late checks, and exactly one passes all 16 (<C>99</C> means no
                    check failed), sets drain (<C>1</C>) and pushes out 32 bytes. the route is:
                </P>
                <Code>{`AAAAAAABABAAAAABBBABAABBBBBBBBBBABBABABBBBABBAABAAABBAABBBABABBB`}</Code>
                <P>
                    putting that in <C>B15</C> with batch at 1, reset at 0 and target at 3682 is what the
                    session cell would show if you had the patience.
                </P>
                <P>flag:</P>
                <Flag>{`idk{791e4da650212d4b62bcf3e3775643945cfafb0338933f8edae8ba9e83c0034f}`}</Flag>
            </>
        ),
    },
    {
        slug: "cold-storage",
        title: "Cold Storage",
        category: "Boot2root",
        author,
        original: `${original}/cold-storage`,
        excerpt: "a fake backup appliance, the same path bug twice and a stripped index auditor.",
        description:
            "Writeup for Cold Storage, an idktheCTF 2026 boot2root challenge: path traversal past a prefix check, decoding an ARX index and releasing the approved export.",
        body: (
            <>
                <Q>{`The CS-17 cold archive is ready for an integrity restore, but the operator workflow has stalled. Trace the evidence across Northstar's simulated services and recover the approved export.

Start your per-account application instance and use the HTTPS route shown in the Application Target panel.`}</Q>
                <P>
                    boot2root, 400. a fake backup appliance with a console, an attachment gateway and a
                    login form:
                </P>
                <Img
                    src="/writeups/cold-storage/overview.png"
                    alt="the appliance"
                    width={1230}
                    height={790}
                />
                <P>
                    you go from anonymous to <C>backup</C> to <C>restore</C>, then run a release workflow.
                    it all has to happen in one session.
                </P>
                <Diagram
                    src="/writeups/cold-storage/the-ladder.png"
                    alt="anonymous to the flag, one identity at a time"
                    width={3200}
                    height={2000}
                />

                <H2>which archive</H2>
                <P>the site has 16 public records. dispatch and retention agree on the target:</P>
                <Img
                    src="/writeups/cold-storage/records.png"
                    alt="dispatch and retention"
                    width={1050}
                    height={230}
                />
                <P>
                    <C>cold-12</C>, ticket <C>CS-2041-43</C>, slot 7, generation 3.8. <C>cold-19</C> is a
                    rehearsal and <C>cold-11</C> was withdrawn.
                </P>

                <H2>anonymous to backup</H2>
                <P><C>attachment-route.js</C> is one of the public records, and it has the bug in it:</P>
                <Code>{`if (!name.startsWith(root)) deny();
return virtualRead(resolve(name));`}</Code>
                <P>
                    the prefix is checked before the <C>..</C>s are resolved. <C>worker-map.txt</C> says
                    where credentials live (<C>{`/home/<service>/.config/console-credential`}</C>), so:
                </P>
                <Code>{`/var/www/portal/exports/../../../../home/backup-indexer/.config/console-credential
# backup / bkp-2041-11`}</Code>
                <Diagram
                    src="/writeups/cold-storage/the-path-trick.png"
                    alt="the guard checks the start of the path, then the ..s walk out of it"
                    width={3200}
                    height={2000}
                />

                <H2>backup to restore</H2>
                <P>
                    <C>backup</C> can use <C>restore-preview</C>, which has the same bug on a different
                    prefix. you have to open the READY ticket first, that&apos;s what lets this session log
                    in as <C>restore</C>:
                </P>
                <Code>{`restore-preview /var/spool/restore/incoming/CS-2041-43.json
restore-preview /var/spool/restore/incoming/../../../../home/restore/.config/worker-credential
# restore / rstr-CS17-2041`}</Code>

                <H2>decoding the index</H2>
                <P>
                    the workflow needs the manifest id for <C>cold-12</C>, and the public capture only has
                    it encoded:
                </P>
                <Code>{`R17,0x7fb2cc89,0x062de0eb,0x7df605ad,0xd2b15095
R22,0x7fb2cc89,0xcf8d7ad0,0xc7624726,0x6d815b5c`}</Code>
                <P>
                    each word goes through 8 rounds of xor, rotate, multiply, add and xor-shift. the
                    protocol note says how to undo them, but the constants are in <C>index-auditor</C>, a
                    stripped binary that only checks answers. they&apos;re sitting in <C>.rodata</C> as four
                    tables of 8 words.
                </P>
                <P>
                    that left the shift amount and which table was which. i already knew the generation had
                    to be 38 and the archive had to be 11, 12 or 19, so i tried every combination. only a
                    shift of 13 fits:
                </P>
                <Code>{`for r in range(7, -1, -1):
    x = undo_xorshift(x, 13)
    x = (x - add[r]) * inv[r] % 2**32
    x = rotr(x, rot[r]) ^ key[r]

# R17 -> [38, 19, 99301456, 44]
# R22 -> [38, 12, 46018021, 43]`}</Code>
                <P><C>R22</C> is <C>cold-12</C>, so the manifest id is <C>46018021</C>.</P>

                <H2>the seal</H2>
                <P>
                    the second number is a hash over the ticket, slot, generation, manifest id and
                    checkpoint (8257, from <C>manifest-checkpoints.csv</C>). the note has the algorithm and
                    a test vector, so i just typed it in:
                </P>
                <Code>{`seal(44, 6, 37, 61820014, 8249)  # f8083332, matches the vector
seal(43, 7, 38, 46018021, 8257)  # 416ce086`}</Code>

                <H2>the release</H2>
                <P>logged in as <C>restore</C>, in this order:</P>
                <Code>{`audit-index 38 12 46018021 43
index-seal 43 7 38 46018021 8257 416ce086
reconcile CS-2041-43 cold-12 7 3.8
authorize-window CS-2041-43 MW-11-03-B R.KIM
profile CS-2041-43 /var/lib/northstar/manifests/current/cold-12.json /srv/export/authorized/cold-12
verify CS-2041-43`}</Code>
                <P>the window and approver come from the maintenance calendar and the duty roster.</P>
                <P>
                    <C>profile</C> was the one that got me. i kept
                    passing <C>cold-12</C> and <C>verify</C> kept saying the manifest wasn&apos;t the
                    current READY record. it wants full paths for both the manifest and the export.
                </P>
                <P>
                    the banner prints the flag with its prefix doubled
                    (like <C>{`idk{prefix_idk{prefix_...}}`}</C>). the real one has it once.
                </P>
                <P>flag:</P>
                <Flag>{`idk{b00t2r00t_n0_1_ojeV3uKSviMTdxbfpdb3s8A6Px8BlbVlRQzHZeyb5jAo}`}</Flag>
            </>
        ),
    },
    {
        slug: "cold-storage-revenge",
        title: "Cold Storage Revenge",
        category: "Boot2root",
        author,
        original: `${original}/cold-storage-revenge`,
        excerpt: "the sequel to cold storage, with more identities and a torn up message.",
        description:
            "Writeup for Cold Storage Revenge, an idktheCTF 2026 boot2root challenge: chained path traversal, CRC32 fragment reassembly and a forged receipt.",
        body: (
            <>
                <Q>{`A second Northstar incident has left the recovery pipeline in an inconsistent state. Follow the evidence through the simulated services and restore the protected archive.

Start your per-account application instance and use the HTTPS route shown in the Application Target panel.`}</Q>
                <P>
                    boot2root, 500. the sequel to <A href="/writeups/cold-storage/">cold storage</A>,
                    on firmware 4.2. same idea, more identities: anonymous, archivist, validator, broker,
                    recovery, then the root export. one session again.
                </P>
                <P>
                    the target is <C>cold-12</C> again: job 43, slot 7, generation 4.2, the only READY row
                    in <C>job-ledger.tsv</C>.
                </P>

                <H2>anonymous to archivist</H2>
                <P>
                    the attachment service still checks the prefix before resolving the
                    path. <C>archive-rotation-worker.log</C> even names the file it opened:
                </P>
                <Code>{`/attachments/../../var/backups/archive-rotation.env
# archivist / turnstile-42-west`}</Code>

                <H2>archivist to validator</H2>
                <P>
                    the archive preview has the same bug with a different prefix. its replay
                    log, <C>/var/log/archive/preview.log</C>, names the handoff file:
                </P>
                <Code>{`/mnt/archive/imports/../../../home/validator/.config/indexd.key
# validator / branch-index-7`}</Code>

                <H2>validator to broker</H2>
                <P>
                    this one is a message bus. you have to send a PREPARE frame and then a COMMIT frame, and
                    all you have is a capture of 12 fragments, out of order. some of them disagree:
                </P>
                <Code>{`msg=Q17 off=08 data=34320201380302343304
msg=Q17 off=08 data=34320201370302343304`}</Code>
                <P>
                    those differ by one byte, <C>38</C> or <C>37</C>, which is slot 8 or slot
                    7. <C>capture-index.csv</C> has a crc32 for each full message, so i sorted the fragments
                    by offset and tried each version until the crc matched:
                </P>
                <Code>{`for combo in itertools.product(*[by_offset[o] for o in offsets]):
    buf = bytearray(length)
    for o, d in zip(offsets, combo):
        buf[o:o+len(d)] = d
    if binascii.crc32(buf) == expected:
        return bytes(buf)`}</Code>
                <Diagram
                    src="/writeups/cold-storage-revenge/the-torn-message.png"
                    alt="the crc decides which byte 8 fragment is real"
                    width={3200}
                    height={2000}
                />
                <P>
                    there are two PREPAREs. <C>Q16</C> is for job 44, which is HELD. <C>Q17</C> is job 43,
                    and its sequence and nonce line up with the COMMIT, <C>R28</C>. sending <C>Q17</C> and
                    then <C>R28</C> gives you the broker identity, because <C>R28</C> lists two
                    scopes, <C>validator</C> and <C>broker</C>.
                </P>

                <H2>broker to recovery</H2>
                <P>the broker wants the manifest through its live alias, a symlink into the recovery queue:</P>
                <Code>{`/srv/broker/manifests/live/active.record`}</Code>
                <P>job 43 is READY, so it gets admitted and you become <C>recovery</C>.</P>

                <H2>the receipt</H2>
                <P>next is an 18-byte receipt: 10 bytes of body and an 8-byte tag.</P>
                <Code>{`"NR42" | u16 job = 43 | u8 slot = 7 | u16 generation = 42 | u8 epoch = 17 | tag`}</Code>
                <P>
                    the epoch is
                    in <C>/var/log/recovery/attestor.log</C>. <C>receipt-format.txt</C> describes the tag
                    step by step, and there are two test vectors. i wrote it out as described and neither
                    one matched.
                </P>
                <P>the problem was this line:</P>
                <P>rotate left 7 and xor state&gt;&gt;23</P>
                <P>
                    i was rotating first and then shifting the rotated value. so i wrote every unclear step
                    both ways and tried all the combinations against the vectors. the shift uses the state
                    from <em>before</em> the rotate:
                </P>
                <Code>{`p = st
st = rol(st, 7) ^ (p >> 23)`}</Code>
                <Diagram
                    src="/writeups/cold-storage-revenge/the-tag-bug.png"
                    alt="the shift uses the old value, not the rotated one"
                    width={3200}
                    height={2000}
                />
                <P>with that, both vectors match, and the receipt for job 43 is:</P>
                <Code>{`4e5234322b00072a001189c54ec2e3f7575d`}</Code>

                <H2>the export</H2>
                <P>
                    last one, and it&apos;s the same path bug for the third time. the scheduler needs a path
                    starting with <C>/srv/recovery/outbox</C>, but it has to open <C>approved.plan</C>:
                </P>
                <Code>{`/srv/recovery/outbox/../../../etc/northstar/root-export/approved.plan`}</Code>
                <P>then the goal page shows the flag, with the prefix doubled like last time.</P>
                <P>flag:</P>
                <Flag>{`idk{R3V3NG3_1S_4_B!TCH_e_PgRLwwA0d2s7xEbHKHFctjkr0sLnecXnPpBeDI4c1F}`}</Flag>
            </>
        ),
    },
    {
        slug: "entropy",
        title: "entropy",
        category: "Misc/Forensics",
        author,
        original: `${original}/entropy`,
        excerpt: "a 312mb capture, 2 missing storage nodes and clocks that don't agree.",
        description:
            "Writeup for entropy, an idktheCTF 2026 forensics challenge: Reed-Solomon recovery from a pcap, rANS decoding and an inverse Walsh-Hadamard transform.",
        body: (
            <>
                <Q>{`Information cannot be destroyed.

At least, that's what the researchers told us before their archival system failed.

The original dataset is gone. The compression dictionary is gone. The storage nodes are no longer operational. All that remains is an incomplete network capture.

Perhaps they were right.`}</Q>
                <P>misc, 500. the file is a 312mb pcapng.</P>

                <H2>what&apos;s in it</H2>
                <P>
                    almost all of it is 4 tcp streams from <C>10.41.30.1</C> to port 4600 on 4 storage
                    nodes, about 69mb each. the rest is small: sensor readings, some json over http, and udp
                    packets that say <C>E-SYNC-v1</C>.
                </P>
                <P>the binary streams are all the same frame format:</P>
                <Code>{`"EA" 01 | type u8 | stream u32 | seq u32 | length u16 | payload | crc32`}</Code>
                <P>
                    type <C>0x21</C> is a json schema that describes the whole pipeline, and
                    type <C>0x31</C> is a manifest for <C>/science/series.bin</C>. so i had to undo each
                    step in the schema.
                </P>
                <Diagram
                    src="/writeups/entropy/the-layers.png"
                    alt="every layer between the capture and the flag"
                    width={3200}
                    height={2000}
                />

                <H2>the missing nodes</H2>
                <P>
                    the file is cut into 30701 blocks of 8kb. each block is 4 data shards and 2 parity
                    shards, reed-solomon over gf(2^8), and any 4 of the 6 are enough. the capture has shards
                    0, 1, 4 and 5, so data shards 2 and 3 are missing.
                </P>
                <P>
                    the parity rows are <C>1 1 1 1</C> and <C>1 2 3 4</C>, so that&apos;s two equations and
                    two unknowns per byte:
                </P>
                <Code>{`a = d0 ^ d1 ^ p0             # d2 + d3
b = d0 ^ mul(2, d1) ^ p1     # 3*d2 + 4*d3
d3 = mul(inv(3 ^ 4), b ^ mul(3, a))
d2 = a ^ d3`}</Code>
                <Diagram
                    src="/writeups/entropy/the-missing-shards.png"
                    alt="rebuilding shards 2 and 3 from the parity"
                    width={3200}
                    height={2000}
                />
                <P>the rebuilt file is 251502128 bytes and its sha-256 matches the manifest.</P>

                <H2>the missing dictionary</H2>
                <P>the dictionary is in the capture too, as object 65535. it has 64 byte pairs in it.</P>
                <P>
                    <C>series.bin</C> is rans compressed (an entropy coder, like huffman but better).
                    decoding gives 16-bit tokens: under 256 is a literal byte, anything above is a pair from
                    the dictionary. my decoder choked at the start until i noticed the token stream begins
                    with a u32 count.
                </P>
                <P>
                    that comes out as a 5-byte header (u32 sample count, u8 channel count) and then 3
                    channels of 67108864 int32s.
                </P>

                <H2>back to samples</H2>
                <P>two more steps to undo:</P>
                <UL>
                    <LI>
                        the values are residuals from a predictor,
                        so <C>{`x[i] = r[i] + 2*x[i-1] - x[i-2]`}</C>.
                    </LI>
                    <LI>
                        then an inverse walsh-hadamard transform on every 256 values, without dividing by
                        256.
                    </LI>
                </UL>

                <H2>cobalt or amber</H2>
                <P>
                    the schema says to hash the samples with sha-256, but it has two profiles for how to lay
                    them out:
                </P>
                <Code>{`cobalt   "ENTROPY1"   interleaved channels     int32 little-endian
amber    "ENTROPY2"   one channel at a time    int32 big-endian

selection: latest schema activation before snapshot seal`}</Code>
                <P>
                    going by packet times, the order is cobalt (6.3s), amber (30.3s), seal (37.8s), so
                    amber. but those three packets were captured on different networks, and the clocks
                    don&apos;t agree. that&apos;s what the <C>E-SYNC</C> packets are for: every network
                    sends the same counter, with a real timestamp in it.
                </P>
                <P>lining the events up on that clock:</P>
                <Code>{`cobalt   722.565
seal     722.868
amber    723.070`}</Code>
                <P>amber came after the seal, so it&apos;s cobalt.</P>

                <H2>the header</H2>
                <P>i hashed <C>ENTROPY1</C> followed by the samples, and it was rejected.</P>
                <P>
                    the schema never says what goes between the magic and the samples. but the decoded
                    stream had its own 5-byte header, the sample count and channel count, so i put that in:
                </P>
                <Code>{`h = hashlib.sha256(b"ENTROPY1" + struct.pack(">IB", 67108864, 3))
# then the samples, interleaved, int32 little-endian`}</Code>
                <P>that one was accepted.</P>
                <P>flag:</P>
                <Flag>{`idk{f1ea423f8c85080a7ad882fe6e97bc91772a4953b4193e3779641f66319ac507}`}</Flag>
            </>
        ),
    },
    {
        slug: "infinite-compression",
        title: "Infinite Compression",
        category: "Crypto",
        author,
        original: `${original}/infinite-compression`,
        excerpt: "reading 64 bytes out of a file that unpacks to 10^42 bytes.",
        description:
            "Writeup for Infinite Compression, an idktheCTF 2026 crypto challenge: random access into a 2752-byte grammar-compressed file that unpacks to 1.39 x 10^42 bytes.",
        body: (
            <>
                <Q>{`A research group claims to have compressed an impossibly large dataset into a file smaller than a photograph.`}</Q>
                <UL>
                    <LI>the file is <C>archive.icf</C>, 2752 bytes.</LI>
                </UL>

                <H2>the instructions are in the file</H2>
                <P>running strings on it gives you this:</P>
                <Code>{`ICF1 nonce 0x51A7; h=SHA256(metadata||root_length_be); s0=int(h);
for i: s=(s*0x100000001B3+h[i%32]+i+0x9E3779B97F4A7C15) mod 2^256; index=s mod root_length.`}</Code>
                <P>so the flag is a list of single bytes at pseudo-random positions in the unpacked file.</P>
                <P>
                    the rest is 138 nodes, each built out of earlier ones: a literal, a concat, a repeat, a
                    reverse and so on. unpacked, it would be:
                </P>
                <Code>{`1393796574908163946345982392040522594123776 bytes`}</Code>
                <P>that&apos;s about 1.39 × 10^42, so nobody is unpacking it.</P>

                <H2>asking for one byte</H2>
                <P>
                    every node knows its length, so you can take a position and follow it down the tree
                    until you hit a literal:
                </P>
                <Code>{`def at(n, i):
    t, *a = N[n]
    if t == 0: return a[0][i]                       # literal
    if t == 1:                                      # concat
        for c in a[0]:
            if i < L[c]: return at(c, i)
            i -= L[c]
    if t == 2: return at(a[0], i % L[a[0]])         # repeat
    if t == 3: return at(a[0], L[n] - 1 - i)        # reverse
    if t == 5: return at(a[0], i) ^ a[1]            # xor
    if t == 6:                                      # interleave, rotated
        i = (i + a[2]) % L[n]
        return at(a[i & 1], i >> 1)
    if t == 8: return at(a[0], i) ^ ((a[1] * i + (i >> 8)) & 255)`}</Code>
                <Diagram
                    src="/writeups/infinite-compression/finding-one-byte.png"
                    alt="one position going down the tree to a single byte"
                    width={3200}
                    height={2000}
                />

                <H2>backwards varints</H2>
                <P>
                    my first positions were wrong. they looked random, but they&apos;re supposed to, so that
                    didn&apos;t tell me anything.
                </P>
                <P>
                    the repeat counts are stored 7 bits per byte. i&apos;d read them little-endian, like
                    leb128. most of them started with bytes from <C>81</C> to <C>86</C>, which only makes
                    sense if the big end comes first. after fixing that, all 64 positions landed on
                    literals.
                </P>

                <H2>the mask</H2>
                <P>
                    none of the node types are documented, but most are easy to guess. type 8 wasn&apos;t.
                    it xors every byte with something that depends on its position, and all you get is a
                    seed, <C>0xC0FFEE</C>.
                </P>
                <P>
                    the flag is ascii, so the top bit of every byte has to be 0. that&apos;s 64 checks on
                    any guess. i went through a lot of formulas (plain multiplies, lcgs, hashes) before one
                    passed:
                </P>
                <Code>{`mask = (0xC0FFEE * pos + (pos >> 8)) & 0xff`}</Code>
                <P>
                    with that in, the 64 bytes read out as the flag. the script
                    is <A href="/writeups/infinite-compression/solve.py">solve.py</A>.
                </P>
                <P>flag:</P>
                <Flag>{`idk{compressed_positions_require_symbolic_index_algebra_solvers}`}</Flag>
            </>
        ),
    },
    {
        slug: "optimizationfast",
        title: "optimizationfast",
        category: "Rev",
        author,
        original: `${original}/optimizationfast`,
        excerpt: "running a cellular automaton backwards.",
        description:
            "Writeup for optimizationfast, an idktheCTF 2026 rev challenge: inverting a shift register and a Critters automaton on the Margolus neighborhood.",
        body: (
            <>
                <Q>{`This challenge is about a marvelous, animated, revolutionary, gargantuan, obscure, legendary, unforgettable, and spectacular neighborhood.`}</Q>
                <P>
                    rev, 500. the last of the optimization series. you get a stripped x86-64 binary that
                    scrambles 64 characters, and <C>output.txt</C> with the scrambled flag in hex.
                </P>

                <H2>the neighborhood</H2>
                <P>
                    the first letters of the adjectives spell margolus. the margolus neighborhood is a way
                    of running a cellular automaton on 2×2 blocks instead of single cells, and it&apos;s
                    mostly used to build ones that can run backwards.
                </P>
                <P>so i went into the binary expecting a grid.</P>

                <H2>what it does</H2>
                <P>there are 3 stages:</P>
                <UL>
                    <LI>
                        bytes 3 to 58 are split into 7 chunks of 8 bytes. each goes through a shift
                        register <C>{`(((2k ^ k) ^ 0x51) * 0xfa6e) ^ 0x7b8`}</C> times, where <C>k</C> is
                        the chunk number.
                    </LI>
                    <LI>
                        the 8 bytes left over (0 to 2 and 59 to 63) go through the same
                        register <C>0x561268</C> times.
                    </LI>
                    <LI>
                        all 512 bits become a 64×8 grid that wraps around, and a cellular automaton runs on
                        it for <C>0x15100</C> steps.
                    </LI>
                </UL>
                <P>all 3 can be undone, so i started from the output and went backwards.</P>

                <H2>undoing the grid</H2>
                <P>
                    the grid is cut into 2×2 blocks, and the cuts move by one cell diagonally on every other
                    step.
                </P>
                <Diagram
                    src="/writeups/optimizationfast/the-neighborhood.png"
                    alt="the cuts on even and odd steps"
                    width={3200}
                    height={2000}
                />
                <P>the rule for a block is:</P>
                <UL>
                    <LI>2 live cells: leave it alone.</LI>
                    <LI>anything else: flip all 4 cells.</LI>
                    <LI>if there were 3 live cells: also rotate it 180 degrees.</LI>
                </UL>
                <P>
                    this is a known rule called critters. backwards it&apos;s nearly the same. flipping a
                    block with 3 live cells leaves 1, so in reverse you rotate the blocks that have 1:
                </P>
                <Code>{`int n = *p + *q + *d + *e;
if (n == 2) continue;
*p ^= 1; *q ^= 1; *d ^= 1; *e ^= 1;
if (n == (inv ? 1 : 3)) { swap(p, e); swap(q, d); }`}</Code>
                <P>then run the steps in reverse order.</P>

                <H2>undoing the register</H2>
                <P>each step shifts the chunk right by 1 and puts a new bit on top:</P>
                <Code>{`v = v >> 1 | F(v) << 63;`}</Code>
                <P>
                    <C>F</C> is a mess of ands, ors and xors over about 20 of the bits, but the bit that
                    falls off the end only ever gets xored in. so you can work out everything else from the
                    bits you still have, and xor to get the lost one back:
                </P>
                <Code>{`u o = v << 1;                      // lost bit set to 0
v = o | ((v >> 63) ^ F(o));        // top bit ^ F = the lost bit`}</Code>

                <H2>running it</H2>
                <P>
                    the counts go into the millions, so this one is in c instead of python. it takes under a
                    second:
                </P>
                <Code>{`% clang -O3 -o solve solve.c && ./solve output.txt
idk{...}
re-encode OK`}</Code>
                <P>the full solver is <A href="/writeups/optimizationfast/solve.c">solve.c</A>.</P>
                <P>flag:</P>
                <Flag>{`idk{Th15_1s_T00_f4St_F0r_m3_8ut_h0W_Ab0ut_Y0u_cd1a8ee7fcae02f53}`}</Flag>
            </>
        ),
    },
];
