---
title: Intervals and Sweep Line
description: "Merging, inserting, intersecting and scheduling intervals, and counting overlaps with a sweep line, with open versus closed endpoint rules, an interactive trace, Java and Python."
sidebar:
  order: 6
---

Sort intervals by start and scan once, or turn each interval into start and end events and sweep across them. Either way the sort is the main cost. Almost every bug in this family comes from one question: do intervals that only touch at an endpoint overlap?

:::note[Correctness invariant]
After processing the sorted starts, the output is a set of disjoint merged intervals covering exactly the processed input. Merge into the last interval when the next start is no later than its end, which is safe because every later start is at least as large as the current one. For a sweep, after handling all events up to a coordinate, `active` is exactly the number of intervals that contain the point just after it.
:::

## When to recognise it

- Overlaps, merging, inserting, or removing the fewest intervals.
- Event ordering and scheduling: how many meetings overlap at once, how many rooms are needed?
- Anything with a start and an end on a number line, a time axis or a coordinate range.
- Intersection or union of two lists of intervals, or the gaps between them.
- "Minimum number of arrows or platforms" and similar covering questions.
- Calendar booking and "is this new range free?"

## When to use something else

- **A choice among overlapping items must be optimised** (maximum weight schedule). Unweighted selection is [greedy by end time](/notes/leetcode-patterns/greedy-patterns/), and weighted selection needs [dynamic programming](/notes/leetcode-patterns/dynamic-programming-patterns/).
- **Many point or range updates with queries in between.** Intervals sorted once go stale. Use a balanced tree, segment tree or Fenwick tree. To find which changing intervals overlap a query, see the [interval tree](/notes/dsa/data-structures/advanced/interval-trees/).
- **You only need counts of coverage over a small integer range.** A [difference array](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) is simpler than sorting events.
- **Overlap in a graph or 2D.** Rectangles and 2D ranges need a different sweep (by one axis, with a structure on the other).

## How to derive it

1. **Decide the endpoint convention.** Closed `[s, e]` (touching intervals overlap) or half-open `[s, e)` (they do not). Read the statement and note it.
2. **Sort.** By start for merging and inserting. By end for greedy selection. By time for events.
3. **Scan once,** comparing each interval with the last result interval (merge), the current end (greedy), or the running count (sweep).
4. **Merge rule:** the next interval overlaps the last when `next.start <= last.end` (closed) or `<` (half-open).
5. **Sweep rule:** create `+1` at each start and `-1` at each end. At equal coordinates, process **ends before starts** for half-open intervals and **starts before ends** for closed ones.
6. **Return a copy** if you must not mutate the input, since merging often modifies endpoints in place.

## Worked example

`[1,3]`, `[2,5]`, `[7,8]` becomes `[1,5]`, `[7,8]`. The second interval starts at 2, before the first ends at 3, so they merge to `[1,5]`. The third starts after 5, so it stays separate.

## Interactive visualisation

Watch overlapping intervals merge on a number line, and a sweep line count how many are open at once. In merge mode the intervals are sorted by start first. In sweep mode each interval becomes a +1 event at its start and a -1 event at its end. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/intervals-and-sweep-line/walkthrough.html" title="intervals and sweep line walkthrough" loading="lazy" allowfullscreen style="height:940px"></iframe>

The code below assumes `import java.util.*;` in Java and `import heapq` in Python.

## Merge intervals

```java
static int[][] merge(int[][] intervals) {
    int[][] a = Arrays.stream(intervals).map(int[]::clone).toArray(int[][]::new);   // copy: we edit endpoints
    Arrays.sort(a, Comparator.comparingInt(x -> x[0]));
    List<int[]> out = new ArrayList<>();
    for (int[] x : a) {
        if (out.isEmpty() || x[0] > out.get(out.size() - 1)[1]) {
            out.add(x);                                               // a gap: start a new interval
        } else {
            int[] last = out.get(out.size() - 1);
            last[1] = Math.max(last[1], x[1]);                        // overlap or touch: extend the end
        }
    }
    return out.toArray(new int[0][]);
}
```

```python
def merge(intervals):
    out = []
    for s, e in sorted(intervals):                       # sorted copies the list, not the inner lists
        if out and s <= out[-1][1]:
            out[-1][1] = max(out[-1][1], e)              # overlap or touch: extend the end
        else:
            out.append([s, e])                           # a gap: start a new interval
    return out
```

`O(n log n)` time and `O(n)` space. Taking the maximum of the ends matters because a later interval can be nested inside the current one.

## Insert an interval into a sorted, disjoint list

No sort is needed because the list is already sorted. Copy everything that ends before the new interval, merge everything that overlaps it, then copy the rest.

```java
static int[][] insert(int[][] iv, int[] add) {
    List<int[]> out = new ArrayList<>();
    int i = 0, n = iv.length, s = add[0], e = add[1];
    while (i < n && iv[i][1] < s) out.add(iv[i++]);                   // entirely before the new one
    while (i < n && iv[i][0] <= e) {                                  // overlapping: absorb into the new one
        s = Math.min(s, iv[i][0]);
        e = Math.max(e, iv[i][1]);
        i++;
    }
    out.add(new int[]{s, e});
    while (i < n) out.add(iv[i++]);                                   // entirely after
    return out.toArray(new int[0][]);
}
```

```python
def insert(iv, new):
    out, i, n = [], 0, len(iv)
    s, e = new
    while i < n and iv[i][1] < s:
        out.append(iv[i])                                # entirely before the new one
        i += 1
    while i < n and iv[i][0] <= e:
        s = min(s, iv[i][0])                             # overlapping: absorb into the new one
        e = max(e, iv[i][1])
        i += 1
    out.append([s, e])
    out.extend(iv[i:])                                   # entirely after
    return out
```

`O(n)` time, a single pass.

## Intersection of two sorted lists

Walk both lists with two pointers. The overlap of the current pair is `[max(starts), min(ends)]` if that is non-empty. Then advance the one that ends first, since it cannot overlap anything further in the other list.

```java
static int[][] intersections(int[][] a, int[][] b) {
    List<int[]> out = new ArrayList<>();
    int i = 0, j = 0;
    while (i < a.length && j < b.length) {
        int lo = Math.max(a[i][0], b[j][0]), hi = Math.min(a[i][1], b[j][1]);
        if (lo <= hi) out.add(new int[]{lo, hi});         // a non-empty overlap
        if (a[i][1] < b[j][1]) i++; else j++;             // drop the one that ends first
    }
    return out.toArray(new int[0][]);
}
```

```python
def intersections(a, b):
    i = j = 0
    out = []
    while i < len(a) and j < len(b):
        lo = max(a[i][0], b[j][0])
        hi = min(a[i][1], b[j][1])
        if lo <= hi:
            out.append([lo, hi])                          # a non-empty overlap
        if a[i][1] < b[j][1]:
            i += 1                                        # drop the one that ends first
        else:
            j += 1
    return out
```

Both inputs must be sorted and internally disjoint, as in the original problem.

## Sweep line: maximum concurrent intervals

For positive-length half-open intervals `[start, end)`, process an end before a start at equal coordinates, so a meeting that ends at 10 and another that starts at 10 do not count as simultaneous.

```java
static int maxConcurrent(int[][] intervals) {
    TreeMap<Integer, Integer> events = new TreeMap<>();
    for (int[] x : intervals) {
        if (x[0] >= x[1]) throw new IllegalArgumentException();
        events.merge(x[0], 1, Integer::sum);              // +1 at the start
        events.merge(x[1], -1, Integer::sum);             // -1 at the end
    }
    int active = 0, best = 0;
    for (int delta : events.values()) {
        active += delta;                                  // deltas at one coordinate are summed first
        best = Math.max(best, active);
    }
    return best;
}
```

```python
def max_concurrent(intervals):                            # half-open [start, end)
    events = sorted([(s, 1) for s, e in intervals] + [(e, -1) for s, e in intervals])
    cur = best = 0
    for _, d in events:                                   # at equal times, -1 sorts before +1
        cur += d
        best = max(best, cur)
    return best
```

`O(n log n)` time and `O(n)` space. In the Java version, summing the deltas at equal coordinates gives the number active immediately after that coordinate, which is the same as ending before starting. Closed endpoints need the opposite tie policy.

## Meeting rooms with a heap

Sort by start and keep a min-heap of end times of the rooms in use. If the earliest-ending room is free by the new start, reuse it. Otherwise open another one. The heap size is the number of rooms.

```java
static int minMeetingRooms(int[][] iv) {
    int[][] a = iv.clone();
    Arrays.sort(a, Comparator.comparingInt(x -> x[0]));
    PriorityQueue<Integer> ends = new PriorityQueue<>();  // end times of rooms in use
    for (int[] x : a) {
        if (!ends.isEmpty() && ends.peek() <= x[0]) ends.poll();   // reuse the room that frees up first
        ends.offer(x[1]);
    }
    return ends.size();
}
```

```python
def min_meeting_rooms(intervals):
    ends = []                                            # end times of rooms in use
    for s, e in sorted(intervals):
        if ends and ends[0] <= s:
            heapq.heapreplace(ends, e)                   # reuse the room that frees up first
        else:
            heapq.heappush(ends, e)
    return len(ends)
```

The heap version and the sweep give the same answer. Use the sweep when you only need the count, and the heap when you also need to assign rooms or know which one frees first. Whether a meeting ending at 10 and one starting at 10 may share a room (`<=`) is the half-open rule again.

## Which technique for which question

| Question | Technique | Sort by |
|----------|-----------|---------|
| Merge overlapping intervals | Scan, extend the last | Start |
| Insert into a sorted list | Three phases, no sort | Already sorted |
| Fewest to remove, or most to keep | Greedy, keep earliest end | End |
| Minimum arrows | Greedy, shoot at the earliest end | End |
| Maximum overlap, rooms needed | Sweep line or heap | Start (and end) |
| Intersection of two lists | Two pointers | Already sorted |
| Gaps or free time | Merge, then read the gaps | Start |
| Does a new booking conflict? | Check neighbours in a sorted structure | A tree set or map |

## Complexity

Sorting dominates: `O(n log n)` time. The scans after it are `O(n)`. Space is `O(n)` for the output or the event list, and the heap version uses `O(rooms)` beyond the sort. Inserting into an already sorted list is `O(n)` with no sort.

## Edge cases and pitfalls

- **Open versus closed endpoints.** `[1, 2]` and `[2, 3]` merge for closed intervals, and do not conflict for half-open ones. Pick `<` or `<=` on purpose.
- **Empty input** and a single interval.
- **Nested intervals.** Extend with `max(last.end, x.end)`, not by assigning `x.end`.
- **Mutating the input.** Merging edits endpoints in place, so copy first if the caller's data must stay intact.
- **Tie order in a sweep.** Ends before starts for half-open, starts before ends for closed.
- **Comparator overflow.** Use `Integer.compare` or `comparingInt` instead of subtraction with large values.
- **Zero-length intervals** (`start == end`) can behave unexpectedly in a half-open sweep. The Java version above rejects them.
- **Sorting by the wrong key.** Start for merging, end for greedy selection.
- **Assuming sorted input** when the problem does not say so.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 252 | [Meeting Rooms](https://leetcode.com/problems/meeting-rooms/) | Easy | Premium. Sort and check adjacent intervals. |
| Fundamentals | 56 | [Merge Intervals](https://leetcode.com/problems/merge-intervals/) | Medium | The core scan. |
| Fundamentals | 228 | [Summary Ranges](https://leetcode.com/problems/summary-ranges/) | Easy | Turning a sorted list into ranges. |
| Intermediate | 57 | [Insert Interval](https://leetcode.com/problems/insert-interval/) | Medium | Before, overlapping, after. |
| Intermediate | 435 | [Non-overlapping Intervals](https://leetcode.com/problems/non-overlapping-intervals/) | Medium | Greedy by end time. |
| Intermediate | 986 | [Interval List Intersections](https://leetcode.com/problems/interval-list-intersections/) | Medium | Two pointers over two sorted lists. |
| Intermediate | 253 | [Meeting Rooms II](https://leetcode.com/problems/meeting-rooms-ii/) | Medium | Premium. A heap or a sweep. |
| Intermediate | 452 | [Minimum Number of Arrows to Burst Balloons](https://leetcode.com/problems/minimum-number-of-arrows-to-burst-balloons/) | Medium | Greedy, with a strict overlap test. |
| Intermediate | 1094 | [Car Pooling](https://leetcode.com/problems/car-pooling/) | Medium | A sweep or difference array of capacity. |
| Intermediate | 731 | [My Calendar II](https://leetcode.com/problems/my-calendar-ii/) | Medium | A sweep over bookings, rejecting a triple overlap. |
| Advanced | 759 | [Employee Free Time](https://leetcode.com/problems/employee-free-time/) | Hard | Premium. Merge all schedules, then read the gaps. |
| Advanced | 218 | [The Skyline Problem](https://leetcode.com/problems/the-skyline-problem/) | Hard | A sweep with a max-heap of active heights. |
| Advanced | 1235 | [Maximum Profit in Job Scheduling](https://leetcode.com/problems/maximum-profit-in-job-scheduling/) | Hard | Weighted selection: sort by end and use DP with binary search. |
| Advanced | 715 | [Range Module](https://leetcode.com/problems/range-module/) | Hard | Maintaining disjoint intervals under add, remove and query. |

## Key takeaways

- Sort by start to merge, and by end to choose the most non-overlapping intervals.
- Settle open versus closed endpoints first. It decides `<` versus `<=` and the sweep tie order.
- A sweep line turns each interval into `+1` and `-1` events and counts overlap in one pass.
- Extend with `max(end, next.end)` so nested intervals are handled.
