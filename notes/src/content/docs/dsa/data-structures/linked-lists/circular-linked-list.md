---
title: Circular Linked List
description: "A list whose last node points back to the first, so there is no end and no null. Why storing only the tail gives O(1) at both ends, the infinite-loop trap, and Josephus round-robin you can step through."
sidebar:
  order: 3
---

A circular linked list is a linked list whose last node points back to the first instead of to `null`. CLRS puts it as a ring: the `next` of the tail is the head, and in the doubly linked case the `prev` of the head is the tail (p. 259). Every node has a successor, so you can keep walking forever.

:::note[Singly or doubly is a separate choice]
Circular is a property of the ends, not a different kind of node. Grokking Data Structures says a circular list can be built from either singly or doubly linked nodes, and the choice between them depends only on whether you need to move in both directions (Ch. 6, p. 99). This page uses the singly linked kind, and the same ideas carry over to the doubly linked ring.
:::

## When a ring is the right shape

Some data is naturally cyclic, and a list with an end forces you to write "if I fall off the end, go back to the start" everywhere. Grokking Data Structures lists a slideshow or carousel that repeats, the stages of a repeating process, and resources used in turn such as servers or cache nodes (pp. 98 to 99). A singly linked ring is enough when you only go one way (a slideshow, round-robin routing). You need a doubly linked ring when you also need to step back (a carousel with a back button).

## At a glance

Store `tail`, not `head`. The head is `tail.next`, so one reference gives you both ends:

| Operation | Time | Why |
|-----------|------|-----|
| `peekFirst` | `O(1)` | `tail.next` |
| `addFirst`, `addLast` | `O(1)` | Link in after the tail. `addLast` then advances `tail` by one |
| `removeFirst` | `O(1)` | `tail.next = first.next` |
| `rotate` (head goes to the back) | `O(1)` | `tail = tail.next`, nothing is relinked |
| `removeLast` | `O(n)` | The new tail is the node before the old one, found by walking the whole ring |
| Remove after a node you hold | `O(1)` | Same predecessor rule as any singly linked list |
| `get(i)`, search | `O(n)` | Walk from the head, for at most one lap |
| Space | `Θ(n)` | One link per node, and no `null` end |

With only a `head` reference, `addLast` would need a lap to find the tail. Keeping `tail` instead costs no more space and makes the front *and* the back reachable in one step. That is the whole design point of this structure.

## Representation and invariants

```java
private static final class Node<E> {
    E item;
    Node<E> next;
}

private Node<E> tail;   // null when empty; the head is tail.next
private int size;
```

1. **Empty:** `tail == null` if and only if `size == 0`.
2. **Ring:** starting at `tail.next` and following `next` exactly `size` times returns to `tail.next`. No node has `next == null`.
3. **One node:** `tail.next == tail`. A single-node ring points at itself.

Grokking Data Structures adds an implementation note for a circular doubly linked list: you do not need a separate tail, because it is `head.prev` (p. 99).

## How the operations work

**`addFirst`.** Create the node. If the ring is empty, point it at itself and make it the tail. Otherwise point it at the old head (`tail.next`) and then point `tail.next` at it. That is two writes and no walk.

**`addLast` reuses `addFirst`.** Adding at the front and adding at the back put the new node in the same place in the ring, between the tail and the old head. The only difference is which node is *called* the head: for `addFirst` it is the new node, for `addLast` it is the old head. So `addLast` is `addFirst` followed by `tail = tail.next`, which moves the tail pointer onto the new node. The structure did not change, only the label on the seam.

**`removeFirst`.** The head is `tail.next`. If it is also the tail, it was the only node, so the ring becomes empty (`tail = null`). Otherwise `tail.next = first.next`.

**Round robin (Josephus).** N people stand in a circle and every `k`-th is removed, counting continues from the next person, until one is left. It is a natural ring problem because nothing needs to wrap around. CLRS states it as Problem 17-2 and gives the `(7, 3)` permutation as ⟨3, 6, 2, 7, 5, 1, 4⟩ (p. 496), and Sedgewick and Wayne pose it as Exercise 1.3.37 (p. 168). The default input in the fourth tab below is exactly that case, so you can check that people 3, 6, 2, 7, 5, 1 leave in that order and 4 survives.

Step through all four operations. Try the empty ring and the one-node ring in the first tab to see the self-pointing special case.

<iframe class="viz" src="/notes/viz/circular-linked-list/walkthrough.html" title="Circular linked list operations" loading="lazy" allowfullscreen style="height:900px"></iframe>

:::note[Why the Josephus loop stops]
The loop condition `pred.next != pred` is the one-node test from invariant 3. Each pass removes one node, so after `n − 1` passes a single node is left, and it points at itself. The loop never needs a counter and never tests for `null`, because there are no nulls in a ring.
:::

## A complete Java implementation

It was compiled with `javac --release 17` and checked against `ArrayDeque` on 3,000 random sequences of `addFirst`, `addLast`, `removeFirst`, `peekFirst` and `rotate`, comparing the full contents after every step.

```java
import java.util.Iterator;
import java.util.NoSuchElementException;

/** A circular singly linked list that stores only tail. The head is tail.next. */
public class CircularList<E> implements Iterable<E> {

    private static final class Node<E> {
        E item;
        Node<E> next;
        Node(E item) { this.item = item; }
    }

    private Node<E> tail;   // null when empty
    private int size;

    public int size()        { return size; }
    public boolean isEmpty() { return size == 0; }

    public E peekFirst() {
        if (tail == null) throw new NoSuchElementException();
        return tail.next.item;
    }

    public void addFirst(E x) {
        Node<E> node = new Node<>(x);
        if (tail == null) {
            node.next = node;            // a one-node ring points at itself
            tail = node;
        } else {
            node.next = tail.next;       // new node points at the old head
            tail.next = node;            // tail points at the new node
        }
        size++;
    }

    public void addLast(E x) {
        addFirst(x);
        tail = tail.next;                // the new node becomes the tail
    }

    public E removeFirst() {
        if (tail == null) throw new NoSuchElementException();
        Node<E> first = tail.next;
        if (first == tail) tail = null;  // it was the only node
        else tail.next = first.next;
        size--;
        return first.item;
    }

    /** Moves the head to the back in O(1): the old head becomes the new tail. */
    public void rotate() {
        if (tail != null) tail = tail.next;
    }

    /** One lap, starting at the head. */
    @Override public Iterator<E> iterator() {
        return new Iterator<>() {
            private Node<E> cur = (tail == null) ? null : tail.next;
            private int left = size;
            public boolean hasNext() { return left > 0; }
            public E next() {
                if (left == 0) throw new NoSuchElementException();
                E x = cur.item;
                cur = cur.next;
                left--;
                return x;
            }
        };
    }
}
```

The iterator counts `size` steps rather than watching for `null`, because there is no `null` to find. That is the central coding difference from a normal list.

`rotate` is the operation a scheduler wants. "Give the front task a turn, then send it to the back" is a single pointer move.

## Time and space

**Everything at the ends is `O(1)`**, for the reasons in the table above. `removeLast` is the exception, and it is `Θ(n)` because the predecessor of the tail has to be found by walking the ring. If you need `O(1)` removal at both ends of a ring, use the doubly linked kind, where `head.prev` is the tail.

**Traversal** is `Θ(n)` for one lap. Anything that walks "until it finds something" must also stop after one lap, or it loops forever on a missing value.

**Round robin.** The Josephus loop above does at most `k − 1` pointer moves and one removal per person, so about `n·k` steps overall. Faster solutions exist (CLRS asks for `O(n)` when `m` is constant and `O(n lg n)` otherwise, p. 496), but they do not walk a ring.

**Space** is `Θ(n)`, one link per node, the same as a singly linked list. The ring needs no sentinel and no null.

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| Traversing with `while (n != null)` | Never ends. There is no `null` | Count `size` steps, or use a do-while that stops on returning to the start |
| Searching for a value that is not there | Infinite loop | Stop after one lap |
| Forgetting the empty case | `NullPointerException` on `tail.next` | Check `tail == null` first. An empty ring has no tail at all |
| Forgetting the one-node case | `first == tail`, and `tail.next = first.next` leaves `tail` pointing at a removed node | Branch on `first == tail` and set `tail = null` |
| Not closing the ring on insert into an empty list | The node's `next` is `null` and the first traversal crashes | Point the first node at itself |
| Deleting the node a "current" pointer refers to | The cursor points at a removed node | Move the cursor before you unlink, as Grokking Data Structures warns for step-by-step traversal (p. 100) |
| Using `size` as a stop condition without keeping it correct | A lap ends early or late | Update `size` in every add and remove, and test it |
| Breaking the ring on purpose and forgetting to restore it | Later code sees a normal list | If you cut the ring (see the interview trick below), cut it exactly once, at a known point |

## Comparison

| | Circular singly (tail only) | Singly (head + tail) | Doubly linked | `ArrayDeque` |
|---|---|---|---|---|
| Add at either end | `O(1)` | `O(1)` | `O(1)` | amortised `O(1)` |
| Remove at front | `O(1)` | `O(1)` | `O(1)` | `O(1)` |
| Remove at back | `O(n)` | `O(n)` | `O(1)` | `O(1)` |
| Rotate | `O(1)` | `O(1)` (remove front, add back) | `O(1)` | `O(1)` |
| Fields to maintain | `tail` | `head`, `tail` | `head`, `tail` | indices |
| End of list | none | `null` | `null` | n/a |

In Java you would reach for `ArrayDeque` and rotate with `addLast(pollFirst())`. A hand-built ring is worth it when you need to splice or remove nodes in place while cycling, when the language gives you nodes to work with, or when the problem is explicitly circular.

## Interview use

| Problem | LeetCode | Idea |
|---------|----------|------|
| Find the Winner of the Circular Game | 1823 | The Josephus problem. Simulate with a ring or a queue, or use the closed form |
| Insert into a Sorted Circular Linked List | 708 | Find where `prev.val <= x <= next.val`, or the seam where the maximum meets the minimum. Handle all-equal values and the empty list |
| Rotate List | 61 | Join the tail to the head to make a ring, walk to the new tail, and cut the ring there |
| Linked List Cycle | 141 | A cycle is a ring that a tail leads into. See [Fast and Slow Pointers](/notes/leetcode-patterns/fast-and-slow-pointers/) |
| Design Circular Queue | 622 | A ring buffer, or a circular linked list with a fixed length |

The recurring trick is to **close the ring to remove special cases, then cut it again**: closing the list lets you walk past the end without a wrap-around branch, and you cut it once at the end. For problems with a list that has an unknown cycle, the pointer-chasing techniques in [Fast and Slow Pointers](/notes/leetcode-patterns/fast-and-slow-pointers/) are the tool.

## Key takeaways

- A circular list has no end: the tail points at the head, and there is no `null`.
- Store `tail`, not `head`. The head is `tail.next`, so both ends and `rotate` are `O(1)`.
- `addLast` is `addFirst` followed by `tail = tail.next`. Only which node is called the tail changes.
- The one-node ring points at itself, and the empty ring has no tail at all. Those are the two special cases.
- Never loop until `null`. Count `size` steps or stop on returning to the start.
- `removeLast` is still `O(n)` in a singly linked ring. Use a doubly linked ring if you need it fast.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 10.2: circular lists (p. 259), the circular doubly linked list with a sentinel (pp. 261 to 264). Problem 17-2, the Josephus permutation and its `(7, 3)` example, p. 496.
- La Rocca, *Grokking Data Structures*, Chapter 6, "Circular linked lists", pp. 97 to 100: examples (pp. 98 to 99), implementation tips and the doubly linked case (pp. 99 to 100), recap (p. 101).
- Sedgewick and Wayne, *Algorithms* (4th ed.), Exercise 1.3.37, the Josephus problem, p. 168.
