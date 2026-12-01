---
title: Monotonic Stack
description: Next greater or smaller element, spans and unresolved candidates with a stack that stays sorted, with an interactive trace and Java and Python.
sidebar:
  order: 7
---

A stack that keeps its values in sorted order. When a new value breaks the order, it pops and resolves every element it beats, so each element is pushed and popped at most once.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Nearest greater/smaller neighbour or one-time resolution of pending indices |
| Avoid when | You need a moving-window extreme (use a deque), or arbitrary range queries. |
| Template | Choose strictness, then pop while the new item resolves the top. |
| Cost | O(n) / O(n) |
| Pitfall | Equal-value handling changes strict versus non-strict answers. |

## Learning

:::note[Correctness invariant]
The stack holds indices whose next strictly greater value has not been found yet, and their values are non-increasing from bottom to top. A larger incoming value resolves all smaller values on top of the stack.
:::

## When to recognise it

- "Next greater (or smaller) element" for each position.
- Spans, such as how many days until a warmer temperature.
- Histogram and skyline problems that need the nearest **smaller** bar on each side of a height.

### Why the algorithm follows

Keep unresolved indices in monotone value order. An incoming value that breaks the order resolves each popped index; each index enters and leaves at most once.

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

### Python equivalent

```python
def next_greater_distance(values):
    answer = [0] * len(values)
    stack = []
    for i, value in enumerate(values):
        while stack and values[stack[-1]] < value:
            j = stack.pop()
            answer[j] = i - j
        stack.append(i)
    return answer
```

## Complexity

O(n) time and O(n) auxiliary space. Each index is pushed and popped at most once.

## Edge cases and pitfalls

- Equal values are not strictly greater, so they stay on the stack.
- Store indices, not values, when you need distances.
- An unresolved element keeps the default answer, 0 here.
- For a strictly greater answer, equal values remain unresolved. Histogram boundaries instead need a deliberate equal-height tie rule; apply the same convention on both sides.

## From next greater to histogram area

For each bar of height `h`, the widest rectangle at that height stops immediately before the nearest strictly smaller bar on either side. A stack of increasing heights locates those boundaries when a shorter bar arrives. Pop each taller bar, treat the current index as its right boundary and the new stack top as its left boundary. A final zero-height sentinel flushes remaining bars. Each index is pushed and popped once, giving O(n) time and O(n) space. For equal heights, popping on `>=` gives a consistent boundary rule; the maximum area is unchanged.

Do not copy the `<` condition from the next-greater template without checking which boundary the problem needs.

### Java implementation: largest rectangle

```java
public static long largestRectangle(int[] heights) {
    java.util.Deque<Integer> stack = new java.util.ArrayDeque<>();
    long best = 0;
    for (int right = 0; right <= heights.length; right++) {
        int incoming = right == heights.length ? 0 : heights[right];
        while (!stack.isEmpty() && heights[stack.peek()] >= incoming) {
            int middle = stack.pop();
            int left = stack.isEmpty() ? -1 : stack.peek();
            best = Math.max(best, (long) heights[middle] * (right - left - 1));
        }
        stack.push(right);
    }
    return best;
}
```

### Python equivalent

```python
def largest_rectangle(heights):
    stack = []
    best = 0
    for right in range(len(heights) + 1):
        incoming = 0 if right == len(heights) else heights[right]
        while stack and heights[stack[-1]] >= incoming:
            middle = stack.pop()
            left = stack[-1] if stack else -1
            best = max(best, heights[middle] * (right - left - 1))
        stack.append(right)
    return best
```

Assumes non-negative bar heights. The sentinel index is pushed after all real bars have been processed and is never read as a height.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Final Prices With a Special Discount in a Shop (1475)
- Daily Temperatures (739)

### Intermediate

- Next Greater Element I (496)

### Advanced

- Largest Rectangle in Histogram (84)
