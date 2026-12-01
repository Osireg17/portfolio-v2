---
title: Queues
description: "First in, first out: add at the back, remove from the front, both O(1). Why an array queue needs a circular buffer, the head-and-size ring you can step through, and the linked version, in Java and Python."
sidebar:
  order: 2
---

A queue returns elements in the order they arrived: **FIFO**, first in first out. You add at the **back** (enqueue) and remove from the **front** (dequeue). A line at a shop works exactly like this. Where a [stack](/notes/dsa/data-structures/stacks-and-queues/stacks/) has one working end, a queue has two, and making both ends constant time is the whole difficulty of implementing one.

:::note[Two ends, two references]
Grokking Data Structures lists the differences: for a stack you only need a reference to the top, but for a queue you need both the front and the rear, and a stack grows and shrinks at the same end while a queue evolves asymmetrically (Ch. 9, p. 140). CLRS defines it the same way: the element deleted is always the one that has been in the set the longest, and there are several efficient ways to build one from an array (p. 254).
:::

## At a glance

| Operation | Time | Notes |
|-----------|------|-------|
| `enqueue(x)` | `O(1)` (amortised on a growing array) | Add at the back |
| `dequeue()` | `O(1)` | Remove from the front |
| `peek()` | `O(1)` | Read the front |
| `isEmpty()`, `size()` | `O(1)` | A counter |
| Search | `O(n)` | A queue is not for lookup |
| Space | `Θ(n)` | Ring buffer: one slot per item plus spare. Linked: one node per item |

CLRS states that `ENQUEUE` and `DEQUEUE` each take `O(1)` time in its array implementation (p. 257).

## Why a plain array does not work

Put the items in an array with a `front` and a `rear` index. Enqueue writes at the rear and moves it right. Dequeue reads at the front and moves it right. After a few dequeues there is a hole at the start of the array, and once the rear reaches the end the queue looks full even though the front is mostly empty.

Grokking Data Structures describes the options (pp. 143 to 146). A **linear queue** just calls it full when the rear hits the end, so the usable capacity shrinks over time and you get only `n` insertions in total. You can **shift** everything back to index 0, but that costs `O(n)` every time. The better answer is to **reuse the freed space** without moving anything, by treating the array as a circle.

## The circular buffer

Imagine the end of the array joined to its start. After slot `length − 1` comes slot `0` again. The operator that does this is the remainder, `%`: with an array of 8, virtual index 8 is slot `8 % 8 = 0`, 9 is slot 1, and so on (GDS pp. 145 to 146). CLRS describes the same wrap-around by letting location 1 follow location `n` in a circular order (p. 256).

The ring needs two numbers. This page uses **`head`**, the slot of the front item, and **`size`**, the number of items. The back is then `(head + size) % length`, the next free slot.

- **Enqueue** writes at `(head + size) % length` and increments `size`.
- **Dequeue** reads `q[head]`, moves `head` to `(head + 1) % length` and decrements `size`. No item moves. Only a counter changes.
- When `size == length` the ring is full. A growable version allocates a bigger array and copies the items **in logical order**, so `head` goes back to 0 and the wrap disappears.

Step through the walkthrough. The first preset shows the wrap: after four enqueues and two dequeues, the next two enqueues land in slots 0 and 1, at the start of the array, even though the queue's front is in slot 2. The second preset fills the ring while it is wrapped and shows the copy straightening it out.

<iframe class="viz" src="/notes/viz/queues/walkthrough.html" title="Circular buffer queue" loading="lazy" allowfullscreen style="height:1030px"></iframe>

### Head and size, or head and tail?

CLRS keeps `Q.head` and `Q.tail` (the next free slot) instead of a size. That has a catch: when the queue is empty, `head == tail`, and when it is completely full, `head == tail` again. The two cases cannot be told apart, so CLRS lets the queue hold at most `n − 1` elements in an array of `n` and calls it full when `head == tail + 1` (p. 256). Keeping a separate `size`, as here, removes the ambiguity and uses every slot, at the cost of one extra field. A third option is a boolean "full" flag. Pick one convention and test the full and empty cases, because that is where ring buffers go wrong.

## The linked implementation

A singly linked list gives a queue directly, as long as you add at one end and remove at the other. Add at the **tail** and remove at the **head**: the tail reference makes `addLast` `O(1)`, and removing the head is `O(1)`. The other way round fails, because removing the last node of a singly linked list is `O(n)`, as the [singly linked list](/notes/dsa/data-structures/linked-lists/singly-linked-list/) page shows. CLRS poses this as Exercise 10.2-3: implement a queue with a singly linked list so that `ENQUEUE` and `DEQUEUE` take `O(1)` time, and ask whether extra attributes are needed (p. 264). The answer is the tail reference. Sedgewick and Wayne develop the linked queue and warn that removing the only node must also reset the last-node reference, in the discussion on p. 145 and in their FIFO queue, Algorithm 1.3 (p. 151).

The linked queue has worst-case `O(1)` operations and never copies, but, as with stacks, an array-backed ring is usually faster in practice because of locality and fewer allocations.

## A complete Java implementation

Both classes were compiled with `javac --release 17` and compared with `java.util.ArrayDeque` on 3,000 random operation sequences, including empty-queue errors.

```java
import java.util.NoSuchElementException;

/** A FIFO queue on a circular array: enqueue and dequeue are amortised O(1). */
public class RingQueue<E> {
    private Object[] q = new Object[4];
    private int head;                         // index of the front item
    private int size;

    public boolean isEmpty() { return size == 0; }
    public int size()        { return size; }

    public void enqueue(E x) {
        if (size == q.length) grow();
        q[(head + size) % q.length] = x;      // the next free slot, wrapping round
        size++;
    }

    @SuppressWarnings("unchecked")
    public E peek() {
        if (size == 0) throw new NoSuchElementException();
        return (E) q[head];
    }

    @SuppressWarnings("unchecked")
    public E dequeue() {
        if (size == 0) throw new NoSuchElementException();
        E x = (E) q[head];
        q[head] = null;                       // do not loiter
        head = (head + 1) % q.length;
        size--;
        return x;
    }

    private void grow() {
        Object[] bigger = new Object[2 * q.length];
        for (int k = 0; k < size; k++) bigger[k] = q[(head + k) % q.length];   // copy in logical order
        q = bigger;
        head = 0;
    }
}
```

```java
import java.util.NoSuchElementException;

/** A FIFO queue on a singly linked list: add at the tail, remove at the head, both worst-case O(1). */
public class LinkedQueue<E> {
    private static final class Node<E> {
        final E item;
        Node<E> next;
        Node(E item) { this.item = item; }
    }

    private Node<E> head, tail;
    private int size;

    public boolean isEmpty() { return size == 0; }
    public int size()        { return size; }

    public void enqueue(E x) {
        Node<E> node = new Node<>(x);
        if (tail == null) head = node; else tail.next = node;
        tail = node;
        size++;
    }

    public E peek() {
        if (head == null) throw new NoSuchElementException();
        return head.item;
    }

    public E dequeue() {
        if (head == null) throw new NoSuchElementException();
        E x = head.item;
        head = head.next;
        if (head == null) tail = null;        // the queue became empty
        size--;
        return x;
    }
}
```

The ring version does not shrink. Add the quarter-full rule from [Dynamic Arrays](/notes/dsa/data-structures/arrays-and-strings/dynamic-arrays/) if memory matters, and remember to unwrap when you copy.

**In real Java code, use `ArrayDeque` as a queue** (`offer`, `poll`, `peek`). It is a circular array. `LinkedList` also implements `Queue` but allocates a node per item. In Python use `collections.deque` (`append` and `popleft`, both `O(1)`). Do **not** use a `list` with `pop(0)`, which shifts every remaining item and is `O(n)`.

## What about a dynamic array?

Backing a queue with a plain dynamic array makes enqueue cheap and dequeue expensive, because removing the first element shifts all the others. Grokking Data Structures looks at this directly in its section on dynamic arrays (pp. 154 to 155). The circular buffer fixes it by moving an index instead of the items. The two ideas combine: a ring buffer that doubles when full, as above, is exactly how `ArrayDeque` works.

A queue can also be built from **two stacks**: push onto an input stack, and when you need to dequeue, pour the input stack into an output stack, which reverses it. Each item is moved at most twice, so the cost is amortised `O(1)` per operation (CLRS Exercise 10.1-7, p. 258).

## Where queues are used

Anything that must be served in arrival order is a queue problem: print jobs, requests waiting for a worker, a buffer between a producer and a consumer, messages in a broker, and round-robin scheduling. In algorithms, a queue is what makes **breadth-first search** visit nodes in order of distance: it takes the oldest discovered node first, so closer nodes are always processed before farther ones. See [Graph BFS and DFS](/notes/leetcode-patterns/graph-bfs-and-dfs/). A queue of a fixed maximum length that drops its oldest item is the heart of a sliding window, and a double-ended variant is the [monotonic deque](/notes/leetcode-patterns/monotonic-deque/) pattern.

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| Dequeue from an empty queue | Underflow: an exception or a stale value | Check `isEmpty()` first |
| Letting `head == tail` mean both empty and full | The two states look identical | Keep a `size` (or a flag), or sacrifice one slot as CLRS does |
| Computing the back as `head + size` with no `%` | Writes past the end of the array | `(head + size) % length` |
| Growing a wrapped ring by copying `q` straight across | Items end up in the wrong order | Copy from `(head + k) % length` into slot `k`, and reset `head` to 0 |
| Forgetting to reset `tail` when a linked queue empties | Next enqueue attaches to a removed node | `if (head == null) tail = null` |
| Using `list.pop(0)` in Python or `remove(0)` on an `ArrayList` | `O(n)` per dequeue, so `O(n²)` overall | `collections.deque`, `ArrayDeque` |
| Adding at the head and removing at the tail of a singly linked list | `O(n)` removal | Add at the tail, remove at the head |
| Not clearing a dequeued slot in an object array | A stale reference keeps an object alive | `q[head] = null` |
| Using a queue where order of priority matters | Urgent items wait behind old ones | A priority queue (heap) instead |

## Comparison

| | Ring buffer | Linked queue | `list` with `pop(0)` | Two stacks |
|---|---|---|---|---|
| Enqueue | amortised `O(1)` | `O(1)` | `O(1)` amortised | `O(1)` |
| Dequeue | `O(1)` | `O(1)` | `O(n)` | amortised `O(1)` |
| Worst single operation | `O(n)` (grow) | `O(1)` | `O(n)` | `O(n)` |
| Memory per item | one slot, plus spare | node plus link | one slot | one slot |
| Locality | excellent | poor | excellent | good |

## Interview use

| Problem | LeetCode | Idea |
|---------|----------|------|
| Implement Queue using Stacks | 232 | Input and output stacks, pour when the output stack is empty |
| Implement Stack using Queues | 225 | Rotate the queue after each push |
| Design Circular Queue | 622 | Exactly the ring buffer on this page. Decide the full test first |
| Binary Tree Level Order Traversal | 102 | BFS: process the queue one level at a time using its size |
| Number of Islands | 200 | BFS from each unvisited land cell |
| Rotting Oranges | 994 | Multi-source BFS, with the queue seeded by every rotten orange |
| Number of Recent Calls | 933 | Queue of timestamps, popping the old ones |
| Moving Average from Data Stream | 346 | Fixed-size window queue plus a running sum |

The sentence to say: "I will use a queue so that things are handled in the order they were discovered. With a ring buffer or `ArrayDeque` both ends are `O(1)`."

## Key takeaways

- A queue gives FIFO access: enqueue at the back, dequeue at the front, both `O(1)`.
- A plain array wastes the space freed at the front. A circular buffer reuses it by wrapping indices with `%`, so no item is ever shifted.
- Keep `head` and `size`. The back is `(head + size) % length`. Using `head` and `tail` alone cannot tell full from empty.
- Growing a ring copies items in logical order and resets `head` to 0.
- A linked queue adds at the tail and removes at the head. The other direction is `O(n)`.
- In Java use `ArrayDeque`, in Python `collections.deque`. Never use `pop(0)`.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 10.1.3, "Stacks and queues": the array queue with `Q.head` and `Q.tail`, wrap-around, and `ENQUEUE`/`DEQUEUE` (pp. 254 to 257). Exercise 10.1-7, queue from two stacks, p. 258. Exercise 10.2-3, queue from a singly linked list, p. 264.
- La Rocca, *Grokking Data Structures*, Chapter 9, "Queues: Keeping information in the same order as it arrives", pp. 137 to 157: the ADT (pp. 138 to 141), array queues, linear versus circular and the modulo trick (pp. 142 to 146), implementation (p. 147), dynamic arrays (pp. 154 to 155), applications (p. 156).
- Sedgewick and Wayne, *Algorithms* (4th ed.), Section 1.3: insert at the end of a linked list and the special case of the only node (p. 145), the resizing array queue and its head and tail indices (p. 140), and the linked-list FIFO queue, Algorithm 1.3 (p. 151).
