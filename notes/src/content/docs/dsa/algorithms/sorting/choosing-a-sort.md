---
title: Choosing a Sort
description: "Every sort side by side, what Java and Python use underneath, and how to sort by custom keys without comparator bugs."
sidebar:
  order: 5
---

In real code, use the library sort. Knowing the algorithms tells you what it guarantees, when something else is better, and how to answer the interview question.

## All the sorts side by side

| Sort | Typical time | Worst time | Extra space | Stable |
|------|--------------|------------|-------------|--------|
| [Insertion](/notes/dsa/algorithms/sorting/elementary-sorts/) | `O(n²)`, `O(n)` with `O(n)` inversions | `O(n²)` | `O(1)` | Yes |
| [Selection](/notes/dsa/algorithms/sorting/elementary-sorts/) | `O(n²)` | `O(n²)` | `O(1)` | No |
| [Shellsort](/notes/dsa/algorithms/sorting/elementary-sorts/) | Depends on the gaps | `O(n^1.5)` with gaps `1, 4, 13, …` | `O(1)` | No |
| [Merge](/notes/dsa/algorithms/sorting/merge-sort/) | `O(n log n)` | `O(n log n)` | `O(n)` | Yes |
| [Quick](/notes/dsa/algorithms/sorting/quicksort/) | `O(n log n)` | `O(n²)` | `O(log n)` | No |
| [Heap](/notes/dsa/data-structures/heaps/binary-heaps/#heapsort) | `O(n log n)` | `O(n log n)` | `O(1)` | No |
| [Counting](/notes/dsa/algorithms/sorting/linear-time-sorts/) | `O(n + k)` | `O(n + k)` | `O(n + k)` | Yes |
| [Radix](/notes/dsa/algorithms/sorting/linear-time-sorts/) | `O(d(n + b))` | `O(d(n + b))` | `O(n + b)` | Yes |
| [Bucket](/notes/dsa/algorithms/sorting/linear-time-sorts/) | `O(n)` for evenly spread keys | Cost of sorting one bucket | `O(n)` | Yes, with a stable sort per bucket |

Quicksort's row assumes a random pivot, three-way partitioning and recursion on the smaller side.

## A short decision list

1. **Can you use the library sort?** Do that.
2. **Do you only need the smallest or largest k?** Use a [heap](/notes/dsa/data-structures/heaps/priority-queues/) or [quickselect](/notes/dsa/algorithms/searching/selection/) instead of sorting everything.
3. **Are the keys small integers?** Counting or radix sort.
4. **Must equal items keep their order?** A stable sort: merge sort.
5. **Is extra memory tight?** Quicksort, or heapsort if the worst case matters.
6. **Is the data tiny or nearly sorted?** Insertion sort.
7. **Is it too large for memory?** External merge sort.

## What the languages use

| Call | Algorithm | Stable |
|------|-----------|--------|
| Java `Arrays.sort` on primitives | OpenJDK 21: dual-pivot quicksort, with other paths for some types and sizes, such as counting sort | Not applicable: equal primitives cannot be told apart |
| Java `Arrays.sort` on objects, `List.sort`, `Collections.sort` | A merge sort that adapts to existing runs (Timsort) | Yes |
| Python `list.sort`, `sorted` | Timsort, with the powersort merge order since 3.11 | Yes |

These are implementation details. What the documentation promises is stability for the object and Python sorts.

## Sorting by custom keys

Sort people by age, oldest first, and by name when ages match.

```java
import java.util.Comparator;
import java.util.List;

record Person(String name, int age) {}

final class ByAge {
    static void sort(List<Person> people) {
        people.sort(Comparator.comparingInt(Person::age).reversed()
                .thenComparing(Person::name));
    }
}
```

```python
def sort_people(people):                    # people are (name, age) pairs
    people.sort(key=lambda p: (-p[1], p[0]))
```

Some orders only make sense between two items. To build the largest number from a list, put `x` before `y` when `x + y` as text is larger than `y + x`.

```java
import java.util.Arrays;

final class LargestNumber {
    static String of(int[] nums) {          // non-negative numbers, at least one
        String[] s = new String[nums.length];
        for (int i = 0; i < nums.length; i++) s[i] = Integer.toString(nums[i]);
        Arrays.sort(s, (x, y) -> (y + x).compareTo(x + y));
        return s[0].equals("0") ? "0" : String.join("", s);
    }
}
```

```python
from functools import cmp_to_key


def largest_number(nums):                   # non-negative numbers, at least one
    def compare(x, y):
        return -1 if x + y > y + x else (1 if x + y < y + x else 0)

    s = sorted(map(str, nums), key=cmp_to_key(compare))
    return "0" if s[0] == "0" else "".join(s)
```

## Edge cases and pitfalls

- **`(a, b) -> a - b`.** It overflows for values far apart and gives the wrong sign. Use `Integer.compare(a, b)`.
- **An inconsistent comparator.** If `a < b` and `b < c` but not `a < c`, the result is undefined, and Java may throw `IllegalArgumentException`.
- **Reversing an `int[]`.** `Arrays.sort(int[])` takes no comparator. Sort ascending and reverse, or use `Integer[]`.
- **Reversing a stable sort.** Sorting then reversing the list also reverses the order of equal items. Use `reversed()` on the comparator, or `reverse=True` in Python, which keeps their original order.

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 56 | Merge Intervals | Sorting by start first |
| 179 | Largest Number | A custom comparator |
| 937 | Reorder Data in Log Files | Several keys and stability |
| 973 | K Closest Points to Origin | Whether you sort at all |

## Key takeaways

- Use the library sort unless you know something it does not.
- Stability matters when you sort by one key after another.
- Compare with `Integer.compare`, never subtraction.

## References

- Sedgewick and Wayne, *Algorithms*, 4th ed.: choosing a sorting algorithm and what Java does, pp. 342–344.
- Skiena, *The Algorithm Design Manual*: the sorting catalogue entry, pp. 506–510.
- Java API documentation for `java.util.Arrays` and `java.util.List.sort`; the Python Sorting HOW TO.
