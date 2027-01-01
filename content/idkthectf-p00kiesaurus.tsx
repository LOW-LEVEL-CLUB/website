import { Flag } from "@/components/Flag";
import { C, Code, H2, H3, Img, LI, OL, P, Table, UL } from "@/components/writeup";
import type { Writeup } from "./writeups";

const author = { name: "p00kiesaurus", url: "https://ctftime.org/user/270615" };

/** idktheCTF 2026, written by p00kiesaurus. The text is from the PDFs in public/writeups/<slug>/. */
export const p00kiesaurus: Writeup[] = [
  {
    slug: "pentimento",
    title: "Pentimento",
    category: "Crypto",
    author,
    pdf: "/writeups/pentimento/pentimento.pdf",
    excerpt: "A vault locked with a picture, and a retouched copy that no longer exists.",
    description:
      "Write-up for Pentimento, an idktheCTF 2026 challenge: finding a public-domain photo, spotting the retouched tiles from a JPEG preview and using Reed-Solomon erasures to open the vault.",
    body: (
      <>
        <H2>Recon</H2>
        <H3>Initial thoughts</H3>
        <P>3 files:</P>
        <UL>
          <LI>Readme.txt</LI>
          <LI>tilevault.py</LI>
          <LI>vault.lock</LI>
        </UL>
        <P>Contents of readme.txt:</P>
        <Code>{`PENTIMENTO

Recovered from a small gallery's archive server:

  tilevault.py   TileVault, the tool the curator used (Python 3 + Pillow)
  vault.lock     the curator's vault

TileVault locks a secret with a picture instead of a password. It cuts
the picture into tiles and hashes the exact pixels of each one, so a
resized or re-saved copy will not work. It does forgive a few changed
tiles. The vault also keeps a small preview, so you can see which picture
it wants:

    python3 tilevault.py info vault.lock --preview preview.jpg
    python3 tilevault.py unlock PICTURE vault.lock

The photo was not the curator's own. It is a public-domain picture that
anyone can download. But the curator touched it up before locking the
vault, and the retouched copy is gone.`}</Code>

        <H2>Understanding the tilevault.py</H2>
        <P>The code starts out with this comment:</P>
        <Code>{`"""TileVault: lock a secret with a picture.

The picture is cut into 255 tiles and every tile gives one byte. A
Reed-Solomon code lets the vault open even when up to 27 tiles are damaged:
a sticker, a scratch, a smudged corner.

    python3 tilevault.py lock   PICTURE SECRET_FILE VAULT [--label NAME] [--note TEXT]
    python3 tilevault.py unlock PICTURE VAULT
    python3 tilevault.py info   VAULT [--preview OUT.jpg]

Locking into a VAULT that already exists adds another slot to it.
Needs Pillow (pip install pillow).
"""`}</Code>
        <P>And the code does exactly what the comment says.</P>
        <P>*27 is only the limit when the damaged positions are unknown.</P>

        <H2>Theoretical construct for the code</H2>
        <P>
          Reed-Solomon code: Adds redundancy to a message such that it can be recovered even when some symbols are
          corrupted. The tilevault uses RS(255, 200) over GF(2^8), so each symbol is 1 byte.
        </P>
        <UL>
          <LI>200 is how many symbols of real data go in (the random msg).</LI>
          <LI>255 is how many symbols come out after encoding, one for each picture tile.</LI>
        </UL>
        <P>There is a redundancy of 55 tiles, which is what lets the vault cope with damaged tiles.</P>
        <P>
          200 message bytes are the coefficients of a polynomial f(x) of degree ATMOST 199. The codeword is f evaluated
          at 255 points, i.e. a^0, a^1... a^254
        </P>
        <P>200 correct values determine f, so 55 is a redundancy, as mentioned before.</P>
        <P>The decoder can handle 2 kinds of damages; Error and Erasure.</P>
        <P>
          What is error? A wrong symbol at unknown position, but since we have redundancy we can cover it up. However,
          it costs us 2 redundancy.
        </P>
        <P>What is erasure? A bad symbol at some known position, the redundancy cost is 1.</P>
        <P>AND from this we infer that decoding works AS LONG AS 2 x error + erasure ≤ 55.</P>
        <P>With only error, limit is just GIF(55/2) = 27.</P>
        <P>With only erasure, limit is 55, because each one costs just 1.</P>

        <H2>How the tilevault script uses this?</H2>
        <H3>Locking</H3>
        <P>Pretty straight forward.</P>
        <OL>
          <LI>Generates a random 200-byte &ldquo;msg&rdquo; and a 16 byte salt.</LI>
          <LI>
            Hashes each tile with this salt, the index and its dimensions and its raw pixels, keeping the first byte,
            hence we get the 255 byte fingerprint.
          </LI>
          <LI>It stores: &ldquo;helper = RS_encode(msg) XOR fingerprint.&rdquo;</LI>
          <LI>
            Derive the key as SHA256(prefix || salt || msg), encrypt the secret with a SHAKE-256 keystream, and store a
            16-byte HMAC tag.
          </LI>
        </OL>
        <P>Sounds pretty solid, but we know we can actually crack it.</P>

        <H2>What do we need to unlock it?</H2>
        <P>
          First we need the msg. It is 200 random bytes, we can&rsquo;t really bruteforce it, but we have the helper =
          codeword XOR fingerprint, so XORing the fingerprint again gives us the codeword back (with some wrong bytes),
          and Reed-Solomon decoding that gives us the msg.
        </P>
        <P>
          The fingerprint, however comes from the picture, so we need the picture whose pixels match in enough tiles,
          but we don&rsquo;t have the &ldquo;retouched copy&rdquo; so let&rsquo;s find the original one which is public.
        </P>
        <P>
          The only issue is the script treats every edited tile as an error, so it fails after 27. HOWEVER. Vault.lock
          stores a preview of the &ldquo;retouched pic&rdquo;. Let&rsquo;s find that image.
        </P>
        <P>
          How? YANDEX REVERSE search and a little bit of thought process. The preview shows an abandoned swing bridge:
          PW&amp;B Railroad Bridge No. 1, Grays Ferry, Philadelphia. The match on Wikimedia Commons is &quot;Phila
          PW&amp;B Railroad Bridge11.png&quot;, 2772 x 2064. Scaled to 800 wide, its height is about 596, same as the
          800 x 596 preview.
        </P>
        <P>
          Now like every sane human being, first attempt is to unlock it with the same script (although somewhere deep
          inside we know it won&rsquo;t really work).
        </P>
        <P>
          It opens only the &quot;spare&quot; slot, which says the main slot is still locked. At least it proves we have
          the exact original.
        </P>

        <H2>Now we&rsquo;d have to find the edited tiles, how?</H2>
        <P>
          THE PREVIEW! It is made from retouched picture, so we make the preview from the original in the same way{" "}
          <C>new_vault()</C> does (Lanczos resize to 800 x 596, JPEG quality 70), and compared the two tile by tile.
          Wherever they differ, the curator probably touched something. (Ofc with a cool script)
        </P>
        <P>This is the important part of it:</P>
        <Code>{`# the vault's preview (made from the RETOUCHED picture)
theirs = tv.preview_image(vault).convert("RGB")

# our own preview of the original, made the same way as new_vault()
buf = io.BytesIO()
img.resize(theirs.size, Image.LANCZOS).save(buf, "JPEG", quality=70)
mine = Image.open(buf).convert("RGB")

# per-pixel difference (R + G + B)
diff = np.abs(np.asarray(theirs, int) - np.asarray(mine, int)).sum(axis=2)`}</Code>
        <P>
          62 tiles came out different. Small problem: our limit is 55. But JPEG smears small changes into neighbouring
          tiles, so not all 62 are really edited. So instead of dropping all of them, I ranked them by their largest
          pixel difference, most suspicious first.
        </P>
        <P>Here&rsquo;s what I did to crack the main slot:</P>
        <OL>
          <LI>Drop the most suspicious tile (now it&apos;s an erasure).</LI>
          <LI>
            Run <C>bw_decode</C> on the remaining tiles. The function already accepts any subset, unlock just never uses
            it that way.
          </LI>
          <LI>Derive the key from the resulting msg and check the HMAC tag.</LI>
          <LI>Wrong? Drop one more tile and repeat.</LI>
        </OL>
        <P>The core of the solver becomes:</P>
        <Code>{`for s in range(0, 56):
    erased = set(order[:s])   # s most sus tiles
    keep = [i for i in range(255) if i not in erased]
    msg = tv.bw_decode([tv.XS[i] for i in keep],
                       [noisy[i] for i in keep])
    if msg is None:
        continue
    key = tv._key(salt, msg)
    if hmac.compare_digest(tv._tag(key, nonce, sealed), tag):
        break                 # main slot open`}</Code>
        <P>
          At 29 dropped tiles, the tag matched and main finally opened. Comparing with the corrected codeword, 42 tiles
          were actually damaged: the 29 we dropped, plus 13 errors the decoder fixed by itself.
        </P>
        <P>2 x 13 + 29 = 55</P>
        <P>Exactly the limit. Not a single symbol to spare.</P>
        <P>And we have the flag.</P>
        <Flag>{`idk{3r4sur3s_s33_und3r_th3_p41nt_01331f23}`}</Flag>
        <P>(There was fake flag for AI detection too lol, caught one in preview jpeg comment)</P>
      </>
    ),
  },
  {
    slug: "ternary-ring",
    title: "Ternary Ring",
    category: "Crypto",
    author,
    pdf: "/writeups/ternary-ring/ternary-ring.pdf",
    excerpt: "A Haskell binary with a ternary VM inside, run backwards to get the flag.",
    description:
      "Write-up for Ternary Ring, an idktheCTF 2026 challenge: pulling a ternary VM out of a Haskell binary, solving a ring of quadratics over GF(3^11) and running the VM backwards.",
    body: (
      <>
        <H2>Recon</H2>
        <P>
          Initial thoughts: Executable file, I opened file in Hexed.it, found that it is a Haskell, compiled using GHC
          9.6.6.
        </P>
        <P>
          Upon initial observation while running the program, giving any string to the program, returns a
          &ldquo;Nope.&rdquo; It was an ELF, opened using Ghidra to view the functions and disassembly.
        </P>
        <P>Studying the usercode, found <C>VM_</C>, <C>Ternary_</C>, <C>Program_</C>, and <C>Main_</C>.</P>
        <P>
          So ofcourse, Looking up the string &ldquo;Nope.&rdquo; (Since we know that if we run the program, that&rsquo;s
          all it gives), we find:
        </P>
        <Img src="/writeups/ternary-ring/strings.png" alt="The Yep! and Nope. strings in Ghidra" width={501} height={316} />
        <P>Following the calls from main we find this flow:</P>
        <Code>{`flag → flagToRegs → evalVM(lut, prog) → ringVerify(targets) → Yep!/Nope.`}</Code>
        <P>
          The code that loads &ldquo;Yep!&rdquo; runs right after <C>VM_ringVerify</C> returns, and <C>ringVerify</C> is
          given targets and the result of <C>evalVM</C>.
        </P>
        <P>
          Further, I ignored <C>zdfShow*</C>, <C>zdfRead*</C>, <C>zdtr*</C> and <C>zdtc*</C>, which is generated by GHC,
          and the <C>base_*</C> and <C>stg_*</C> library and runtime code, because they weren&rsquo;t really relevant to
          the challenge.
        </P>
        <P>So from our analysis we get:</P>
        <Table
          head={["Module", "Useful symbols", "Role", "Evidence"]}
          rows={[
            ["Main", "main1", "Prints Yep! or Nope.", "Loads both strings"],
            ["VM", "flagToRegs", "Parses the flag", "Compares the length with 0x21 (33)"],
            ["VM", "evalVM, evalOp", "Interpreter", "evalVM loops over a list; evalOp switches on 5 instruction types"],
            ["VM", "ringVerify", "Final check", "Its True/False result picks the message"],
            ["Ternary", "fAdd, fMul, rotl, lut3, tritAt", "Trit and field arithmetic", "Divides by 3; rotl also uses 11"],
            ["Program", "prog, lut, targets", "Embedded data", "Sits in .data, passed to evalVM and ringVerify"],
          ]}
        />
        <P>
          To dig further, we know that GHC stores constant lists as static closures in .data. To recover data, we will
          follow the pointers from these 3 symbols:
        </P>
        <UL>
          <LI><C>Program_prog_closure</C>: 240 VM instructions</LI>
        </UL>
        <Img src="/writeups/ternary-ring/prog-closure.png" alt="Program_prog_closure in Ghidra" width={798} height={87} />
        <P>(It is a linked list)</P>
        <Img src="/writeups/ternary-ring/linked-list.png" alt="The list constructor it points to" width={892} height={413} />
        <P>The first item is a <C>VM_Add_con_info</C> with 0, 0, 1, so the first instruction is Add 0 0 1.</P>
        <UL>
          <LI><C>Program_lut_closure</C>: 27 trits</LI>
          <LI><C>Program_targets_closure</C>: 12 tuples of 6 integers</LI>
        </UL>

        <H2>Scripts used for extraction</H2>
        <P>following a little, once we realise the pattern, the following script can be used (python):</P>
        <Code>{`import struct, subprocess

d = open('ternary-ring','rb').read()
off = lambda v: v-0x620680+0x21f680 if v>=0x620680 else v-0x400000
Q = lambda a: struct.unpack_from('<Q', d, off(a))[0]

names = {}
for l in subprocess.check_output(['nm','ternary-ring'], text=True).splitlines():
    p = l.split()

    if len(p)==3: names[int(p[0], 16)] = p[2]

def integer(p): return Q((p & ~7)+8)
def items(p):
    out = []
    while 'ZC_con' in names.get(Q(p & ~7), ''):
        out.append(Q((p & ~7) + 8))
        p = Q((p & ~7)+16)
    return out

print([integer(x) for x in items(0x6262c0)])      # lut`}</Code>
        <P>gives:</P>
        <Code>{`❯ python ter-solve.py
[2, 1, 0, 1, 1, 2, 1, 2, 0, 2, 0, 1, 1, 0, 0, 1, 0, 2, 1, 1, 0, 2, 0, 1, 0, 2, 0]`}</Code>
        <P>Editing the script to complete the pattern, we get (python):</P>
        <Code>{`import struct, subprocess

d = open('ternary-ring','rb').read()
off = lambda v: v-0x620680+0x21f680 if v>=0x620680 else v-0x400000
Q = lambda a: struct.unpack_from('<Q', d, off(a))[0]

names = {}
for l in subprocess.check_output(['nm','ternary-ring'], text=True).splitlines():
    p = l.split()

    if len(p)==3: names[int(p[0], 16)] = p[2]

def integer(p): return Q((p & ~7)+8)
def items(p):
    out = []
    while 'ZC_con' in names.get(Q(p & ~7), ''):
        out.append(Q((p & ~7) + 8))
        p = Q((p & ~7)+16)
    return out

print([integer(x) for x in items(0x6262c0)])     # lut

def fields(p, n): return [integer(Q((p & ~7) + 8 + 8*i)) for i in range(n)]

targets = [fields(x, 6) for x in items(0x625f60)]
print(len(targets), targets[0])

prog = []
for x in items(0x625660):
    op = names[Q(x & ~7)].split('_')[1]
    prog.append((op, *fields(x, 4 if op == 'Lut' else 3)))
print(len(prog), prog[0], prog[12], prog[24], prog[36])`}</Code>
        <Code>{`❯ python ter-solve.py
[2, 1, 0, 1, 1, 2, 1, 2, 0, 2, 0, 1, 1, 0, 0, 1, 0, 2, 1, 1, 0, 2, 0, 1, 0, 2, 0]
12 [23510, 100833, 147058, 71245, 148791, 128500]
240 ('Add', 0, 0, 1) ('Rot', 0, 0, 7) ('Lut', 0, 0, 2, 5) ('Mul', 0, 0, 3)`}</Code>

        <H3>Analyzing this result</H3>
        <P>
          Line 1: lut: the machine takes 3 trits a, b, and c and works out a + 3b + 9c, and uses that position on the
          list, for example, let a=1, b=0, c=0, we get 1, and 27 entries imply 3^3=27 combinations.
        </P>
        <P>
          Line 2: targets: 12 number of groups; 1 per stone (I would be using registers and stones interchangeably in
          this writeup), and the list shows 1<sup>st</sup> group, the six constants A to F in stone 0&apos;s equation. A
          stone has 11 trits, so every value is below 3¹¹ = 177,147.
        </P>
        <P>
          Line 3: prog: 240 is the number of instructions, and the rest are four samples. I chose positions 0, 12, 24
          and 36 to show one of each kind:
        </P>
        <Table
          head={["Instruction", "Meaning"]}
          rows={[
            ["Add 0 0 1", "stone 0 = stone 0 + stone 1"],
            ["Rot 0 0 7", "stone 0 = stone 0 with its trits rotated by 7"],
            ["Lut 0 0 2 5", "change stone 0 using the table, with trits from stones 0, 2 and 5"],
            ["Mul 0 0 3", "stone 0 = stone 0 × stone 3"],
          ]}
        />
        <P>Next step is, to find the pattern in the prog. We add this to the script (python):</P>
        <Code>{`from itertools import groupby

for op, block in groupby(prog, key=lambda ins: ins[0]):
    block = list(block)
    print(op, len(block), block[0][1:], block[1][1:], '...', block[-1][1:])`}</Code>
        <P>And we get:</P>
        <Code>{`Add 12 (0, 0, 1) (1, 1, 2) ... (11, 11, 0)
Rot 12 (0, 0, 7) (1, 1, 7) ... (11, 11, 7)
Lut 12 (0, 0, 2, 5) (1, 1, 3, 6) ... (11, 11, 1, 4)
Mul 12 (0, 0, 3) (1, 1, 4) ... (11, 11, 2)
Rot 12 (0, 0, 2) (1, 1, 2) ... (11, 11, 2)
Add 12 (0, 0, 1) (1, 1, 2) ... (11, 11, 0)
Rot 12 (0, 0, 7) (1, 1, 7) ... (11, 11, 7)
Lut 12 (0, 0, 2, 5) (1, 1, 3, 6) ... (11, 11, 1, 4)
Mul 12 (0, 0, 3) (1, 1, 4) ... (11, 11, 2)
Rot 12 (0, 0, 8) (1, 1, 8) ... (11, 11, 8)
Add 12 (0, 0, 1) (1, 1, 2) ... (11, 11, 0)
Rot 12 (0, 0, 1) (1, 1, 1) ... (11, 11, 1)
Lut 12 (0, 0, 2, 5) (1, 1, 3, 6) ... (11, 11, 1, 4)
Mul 12 (0, 0, 3) (1, 1, 4) ... (11, 11, 2)
Rot 12 (0, 0, 10) (1, 1, 10) ... (11, 11, 10)
Add 12 (0, 0, 1) (1, 1, 2) ... (11, 11, 0)
Rot 12 (0, 0, 9) (1, 1, 9) ... (11, 11, 9)
Lut 12 (0, 0, 2, 5) (1, 1, 3, 6) ... (11, 11, 1, 4)
Mul 12 (0, 0, 3) (1, 1, 4) ... (11, 11, 2)
Rot 12 (0, 0, 2) (1, 1, 2) ... (11, 11, 2)`}</Code>
        <P>
          Pretty natural to infer that after grouping the instructions, we get 20 blocks of 12, or 4 rounds of Add, Rot,
          Lut, Mul and Rot. Each layer updates all 12 stones in order. The stone offsets are the same in every round,
          and only the rotation amounts change.
        </P>
        <P>Some amount of analysis leads us to this theoretical construct.</P>

        <H2>Theoretical construct</H2>
        <P>
          Addition is trit by trit, mod 3. The reduction code in <C>fMul</C> replaces x¹¹ with 2x² + 1, so registers are
          elements of GF(3)[x] / (x¹¹ + x² + 2).
        </P>
        <Table
          head={["Instruction", "Exact effect"]}
          rows={[
            ["Add", "Adds trit by trit, mod 3, no carry"],
            ["Rot", "Trit j comes from position (j + s) mod 11"],
            ["Lut", "Adds lut[a + 3b + 9c] to trit 5 only; a, b, c are trit 0 of the three stones"],
            ["Mul", "Multiplies in GF(3¹¹), where x¹¹ = 2x² + 1"],
          ]}
        />

        <H2>The ring</H2>
        <P>
          <C>ringVerify</C> takes each register x and its predecessor y (x₀ follows x₁₁), and requires the following,
          with separate constants A to F for each position:
        </P>
        <Code>{`x² + Axy + By² + Cx + Dy + E = F`}</Code>
        <H3>What I needed to solve it?</H3>
        <P>
          Once y is known, each equation is a quadratic in x alone. We write it as x² + bx + c = 0, with b = Ay + C and
          c = By² + Dy + E − F. In characteristic 3, 4 = 1 and dividing by 2 is the same as multiplying by −1, so the
          quadratic formula becomes:
        </P>
        <Code>{`x = b ± √(b² - c)`}</Code>
        <P>
          Square roots are cheap with discrete-log tables: an element is a square if its log is even, and halving the
          log gives the root.
        </P>
        <P>
          The search tries all 3¹¹ = 177,147 values of x₀, follows the roots through x₁ to x₁₁, and keeps chains whose
          last equation returns to x₀. Each step has at most two roots and about one on average, so the search stays
          small. <strong>Two chains close.</strong>
        </P>

        <H2>What does this have to do with the flags?</H2>
        <P>
          The flag must be exactly 33 characters from <C>{`a-z A-Z 0-9 _{}`}</C>, in that order. Each character&apos;s
          index becomes 4 trits, lowest first. 33 × 4 = 132 trits, split into 12 stones of 11.
        </P>
        <P>
          Finally, for each register (stone) x and the one before it, y: x² + Axy + By² + Cx + Dy + E = F. Stone 0 uses
          stone 11 as its y, which closes the ring.
        </P>
        <P>
          Next step would be to run the VM backwards, which means we would undo the 240 instructions in reverse order
          (add becomes subtract etc.). Lut can be undone because it reads trit 0 but changes only trit 5, so the same
          lookup gives the same value. And then decode it.
        </P>
        <P>So I wrote a script (python):</P>
        <Code>{`import string
import struct
import subprocess

BINARY = 'ternary-ring'
fileData = open(BINARY, 'rb').read()


def fileOff(addr):
    if addr >= 0x620680:
        return addr - 0x620680 + 0x21f680
    return addr - 0x400000

def readPtr(addr):
    return struct.unpack_from('<Q', fileData, fileOff(addr))[0]


symNames = {}
for line in subprocess.check_output(['nm', BINARY], text=True).splitlines():
    parts = line.split()
    if len(parts) == 3:
        symNames[int(parts[0], 16)] = parts[2]

def rmTag(ptr):
    return ptr & ~7


def readInt(ptr):
    return readPtr(rmTag(ptr) + 8)


def readList(ptr):
    out = []
    while 'ZC_con' in symNames.get(readPtr(rmTag(ptr)), ''):
        out.append(readPtr(rmTag(ptr) + 8))
        ptr = readPtr(rmTag(ptr) + 16)
    return out


def readFields(ptr, count):
    return [readInt(readPtr(rmTag(ptr) + 8 + 8*idx))
            for idx in range(count)]


targets = [readFields(item, 6) for item in readList(0x625f60)]
print(len(targets), targets[0])


prog = []
for item in readList(0x625660):
    op = symNames[readPtr(rmTag(item))].split('_')[1]   # VM_Add_con_info => Add
    prog.append((op, *readFields(item, 4 if op == 'Lut' else 3)))
print(len(prog), prog[0], prog[12], prog[24], prog[36])

# The machine in Python
lutTable = [readInt(item) for item in readList(0x6262c0)]


def toTrits(number):
    return [number // 3**pos % 3 for pos in range(11)]


def fromTrits(trits):
    return sum(trit * 3**pos for pos, trit in enumerate(trits))


def add(first, second):
    return fromTrits([(tritA + tritB) % 3
                        for tritA, tritB in zip(toTrits(first), toTrits(second))])


def rot(stone, amt):
    trits = toTrits(stone)
    return fromTrits([trits[(pos + amt) % 11] for pos in range(11)])


def lutVal(first, second, third):
    # 243 = 3^5, so the answer lands on trit 5
    return 243 * lutTable[first % 3 + 3*(second % 3) + 9*(third % 3)]


def mul(first, second):
    product = [0] * 21
    for posA, tritA in enumerate(toTrits(first)):
        for posB, tritB in enumerate(toTrits(second)):
            product[posA + posB] += tritA * tritB
    for deg in range(20, 10, -1):            # x^11 = 2x^2 + 1
        product[deg - 9] += 2 * product[deg]
        product[deg - 11] += product[deg]
    return fromTrits([coef % 3 for coef in product[:11]])


def runProg(stones):
    stones = stones[:]
    for op, dest, src, *others in prog:
        if op == 'Add':
            stones[dest] = add(stones[src], stones[others[0]])
        elif op == 'Rot':
            stones[dest] = rot(stones[src], others[0])
        elif op == 'Lut':
            stones[dest] = add(stones[src], lutVal(
                stones[src], stones[others[0]], stones[others[1]]))
        elif op == 'Mul':
            stones[dest] = mul(stones[src], stones[others[0]])
    return stones


CHARSET = string.ascii_lowercase + string.ascii_uppercase + string.digits + "_{}"


def flagToStones(flag):
    trits = []
    for char in flag:
        charIdx = CHARSET.index(char)
        trits += [charIdx // 3**pos % 3 for pos in range(4)]
    return [fromTrits(trits[start:start + 11]) for start in range(0, 132, 11)]


def checkFlag(flag):
    stones = runProg(flagToStones(flag))
    for idx, (A, B, C, D, E, F) in enumerate(targets):
        cur, prev = stones[idx], stones[idx - 1]
        total = mul(cur, cur)
        for term in (mul(A, mul(cur, prev)),
                     mul(B, mul(prev, prev)),
                     mul(C, cur),
                     mul(D, prev),
                     E):
            total = add(total, term)
        if total != F:
            return False
    return True


# Fast tables bcz add/mul too slow
FIELD = 3**11
HALF = 3**6
addTable = [[add(first, second) for second in range(HALF)] for first in range(HALF)]


def fastAdd(first, second):
    low = addTable[first % HALF][second % HALF]
    high = addTable[first // HALF][second // HALF]
    return low + HALF * high


neg = [fromTrits([-trit % 3 for trit in toTrits(number)]) for number in range(FIELD)]


def power(base, exp):
    result = 1
    while exp:
        if exp & 1:
            result = mul(result, base)
        base = mul(base, base)
        exp >>= 1
    return result


def isGen(cand):
    # FIELD- 1 = 2*23*3851
    return all(power(cand, (FIELD - 1) // prime) != 1 for prime in (2, 23, 3851))


gen = next(cand for cand in range(3, 99) if isGen(cand))
expTable = [1] * (FIELD - 1)
logTable = [0] * FIELD
for exp in range(1, FIELD - 1):
    expTable[exp] = mul(expTable[exp - 1], gen)
    logTable[expTable[exp]] = exp


def fastMul(first, second):
    if first == 0 or second == 0:
        return 0
    return expTable[(logTable[first] + logTable[second]) % (FIELD - 1)]


def inv(number):
    return expTable[-logTable[number] % (FIELD - 1)]


# Step 1: closing the ring
def findRoots(consts, prev):        # every stone that satisfies the eqn
    A, B, C, D, E, F = consts
    linear = fastAdd(fastMul(A, prev), C)
    const = fastAdd(
        fastAdd(fastMul(B, fastMul(prev, prev)), fastMul(D, prev)),
        fastAdd(E, neg[F]))
    disc = fastAdd(fastMul(linear, linear), neg[const])
    if disc == 0:
        return [linear]
    if logTable[disc] % 2:         # odd log => not a square
        return []
    root = expTable[logTable[disc] // 2]
    return [fastAdd(linear, root), fastAdd(linear, neg[root])]


chains = []
for firstStone in range(FIELD):
    paths = [[firstStone]]
    for idx in range(1, 12):
        paths = [path + [nextStone]
                 for path in paths
                 for nextStone in findRoots(targets[idx], path[-1])]
    chains += [path for path in paths if firstStone in findRoots(targets[0], path[-1])]
print('chains:', len(chains))


# Step 2: running the VM backwards
def runBack(stones):
    stones = stones[:]
    for op, dest, src, *others in reversed(prog):
        # dest and src are always the same stone here
        if op == 'Add':
            stones[src] = fastAdd(stones[src], neg[stones[others[0]]])
        elif op == 'Rot':
            stones[src] = rot(stones[src], -others[0])
        elif op == 'Lut':
            stones[src] = fastAdd(stones[src], neg[lutVal(
                stones[src], stones[others[0]], stones[others[1]])])
        elif op == 'Mul':
            if stones[others[0]] == 0:
                return None
            stones[src] = fastMul(stones[src], inv(stones[others[0]]))
    return stones


# Step 3: decoding
for chain in chains:
    origStones = runBack(chain)
    if origStones is None:
        continue
    allTrits = [trit for stone in origStones for trit in toTrits(stone)]
    charIdxs = [fromTrits(allTrits[start:start + 4]) for start in range(0, 132, 4)]
    if max(charIdxs) < 65:
        flag = ''.join(CHARSET[charIdx] for charIdx in charIdxs)
        print(flag, checkFlag(flag))
    else:
        print('invalid characters')`}</Code>
        <P>gives:</P>
        <Code>{`❯ python ter-solve.py
12 [23510, 100833, 147058, 71245, 148791, 128500]
240 ('Add', 0, 0, 1) ('Rot', 0, 0, 7) ('Lut', 0, 0, 2, 5) ('Mul', 0, 0, 3)
chains: 2
idk{...} True
invalid characters`}</Code>
        <P>Hence we have the flag.</P>
        <P>
          *Invalid characters? Four trits can hold 81 values, but only 65 are characters. One chain gives an index above
          64, so it can&apos;t be a real input. The other is the flag.
        </P>
        <P>The program agrees with us too!</P>
        <Code>{`❯ ./ternary-ring idk{...}
Yep!`}</Code>
        <Flag>{`idk{y0u_f0rg3d_7h3_73rn4ry_r1ng5}`}</Flag>
      </>
    ),
  },
];
