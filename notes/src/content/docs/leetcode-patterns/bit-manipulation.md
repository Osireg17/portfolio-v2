---
title: Bit Manipulation
description: XOR cancellation, masks, parity and binary state, with an interactive trace and Java and Python.
sidebar:
  order: 20
---

Work directly on the binary representation of integers. It gives O(1) space tricks and compact state for small sets.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Parity, paired XOR cancellation, flags, or compact small-set state |
| Avoid when | The pairing assumption is absent, or a mask cannot represent the required domain. |
| Template | Identify the bit identity and its input assumptions. |
| Cost | O(n) / O(1) for XOR scan |
| Pitfall | XOR-singleton requires exactly one unpaired value. |

## Learning

:::note[Correctness invariant]
XOR is associative and commutative, with `x ^ x = 0` and `x ^ 0 = x`. Values that appear in pairs cancel out.
:::

## When to recognise it

- Find the one element that appears an odd number of times.
- Count set bits, test or flip a single bit, or check parity.
- Represent a small set as a bitmask (subsets, bitmask DP).

### Why the algorithm follows

Use the algebraic identity first: `x ^ x = 0`. XOR all values when every paired value should cancel; the unmatched value remains.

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

### Python equivalent

```python
def single_number(values):
    result = 0
    for value in values:
        result ^= value
    return result

def count_bits(value):
    # Match Java int's 32-bit two's-complement representation.
    value &= 0xffffffff
    count = 0
    while value:
        value &= value - 1
        count += 1
    return count
```

## Complexity

O(n) time and O(1) space for the XOR scan. `countBits` is O(number of set bits), at most 32 for a Java `int`.

## Edge cases and pitfalls

- Negative integers use two's complement.
- The XOR solution assumes exactly one singleton and every other value occurring twice.
- Shift distances in Java are masked to the type's width.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Single Number (136)
- Number of 1 Bits (191)
- Missing Number (268)

### Intermediate

- Counting Bits (338)
- Subsets, via a bitmask (78)

### Advanced

- Maximum XOR of Two Numbers in an Array (421)
