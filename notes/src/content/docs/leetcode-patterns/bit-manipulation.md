---
title: Bit Manipulation
description: XOR cancellation, masks, parity and binary state, with an interactive trace and Java.
sidebar:
  order: 20
---

Work directly on the binary representation of integers. It gives O(1) space tricks and compact state for small sets.

:::note[Correctness invariant]
XOR is associative and commutative, with `x ^ x = 0` and `x ^ 0 = x`. Values that appear in pairs cancel out.
:::

## When to recognise it

- Find the one element that appears an odd number of times.
- Count set bits, test or flip a single bit, or check parity.
- Represent a small set as a bitmask (subsets, bitmask DP).

## Worked example

`[4, 1, 2, 1, 2]`: `4 ^ 1 ^ 2 ^ 1 ^ 2`. The pairs of 1s and 2s cancel, leaving `4`.

## Interactive visualisation

Watch the bits. In XOR mode, pairs of equal values cancel and the unpaired one survives. In count-set-bits mode, x & (x - 1) clears the lowest 1 bit each time around the loop. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/bit-manipulation/walkthrough.html" title="bit manipulation walkthrough" loading="lazy" allowfullscreen style="height:800px"></iframe>

## Java implementation

```java
public static int singleNumber(int[] a) {
    int result = 0;
    for (int x : a) result ^= x;
    return result;
}

public static int countBits(int x) {
    int count = 0;
    while (x != 0) {
        x &= x - 1;   // clears the lowest set bit
        count++;
    }
    return count;
}
```

## Complexity

O(n) time and O(1) space for the XOR scan. `countBits` is O(number of set bits), at most 32 for a Java `int`.

## Edge cases and pitfalls

- Negative integers use two's complement.
- The XOR solution assumes exactly one singleton and every other value occurring twice.
- Shift distances in Java are masked to the type's width.

## LeetCode connections

- Single Number (136)
- Number of 1 Bits (191)
- Counting Bits (338)
- Missing Number (268)
- Subsets, via a bitmask (78)
