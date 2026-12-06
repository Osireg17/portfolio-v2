---
title: Dynamic Programming Patterns
description: "Defining a state, writing a recurrence and filling a table: linear, knapsack, sequence-alignment, grid and state-machine DP, with an interactive trace, Java and Python."
sidebar:
  order: 24
---

Dynamic programming (DP) solves a problem by defining a **state**, writing how a state depends on smaller states, and computing each state once. Plain recursion recomputes the same subproblems many times, and DP removes that repetition. The hard part is never the loop. It is choosing the state so that the recurrence is correct.

:::note[Correctness invariant]
A state `dp[s]` always means exactly one thing, stated in words, such as "the best total using the first `i` houses". The recurrence is correct when every option for reaching `s` is covered by a smaller state that is already final, and the base cases are right. If you cannot say what `dp[s]` means in one sentence, the recurrence is not ready to write.
:::

## When to recognise it

- The question asks for a count, a minimum or maximum, or a yes/no ("can we reach ...").
- You make a sequence of choices (take or skip, which coin, which direction), and the best future depends only on a small summary of the past.
- Brute force would try every subset or every path, but many of those branches end in the same situation.
- A greedy rule looks tempting but a counter-example breaks it.
- Constraints are polynomial in size (`n` up to a few thousand, or `n · m` up to about `10^7`), not `n` up to `10^5` with a one-pass answer.

## When to use something else

- **A local choice is provably safe.** Use [greedy](/notes/leetcode-patterns/greedy-patterns/). It is simpler and faster when the exchange argument holds.
- **You must list every solution,** not count or optimise them. Use [backtracking](/notes/leetcode-patterns/backtracking/).
- **The structure is a contiguous window** with a monotone condition. [Sliding window](/notes/leetcode-patterns/sliding-window/) avoids the table.
- **The answer is a path in a graph.** Use [shortest paths](/notes/leetcode-patterns/graph-shortest-paths/) or a DP over a DAG in topological order.
- **The state space is exponential.** Bitmask DP is the exception when `n ≤ 20`. Otherwise reconsider the model.

See [Greedy or DP?](/notes/leetcode-patterns/greedy-vs-dynamic-programming/) for how to choose.

## How to derive it

1. **State.** Write `dp[...]` as a sentence. List the indices that pin down a subproblem (a prefix length, a remaining amount, a position and a flag).
2. **Choices.** At a state, what is the last decision? Take or skip, which coin, match or mismatch.
3. **Recurrence.** Express `dp[state]` from smaller states, for example `dp[i] = max(dp[i-1], dp[i-2] + a[i])`.
4. **Base cases.** The smallest states, usually the empty prefix or amount zero.
5. **Order.** Fill so that every dependency is already computed: ascending for prefixes, descending in a 0/1 knapsack loop, row by row in a grid.
6. **Answer.** Say where it lives, which is often the last cell but may be the best over all cells (longest increasing subsequence).
7. **Shrink the space.** If row `i` needs only row `i-1`, keep two rows, or one row updated in the right direction.

Top-down (memoised recursion) is easiest to write and skips unreachable states. Bottom-up avoids recursion limits and is easier to space-optimise. They compute the same table.

## Worked example

`[2, 7, 9, 3, 1]`, house robber (no two adjacent). Let `dp[i]` be the best total using the first `i` houses. For house `i`, either skip it (`dp[i-1]`) or take it and skip its neighbour (`dp[i-2] + a[i]`). The values are `0, 2, 7, 11, 11, 12`, so the answer is 12 (houses with 2, 9 and 1).

## Interactive visualisation

Watch the table fill in. House robber chooses between skipping a house and taking it, and coin change tries each coin for each amount. Both reuse answers to smaller subproblems instead of recomputing them. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/dynamic-programming-patterns/walkthrough.html" title="dynamic programming patterns walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

The code below assumes `import java.util.*;` in Java. Python uses only the standard library, and `bisect` where shown.

## Pattern 1: linear DP (take or skip)

`dp[i]` depends on a fixed number of earlier values, so two variables replace the array.

```java
static long rob(int[] a) {
    long prev2 = 0, prev = 0;
    for (int x : a) {
        long next = Math.max(prev, prev2 + x);   // skip, or take
        prev2 = prev;
        prev = next;
    }
    return prev;
}
```

```python
def rob(a):
    prev2 = prev = 0
    for x in a:
        prev2, prev = prev, max(prev, prev2 + x)   # skip, or take
    return prev
```

`O(n)` time, `O(1)` space. Climbing Stairs and Min Cost Climbing Stairs have the same shape. For a circular street (House Robber II), run it twice, once without the first house and once without the last.

Formally, with `D(i)` the best total using the first `i` values:

$$
D(0)=0,\quad D(1)=\max(0,a_0),\quad D(i)=\max(D(i-1),\,D(i-2)+a_{i-1}).
$$

## Pattern 2: unbounded knapsack (coins)

Each coin can be used any number of times. `dp[s]` is the fewest coins that make amount `s`.

```java
static int coinMin(int[] coins, int amount) {
    int INF = amount + 1;                        // larger than any real answer
    int[] dp = new int[amount + 1];
    Arrays.fill(dp, INF);
    dp[0] = 0;
    for (int s = 1; s <= amount; s++)
        for (int c : coins)
            if (c <= s) dp[s] = Math.min(dp[s], dp[s - c] + 1);
    return dp[amount] == INF ? -1 : dp[amount];
}
```

```python
def coin_min(coins, amount):
    INF = amount + 1                              # larger than any real answer
    dp = [0] + [INF] * amount
    for s in range(1, amount + 1):
        for c in coins:
            if c <= s:
                dp[s] = min(dp[s], dp[s - c] + 1)
    return dp[amount] if dp[amount] != INF else -1
```

`O(amount · coins)` time, `O(amount)` space. To **count** combinations instead (Coin Change II), swap the loops so coins are outside. That counts each multiset once, where the other order counts each ordering.

```java
static int coinWays(int[] coins, int amount) {
    int[] dp = new int[amount + 1];
    dp[0] = 1;
    for (int c : coins)                          // coins outside: each combination counted once
        for (int s = c; s <= amount; s++) dp[s] += dp[s - c];
    return dp[amount];
}
```

```python
def coin_ways(coins, amount):
    dp = [1] + [0] * amount
    for c in coins:                               # coins outside: each combination counted once
        for s in range(c, amount + 1):
            dp[s] += dp[s - c]
    return dp[amount]
```

## Pattern 3: 0/1 knapsack (subset sum)

Each item is used at most once. The only change from the unbounded version is that the capacity loop runs **downwards**, so an item cannot feed itself within one pass. Partition Equal Subset Sum asks whether some subset sums to half the total.

```java
static boolean canPartition(int[] nums) {
    int total = 0;
    for (int x : nums) total += x;
    if (total % 2 != 0) return false;            // an odd total cannot split evenly
    int t = total / 2;
    boolean[] dp = new boolean[t + 1];
    dp[0] = true;
    for (int x : nums)
        for (int s = t; s >= x; s--)             // descending: each item used once
            dp[s] |= dp[s - x];
    return dp[t];
}
```

```python
def can_partition(nums):
    total = sum(nums)
    if total % 2:
        return False                              # an odd total cannot split evenly
    t = total // 2
    dp = [True] + [False] * t
    for x in nums:
        for s in range(t, x - 1, -1):             # descending: each item used once
            dp[s] = dp[s] or dp[s - x]
    return dp[t]
```

`O(n · t)` time, `O(t)` space. The ascending loop is for unlimited use, the descending loop for single use. That one direction is the most common DP bug.

## Pattern 4: two sequences (LCS and edit distance)

`dp[i][j]` is the answer for the first `i` characters of `a` and the first `j` of `b`. The last characters either match or they do not.

```java
static int lcs(String a, String b) {
    int m = a.length(), n = b.length();
    int[][] dp = new int[m + 1][n + 1];          // row 0 and column 0 are the empty prefix
    for (int i = 1; i <= m; i++)
        for (int j = 1; j <= n; j++)
            dp[i][j] = a.charAt(i - 1) == b.charAt(j - 1)
                ? dp[i - 1][j - 1] + 1
                : Math.max(dp[i - 1][j], dp[i][j - 1]);
    return dp[m][n];
}

static int editDistance(String a, String b) {
    int m = a.length(), n = b.length();
    int[][] dp = new int[m + 1][n + 1];
    for (int i = 0; i <= m; i++) dp[i][0] = i;   // delete everything
    for (int j = 0; j <= n; j++) dp[0][j] = j;   // insert everything
    for (int i = 1; i <= m; i++)
        for (int j = 1; j <= n; j++)
            dp[i][j] = a.charAt(i - 1) == b.charAt(j - 1)
                ? dp[i - 1][j - 1]
                : 1 + Math.min(dp[i - 1][j - 1], Math.min(dp[i - 1][j], dp[i][j - 1]));
    return dp[m][n];
}
```

```python
def lcs(a, b):
    m, n = len(a), len(b)
    dp = [[0] * (n + 1) for _ in range(m + 1)]    # row 0 and column 0 are the empty prefix
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1] + 1
            else:
                dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])
    return dp[m][n]


def edit_distance(a, b):
    m, n = len(a), len(b)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i                              # delete everything
    for j in range(n + 1):
        dp[0][j] = j                              # insert everything
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if a[i - 1] == b[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = 1 + min(dp[i - 1][j - 1], dp[i - 1][j], dp[i][j - 1])
    return dp[m][n]
```

`O(m · n)` time and space. Since row `i` reads only row `i-1`, two rows are enough when you need only the value. Keep the full table if you must reconstruct the subsequence or the edits by walking back from `dp[m][n]`.

## Pattern 5: longest increasing subsequence

The `O(n²)` table (`dp[i]` is the longest chain ending at `i`) is the easy version. The faster version keeps `tails[k]`, the smallest possible last value of an increasing subsequence of length `k + 1`. `tails` stays sorted, so each element is placed by binary search.

```java
static int lis(int[] a) {
    int[] tails = new int[a.length];
    int size = 0;
    for (int x : a) {
        int lo = 0, hi = size;                   // first tail >= x
        while (lo < hi) {
            int mid = (lo + hi) >>> 1;
            if (tails[mid] < x) lo = mid + 1; else hi = mid;
        }
        tails[lo] = x;                           // extend, or lower an existing tail
        if (lo == size) size++;
    }
    return size;
}
```

```python
from bisect import bisect_left

def lis(a):
    tails = []
    for x in a:
        i = bisect_left(tails, x)                 # first tail >= x
        if i == len(tails):
            tails.append(x)                       # extends the longest chain
        else:
            tails[i] = x                          # lowers an existing tail
    return len(tails)
```

`O(n log n)` time. Use `>=` (the lower bound) for strictly increasing, and an upper bound to allow equal values. `tails` is not itself a valid subsequence, only its length is the answer.

## Pattern 6: grid DP

`dp[i][j]` depends on the cell above and the cell to the left, so one row suffices. This version handles obstacles (Unique Paths II).

```java
static long paths(int m, int n, boolean[][] blocked) {
    long[] dp = new long[n];
    dp[0] = 1;
    for (int i = 0; i < m; i++)
        for (int j = 0; j < n; j++) {
            if (blocked[i][j]) dp[j] = 0;
            else if (j > 0) dp[j] += dp[j - 1];  // dp[j] already holds the cell above
        }
    return dp[n - 1];
}
```

```python
def paths(m, n, blocked):                         # blocked is a set of (row, col)
    dp = [0] * n
    dp[0] = 1
    for i in range(m):
        for j in range(n):
            if (i, j) in blocked:
                dp[j] = 0
            elif j > 0:
                dp[j] += dp[j - 1]                # dp[j] already holds the cell above
    return dp[n - 1]
```

If the start itself is blocked the answer is 0, so check that case before the loop.

## Pattern 7: state machine (stocks with cooldown)

When the choice depends on a mode (holding a share, resting after a sale), make the mode part of the state. Each mode becomes one variable.

```java
static int stockCooldown(int[] prices) {
    int hold = Integer.MIN_VALUE / 2, sold = 0, rest = 0;   // best profit ending in each mode
    for (int p : prices) {
        int nh = Math.max(hold, rest - p);       // keep holding, or buy from rest
        int ns = hold + p;                       // sell today
        int nr = Math.max(rest, sold);           // rest after a sale, or keep resting
        hold = nh; sold = ns; rest = nr;
    }
    return Math.max(sold, rest);
}
```

```python
def stock_cooldown(prices):
    hold, sold, rest = float("-inf"), 0, 0        # best profit ending in each mode
    for p in prices:
        hold, sold, rest = (
            max(hold, rest - p),                  # keep holding, or buy from rest
            hold + p,                             # sell today
            max(rest, sold),                      # rest after a sale, or keep resting
        )
    return max(sold, rest)
```

All three updates read the old values, which is why the Python version assigns them in one statement and the Java version uses temporaries.

## Reconstructing the answer

The table gives a value. To recover the choices, either store a parent pointer per state, or walk backwards from the answer and ask "which option produced this value?" For LCS, move diagonally on a match, otherwise toward the larger neighbour. Note that rolling arrays discard the information you need, so keep the full table when you must rebuild the solution.

## Complexity

Time is the number of states times the work per transition. A prefix DP has `n` states, a two-string DP `m · n`, a knapsack `n · capacity`. Space is the table size, reduced by one dimension when a row depends only on the previous row. Knapsack on a large capacity is pseudo-polynomial: it is polynomial in the value of the capacity, not in the number of bits.

## Edge cases and pitfalls

- **Unclear state.** If `dp[i]` can mean "ends at `i`" or "best up to `i`", the recurrence will be wrong. The answer is `dp[n-1]` in the first case and the maximum over all `i` in some of the others.
- **Wrong loop direction.** Descending for 0/1, ascending for unbounded. This is the commonest knapsack bug.
- **Loop order for counting.** Coins outside counts combinations, amounts outside counts ordered sequences.
- **Infinity sentinels.** `Integer.MAX_VALUE + 1` overflows. Use `amount + 1`, or a large value that is safe to add to. In Python `float("inf")` is safe.
- **Base cases.** Amount zero, the empty prefix, a single element, an empty input.
- **Off-by-one in prefixes.** With `dp[i]` meaning "first `i` characters", the character is `s[i - 1]`.
- **Overwriting a value you still need** when you shrink to one row. Update in the direction that keeps the old values until they are used.
- **Counting that needs a modulus.** Reduce after every addition, with `long` in Java for the intermediate sums.
- **Top-down recursion depth.** A chain of `10^5` states can overflow the stack, so go bottom-up or raise the limit.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 70 | [Climbing Stairs](https://leetcode.com/problems/climbing-stairs/) | Easy | The smallest recurrence, `dp[i] = dp[i-1] + dp[i-2]`. |
| Fundamentals | 198 | [House Robber](https://leetcode.com/problems/house-robber/) | Medium | Take or skip with two variables. |
| Fundamentals | 746 | [Min Cost Climbing Stairs](https://leetcode.com/problems/min-cost-climbing-stairs/) | Easy | A minimum version of the same linear DP. |
| Fundamentals | 62 | [Unique Paths](https://leetcode.com/problems/unique-paths/) | Medium | Grid DP, one row. |
| Intermediate | 322 | [Coin Change](https://leetcode.com/problems/coin-change/) | Medium | Unbounded knapsack for a minimum, with an infinity sentinel. |
| Intermediate | 518 | [Coin Change II](https://leetcode.com/problems/coin-change-ii/) | Medium | Counting combinations: loop order matters. |
| Intermediate | 416 | [Partition Equal Subset Sum](https://leetcode.com/problems/partition-equal-subset-sum/) | Medium | 0/1 knapsack as a boolean table, descending loop. |
| Intermediate | 300 | [Longest Increasing Subsequence](https://leetcode.com/problems/longest-increasing-subsequence/) | Medium | The `O(n²)` table, then `tails` with binary search. |
| Intermediate | 1143 | [Longest Common Subsequence](https://leetcode.com/problems/longest-common-subsequence/) | Medium | Two-sequence DP. |
| Intermediate | 213 | [House Robber II](https://leetcode.com/problems/house-robber-ii/) | Medium | Break a circle into two linear runs. |
| Intermediate | 63 | [Unique Paths II](https://leetcode.com/problems/unique-paths-ii/) | Medium | Grid DP with obstacles. |
| Intermediate | 139 | [Word Break](https://leetcode.com/problems/word-break/) | Medium | A boolean prefix DP over dictionary words. |
| Advanced | 72 | [Edit Distance](https://leetcode.com/problems/edit-distance/) | Medium | Three transitions and boundary rows. |
| Advanced | 309 | [Best Time to Buy and Sell Stock with Cooldown](https://leetcode.com/problems/best-time-to-buy-and-sell-stock-with-cooldown/) | Medium | A state machine with three modes. |
| Advanced | 312 | [Burst Balloons](https://leetcode.com/problems/burst-balloons/) | Hard | Interval DP: choose the last balloon, not the first. |
| Advanced | 1235 | [Maximum Profit in Job Scheduling](https://leetcode.com/problems/maximum-profit-in-job-scheduling/) | Hard | Sort by end time, then DP with binary search for the previous compatible job. |
| Advanced | 354 | [Russian Doll Envelopes](https://leetcode.com/problems/russian-doll-envelopes/) | Hard | Sort, then reduce to the `tails` LIS. |

## Key takeaways

- A DP is a state definition, a recurrence, base cases and a fill order. Write the state as a sentence first.
- Descending capacity loop for 0/1 items, ascending for unlimited items. Coins outside counts combinations.
- Rows that depend only on the previous row can be shrunk to one row, but not if you need to reconstruct the answer.
- Prefer a greedy rule only when you can prove it. Otherwise DP is the safe choice.
