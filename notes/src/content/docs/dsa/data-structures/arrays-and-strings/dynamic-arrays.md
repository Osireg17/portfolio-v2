---
title: Dynamic Arrays
description: "An array that grows: double when full, halve at a quarter, and why that makes append amortised O(1). Step through the copies in Java and Python, with a tested ArrayList-style class and the shrinking trap."
sidebar:
  order: 2
---

A [static array](/notes/dsa/data-structures/arrays-and-strings/arrays/) has a size fixed when it is created. A **dynamic array** hides a static array behind an interface that can grow and shrink. It keeps two numbers: the **size**, how many items are in use, and the **capacity**, the length of the array underneath. While size is below capacity an append is one write. When the array is full, the dynamic array allocates a bigger one, copies everything across and carries on.

`java.util.ArrayList`, Python's `list`, C++'s `std::vector` and JavaScript's arrays are all dynamic arrays.

:::note[The whole trick]
Grow by a **factor**, not by a fixed amount. If every resize doubles the capacity, resizes become rarer as the array gets larger, and the total copying over `n` appends stays below `2n`. The expensive append is paid for by the many cheap ones before it. That is the definition of an amortised `O(1)` operation.
:::

## At a glance

| Operation | Time | Why |
|-----------|------|-----|
| `get(i)`, `set(i, x)` | `O(1)` | Plain array indexing |
| `add(x)` (append) | amortised `O(1)`, worst case `O(n)` | A resize copies `n` items, but only after `n` cheap appends |
| `removeLast` | amortised `O(1)` | Shrinking waits until a quarter full |
| `add(i, x)`, `remove(i)` | `O(n − i)` | Shifting, as for any array |
| `indexOf`, `contains` | `O(n)` | Linear scan |
| Space | between `size` and about `4 × size` slots | The spare capacity is the price of cheap growth |

## Why growth has to be geometric

The Grokking Data Structures chapter on dynamic arrays begins with the problem: a static array cannot be resized, so you either guess a maximum and waste space, or you pay to resize (Ch. 5, pp. 60 to 62). It then compares growth strategies with a trophy-case story: if you keep adding a fixed amount, you rebuild the case again and again, but if you double it each time you rebuild only occasionally (pp. 62 to 68).

Run the numbers. Suppose you add `c` slots at each resize. After `n` appends you have resized about `n/c` times, copying `c, 2c, 3c, …`, so

$$\sum_{j=1}^{n/c} jc \;\approx\; \frac{n^2}{2c} \in \Theta(n^2)$$

copies in total. That is quadratic, so the average append costs `Θ(n)`. Now double each time. The copies happen at sizes `1, 2, 4, 8, …` and cost that many each, so for `n` appends

$$1 + 2 + 4 + \dots + 2^{\lfloor \log_2 n \rfloor} < 2n$$

Each element moves less than twice on average, and the work to manage the array is `O(n)`, the same order as allocating a big enough array up front. Skiena gives exactly this analysis and bounds the total movement `M` by `2n` (p. 71). It also names the cost: you lose the guarantee that every insertion is constant time in the worst case, and gain the promise that the total effort so far stays `O(n)` (p. 71). The three standard ways to prove it (aggregate, accounting and potential) are worked out for this exact structure in [Amortised Analysis](/notes/dsa/foundations/amortised-analysis/). Any constant factor above 1 works. The factor only changes how much memory is spare against how often you copy.

## The growth walkthrough

Step through the first tab and watch the "copies so far" counter. With a starting capacity of 1 and nine appends, copies happen when the array holds 1, 2, 4 and 8 items. The big copies are far apart, and most appends do no copying at all.

<iframe class="viz" src="/notes/viz/dynamic-arrays/walkthrough.html" title="Dynamic array growing and shrinking" loading="lazy" allowfullscreen style="height:830px"></iframe>

During a resize two arrays exist at once. The old one is still live while the new one is filled, and only `data = bigger` makes the switch. That means peak memory during a resize is the old capacity plus the new one, about three times the size of the data at the moment a doubling happens.

## Shrinking, and the trap

If you only ever grow, a collection that once held a million items keeps a million slots forever. The natural fix is to shrink, and the natural rule is wrong.

**The trap.** "Halve the array whenever it is half empty" looks symmetrical with "double it when it is full". It is not. Suppose the capacity is 8 and 8 items are stored. Append one more: the array doubles to 16 and holds 9. Now remove one: 8 items in a capacity of 16, which is half empty, so it halves to 8. Add one: it doubles again. A sequence that alternates add and remove at that boundary copies `Θ(n)` items on **every** operation. Grokking Data Structures shows this back-and-forth resizing and its cost (Ch. 5, pp. 68 to 69), and CLRS shows the same failure for tables (pp. 466 to 467).

**The fix.** Shrink later than you grow. Halve the array only when it is a **quarter** full. After the shrink the array is half full, so, with `n` items at that moment, it needs about `n/2` more removals before it shrinks again and `n` more appends before it grows. Neither can follow immediately, so the cost of each resize is spread over many operations. Sedgewick and Wayne use this rule in their stack (pp. 136 to 137) and prove that any sequence of `M` operations costs `O(M)` array accesses (Proposition E, p. 199). Step through the second tab to see a halving happen at exactly the quarter point, and note that the new array is half full.

## A complete Java implementation

This `ArrayList`-style class starts at capacity 1, doubles when full and halves at a quarter. It was compiled with `javac --release 17` and compared with `java.util.ArrayList` on 3,000 random sequences of appends, inserts, removals and sets. After every operation the test also checks that `size <= capacity` and that, when the list is not empty, `capacity <= 4 × size`.

```java
import java.util.Arrays;
import java.util.Iterator;
import java.util.NoSuchElementException;
import java.util.Objects;

public class DynamicArray<E> implements Iterable<E> {

    private Object[] data = new Object[1];   // the backing array; its length is the capacity
    private int size;                        // items in use: data[0 .. size-1]

    public int size()        { return size; }
    public boolean isEmpty() { return size == 0; }

    @SuppressWarnings("unchecked")
    private E at(int i) { return (E) data[i]; }

    private void checkIndex(int i, int limit) {
        if (i < 0 || i >= limit) throw new IndexOutOfBoundsException("index " + i + ", size " + size);
    }

    private void resize(int capacity) {
        data = Arrays.copyOf(data, capacity);          // new array, copies the items: O(size)
    }

    public void add(E x) {                             // append
        if (size == data.length) resize(2 * data.length);   // full: double
        data[size++] = x;
    }

    public void add(int i, E x) {                      // 0 <= i <= size
        checkIndex(i, size + 1);
        if (size == data.length) resize(2 * data.length);
        System.arraycopy(data, i, data, i + 1, size - i);   // shift the tail right
        data[i] = x;
        size++;
    }

    public E get(int i) { checkIndex(i, size); return at(i); }

    public E set(int i, E x) { checkIndex(i, size); E old = at(i); data[i] = x; return old; }

    public E remove(int i) {                           // 0 <= i < size
        checkIndex(i, size);
        E old = at(i);
        System.arraycopy(data, i + 1, data, i, size - 1 - i);   // shift the tail left
        data[--size] = null;                           // do not loiter
        if (size > 0 && size == data.length / 4) resize(data.length / 2);   // a quarter full: halve
        return old;
    }

    public E removeLast() {
        if (size == 0) throw new NoSuchElementException();
        return remove(size - 1);
    }

    public int indexOf(Object x) {
        for (int i = 0; i < size; i++) if (Objects.equals(data[i], x)) return i;
        return -1;
    }

    @Override public Iterator<E> iterator() {
        return new Iterator<>() {
            private int i = 0;
            public boolean hasNext() { return i < size; }
            public E next() {
                if (i >= size) throw new NoSuchElementException();
                return at(i++);
            }
        };
    }
}
```

Three details deserve a look. `data[--size] = null` clears the vacated slot so the array does not keep a removed object alive. The array is `Object[]` with a cast in `at`, because Java cannot create a generic array directly. And `resize` uses `Arrays.copyOf`, which allocates and copies in one call.

## What real libraries do

The doubling here is the clearest version, not the only one.

- **Java's `ArrayList`** grows by about 1.5 times (`oldCapacity + (oldCapacity >> 1)`), creates its backing array lazily on the first add, and never shrinks by itself. You can release the spare room with `trimToSize()`, or avoid growth by passing an expected size to the constructor.
- **Python's `list`** over-allocates by a smaller proportion. On Python 3.12 the capacities I observed while appending were 4, 8, 16, 24, 32, 40, 52, 64, 76, 92, …, about 12 percent growth plus a small constant. A smaller factor wastes less memory and copies more often. It is still a constant factor above 1, so append is still amortised `O(1)`.
- **Java's `StringBuilder`** uses `2 × capacity + 2`, which I confirmed by watching `capacity()` go 2, 6, 14, 30, 62.

## Time and space

**Append.** A non-resizing append is `O(1)`. A resize at size `n` is `Θ(n)`. By the aggregate argument above the `n` appends cost less than `3n` in total (`n` writes plus fewer than `2n` copies), so the **amortised** cost is `O(1)`, and the accounting method gives an exact charge of 3 per append (see [Amortised Analysis](/notes/dsa/foundations/amortised-analysis/)).

**Worst-case latency.** Amortised is a statement about a sequence, not a single call. One append in a million can take a million steps. If you have a hard per-call deadline, such as a real-time loop or a request handler with a tight latency budget, a spike of `O(n)` copying may be unacceptable even though the average is fine. Pre-size the array, or use a structure with worst-case guarantees.

**Space.** Right after a doubling the array is half empty, so capacity can be nearly `2n` for `n` items. With the quarter rule, capacity stays within `4n`. During a resize both arrays exist, so the peak is higher still.

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| Growing by a fixed amount | Total copying is `Θ(n²)` | Multiply the capacity by a constant factor |
| Shrinking at half full | Resizing on every operation near the boundary | Shrink at a quarter full, so the new array is half full |
| Confusing size and capacity | Reading unused slots, or reporting the wrong length | `size` is what the user sees. `capacity` is internal |
| `new ArrayList<>(100)` then `list.get(5)` | `IndexOutOfBoundsException`. The argument sets capacity, not size | Add items first. The list is still empty |
| `list.remove(1)` on a `List<Integer>` | Removes the item at **index** 1, not the value 1 | `list.remove(Integer.valueOf(1))` for the value |
| Removing inside a for-each | `ConcurrentModificationException` | Use the iterator's `remove`, or `removeIf` |
| Removing many items one by one | Each removal shifts the tail, so `Θ(n²)` in total | Compact in one pass with two pointers, or use `removeIf` |
| Holding an iterator or an array reference across a resize | The reference may point at the old, abandoned array | Re-read from the container after any operation that can grow it |
| Not clearing freed slots in an object array | Memory kept alive by stale references | `data[--size] = null` |
| Expecting memory to be returned | A big list that shrinks in size keeps its capacity in `ArrayList` | Copy to a new list or call `trimToSize()` |
| Quoting `O(1)` append without "amortised" | Misses the occasional `O(n)` resize | Say "amortised `O(1)`" |

## Comparison

| | Dynamic array | [Singly linked list](/notes/dsa/data-structures/linked-lists/singly-linked-list/) | [Static array](/notes/dsa/data-structures/arrays-and-strings/arrays/) |
|---|---|---|---|
| Index access | `O(1)` | `O(n)` | `O(1)` |
| Append | amortised `O(1)`, worst `O(n)` | `O(1)` with a tail | needs spare room |
| Insert or remove at the front | `O(n)` | `O(1)` | `O(n)` |
| Insert or remove in the middle | `O(n)` | `O(1)` once you hold the node | `O(n)` |
| Worst-case single operation | `O(n)` | `O(1)` at the head | n/a |
| Cache locality | excellent | poor | excellent |
| Memory per element | one slot, plus spare capacity | element plus link plus header | one slot |

The dynamic array is the sensible default list. It is also the usual way to build a stack, because pushing and popping at the end are exactly the amortised `O(1)` operations. For a queue it is a poor fit unless you add a circular buffer, because removing from the front shifts everything.

## Interview use

- **Say "amortised"** when you state the cost of `ArrayList.add`, `list.append` or `StringBuilder.append`, and be ready to explain the doubling argument in two sentences.
- **Remove an item in `O(1)` when order does not matter** by overwriting it with the last item and shrinking the size. This is the trick behind *Insert Delete GetRandom O(1)* (LeetCode 380), which pairs a dynamic array with a hash map from value to index.
- **Avoid repeated middle removals.** Filtering a list with many `remove` calls is `Θ(n²)`, while a read pointer and write pointer do it in one pass (LeetCode 27 and 283, see [Two Pointers](/notes/leetcode-patterns/two-pointers/)).
- **Know the resize question.** "What happens if I append a million items one at a time?" Total `O(n)`, with about `log₂ n` resizes.
- **Heaps, hash tables and stacks** are all built on this structure, so the argument returns again and again.

## Key takeaways

- A dynamic array is a static array plus a size and a policy for replacing it when it is full.
- Grow by a constant factor above 1. Doubling copies fewer than `2n` items over `n` appends, so append is amortised `O(1)`. A fixed increment is quadratic.
- Shrink later than you grow: halve at a quarter full. Halving at half full thrashes.
- Amortised `O(1)` allows an occasional `O(n)` append. It is not a per-call guarantee.
- Insertion and removal in the middle still cost `O(n)`, and removing many items one at a time is quadratic.
- Library growth factors differ (about 1.5 for `ArrayList`, about 1.125 for CPython), but all are geometric.

## References

- Skiena, *The Algorithm Design Manual* (3rd ed.), Section 3.1.1, "Arrays": the doubling process and the proof that total movement is at most `2n`, pp. 70 to 71.
- La Rocca, *Grokking Data Structures*, Chapter 5, "Dynamic arrays: Handling dynamically sized datasets", pp. 59 to 75: limits of static arrays (p. 60), growth strategies (pp. 62 to 68), shrinking (p. 68), implementation (p. 70).
- Sedgewick and Wayne, *Algorithms* (4th ed.), Section 1.3: array resizing and the quarter-full rule, pp. 136 to 137; Algorithm 1.1, p. 141. Proposition E, the amortised cost of the resizing-array stack, p. 199.
- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 16.4, "Dynamic tables": expansion and the contraction pitfall, pp. 459 to 467.
