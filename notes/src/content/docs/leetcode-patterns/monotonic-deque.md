---
title: Monotonic Deque
description: Maximum or minimum over a fixed-length moving window in O(n), with an interactive trace and Java and Python.
sidebar:
  order: 8
---

A deque of indices kept in decreasing value order. The front is always the maximum of the current window, so you read it in O(1) instead of rescanning the window.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Extreme value over every fixed-length window |
| Avoid when | You need a sum, which a running total handles more simply, or an arbitrary static range query. |
| Template | Expire front; prune back; append; report front. |
| Cost | O(n) / O(k) |
| Pitfall | Store indices to test expiry. |

## Learning

:::note[Correctness invariant]
The deque holds only valid indices, in increasing index order and decreasing value order. A newer value that is equal or larger dominates an older smaller-or-equal value, which can never be the maximum again.
:::

## When to recognise it

- Maximum or minimum over every fixed-length window.
- A sliding window where a plain running sum is not enough because you need an extreme value.

### Why the algorithm follows

Expire indices outside the window at the front. Remove dominated values at the back, append the new index, then read the front after the first full window.

## Worked example

`[1, 3, 2, 5]`, `k = 2` gives `[3, 3, 5]`:

- Window `[1, 3]`: 3 dominates 1, the front is 3.
- Window `[3, 2]`: 2 is smaller so it joins behind 3, the front is 3.
- Window `[2, 5]`: 3 expires and 5 dominates 2, the front is 5.

## Interactive visualisation

Watch the deque keep the window maximum at its front. Indices that slid out of the window leave from the front, and smaller older values leave from the back before the new index joins. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/monotonic-deque/walkthrough.html" title="monotonic deque walkthrough" loading="lazy" allowfullscreen style="height:900px"></iframe>

## Java implementation

```java
public static int[] maxWindow(int[] a, int k) {
    if (k < 1 || k > a.length) throw new IllegalArgumentException();
    int[] out = new int[a.length - k + 1];
    java.util.Deque<Integer> q = new java.util.ArrayDeque<>();
    for (int i = 0; i < a.length; i++) {
        while (!q.isEmpty() && q.peekFirst() <= i - k) q.pollFirst();
        while (!q.isEmpty() && a[q.peekLast()] <= a[i]) q.pollLast();
        q.offerLast(i);
        if (i >= k - 1) out[i - k + 1] = a[q.peekFirst()];
    }
    return out;
}
```

### Python equivalent

```python
from collections import deque

def max_window(values, k):
    if not 1 <= k <= len(values):
        raise ValueError('invalid k')
    answer = []
    q = deque()
    for i, value in enumerate(values):
        while q and q[0] <= i - k:
            q.popleft()
        while q and values[q[-1]] <= value:
            q.pop()
        q.append(i)
        if i >= k - 1:
            answer.append(values[q[0]])
    return answer
```

## Complexity

O(n) time and O(k) auxiliary space, excluding the output.

## Edge cases and pitfalls

- `k = 1`, `k = n`, equal values, and invalid `k`.
- Expire old indices before reporting the front.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Sliding Window Maximum (239)

### Intermediate

- Jump Game VI (1696)

### Advanced

- Shortest Subarray with Sum at Least K (862), a prefix-sum deque variant
