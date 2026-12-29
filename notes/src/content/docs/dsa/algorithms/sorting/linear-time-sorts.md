---
title: Linear-Time Sorts
description: "Why comparison sorts need n log n, and how counting, radix and bucket sort do better by looking at the keys themselves, with Java, Python and a step-through walkthrough."
sidebar:
  order: 4
---

Sorts that only **compare** elements cannot beat `n log n` in the worst case. **Counting**, **radix** and **bucket** sort get around that limit by using the key itself to decide where an element goes. Each one needs to know something about the keys: a small range, a fixed number of digits, or an even spread.

## At a glance

| Sort | Needs | Time | Extra space | Stable |
|------|-------|------|-------------|--------|
| Counting | Integer keys in a range of size `k` | `O(n + k)` | `O(n + k)` | Yes |
| Radix (LSD) | Keys of `d` digits in base `b` | `O(d(n + b))` | `O(n + b)` | Yes |
| Bucket | Keys spread evenly over a known range | `O(n)` expected | `O(n)` | Yes, with a stable sort per bucket |

## The comparison lower bound

Picture a comparison sort as a tree of yes-or-no questions. Each leaf is one final ordering. For `n` distinct elements there are `n!` possible orderings, so the tree needs at least `n!` leaves. A binary tree with that many leaves has height at least `lg(n!)`, which is `Θ(n log n)`. So some input forces that many comparisons.

The bound says nothing about sorts that read the key and jump straight to a position.

## Counting sort

1. Count how many times each key occurs.
2. Turn the counts into starting positions by taking running totals.
3. Walk the input **from left to right** and put each element at its key's next position.

Step 3 keeps equal keys in their original order, which radix sort depends on. It pays off when `k` is not much larger than `n`.

## Radix sort

**LSD** (least significant digit first) radix sort runs a stable counting sort once per digit, from the lowest digit to the highest. After pass `p`, the elements are in order by their lowest `p` digits.

The code below uses bytes as digits, so a 32-bit integer takes four passes with `b = 256`. The walkthrough uses decimal digits so the passes are easier to follow.

## Bucket sort

Split the range into `n` equal **buckets**, drop each element into its bucket, sort each bucket, and join them. If the keys are independent and uniformly spread, each bucket holds only a few elements and the expected total is `O(n)`. If they all land in one bucket, the cost is that of sorting the bucket: `O(n log n)` with the library sorts used here, or `O(n²)` with insertion sort.

## Implementation

`countingSort` handles any `int` values whose range is small. `radixSort` handles every `int`, including negatives. `bucketSort` takes numbers in `[0, 1)`.

```java
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

final class LinearSorts {
    static void countingSort(int[] a) {
        if (a.length == 0) return;
        int min = a[0], max = a[0];
        for (int x : a) {
            min = Math.min(min, x);
            max = Math.max(max, x);
        }
        long range = (long) max - min + 1;                   // long: max - min can overflow
        if (range > 10_000_000) throw new IllegalArgumentException("range too large: " + range);
        int[] next = new int[(int) range + 1];
        for (int x : a) next[x - min + 1]++;
        for (int v = 1; v < next.length; v++) next[v] += next[v - 1];
        int[] out = new int[a.length];
        for (int x : a) out[next[x - min]++] = x;            // left to right keeps it stable
        System.arraycopy(out, 0, a, 0, a.length);
    }

    static void radixSort(int[] a) {
        int[] from = a, to = new int[a.length];
        for (int shift = 0; shift < 32; shift += 8) {
            int[] next = new int[257];
            for (int x : from) next[digit(x, shift) + 1]++;
            for (int v = 1; v < next.length; v++) next[v] += next[v - 1];
            for (int x : from) to[next[digit(x, shift)]++] = x;
            int[] t = from;
            from = to;
            to = t;
        }
        // four passes is an even number, so the result is back in a
    }

    private static int digit(int x, int shift) {
        return ((x ^ Integer.MIN_VALUE) >>> shift) & 255;    // flipping the sign bit orders negatives first
    }

    static void bucketSort(double[] a) {
        int n = a.length;
        List<List<Double>> buckets = new ArrayList<>(n);
        for (int b = 0; b < n; b++) buckets.add(new ArrayList<>());
        for (double x : a) {
            if (!(x >= 0 && x < 1)) throw new IllegalArgumentException("not in [0, 1): " + x);
            buckets.get((int) (x * n)).add(x);
        }
        int i = 0;
        for (List<Double> bucket : buckets) {
            Collections.sort(bucket);
            for (double x : bucket) a[i++] = x;
        }
    }
}
```

```python
def counting_sort(a):
    if not a:
        return
    lo, hi = min(a), max(a)
    if hi - lo + 1 > 10_000_000:
        raise ValueError("range too large")
    next_at = [0] * (hi - lo + 2)
    for x in a:
        next_at[x - lo + 1] += 1
    for v in range(1, len(next_at)):
        next_at[v] += next_at[v - 1]
    out = [0] * len(a)
    for x in a:                                             # left to right keeps it stable
        out[next_at[x - lo]] = x
        next_at[x - lo] += 1
    a[:] = out


def radix_sort(a):
    if not a:
        return
    lo = min(a)                                             # shift so every key is non-negative
    biggest, shift = max(a) - lo, 0
    while biggest >> shift:
        buckets = [[] for _ in range(256)]
        for x in a:
            buckets[((x - lo) >> shift) & 255].append(x)    # appending keeps it stable
        a[:] = [x for bucket in buckets for x in bucket]
        shift += 8


def bucket_sort(a):
    n = len(a)
    buckets = [[] for _ in range(n)]
    for x in a:
        if not 0 <= x < 1:
            raise ValueError("not in [0, 1)")
        buckets[int(x * n)].append(x)
    for bucket in buckets:
        bucket.sort()
    a[:] = [x for bucket in buckets for x in bucket]
```

<iframe class="viz" src="/notes/viz/linear-time-sorts/walkthrough.html" title="linear-time sorts walkthrough" loading="lazy" allowfullscreen style="height:890px"></iframe>

## Why these are not always faster

`O(n + k)` is only linear when `k` is `O(n)`. Sorting ten numbers that range up to a billion with counting sort means a billion counters. Radix sort pays `d` full passes and uses a second array, and it reads memory in a scattered order. For small inputs, or long keys, a good comparison sort is often quicker.

## Edge cases and pitfalls

- **A huge key range.** Check it before allocating, and compute it in a 64-bit type.
- **An unstable pass inside radix sort.** Later passes would destroy the order built by earlier ones.
- **Negative numbers.** Offset by the minimum for counting sort. For bytes of a signed integer, flip the sign bit.
- **Skewed data in bucket sort.** Everything falls into a few buckets and the expected `O(n)` is lost.

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 75 | Sort Colors | Counting with `k = 3`, or one-pass partitioning |
| 1122 | Relative Sort Array | Counting a small range |
| 347 | Top K Frequent Elements | Buckets indexed by frequency |
| 164 | Maximum Gap | Radix or bucket sort to get linear time |
| 274 | H-Index | Counting with capped keys |

## Key takeaways

- Comparison sorts need `Ω(n log n)` comparisons in the worst case.
- Counting sort: small integer range.
- Radix sort: stable counting sort, one digit at a time, lowest first.
- Bucket sort: linear only when the keys are spread evenly.

## References

- CLRS, *Introduction to Algorithms*, 4th ed.: lower bounds for sorting, pp. 205–208; counting sort, pp. 208–211; radix sort, pp. 211–215; bucket sort, pp. 215–218.
- Sedgewick and Wayne, *Algorithms*, 4th ed.: the comparison lower bound, p. 280; key-indexed counting, pp. 703–705; LSD string sort, from p. 706.
- Skiena, *The Algorithm Design Manual*: distribution sort and lower bounds, pp. 136–138.
