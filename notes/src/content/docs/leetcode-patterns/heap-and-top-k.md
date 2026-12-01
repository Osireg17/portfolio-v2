---
title: Heap and Top K
description: Repeated extreme values, the kth largest element and streaming top K with a bounded heap, with an interactive trace and Java.
sidebar:
  order: 9
---

A heap gives you the smallest (or largest) item in O(1) and lets you remove it in O(log n). For top K, keep a heap of size K so you never sort the whole input.

:::note[Correctness invariant]
Keep a min-heap holding the `min(k, processed)` largest values seen so far. When its size exceeds `k`, discard its minimum. The root is then the kth largest.
:::

## When to recognise it

- Repeatedly needing the current minimum or maximum.
- The kth largest or smallest element, or the top K by frequency or score.
- A stream of values where you cannot hold or sort everything.

## Worked example

`[3, 1, 5, 2]`, `k = 2`. The heap ends holding `{3, 5}` and the root is 3, the 2nd largest.

| Next value | Heap after offer | Size over k? | Heap after trim |
|------------|------------------|--------------|-----------------|
| 3 | {3} | no | {3} |
| 1 | {1, 3} | no | {1, 3} |
| 5 | {1, 3, 5} | yes, drop 1 | {3, 5} |
| 2 | {2, 3, 5} | yes, drop 2 | {3, 5} |

## Interactive visualisation

Watch a min-heap of size k keep the k largest values. Each new value goes in, and when the heap is too big its smallest value, the root, is removed. The root left at the end is the kth largest. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/heap-and-top-k/walkthrough.html" title="heap and top k walkthrough" loading="lazy" allowfullscreen style="height:860px"></iframe>

## Java implementation

```java
public static int kthLargest(int[] a, int k) {
    if (k < 1 || k > a.length) throw new IllegalArgumentException();
    java.util.PriorityQueue<Integer> q = new java.util.PriorityQueue<>();
    for (int x : a) {
        q.offer(x);
        if (q.size() > k) q.poll();
    }
    return q.element();
}
```

## Complexity

O(n log(k + 1)) time and O(k) auxiliary space. Quickselect can reach expected O(n) on mutable, offline input.

## Edge cases and pitfalls

- `k = 1`, `k = n`, and duplicates, which count as separate ranks.
- Do not assume a heap's iteration order is sorted.

## LeetCode connections

- Kth Largest Element in an Array (215)
- Top K Frequent Elements (347)
- Merge k Sorted Lists (23)
- Find Median from Data Stream (295)
