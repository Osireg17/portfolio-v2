---
title: Deques
description: "A double-ended queue: add and remove at both ends in O(1). The ring buffer that steps the head backwards, why a doubly linked list or ArrayDeque both work, and the sliding-window uses, with steppable Java and Python."
sidebar:
  order: 3
---

A **deque** (pronounced "deck") is a double-ended queue. It lets you insert and remove at **both** ends. CLRS gives the definition in an exercise: a stack allows insertion and deletion at only one end, a queue allows insertion at one end and deletion at the other, and a deque allows both at both ends (Exercise 10.1-6, p. 258). That makes it the most general of the three, and a [stack](/notes/dsa/data-structures/stacks-and-queues/stacks/) and a [queue](/notes/dsa/data-structures/stacks-and-queues/queues/) are both deques with some operations switched off.

:::note[One structure, three interfaces]
Use only `addFirst` and `removeFirst` and a deque behaves as a stack. Use `addLast` and `removeFirst` and it is a queue. This is why Java's `ArrayDeque` is the recommended class for **both** stack and queue work, and why you rarely need to choose a different structure for either.
:::

## At a glance

| Operation | Time | Notes |
|-----------|------|-------|
| `addFirst(x)`, `addLast(x)` | `O(1)` (amortised on a growing array) | One end each |
| `removeFirst()`, `removeLast()` | `O(1)` | One end each |
| `peekFirst()`, `peekLast()` | `O(1)` | Read an end |
| Access in the middle | `O(n)` for a linked deque, `O(1)` with index arithmetic on a ring | Not part of the interface |
| Search | `O(n)` | |
| Space | `Θ(n)` | |

## Two implementations

**A circular array.** This is the [queue's ring buffer](/notes/dsa/data-structures/stacks-and-queues/queues/#the-circular-buffer) with one more operation. `addLast` writes at `(head + size) % length` as before. `addFirst` has to put the new item in front of the current head, so it moves the head **backwards**: `head = (head − 1 + length) % length`, then writes there. The extra `+ length` matters, because in Java `%` of a negative number is negative, so `(0 − 1) % 8` is `−1`, not `7`. `removeLast` reads the item at `(head + size − 1) % length` and decrements the size. No item ever moves. When the ring is full it grows by copying the items in logical order.

**A doubly linked list.** Keep `head` and `tail`. Each end operation is a constant number of pointer writes, which is the whole point of the [doubly linked list](/notes/dsa/data-structures/linked-lists/doubly-linked-list/): removing the last node needs no walk, because each node knows its predecessor. Sedgewick and Wayne make a deque an exercise for both representations: Exercise 1.3.33 asks for a `Deque` that uses a doubly linked list, and a `ResizingArrayDeque` (p. 167).

A **singly** linked list will not do. Removing the last node costs `O(n)`, so one of the four operations is slow. The array ring is the usual choice in practice for the same reasons as for stacks and queues: locality, fewer allocations and no per-node overhead.

## The walkthrough

Operations are entered as `+5` (add last), `^5` (add first), `-` (remove first) and `~` (remove last). Try the "Wrap at the front" preset: adding at the front of an empty ring moves `head` from slot 0 back to slot 3, the last slot, so the item at the front of the deque is physically at the end of the array. That is the whole trick, and the reason `head − 1` needs the `+ length`.

<iframe class="viz" src="/notes/viz/deques/walkthrough.html" title="Circular buffer deque" loading="lazy" allowfullscreen style="height:1420px"></iframe>

The "Grow while wrapped" preset fills the ring, wraps it, and then forces a growth: the copy reads from `(head + k) % length`, so the items land in the new array in logical order and `head` returns to 0.

## A complete Java implementation

Compiled with `javac --release 17` and compared with `java.util.ArrayDeque` on 3,000 random sequences of all four end operations plus both peeks, including the empty cases.

```java
import java.util.NoSuchElementException;

/** A double-ended queue on a circular array: all four end operations are amortised O(1). */
public class RingDeque<E> {
    private Object[] q = new Object[4];
    private int head, size;

    public boolean isEmpty() { return size == 0; }
    public int size()        { return size; }

    private void grow() {
        Object[] bigger = new Object[2 * q.length];
        for (int k = 0; k < size; k++) bigger[k] = q[(head + k) % q.length];
        q = bigger;
        head = 0;
    }

    public void addLast(E x) {
        if (size == q.length) grow();
        q[(head + size) % q.length] = x;
        size++;
    }

    public void addFirst(E x) {
        if (size == q.length) grow();
        head = (head - 1 + q.length) % q.length;      // step back, wrapping round
        q[head] = x;
        size++;
    }

    @SuppressWarnings("unchecked")
    public E removeFirst() {
        if (size == 0) throw new NoSuchElementException();
        E x = (E) q[head];
        q[head] = null;
        head = (head + 1) % q.length;
        size--;
        return x;
    }

    @SuppressWarnings("unchecked")
    public E removeLast() {
        if (size == 0) throw new NoSuchElementException();
        int i = (head + size - 1) % q.length;
        E x = (E) q[i];
        q[i] = null;
        size--;
        return x;
    }

    @SuppressWarnings("unchecked")
    public E peekFirst() { if (size == 0) throw new NoSuchElementException(); return (E) q[head]; }

    @SuppressWarnings("unchecked")
    public E peekLast() { if (size == 0) throw new NoSuchElementException(); return (E) q[(head + size - 1) % q.length]; }
}
```

## The library versions

**Java: `ArrayDeque`.**

```java
Deque<Integer> d = new ArrayDeque<>();
d.addFirst(1);   d.addLast(2);          // throw on failure
d.offerFirst(3); d.offerLast(4);        // return false on failure
d.removeFirst(); d.removeLast();        // throw NoSuchElementException if empty
d.pollFirst();   d.pollLast();          // return null if empty
d.peekFirst();   d.peekLast();          // return null if empty
```

`ArrayDeque` is a circular array that doubles when full. It does not allow `null` elements, because `null` is its "empty" signal. `LinkedList` also implements `Deque`, using a doubly linked list. It allows `null` but allocates a node for every element, so use `ArrayDeque` unless you need `null` or you are removing in the middle through an iterator.

**Python: `collections.deque`.**

```python
from collections import deque
d = deque()
d.append(1); d.appendleft(2)       # add last, add first
d.pop(); d.popleft()               # remove last, remove first: IndexError if empty
d = deque(maxlen=3)                # a bounded deque drops from the other end when full
```

Operations at either end are `O(1)`. Indexing is fast near the ends but `O(n)` in the middle. A `deque` with `maxlen` discards the oldest item automatically, which is a convenient fixed-size history or sliding window.

## Where deques are used

- **Sliding window maximum.** Keep a deque of indices whose values are in decreasing order. New items pop smaller items off the back, and expired items leave from the front. Every index is added once and removed once, so the whole pass is `O(n)`. See [Monotonic Deque](/notes/leetcode-patterns/monotonic-deque/) and [Sliding Window](/notes/leetcode-patterns/sliding-window/).
- **0-1 BFS.** In a graph whose edges cost 0 or 1, push zero-cost neighbours on the front and one-cost neighbours on the back, so the deque stays ordered by distance without a priority queue.
- **Palindrome checks** by comparing and removing both ends.
- **Undo history** with a limit: add new actions at the back, drop the oldest from the front.
- **Work stealing** schedulers, where a worker takes tasks from one end of its own deque and thieves take from the other.
- **Stack and queue in one**, when you want to choose the order at run time.

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| `head - 1` without adding the length | A negative index in Java, so `ArrayIndexOutOfBoundsException` | `(head - 1 + length) % length` |
| Computing the back as `head + size - 1` without `%` | Reads or writes past the end | Take `% length` |
| Growing a wrapped ring by a straight array copy | Items out of order | Copy from `(head + k) % length` into slot `k`, reset `head` to 0 |
| Using a singly linked list | `removeLast` is `O(n)` | A doubly linked list or a ring |
| Putting `null` into an `ArrayDeque` | `NullPointerException` | Use a sentinel value or `LinkedList` |
| Mixing the throwing and null-returning methods | Surprise `NoSuchElementException` or `null` | Pick one family and be consistent |
| Removing from an empty deque | Underflow | Check `isEmpty()`, or use the `poll` family |
| Using a Python `list` as a deque | `insert(0, x)` and `pop(0)` are `O(n)` | `collections.deque` |
| Forgetting that `deque(maxlen=n)` drops silently | Data disappears | Only use it when dropping the oldest is what you want |

## Comparison

| | Ring deque | Doubly linked deque | `ArrayList` | Singly linked list |
|---|---|---|---|---|
| Add or remove at the back | amortised `O(1)` | `O(1)` | amortised `O(1)` | add `O(1)`, remove `O(n)` |
| Add or remove at the front | amortised `O(1)` | `O(1)` | `O(n)` | `O(1)` |
| Access by index | `O(1)` by arithmetic | `O(n)` | `O(1)` | `O(n)` |
| Memory per item | one slot | node plus two links | one slot | node plus one link |
| Locality | excellent | poor | excellent | poor |

## Interview use

| Problem | LeetCode | Idea |
|---------|----------|------|
| Sliding Window Maximum | 239 | Monotonic deque of indices. See [Monotonic Deque](/notes/leetcode-patterns/monotonic-deque/) |
| Design Circular Deque | 641 | The ring buffer on this page. Settle the full and empty tests first |
| Shortest Subarray with Sum at Least K | 862 | Monotonic deque over prefix sums |
| Constrained Subsequence Sum | 1425 | DP with a monotonic deque for the window maximum |
| Valid Palindrome | 125 | Two ends, as a deque or two pointers |
| Design Browser History | 1472 | Bounded history with moves back and forward |
| Moving Average from Data Stream | 346 | A bounded window: add at the back, drop from the front |

The sentence to say: "I need to take from both ends, so a deque. `ArrayDeque` gives `O(1)` at both ends."

## Key takeaways

- A deque inserts and removes at both ends in `O(1)`. A stack and a queue are restricted deques.
- On a ring, `addFirst` steps the head back with `(head − 1 + length) % length`. The `+ length` is what keeps it non-negative.
- No item moves on a ring. Only `head` and `size` change, except when it grows and copies in logical order.
- A doubly linked list also works. A singly linked list does not, because `removeLast` is `O(n)`.
- In Java use `ArrayDeque`, which forbids `null`. In Python use `collections.deque`, which can bound its length.
- Monotonic-deque sliding-window problems are the main interview use.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Exercise 10.1-6, the deque and its four operations, p. 258.
- Sedgewick and Wayne, *Algorithms* (4th ed.), Exercises 1.3.31 (a doubly linked `DoubleNode`, p. 166) and 1.3.33 (a `Deque` on a doubly linked list and a `ResizingArrayDeque`, p. 167).
- The ring-buffer wrap-around is the same as in La Rocca, *Grokking Data Structures*, Chapter 9, pp. 143 to 146 (see the [Queues](/notes/dsa/data-structures/stacks-and-queues/queues/) page).
