---
title: Monotonic Stack
description: "Next greater or smaller element, spans, histograms and trapped water with a stack that stays sorted, with strict versus non-strict comparisons, an interactive trace, Java and Python."
sidebar:
  order: 7
---

A stack that keeps its values in sorted order. When a new value breaks the order, it pops and resolves every element it beats, so each element is pushed and popped at most once. That turns many "for each element, look for the nearest larger or smaller one" questions from `O(n²)` into `O(n)`.

:::note[Correctness invariant]
The stack holds indices whose answer has not been found yet, and their values are monotonic from bottom to top (non-increasing when looking for the next greater element). A new value that is larger than the top resolves the top, and continues resolving until the top is not smaller. An element still on the stack at the end has no answer.
:::

## When to recognise it

- "Next greater (or smaller) element" for each position, or the previous greater or smaller.
- Spans, such as how many days until a warmer temperature, or how many consecutive earlier days were not higher.
- Histogram, skyline and rectangle problems that need the nearest shorter bar on each side.
- Contribution counting: for each element, the range in which it is the minimum or maximum (sum of subarray minimums).
- Removing digits or characters to get the smallest number or lexicographically smallest string.
- Trapped rain water computed layer by layer.

## When to use something else

- **A fixed-size window** needs its max or min at each position. Use a [monotonic deque](/notes/leetcode-patterns/monotonic-deque/), which also removes elements that fall out of the window.
- **Only the global max or min** is needed. A single pass with one variable is enough.
- **The answer depends on elements that are not the nearest** (the kth greater element, or all greater elements). A stack finds the nearest only. Use a heap, a sorted structure or a segment tree.
- **Looking for a pair that sums to a target.** Use a [hash map](/notes/leetcode-patterns/hashing-and-frequency-maps/) or [two pointers](/notes/leetcode-patterns/two-pointers/).
- **Brute force fits.** For `n` up to a few thousand, the nested loop is simpler and fast enough.

## How to derive it

1. **Decide the question:** next or previous, greater or smaller. That fixes the direction of the scan and which order the stack must keep.
2. **Store indices,** not values. You can read the value from the index, and you need the index for distances and widths.
3. **Pick the pop condition.** For "next greater", pop while the top's value is **less than** the new value. The popped element's answer is the new element.
4. **Decide strict or non-strict.** Pop on `<` when equal values should not be answers for each other, and on `<=` when they should (see below).
5. **Push the current index** after popping.
6. **Decide what unresolved means** (a default answer such as 0 or -1), and handle the leftovers at the end if they need a value.
7. **Use a sentinel** if finishing is simpler that way: appending a value that forces everything off the stack (a `0` height in the histogram problem).

The previous greater element comes for free: after popping, the new top (if any) is the nearest greater element to the left.

## Worked example

`[2, 1, 4]`:

1. Push index 0, then index 1 (values 2, 1 are non-increasing).
2. Index 2 holds 4. It resolves index 1 (distance 1), then index 0 (distance 2).
3. Index 2 is pushed and never resolved, so its answer is 0.

Distances: `[2, 1, 0]`.

## Interactive visualisation

Watch the stack keep itself in order. Each new value pops every smaller index waiting on the stack and records how far away it was, then goes on the stack itself. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/monotonic-stack/walkthrough.html" title="monotonic stack walkthrough" loading="lazy" allowfullscreen style="height:800px"></iframe>

The code below assumes `import java.util.*;` in Java. Python uses a plain list as the stack.

## Next greater element (distance)

```java
static int[] dailyTemperatures(int[] a) {
    int[] ans = new int[a.length];
    Deque<Integer> st = new ArrayDeque<>();            // indices, values non-increasing
    for (int i = 0; i < a.length; i++) {
        while (!st.isEmpty() && a[st.peek()] < a[i]) {
            int j = st.pop();
            ans[j] = i - j;                            // a[i] is the next greater element for j
        }
        st.push(i);
    }
    return ans;                                        // unresolved indices keep 0
}
```

```python
def daily_temperatures(a):
    ans = [0] * len(a)
    st = []                                            # indices, values non-increasing
    for i, x in enumerate(a):
        while st and a[st[-1]] < x:
            j = st.pop()
            ans[j] = i - j                             # x is the next greater element for j
        st.append(i)
    return ans                                         # unresolved indices keep 0
```

`O(n)` time and `O(n)` space. Each index is pushed once and popped at most once, so the inner `while` loop is amortised constant.

## Circular arrays

For a circular array (Next Greater Element II), scan twice as far, using `i % n`, and push only in the first pass.

```java
static int[] nextGreaterCircular(int[] a) {
    int n = a.length;
    int[] ans = new int[n];
    Arrays.fill(ans, -1);
    Deque<Integer> st = new ArrayDeque<>();
    for (int i = 0; i < 2 * n; i++) {
        int x = a[i % n];
        while (!st.isEmpty() && a[st.peek()] < x) ans[st.pop()] = x;
        if (i < n) st.push(i);                         // push each index once
    }
    return ans;
}
```

```python
def next_greater_circular(a):
    n = len(a)
    ans = [-1] * n
    st = []
    for i in range(2 * n):
        x = a[i % n]
        while st and a[st[-1]] < x:
            ans[st.pop()] = x
        if i < n:
            st.append(i)                               # push each index once
    return ans
```

## Largest rectangle in a histogram

For each bar, the widest rectangle using it as the shortest bar extends to the nearest shorter bar on each side. A stack of increasing heights finds both at once. When a bar `i` is shorter than the top, the top's right boundary is `i`, and its left boundary is the new top after popping.

```java
static int largestRectangle(int[] heights) {
    int n = heights.length, best = 0;
    Deque<Integer> st = new ArrayDeque<>();            // indices, heights non-decreasing
    for (int i = 0; i <= n; i++) {
        int cur = i == n ? 0 : heights[i];             // a sentinel height of 0 flushes the stack
        while (!st.isEmpty() && heights[st.peek()] >= cur) {
            int height = heights[st.pop()];
            int left = st.isEmpty() ? -1 : st.peek();  // nearest shorter bar to the left
            best = Math.max(best, height * (i - left - 1));
        }
        st.push(i);
    }
    return best;
}
```

```python
def largest_rectangle(heights):
    st = []                                            # indices, heights non-decreasing
    best = 0
    hs = heights + [0]                                 # a sentinel height of 0 flushes the stack
    for i, cur in enumerate(hs):
        while st and hs[st[-1]] >= cur:
            height = hs[st.pop()]
            left = st[-1] if st else -1                # nearest shorter bar to the left
            best = max(best, height * (i - left - 1))
        st.append(i)
    return best
```

The width is `i - left - 1`: the bars strictly between the shorter bar on the left and the shorter bar at `i`. Maximal Rectangle (85) runs this once per row of a binary matrix, treating column heights as bars.

## Trapping rain water

Water above a bar is bounded by the nearest taller bars on each side. When a taller bar arrives, the popped bar is the bottom of a basin: the new top is its left wall and the current bar is its right wall.

```java
static int trap(int[] h) {
    Deque<Integer> st = new ArrayDeque<>();
    int water = 0;
    for (int i = 0; i < h.length; i++) {
        while (!st.isEmpty() && h[st.peek()] < h[i]) {
            int bottom = st.pop();
            if (st.isEmpty()) break;                   // no left wall, nothing is held
            int w = i - st.peek() - 1;
            water += w * (Math.min(h[st.peek()], h[i]) - h[bottom]);
        }
        st.push(i);
    }
    return water;
}
```

```python
def trap(h):
    st = []
    water = 0
    for i, x in enumerate(h):
        while st and h[st[-1]] < x:
            bottom = st.pop()
            if not st:
                break                                  # no left wall, nothing is held
            w = i - st[-1] - 1
            water += w * (min(h[st[-1]], x) - h[bottom])
        st.append(i)
    return water
```

Two pointers solves this in `O(1)` space. The stack version is useful because it generalises to the histogram and contribution problems.

## Contribution counting (sum of subarray minimums)

For each element, count the subarrays in which it is the minimum: it can extend left to the nearest smaller element and right to the nearest smaller-or-equal one. Using `>` on one side and `>=` on the other makes ties count each subarray exactly once. One pass with a sentinel does both boundaries.

```java
static long sumSubarrayMins(int[] a) {
    final long MOD = 1_000_000_007L;
    int n = a.length;
    long total = 0;
    Deque<Integer> st = new ArrayDeque<>();            // indices, values non-decreasing
    for (int i = 0; i <= n; i++) {
        int cur = i == n ? Integer.MIN_VALUE : a[i];   // sentinel pops everything
        while (!st.isEmpty() && a[st.peek()] > cur) {
            int m = st.pop();
            int left = st.isEmpty() ? -1 : st.peek();
            total = (total + (long) a[m] * (m - left) * (i - m)) % MOD;   // choices of start × end
        }
        st.push(i);
    }
    return total;
}
```

```python
def sum_subarray_mins(a, mod=10**9 + 7):
    n = len(a)
    total = 0
    st = []                                            # indices, values non-decreasing
    for i in range(n + 1):
        cur = a[i] if i < n else -1                    # sentinel pops everything (values are >= 0)
        while st and a[st[-1]] > cur:
            m = st.pop()
            left = st[-1] if st else -1
            total += a[m] * (m - left) * (i - m)       # choices of start × end
        st.append(i)
    return total % mod
```

The Python sentinel `-1` assumes non-negative values, as in the original problem. For arbitrary values use `float("-inf")`. In Java, the product is cast to `long` before multiplying to avoid overflow.

## Strict or non-strict comparison

Equal values are where most monotonic-stack bugs hide.

| Goal | Pop while | Effect on equal values |
|------|-----------|------------------------|
| Next **strictly** greater | `a[top] < a[i]` | An equal value stays on the stack, and does not answer the one below it |
| Next greater **or equal** | `a[top] <= a[i]` | An equal value pops the one below it |
| Nearest strictly smaller on the left | `a[top] >= a[i]` | Equal values are popped, so the stack never keeps duplicates |
| Contribution counting | `>` on one side, `>=` on the other | Each subarray is attributed to exactly one minimum |

State in words which of "greater" and "greater or equal" the problem asks for, then choose the operator, instead of choosing by what passes the first example.

## Complexity

`O(n)` time and `O(n)` auxiliary space. Each index is pushed and popped at most once, so the total work in the inner loop across the whole scan is at most `n`. The worst-case stack size is `n`, for a strictly increasing input in the next-greater problem.

## Edge cases and pitfalls

- **Strict versus non-strict.** See the table above.
- **Store indices, not values,** when you need distances or widths. When you need only values, a stack of values is enough.
- **Unresolved elements.** They keep the default answer (0 or -1). Decide that up front.
- **A sentinel instead of a final loop.** A trailing `0` height (or minimum value) flushes everything, and a leading `-1` index avoids empty-stack checks. Do not use a sentinel that real data can equal.
- **Empty stack when computing a boundary.** `left = -1` if the stack is empty.
- **Overflow.** Areas and contribution counts can exceed `int`. Use `long`.
- **Wrong direction.** To find the nearest element on the **left**, read the top of the stack after popping. To find it on the right, the popping element is the answer.
- **Circular input.** Scan `2n` positions but push only in the first `n`.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 496 | [Next Greater Element I](https://leetcode.com/problems/next-greater-element-i/) | Easy | The core pattern with a map from value to answer. |
| Fundamentals | 739 | [Daily Temperatures](https://leetcode.com/problems/daily-temperatures/) | Medium | Distances to the next greater element. |
| Fundamentals | 20 | [Valid Parentheses](https://leetcode.com/problems/valid-parentheses/) | Easy | A plain stack, to warm up on push, pop and matching. |
| Intermediate | 503 | [Next Greater Element II](https://leetcode.com/problems/next-greater-element-ii/) | Medium | A circular scan. |
| Intermediate | 901 | [Online Stock Span](https://leetcode.com/problems/online-stock-span/) | Medium | Previous greater element, with a count stored beside each value. |
| Intermediate | 402 | [Remove K Digits](https://leetcode.com/problems/remove-k-digits/) | Medium | A stack that deletes a larger previous digit to make the number smaller. |
| Intermediate | 316 | [Remove Duplicate Letters](https://leetcode.com/problems/remove-duplicate-letters/) | Medium | A stack for the smallest subsequence, with a last-seen check. |
| Intermediate | 84 | [Largest Rectangle in Histogram](https://leetcode.com/problems/largest-rectangle-in-histogram/) | Hard | Left and right boundaries from one pass. |
| Advanced | 42 | [Trapping Rain Water](https://leetcode.com/problems/trapping-rain-water/) | Hard | Basins computed as bars are popped. |
| Advanced | 907 | [Sum of Subarray Minimums](https://leetcode.com/problems/sum-of-subarray-minimums/) | Medium | Contribution counting with a strict and a non-strict side. |
| Advanced | 85 | [Maximal Rectangle](https://leetcode.com/problems/maximal-rectangle/) | Hard | The histogram routine applied once per row. |
| Advanced | 456 | [132 Pattern](https://leetcode.com/problems/132-pattern/) | Medium | A stack tracking the best middle value from the right. |
| Advanced | 2104 | [Sum of Subarray Ranges](https://leetcode.com/problems/sum-of-subarray-ranges/) | Medium | Sum of maxima minus sum of minima, two contribution passes. |

## Key takeaways

- A monotonic stack holds the indices still waiting for an answer, in sorted order of their values.
- A new value pops and resolves everything it beats, and each element is pushed and popped once, giving `O(n)`.
- Decide strict versus non-strict from the wording, and use a sentinel to flush the stack at the end.
- The same machinery solves next greater, spans, histograms, trapped water and contribution counting.
