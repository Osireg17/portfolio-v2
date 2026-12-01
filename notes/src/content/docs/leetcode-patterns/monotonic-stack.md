---
title: Monotonic Stack
description: Next greater or smaller element, spans and unresolved candidates with a stack that stays sorted, with an interactive trace and Java.
sidebar:
  order: 7
---

A stack that keeps its values in sorted order. When a new value breaks the order, it pops and resolves every element it beats, so each element is pushed and popped at most once.

:::note[Correctness invariant]
The stack holds indices whose next strictly greater value has not been found yet, and their values are non-increasing from bottom to top. A larger incoming value resolves all smaller values on top of the stack.
:::

## When to recognise it

- "Next greater (or smaller) element" for each position.
- Spans, such as how many days until a warmer temperature.
- Histogram and skyline problems that need the nearest taller bar on each side.

## Worked example

`[2, 1, 4]`:

1. Push index 0, then index 1 (values 2, 1 are non-increasing).
2. Index 2 holds 4. It resolves index 1 (distance 1), then index 0 (distance 2).
3. Index 2 is pushed and never resolved, so its answer is 0.

Distances: `[2, 1, 0]`.

## Interactive visualisation

Watch the stack keep itself in order. Each new value pops every smaller index waiting on the stack and records how far away it was, then goes on the stack itself. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/monotonic-stack/walkthrough.html" title="monotonic stack walkthrough" loading="lazy" allowfullscreen style="height:800px"></iframe>

## Java implementation

```java
public static int[] nextGreaterDistance(int[] a) {
    int[] ans = new int[a.length];
    java.util.Deque<Integer> st = new java.util.ArrayDeque<>();
    for (int i = 0; i < a.length; i++) {
        while (!st.isEmpty() && a[st.peek()] < a[i]) {
            int j = st.pop();
            ans[j] = i - j;
        }
        st.push(i);
    }
    return ans;
}
```

## Complexity

O(n) time and O(n) auxiliary space. Each index is pushed and popped at most once.

## Edge cases and pitfalls

- Equal values are not strictly greater, so they stay on the stack.
- Store indices, not values, when you need distances.
- An unresolved element keeps the default answer, 0 here.

## LeetCode connections

- Daily Temperatures (739)
- Next Greater Element I (496)
- Largest Rectangle in Histogram (84)
