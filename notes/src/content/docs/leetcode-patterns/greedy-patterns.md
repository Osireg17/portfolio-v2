---
title: Greedy Patterns
description: "Safe local choices for reachability, interval scheduling, partitioning and two-pass assignment, with exchange arguments, an interactive trace, Java and Python."
sidebar:
  order: 25
---

Make the locally best choice at each step and never reconsider it. It only works when you can argue that no better global answer is lost by that choice. When the argument holds, greedy is the shortest and fastest solution. When it does not, it quietly returns a wrong answer, so the proof matters more than the code.

:::note[Correctness invariant]
After each step, the partial solution can still be extended to an optimal one. This is shown by an **exchange argument**: take any optimal solution that disagrees with the greedy choice, swap the greedy choice in, and show the result is no worse. For Jump Game, `reach` is the farthest index reachable using the processed reachable positions. If `i` exceeds `reach`, no earlier index can cross the gap.
:::

## When to recognise it

- Reachability and "can I get there?" questions (Jump Game, gas station).
- Maximum number of non-overlapping items, or minimum number removed, after sorting by one key (interval scheduling, arrows, meeting rooms).
- Partitioning a sequence into the most or fewest segments under a covering rule (partition labels).
- Assigning or matching items by sorted order (cookies, boats, candy).
- Constructing the smallest or largest result digit by digit (remove digits, largest number).
- The problem suggests a single sort followed by one scan.

## When to use something else

- **A local choice can hurt a later step.** Arbitrary coin denominations, 0/1 knapsack, and exact targets need [dynamic programming](/notes/leetcode-patterns/dynamic-programming-patterns/). See [Greedy or Dynamic Programming?](/notes/leetcode-patterns/greedy-vs-dynamic-programming/).
- **You need every solution,** not one best one. Use [backtracking](/notes/leetcode-patterns/backtracking/).
- **The structure is a graph** with weights: shortest paths and spanning trees are greedy algorithms with proofs ([Dijkstra](/notes/leetcode-patterns/graph-shortest-paths/), [Kruskal](/notes/leetcode-patterns/minimum-spanning-trees/)), but use the algorithm, not an improvised rule.
- **You cannot state why the choice is safe.** Test the rule against a brute force on small random inputs before trusting it.

## How to derive it

1. **Name the choice** made at each step: the next interval to keep, the farthest jump, the cheapest item.
2. **Pick the order that exposes it.** Sort by end time (scheduling), by start time (merging), by ratio, or scan left to right while tracking a running best.
3. **State the greedy rule in one sentence.** "Always keep the interval that ends earliest."
4. **Prove it with an exchange argument.** Assume an optimal solution that makes a different first choice. Replace its first choice with the greedy one. Show it is still valid and no worse.
5. **Write the scan.** Usually a sort, then one pass with one or two variables.
6. **Test against a brute force** on small inputs, and try adversarial cases: ties, zeros, a single element, all equal.

Sort keys are the most common place to go wrong. Earliest **end** is right for interval scheduling, and earliest **start** is wrong. The proof tells you which.

## Worked example

`[2, 3, 1, 1, 4]`. From index 0, reach becomes 2. At index 1, reach becomes 4, which is the last index, so the answer is true.

*Interval scheduling.* Intervals `(1,2) (2,3) (3,4) (1,3)`. Sorted by end time, keep `(1,2)`, `(2,3)`, `(3,4)` and skip `(1,3)`, which overlaps. One interval is removed. The exchange argument: any optimal schedule that starts with a later-ending interval can swap in the earliest-ending one without creating an overlap.

## Interactive visualisation

Watch reach grow as the scan moves right. At each index the farthest reachable position is updated, and the scan stops as soon as it reaches the end or lands on an index it cannot reach. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/greedy-patterns/walkthrough.html" title="greedy patterns walkthrough" loading="lazy" allowfullscreen style="height:780px"></iframe>

The code below assumes `import java.util.*;` in Java. Python needs no imports.

## Reachability: Jump Game

```java
static boolean canJump(int[] a) {
    if (a.length == 0) return false;
    long reach = 0;                                       // farthest index reachable so far
    for (int i = 0; i < a.length && i <= reach; i++) {
        reach = Math.max(reach, (long) i + a[i]);
        if (reach >= a.length - 1) return true;
    }
    return false;                                         // stopped at an index beyond reach
}
```

```python
def can_jump(a):
    reach = 0                                             # farthest index reachable so far
    for i, x in enumerate(a):
        if i > reach:
            return False                                  # a gap that nothing earlier can cross
        reach = max(reach, i + x)
        if reach >= len(a) - 1:
            return True
    return len(a) <= 1
```

`O(n)` time and `O(1)` space. Assumes non-negative jump lengths, and that any jump up to that length is allowed.

## Fewest jumps: Jump Game II

Treat the jumps as BFS levels. `end` is the farthest index reachable with the current number of jumps, and `far` is the farthest reachable with one more. When the scan passes `end`, take another jump.

```java
static int jump(int[] a) {                                // assumes the end is reachable
    int jumps = 0, end = 0, far = 0;
    for (int i = 0; i < a.length - 1; i++) {
        far = Math.max(far, i + a[i]);
        if (i == end) { jumps++; end = far; }             // leave the current level
    }
    return jumps;
}
```

```python
def jump(a):                                              # assumes the end is reachable
    jumps = end = far = 0
    for i in range(len(a) - 1):
        far = max(far, i + a[i])
        if i == end:
            jumps += 1                                    # leave the current level
            end = far
    return jumps
```

## Circular feasibility: Gas Station

If total gas is at least total cost, a solution exists. The start is the index after the last point where the running tank went negative, because no start before it can get past that point.

```java
static int canCompleteCircuit(int[] gas, int[] cost) {
    int total = 0, tank = 0, start = 0;
    for (int i = 0; i < gas.length; i++) {
        int d = gas[i] - cost[i];
        total += d; tank += d;
        if (tank < 0) { start = i + 1; tank = 0; }        // no start up to i can work
    }
    return total < 0 ? -1 : start;
}
```

```python
def can_complete_circuit(gas, cost):
    if sum(gas) < sum(cost):
        return -1
    tank = start = 0
    for i in range(len(gas)):
        tank += gas[i] - cost[i]
        if tank < 0:
            start = i + 1                                 # no start up to i can work
            tank = 0
    return start
```

## Interval scheduling: sort by end time

Keep as many non-overlapping intervals as possible, so remove the rest. Always keep the interval that ends earliest among those compatible with the last one kept.

```java
static int eraseOverlapIntervals(int[][] iv) {
    Arrays.sort(iv, (x, y) -> Integer.compare(x[1], y[1]));   // by end time
    int keep = 0, end = Integer.MIN_VALUE;
    for (int[] in : iv)
        if (in[0] >= end) { keep++; end = in[1]; }            // touching intervals do not overlap
    return iv.length - keep;
}
```

```python
def erase_overlap_intervals(iv):
    iv = sorted(iv, key=lambda x: x[1])                   # by end time
    keep, end = 0, float("-inf")
    for s, e in iv:
        if s >= end:                                      # touching intervals do not overlap
            keep += 1
            end = e
    return len(iv) - keep
```

Minimum Number of Arrows to Burst Balloons is the same scan with a different overlap rule: balloons `[s, e]` that share a point can be burst by one arrow, so a new arrow is needed when `s > end`.

```java
static int findMinArrowShots(int[][] pts) {
    Arrays.sort(pts, (x, y) -> Integer.compare(x[1], y[1]));   // Integer.compare avoids subtraction overflow
    int arrows = 0;
    long end = Long.MIN_VALUE;
    for (int[] p : pts)
        if (p[0] > end) { arrows++; end = p[1]; }              // shooting at the first end hits all overlapping
    return arrows;
}
```

```python
def find_min_arrow_shots(pts):
    pts = sorted(pts, key=lambda x: x[1])
    arrows, end = 0, float("-inf")
    for s, e in pts:
        if s > end:                                       # shooting at the first end hits all overlapping
            arrows += 1
            end = e
    return arrows
```

Both are `O(n log n)` from the sort. Whether touching endpoints count as overlapping (`>=` versus `>`) is the whole difference between the two problems, so read the statement. More interval patterns are on [Intervals and Sweep Line](/notes/leetcode-patterns/intervals-and-sweep-line/).

## Partitioning: Partition Labels

Cut the string into as many pieces as possible so that no letter appears in two pieces. Extend the current piece to the last occurrence of every letter it contains, and cut when the scan reaches that end.

```java
static List<Integer> partitionLabels(String s) {
    int[] last = new int[26];
    for (int i = 0; i < s.length(); i++) last[s.charAt(i) - 'a'] = i;   // last position of each letter
    List<Integer> out = new ArrayList<>();
    int start = 0, end = 0;
    for (int i = 0; i < s.length(); i++) {
        end = Math.max(end, last[s.charAt(i) - 'a']);                     // the piece must reach this letter's last use
        if (i == end) { out.add(end - start + 1); start = i + 1; }
    }
    return out;
}
```

```python
def partition_labels(s):
    last = {c: i for i, c in enumerate(s)}                # last position of each letter
    out = []
    start = end = 0
    for i, c in enumerate(s):
        end = max(end, last[c])                           # the piece must reach this letter's last use
        if i == end:
            out.append(end - start + 1)
            start = i + 1
    return out
```

## Two-pass assignment: Candy

When each item depends on both neighbours, satisfy the left constraint in one pass and the right constraint in another, and take the larger.

```java
static int candy(int[] r) {
    int n = r.length;
    int[] c = new int[n];
    Arrays.fill(c, 1);                                    // everyone gets at least one
    for (int i = 1; i < n; i++)
        if (r[i] > r[i - 1]) c[i] = c[i - 1] + 1;         // left neighbour constraint
    for (int i = n - 2; i >= 0; i--)
        if (r[i] > r[i + 1]) c[i] = Math.max(c[i], c[i + 1] + 1);   // right neighbour constraint
    int sum = 0;
    for (int x : c) sum += x;
    return sum;
}
```

```python
def candy(r):
    n = len(r)
    c = [1] * n                                           # everyone gets at least one
    for i in range(1, n):
        if r[i] > r[i - 1]:
            c[i] = c[i - 1] + 1                           # left neighbour constraint
    for i in range(n - 2, -1, -1):
        if r[i] > r[i + 1]:
            c[i] = max(c[i], c[i + 1] + 1)                # right neighbour constraint
    return sum(c)
```

## Why the exchange argument matters

For interval scheduling, suppose an optimal solution `O` begins with interval `x`, and the greedy choice `g` ends no later than `x` (it is the earliest-ending one). Replace `x` with `g` in `O`. Since `g` ends no later than `x`, anything that came after `x` in `O` still starts at or after `g`'s end, so `O` stays valid and keeps the same size. Repeating this shows greedy is optimal.

Compare sorting by **start** time: take `(0, 10)`, `(1, 2)`, `(3, 4)`. Earliest start picks `(0, 10)` and blocks the other two, which gives 1 interval where 2 is possible. The exchange argument fails because the earliest-starting interval can end arbitrarily late.

## Complexity

Most greedy solutions are a sort plus one scan: `O(n log n)` time and `O(1)` to `O(n)` extra space. Scans that need no sort, such as Jump Game, Gas Station and Partition Labels, are `O(n)`. The proof, not the running time, is the hard part.

## Edge cases and pitfalls

- **Empty input,** a single element, and zeros that block progress.
- **Wrong sort key.** Sort by end time for interval scheduling and by start time for merging. Check with a counter-example before trusting a key.
- **Touching versus overlapping.** `[1, 2]` and `[2, 3]` overlap or not depending on the statement. Choose `>=` or `>` deliberately.
- **Comparator overflow.** `(x, y) -> x[1] - y[1]` fails for large values. Use `Integer.compare`.
- **Ties.** Equal keys can need a secondary order (shorter first, or larger first). Test them.
- **Greedy that "looks right".** Many problems that look greedy need DP: arbitrary coins, 0/1 knapsack, longest paths. A local choice needs a proof, not just intuition.
- **Reachability assumes non-negative jumps.** A negative or zero value changes the logic.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 455 | [Assign Cookies](https://leetcode.com/problems/assign-cookies/) | Easy | Sort both sides and match the smallest that fits. |
| Fundamentals | 55 | [Jump Game](https://leetcode.com/problems/jump-game/) | Medium | A running reach. |
| Fundamentals | 860 | [Lemonade Change](https://leetcode.com/problems/lemonade-change/) | Easy | A simple local rule with counts of bills. |
| Fundamentals | 121 | [Best Time to Buy and Sell Stock](https://leetcode.com/problems/best-time-to-buy-and-sell-stock/) | Easy | Track the minimum so far. |
| Intermediate | 45 | [Jump Game II](https://leetcode.com/problems/jump-game-ii/) | Medium | Greedy as BFS levels. |
| Intermediate | 134 | [Gas Station](https://leetcode.com/problems/gas-station/) | Medium | Reset the start when the tank goes negative. |
| Intermediate | 435 | [Non-overlapping Intervals](https://leetcode.com/problems/non-overlapping-intervals/) | Medium | Sort by end time. |
| Intermediate | 452 | [Minimum Number of Arrows to Burst Balloons](https://leetcode.com/problems/minimum-number-of-arrows-to-burst-balloons/) | Medium | The same scan with `>` as the overlap test. |
| Intermediate | 763 | [Partition Labels](https://leetcode.com/problems/partition-labels/) | Medium | Cut at the farthest last occurrence. |
| Intermediate | 122 | [Best Time to Buy and Sell Stock II](https://leetcode.com/problems/best-time-to-buy-and-sell-stock-ii/) | Medium | Take every positive difference. |
| Intermediate | 621 | [Task Scheduler](https://leetcode.com/problems/task-scheduler/) | Medium | Fill the idle slots around the most frequent task. |
| Advanced | 135 | [Candy](https://leetcode.com/problems/candy/) | Hard | Two passes for left and right neighbours. |
| Advanced | 402 | [Remove K Digits](https://leetcode.com/problems/remove-k-digits/) | Medium | A greedy [monotonic stack](/notes/leetcode-patterns/monotonic-stack/). |
| Advanced | 330 | [Patching Array](https://leetcode.com/problems/patching-array/) | Hard | Cover a growing range of sums. |
| Advanced | 768 | [Max Chunks To Make Sorted II](https://leetcode.com/problems/max-chunks-to-make-sorted-ii/) | Hard | Cut when the prefix maximum is at most the suffix minimum. |

## Key takeaways

- Greedy commits to a locally best choice and never reconsiders, so it needs a proof, usually an exchange argument.
- Sorting by the right key (end time for scheduling) is what exposes the safe choice.
- If a local choice can hurt a later step, or the target is an exact value, use DP.
- Test an unproven greedy against a brute force on random small inputs.
