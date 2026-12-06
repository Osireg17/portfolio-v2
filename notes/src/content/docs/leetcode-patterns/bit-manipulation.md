---
title: Bit Manipulation
description: "XOR cancellation, clearing and isolating bits, counting set bits, bitmask subsets and reversing bits, with an interactive trace, Java and Python."
sidebar:
  order: 27
---

Work directly on the binary representation of integers. It gives `O(1)` space tricks and compact state for small sets. A handful of identities cover most interview problems: XOR cancels pairs, `x & (x - 1)` clears the lowest set bit, and an integer can stand for a subset of up to about 20 items.

:::note[Correctness invariant]
XOR is associative and commutative, with `x ^ x = 0` and `x ^ 0 = x`. Values that appear in pairs cancel out, so XOR-ing a whole array leaves exactly the values that appear an odd number of times. Every other trick is one identity applied repeatedly: subtracting 1 flips the lowest set bit and every zero below it, so `x & (x - 1)` removes exactly the lowest set bit.
:::

## When to recognise it

- "Every element appears twice except one" (XOR), or three times except one (per-bit counting).
- Counting or testing set bits, parity, powers of two, Hamming distance.
- A small set (up to about 20 elements) represented as a mask, with subsets enumerated or used as DP state.
- The problem forbids extra memory and the values are integers.
- Swapping, toggling, or packing flags into one integer.
- Maximum XOR or other bitwise optimisation (often with a [trie](/notes/leetcode-patterns/trie-and-prefix-search/)).

## When to use something else

- **A hash set or map is acceptable.** It is clearer, and bit tricks save memory, not time.
- **The values are not integers,** or exceed the word size. Use a set or a big-integer type.
- **More than about 20 to 25 items in a mask.** `2^n` states are too many, so rethink the model.
- **Readability matters more than saving a few operations.** Use the library helpers (`Integer.bitCount`, `bin(x).count("1")`) in production code.

## How to derive it

1. **Write the numbers in binary** for a small example and see what the operation does bit by bit.
2. **Pick the identity:**
   - Set bit `i`: `x | (1 << i)`. Clear it: `x & ~(1 << i)`. Toggle it: `x ^ (1 << i)`. Test it: `(x >> i) & 1`.
   - Lowest set bit isolated: `x & -x`. Lowest set bit cleared: `x & (x - 1)`.
   - Power of two: `x > 0 && (x & (x - 1)) == 0`.
3. **For counting, work per bit.** If every other value appears three times, then summing each bit position modulo 3 isolates the single value.
4. **For subsets, loop `mask` from `0` to `2^n - 1`.** Bit `i` of `mask` says whether item `i` is chosen.
5. **Watch the width.** Decide 32-bit or 64-bit, signed or unsigned, and use `>>>` in Java where a logical shift is needed.

## Worked example

`[4, 1, 2, 1, 2]`: `4 ^ 1 ^ 2 ^ 1 ^ 2`. The pairs of 1s and 2s cancel, leaving `4`.

## Interactive visualisation

Watch the bits. In XOR mode, pairs of equal values cancel and the unpaired one survives. In count-set-bits mode, x & (x - 1) clears the lowest 1 bit each time around the loop. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/bit-manipulation/walkthrough.html" title="bit manipulation walkthrough" loading="lazy" allowfullscreen style="height:800px"></iframe>

The code below assumes `import java.util.*;` in Java. Python integers are arbitrary precision, so the 32-bit versions state their width.

## XOR cancellation: Single Number

```java
static int singleNumber(int[] a) {
    int r = 0;
    for (int x : a) r ^= x;                               // pairs cancel, the single value remains
    return r;
}
```

```python
def single_number(a):
    r = 0
    for x in a:
        r ^= x                                            # pairs cancel, the single value remains
    return r
```

`O(n)` time and `O(1)` space. Missing Number uses the same cancellation between the indices `0..n` and the values:

```java
static int missingNumber(int[] a) {
    int r = a.length;                                     // start with n, the one index with no slot
    for (int i = 0; i < a.length; i++) r ^= i ^ a[i];
    return r;
}
```

```python
def missing_number(a):
    r = len(a)                                            # start with n, the one index with no slot
    for i, x in enumerate(a):
        r ^= i ^ x
    return r
```

## Two singles: split by a differing bit

XOR everything to get `p ^ q` for the two unique values. Any set bit of that result is a bit where `p` and `q` differ. Use the lowest one to split the numbers into two groups, each holding one unique value plus pairs, and XOR each group.

```java
static int[] singleNumberIII(int[] a) {
    int xr = 0;
    for (int x : a) xr ^= x;                              // p ^ q
    int low = xr & -xr;                                   // a bit where p and q differ
    int p = 0, q = 0;
    for (int x : a) { if ((x & low) != 0) p ^= x; else q ^= x; }
    return new int[]{p, q};
}
```

```python
def single_number_iii(a):
    xr = 0
    for x in a:
        xr ^= x                                           # p ^ q
    low = xr & -xr                                        # a bit where p and q differ
    p = q = 0
    for x in a:
        if x & low:
            p ^= x
        else:
            q ^= x
    return [p, q]
```

## Counting set bits and powers of two

`x & (x - 1)` clears the lowest set bit, so a loop runs once per set bit, not once per bit position.

```java
static int countBits(int x) {
    int c = 0;
    while (x != 0) { x &= x - 1; c++; }                   // remove the lowest set bit each time
    return c;
}

static boolean isPowerOfTwo(int n) { return n > 0 && (n & (n - 1)) == 0; }

static int[] countBitsDp(int n) {                         // bits for every number up to n
    int[] d = new int[n + 1];
    for (int i = 1; i <= n; i++) d[i] = d[i >> 1] + (i & 1);   // the answer for i/2 plus the last bit
    return d;
}
```

```python
def count_bits(x):                                        # x must be non-negative
    c = 0
    while x:
        x &= x - 1                                        # remove the lowest set bit each time
        c += 1
    return c


def is_power_of_two(n):
    return n > 0 and n & (n - 1) == 0


def count_bits_dp(n):                                     # bits for every number up to n
    d = [0] * (n + 1)
    for i in range(1, n + 1):
        d[i] = d[i >> 1] + (i & 1)                        # the answer for i/2 plus the last bit
    return d
```

The Hamming distance of two numbers is `count_bits(a ^ b)`. In Java, a negative `int` works with `x &= x - 1` because it has a fixed 32 bits. In Python, a negative number would loop forever, so mask it first.

## Every other value appears three times

Count how many numbers have each bit set. Bits of the single value are the ones whose count is not a multiple of 3. The two-variable form below does this for all 32 positions at once: `ones` holds bits seen once (mod 3), and `twos` holds bits seen twice.

```java
static int singleNumberII(int[] a) {
    int ones = 0, twos = 0;
    for (int x : a) {
        ones = (ones ^ x) & ~twos;                        // bits seen 1 (mod 3) times
        twos = (twos ^ x) & ~ones;                        // bits seen 2 (mod 3) times
    }
    return ones;
}
```

```python
def single_number_ii(a):                                  # non-negative values
    ones = twos = 0
    for x in a:
        ones = (ones ^ x) & ~twos                         # bits seen 1 (mod 3) times
        twos = (twos ^ x) & ~ones                         # bits seen 2 (mod 3) times
    return ones
```

If the derivation is unfamiliar, the safe alternative is a loop over 32 bit positions that sums bit `i` of every number and sets bit `i` of the answer when the sum is not divisible by 3. It is `O(32 · n)` and easier to get right. This Python version assumes non-negative inputs.

## Bitmask subsets

An integer from `0` to `2^n - 1` encodes a subset: bit `i` set means item `i` is chosen. This enumerates all subsets without recursion, and is the basis of bitmask DP such as the travelling salesman problem for small `n`.

```java
static List<List<Integer>> subsets(int[] a) {
    List<List<Integer>> out = new ArrayList<>();
    for (int mask = 0; mask < (1 << a.length); mask++) {
        List<Integer> s = new ArrayList<>();
        for (int i = 0; i < a.length; i++)
            if ((mask >> i & 1) == 1) s.add(a[i]);        // bit i says whether item i is in
        out.add(s);
    }
    return out;
}
```

```python
def subsets(a):
    n = len(a)
    out = []
    for mask in range(1 << n):
        out.append([a[i] for i in range(n) if mask >> i & 1])   # bit i says whether item i is in
    return out
```

`Θ(n · 2ⁿ)` time. For a bitmask **DP**, the mask is part of the state, such as `dp[mask][last]`. See [dynamic programming](/notes/leetcode-patterns/dynamic-programming-patterns/) and compare with [backtracking](/notes/leetcode-patterns/backtracking/), which enumerates subsets recursively.

## Reverse the bits of a 32-bit integer

```java
static int reverseBits(int x) {
    int r = 0;
    for (int i = 0; i < 32; i++) { r = (r << 1) | (x & 1); x >>>= 1; }   // >>> so the sign bit does not smear
    return r;
}
```

```python
def reverse_bits(x):                                      # x is a 32-bit unsigned value
    r = 0
    for _ in range(32):
        r = (r << 1) | (x & 1)
        x >>= 1
    return r
```

## Operator cheat sheet

| Goal | Expression |
|------|------------|
| Test bit `i` | `(x >> i) & 1` |
| Set bit `i` | `x \| (1 << i)` |
| Clear bit `i` | `x & ~(1 << i)` |
| Toggle bit `i` | `x ^ (1 << i)` |
| Isolate lowest set bit | `x & -x` |
| Clear lowest set bit | `x & (x - 1)` |
| Mask of the low `k` bits | `(1 << k) - 1` |
| Is a power of two | `x > 0 && (x & (x - 1)) == 0` |
| Swap two values | `a ^= b; b ^= a; a ^= b` (illegal if they are the same variable) |
| Multiply or divide by 2 | `x << 1`, `x >> 1` (non-negative values) |

## Complexity

Each trick runs in `O(1)` per number, so the array problems are `O(n)` time and `O(1)` space. Counting set bits with `x & (x - 1)` is `O(k)` for `k` set bits. Subset enumeration is `O(n · 2ⁿ)`.

## Edge cases and pitfalls

- **Signed versus unsigned shifts.** In Java `>>` keeps the sign and `>>>` fills with zeros. Python has no `>>>`, and negative numbers act as infinitely long.
- **Operator precedence.** `==` binds tighter than `&` in Java and Python, so write `(x & 1) == 0`, not `x & 1 == 0`.
- **Overflow of `1 << i`.** In Java, `1 << 31` is negative and `1 << 32` wraps to `1`. Use `1L << i` for 64-bit masks.
- **`x & -x` on `Integer.MIN_VALUE`** returns itself. Think about whether your input can reach it.
- **Zero.** `x & (x - 1)` on `0` gives `0` (or `-1 & 0`), and powers of two exclude zero.
- **Negative numbers in Python.** A `while x:` loop that clears bits never terminates on a negative value, so mask to 32 bits first (`x & 0xFFFFFFFF`).
- **Assuming the array shape.** The XOR trick needs every other value to appear exactly twice, and per-bit counting needs exactly three.
- **Bitmask size.** Beyond about 20 to 25 items, `2^n` states are too many.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 136 | [Single Number](https://leetcode.com/problems/single-number/) | Easy | XOR cancellation. |
| Fundamentals | 191 | [Number of 1 Bits](https://leetcode.com/problems/number-of-1-bits/) | Easy | `x & (x - 1)`. |
| Fundamentals | 231 | [Power of Two](https://leetcode.com/problems/power-of-two/) | Easy | A single set bit. |
| Fundamentals | 268 | [Missing Number](https://leetcode.com/problems/missing-number/) | Easy | XOR with indices. |
| Fundamentals | 461 | [Hamming Distance](https://leetcode.com/problems/hamming-distance/) | Easy | XOR then count. |
| Intermediate | 338 | [Counting Bits](https://leetcode.com/problems/counting-bits/) | Easy | A DP on `i >> 1`. |
| Intermediate | 190 | [Reverse Bits](https://leetcode.com/problems/reverse-bits/) | Easy | Shifting and masking 32 bits. |
| Intermediate | 260 | [Single Number III](https://leetcode.com/problems/single-number-iii/) | Medium | Split by a differing bit. |
| Intermediate | 78 | [Subsets](https://leetcode.com/problems/subsets/) | Medium | Bitmask enumeration. |
| Intermediate | 371 | [Sum of Two Integers](https://leetcode.com/problems/sum-of-two-integers/) | Medium | Addition with XOR and carry. |
| Advanced | 137 | [Single Number II](https://leetcode.com/problems/single-number-ii/) | Medium | Per-bit counting modulo 3. |
| Advanced | 421 | [Maximum XOR of Two Numbers in an Array](https://leetcode.com/problems/maximum-xor-of-two-numbers-in-an-array/) | Medium | A [binary trie](/notes/leetcode-patterns/trie-and-prefix-search/). |
| Advanced | 1239 | [Maximum Length of a Concatenated String with Unique Characters](https://leetcode.com/problems/maximum-length-of-a-concatenated-string-with-unique-characters/) | Medium | Letter masks and disjointness tests. |
| Advanced | 698 | [Partition to K Equal Sum Subsets](https://leetcode.com/problems/partition-to-k-equal-sum-subsets/) | Medium | Bitmask DP over used items. |

## Key takeaways

- XOR cancels pairs, so XOR-ing everything leaves the values that appear an odd number of times.
- `x & (x - 1)` clears the lowest set bit, and `x & -x` isolates it.
- An integer from `0` to `2^n - 1` is a subset of `n` items, which suits enumeration and small bitmask DP.
- Mind shift types, precedence, overflow of `1 << i`, and negative numbers in Python.
