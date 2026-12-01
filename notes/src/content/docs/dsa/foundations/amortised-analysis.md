---
title: Amortised Analysis
description: "Why an array that occasionally copies itself still appends in O(1). Aggregate, accounting and potential methods, with a doubling array and a binary counter you can step through."
sidebar:
  order: 2
---

Some operations are usually cheap and occasionally very expensive. Worst-case analysis of one operation says "O(n)" and is correct but misleading, because the expensive case cannot happen every time. Amortised analysis averages the cost over a whole sequence of operations and gives a bound that is honest and tight.

:::note[Amortised is not average-case]
Average-case analysis assumes a probability distribution over inputs. Amortised analysis uses no probability at all: it is a worst-case guarantee about the **total cost of any sequence** of operations, divided by the number of operations. CLRS puts it as a guarantee of average performance of each operation in the worst case (p. 448).
:::

## The gym analogy

CLRS opens with a gym that charges $60 a month plus $3 per visit. Visit every day in a 30-day month and you pay $60 + $90 = $150, which is $5 per day. The $60 fee is spread, or amortised, over the days (p. 448). Treat a rare large cost the same way: spread it across the many cheap operations that make it possible.

## A concrete case: appending to a growable array

A growable array has a fixed-size backing array. Appending is one write while there is room. When the backing array is full, you allocate one twice the size and copy every element across, then write. That single append costs `size + 1`.

Step through it below. The bars show the real cost of each append. The tall bars are the copies, and they land on appends 2, 3, 5 and 9 (just after the size reaches 1, 2, 4, 8). Between them most appends cost 1.

<iframe class="viz" src="/notes/viz/amortised-analysis/walkthrough.html" title="Amortised cost walkthrough" loading="lazy" allowfullscreen style="height:960px"></iframe>

The other mode is the binary counter from the same CLRS chapter. Both show the same thing: a spike now and then, yet the running average per operation stays small.

## Method 1: aggregate analysis

Bound the **total** cost `T(n)` of any `n` operations, then divide by `n`. Every operation gets that same amortised cost (CLRS p. 449).

**Doubling array.** The copy happens when the array is full, at sizes 1, 2, 4, 8, and so on, and the copy at size `s` costs `s`. For `n` appends the copies cost at most

$$1 + 2 + 4 + \dots + 2^{\lfloor \log_2 n \rfloor} \;<\; 2n$$

because a geometric series is dominated by its last term, and that term is below `n`. Add the `n` plain insertions and the total is below `3n`. So the amortised cost of an append is `3n / n = O(1)`.

**Binary counter** (p. 451 to 453). Incrementing a `k`-bit counter costs the number of bits it flips. A single increment can flip all `k` bits, so the naive bound for `n` increments is `O(nk)`. But bit 0 flips every time, bit 1 every second time, bit 2 every fourth time. Bit `i` flips `⌊n / 2ⁱ⌋` times, so the total is

$$\sum_{i=0}^{k-1} \left\lfloor \frac{n}{2^i} \right\rfloor \;<\; n \sum_{i=0}^{\infty} \frac{1}{2^i} \;=\; 2n$$

Amortised `O(1)` per increment. The CLRS table for 16 increments ends at a total cost of 31, under 2 × 16 (p. 452), and the walkthrough reproduces it.

**Stack with MULTIPOP** (p. 450 to 451). `MULTIPOP(k)` pops up to `k` items and can cost `O(n)`, so `n` operations look like `O(n²)`. But an item can only be popped after it was pushed, so across the whole sequence there are at most `n` pops. The total is `O(n)` and each operation is amortised `O(1)`. The `O(n²)` bound was correct but not tight.

## Method 2: accounting method

Charge each operation an **amortised cost**, which may be more or less than its real cost. When you overcharge, the surplus is stored as credit on the data structure. A later operation that costs more than its charge draws on that credit. The rule is that the total credit must never go negative, so total charged is always at least total spent (CLRS p. 453 to 454).

**Doubling array: charge 3 per append.** Pay 1 for the write itself, put 1 of credit on the new item for its own future copy, and put 1 of credit on an older item in the table. After an expansion to size `m` the table holds `m/2` items with no credit. The next `m/2` appends add `m/2` items and each leaves 2 credits, so by the time the table is full every item carries 1 credit to pay for being copied. CLRS illustrates exactly this with $3 per insertion (p. 463).

**Binary counter: charge 2 per increment.** Setting a bit to 1 costs 1 and leaves 1 credit on that bit. Clearing a bit is paid by the credit already sitting on it, so resets are free. An increment sets exactly one bit, so it costs 2 amortised, and the number of 1 bits, which is the total credit, is never negative.

## Method 3: potential method

Instead of credit on individual items, keep a single function `Φ` of the whole data structure, the **potential**. If `cᵢ` is the real cost of operation `i`, its amortised cost is

$$\hat{c}_i = c_i + \Phi(D_i) - \Phi(D_{i-1})$$

Summing over a sequence, the potential differences telescope:

$$\sum \hat{c}_i = \sum c_i + \Phi(D_n) - \Phi(D_0)$$

If `Φ(D₀) = 0` and `Φ ≥ 0` always, then total amortised cost is an upper bound on total real cost (CLRS p. 456).

**Binary counter.** Let `Φ` = the number of 1 bits. An increment that flips `t` trailing ones to zero and sets one bit costs `t + 1` and changes `Φ` by `1 − t`. So `ĉ = (t + 1) + (1 − t) = 2`.

**Doubling array.** Let `Φ = 2(num − size/2)`, where `num` is the item count (CLRS p. 464). It is 0 right after an expansion and grows by 2 per insertion.

- A plain insertion costs 1 and raises `Φ` by 2, so `ĉ = 3`.
- An insertion that triggers an expansion at `i − 1` items costs `i`. Potential falls from `i − 1` to 0 after the copy and then rises by 2 for the new item, a change of `3 − i`. So `ĉ = i + (3 − i) = 3`.

Every append is amortised exactly 3.

## Choosing a method

| Method | Idea | Good for |
|--------|------|----------|
| Aggregate | Total cost of `n` ops divided by `n` | One kind of operation, easy total |
| Accounting | Overcharge cheap ops, store credit on items | Different amortised cost per operation type |
| Potential | One function of the whole state | Hardest cases, such as shrinking tables |

All three prove the same kind of statement. Use the one that makes the algebra easiest.

## Edge cases and pitfalls

- **A bound on the sequence, not on one call.** Amortised `O(1)` still allows one append to cost `O(n)`. If you have a hard per-call latency limit, amortised analysis is the wrong guarantee.
- **The growth factor must be multiplicative.** Growing by a fixed amount, say 10 slots each time, makes the copies add up to `O(n²/10)` and the amortised cost `O(n)`. Doubling, or any constant factor above 1, keeps it `O(1)`. Java's `ArrayList` grows by about 1.5×, with the same amortised bound and a smaller constant for wasted space.
- **Shrinking needs care.** Doubling on full and halving on half-empty looks symmetrical but is a trap: alternating insert and delete at the boundary copies the whole table every time, `Θ(n)` per operation. CLRS shows the fix is to contract only when the load falls to 1/4, which keeps the table at least a quarter full while preserving `O(1)` amortised (p. 466 to 467).
- **Credit and potential are analysis tools, not code.** They never appear in the program (CLRS p. 449).
- **Amortised bounds can fail on persistent structures.** If you can go back to an expensive state and repeat the costly operation, the "total over a sequence" argument no longer holds.

## Interview use

- When you state `ArrayList.add`, `StringBuilder.append` or `ArrayDeque.addLast` as `O(1)`, say "amortised". Resizing is the reason.
- A binary heap built by `n` inserts versus bottom-up heapify (`O(n)`) is an aggregate-analysis question. See the [Heap and Top K](/notes/leetcode-patterns/heap-and-top-k/) pattern.
- The two-pointer and sliding-window passes in [Sliding Window](/notes/leetcode-patterns/sliding-window/) are `O(n)` for the same reason as `MULTIPOP`: each element is added once and removed once, even though the inner `while` loop can run many times for one step.
- [Monotonic Stack](/notes/leetcode-patterns/monotonic-stack/) is exactly the `MULTIPOP` argument again.

## Key takeaways

- Amortised cost is a worst-case guarantee over a sequence, with no probability involved.
- Spread rare expensive operations over the many cheap ones that make them possible.
- Aggregate: total over `n`, divided by `n`. Accounting: overcharge and store credit. Potential: one function of the state, `ĉ = c + ΔΦ`.
- Doubling a growable array costs 3 per append amortised. A binary counter costs 2 per increment. `MULTIPOP` costs 2 per push.
- Grow by a factor, not a constant. Shrink at a lower threshold than you grow.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Chapter 16: introduction and gym example, p. 448; aggregate analysis, stack and binary counter, pp. 449 to 453; accounting method, pp. 453 to 456; potential method, pp. 456 to 459; dynamic tables, expansion and contraction, pp. 459 to 467.
