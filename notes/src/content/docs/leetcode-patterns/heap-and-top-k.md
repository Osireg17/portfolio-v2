---
title: Heap and Top K
description: Repeated extreme values, the kth largest element and streaming top K with a bounded heap, with an interactive trace and Java and Python.
sidebar:
  order: 9
---

A heap gives you the smallest (or largest) item in O(1) and lets you remove it in O(log n). For top K, keep a heap of size K so you never sort the whole input.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Repeated extreme selection, streaming top K, or merging sorted sources |
| Avoid when | A one-time full ordering is required, or a fixed offline K can use quickselect. |
| Template | Offer each value; trim if size > K; read root. |
| Cost | O(n log k) / O(k) |
| Pitfall | A heap is not a sorted iterable. |

## Learning

:::note[Correctness invariant]
Keep a min-heap holding the `min(k, processed)` largest values seen so far. When its size exceeds `k`, discard its minimum. The root is then the kth largest.
:::

## When to recognise it

- Repeatedly needing the current minimum or maximum.
- The kth largest or smallest element, or the top K by frequency or score.
- A stream of values where you cannot hold or sort everything.

### Why the algorithm follows

For kth largest, retain only the K largest seen values in a min-heap. The root is the smallest retained value, hence rank K among processed values.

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

### Python equivalent

```python
import heapq

def kth_largest(values, k):
    if not 1 <= k <= len(values):
        raise ValueError('invalid k')
    heap = []
    for value in values:
        heapq.heappush(heap, value)
        if len(heap) > k:
            heapq.heappop(heap)
    return heap[0]
```

## Complexity

O(n log(k + 1)) time and O(k) auxiliary space. Quickselect can reach expected O(n) on mutable, offline input.

## Edge cases and pitfalls

- `k = 1`, `k = n`, and duplicates, which count as separate ranks.
- Do not assume a heap's iteration order is sorted.

## Heap vs sorting vs quickselect

| Need | Choose | Cost |
|------|--------|------|
| All values in order, once | Sort | O(n log n) time; space depends on sorting method. |
| Repeated minimum/maximum or a stream | Heap | O(log n) update and O(1) peek. |
| Top K from a stream | Size-K heap | O(n log k) time, O(k) space. |
| One offline kth value with mutable input | Quickselect | Expected O(n) time; worst case O(n²) for basic pivot choices. |

The min-heap stores **K candidates**, not a sorted top-K result. If the interview asks for the top K in order, sort those K retained values afterward for another O(k log k).

### Variant: top K frequent values

Count frequencies first, then retain K `(frequency, value)` candidates in a min-heap. The root is the weakest retained candidate. This is useful when K is much smaller than the number of distinct values; sorting every frequency would cost O(u log u) for `u` distinct values. The output below is a set of K values in heap removal order, not frequency rank order. Ties are allowed in any order.

```java
public static int[] topKFrequent(int[] values, int k) {
    java.util.Map<Integer, Integer> counts = new java.util.HashMap<>();
    for (int value : values) counts.merge(value, 1, Integer::sum);
    if (k < 1 || k > counts.size()) throw new IllegalArgumentException();
    java.util.PriorityQueue<int[]> heap = new java.util.PriorityQueue<>(
        java.util.Comparator.comparingInt(pair -> pair[0]));
    for (var entry : counts.entrySet()) {
        heap.offer(new int[] {entry.getValue(), entry.getKey()});
        if (heap.size() > k) heap.poll();
    }
    int[] answer = new int[k];
    for (int i = 0; i < k; i++) answer[i] = heap.poll()[1];
    return answer;
}
```

### Python equivalent

```python
from collections import Counter
import heapq

def top_k_frequent(values, k):
    counts = Counter(values)
    if not 1 <= k <= len(counts):
        raise ValueError('invalid k')
    heap = []
    for value, frequency in counts.items():
        heapq.heappush(heap, (frequency, value))
        if len(heap) > k:
            heapq.heappop(heap)
    return [heapq.heappop(heap)[1] for _ in range(k)]
```

Expected O(n + u log k) time and O(u + k) space. With tied frequencies at the cutoff, either implementation may return different valid values; if the question specifies tie order, add it to the heap comparator and output contract.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Last Stone Weight (1046)

### Intermediate

- Kth Largest Element in an Array (215)
- Top K Frequent Elements (347)

### Advanced

- Merge k Sorted Lists (23)
- Find Median from Data Stream (295)
