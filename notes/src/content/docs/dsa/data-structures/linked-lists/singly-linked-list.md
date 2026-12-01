---
title: Singly Linked List
description: "Order stored in next references: O(1) work at the head, O(n) to reach a position. The predecessor rule behind every operation, with insert, remove and search you can step through in Java and Python."
sidebar:
  order: 1
---

A singly linked list stores a sequence as a chain of separately allocated **nodes**. Each node holds one element and one reference, `next`, to the node after it. The list object keeps a reference to the first node, the **head**, and usually to the last, the **tail**, plus a count.

:::note[The idea in one paragraph]
Order lives in references, not in memory addresses. In an array you compute where element `i` is. In a linked list the only way to find what comes after a node is to read its `next`. So changing the sequence next to a node you already hold is cheap (rewrite one or two references, nothing moves), while reaching position `i` is expensive (follow `i` references from the head). Almost everything below follows from those two facts.
:::

Sedgewick and Wayne give the cleanest definition: a linked list is either empty (`null`) or a reference to a node holding an item and a reference to a linked list (p. 142). Every non-empty list is one node plus a smaller list, which is why recursion and induction fit lists so well.

## At a glance

| Operation | Time | Why |
|-----------|------|-----|
| `addFirst`, `removeFirst`, `getFirst` | `O(1)` | Only `head` changes |
| `addLast`, `getLast` | `O(1)` with a tail reference, `O(n)` without | The tail has to be found before it can be extended |
| `removeLast` | `O(n)`, even with a tail reference | The new tail is the node *before* the old one, and nodes cannot look back |
| `get(i)`, `set(i, x)` | `O(i)` | Position `i` is reached by following `i` links |
| `add(i, x)`, `remove(i)` | `O(i)` to find the predecessor, then `O(1)` | Every change is made through the predecessor's `next` |
| Insert or remove *after a node you hold* | `O(1)` | Two reference writes |
| `indexOf`, `contains` | `O(n)` | Linear scan. Binary search needs random access, so it is impossible |
| `reverse` in place | `O(n)` time, `O(1)` extra space | One pass, three references |
| Space | `Θ(n)` | One node object per element |

Reach for it when you add and remove at the front (a stack), when you hold node references and splice there, or when someone hands you a `ListNode`. Avoid it when you need indexing, when you remove from the back often, or when memory and cache behaviour matter more than cheap splicing.

## Why it exists

Arrays pay for their address arithmetic. Because element `i` lives at `base + i × size`, indexing is `O(1)`, but every element must sit in exactly one place. Inserting at the front of an `n`-element array shifts `n` elements, and a full array must be copied into a bigger one before it can grow. Grokking Algorithms makes the same contrast with a treasure hunt: each item can live anywhere, and each one tells you where the next is (pp. 25 to 27). Once position is not tied to address:

- Front insertion and removal need no shifting: allocate a node, change `head`.
- Growth never copies. There is no capacity and no resize spike.
- Splicing at a known place is a few reference writes.

The price is that you cannot jump to a position, you walk to it. A linked list is not "a faster array for inserts". It is a different trade: cheap change at positions you already hold, expensive positioning (Grokking Algorithms is careful to say that its `O(1)` insertion assumes you already have the spot, pp. 29 to 30).

:::note[Practical caveat]
On real hardware `ArrayList` and `ArrayDeque` usually beat a linked list even for list-shaped workloads. Contiguous arrays are cache friendly and use far less memory per element. The singly linked list matters most as a building block (stacks, queues, hash-table chains, adjacency lists), as the structure interviewers use, and as the basis of persistent and lock-free structures.
:::

## Representation

Grokking Data Structures describes a linked list as two tiers: an outer list object that clients use, and inner node objects that only the list touches (Ch. 6, p. 81).

```java
private static final class Node<E> {
    E item;         // the element
    Node<E> next;   // the successor, or null for the last node
}

private Node<E> head;   // first node, or null when empty
private Node<E> tail;   // last node, or null when empty
private int size;       // number of nodes
```

- **`head`** is the only entry point. Lose it and the whole chain is unreachable.
- **`tail`** is an optimisation. It makes `addLast` `O(1)`. Without it, building a list of `n` items by appending costs `Θ(n²)` (derived below). It also has a cost: every method that changes the list must check whether `tail` needs updating, which Sedgewick and Wayne warn is a classic source of bugs (p. 145).
- **`size`** is an optimisation. It makes `size()` `O(1)` and lets index checks fail before any walking.
- **`private static final`** on `Node`: private so clients can never get a node and create a cycle behind the list's back (Grokking Data Structures names this the principle of least authority, p. 86), and static so a node does not carry a hidden reference to its list.

A node is an object: a header plus two references, which is roughly 24 bytes on a typical 64-bit JVM with compressed references, against about 4 bytes for an array slot. The exact figures depend on the JVM, but the ratio is the lesson. A linked list spends several times more memory on bookkeeping than an array does.

## Invariants

A **representation invariant** is a condition on the fields that every public method can assume on entry and must restore before it returns. Writing them down turns "remember to update tail" into a checklist.

1. **Empty state:** `size == 0` if and only if `head == null` if and only if `tail == null`.
2. **Count:** following `next` from `head` visits exactly `size` nodes and then reaches `null`. The chain has no cycle.
3. **Tail:** the last node visited is `tail`, and `tail.next == null`.
4. **Encapsulation:** no node is reachable from outside the list.

Invariants may be broken for a moment inside a method, between two writes. What matters is that they hold again before the method returns. Every bug in the pitfalls section below is one of these four failing.

## How the operations work

Everything in a singly linked list goes through one rule.

:::note[The predecessor rule]
The only reference that points at a node is its predecessor's `next` (or `head`, if it has no predecessor). So **every structural change is made by rewriting the predecessor's `next` or `head`.** The cost of any operation is therefore the cost of *finding the predecessor*, because the rewrite itself is `O(1)`.
:::

| Operation | Predecessor | Cost of finding it |
|-----------|-------------|--------------------|
| `addFirst`, `removeFirst` | none, it is `head` | `O(1)` |
| `addLast` | `tail` | `O(1)` |
| `add(i, x)`, `remove(i)` | node at `i - 1` | `O(i)` |
| `removeLast` | node at `size - 2` | `O(n)` |
| remove by value | node before the first match | `O(n)` |

Step through the three operations below. Use the first tab with `i = 0`, `i = size` and a middle index to see the three cases of insertion, and the second with the tail index to see why `tail` must be repaired. The counter shows how many links each operation had to follow.

<iframe class="viz" src="/notes/viz/singly-linked-list/walkthrough.html" title="Singly linked list operations" loading="lazy" allowfullscreen style="height:1180px"></iframe>

Two details are worth stopping on.

**The order of writes in an insertion.** `add(2, 6)` builds the new node with `next` already set to `pred.next`, and only then points `pred.next` at it. Done the other way round (`pred.next = node` first) you would have overwritten the only reference to the rest of the list. The rule is: connect the new node to what comes after it first, then redirect the existing reference.

**Removing the last node.** Even with a `tail` reference, `removeLast` is `O(n)`. Deletion writes to the predecessor, and nothing points backward, so you must walk to the node before the tail. Sedgewick and Wayne make the same point: the link to the last node is no help in removing it, and the standard fix is a doubly linked list (p. 145, Exercise 1.3.19).

## A complete Java implementation

The walkthrough writes each method out directly. The class below factors the same logic into the two primitives from the predecessor rule, `linkAfter` and `unlinkAfter`. All maintenance of `head`, `tail` and `size` lives in those two methods, so it is written and tested once. It was compiled with `javac --release 17` and checked against `ArrayList` on 3,000 random operation sequences, including `reverse` followed by `addLast` to confirm `tail` stays correct.

```java
import java.util.Iterator;
import java.util.NoSuchElementException;
import java.util.Objects;

public class SinglyLinkedList<E> implements Iterable<E> {

    private static final class Node<E> {
        E item;
        Node<E> next;
        Node(E item, Node<E> next) { this.item = item; this.next = next; }
    }

    private Node<E> head;   // first node, or null when empty
    private Node<E> tail;   // last node, or null when empty
    private int size;

    public int size()        { return size; }
    public boolean isEmpty() { return size == 0; }

    /** Inserts x after pred, or at the front when pred is null. */
    private void linkAfter(Node<E> pred, E x) {
        Node<E> node = new Node<>(x, pred == null ? head : pred.next);
        if (pred == null) head = node; else pred.next = node;
        if (node.next == null) tail = node;
        size++;
    }

    /** Removes the node after pred, or the head when pred is null. */
    private E unlinkAfter(Node<E> pred) {
        Node<E> target = pred == null ? head : pred.next;
        if (pred == null) head = target.next; else pred.next = target.next;
        if (target == tail) tail = pred;
        size--;
        return target.item;
    }

    private Node<E> nodeAt(int i) {
        Node<E> n = head;
        for (int k = 0; k < i; k++) n = n.next;
        return n;
    }

    private void checkIndex(int i, int limit) {
        if (i < 0 || i >= limit) throw new IndexOutOfBoundsException("index " + i + ", size " + size);
    }

    public void addFirst(E x) { linkAfter(null, x); }
    public void addLast(E x)  { linkAfter(tail, x); }

    public void add(int i, E x) {                 // 0 <= i <= size
        checkIndex(i, size + 1);
        linkAfter(i == 0 ? null : nodeAt(i - 1), x);
    }

    public E removeFirst() {
        if (head == null) throw new NoSuchElementException();
        return unlinkAfter(null);
    }

    public E removeLast() {
        if (head == null) throw new NoSuchElementException();
        return unlinkAfter(size == 1 ? null : nodeAt(size - 2));   // O(n): walk to the node before the tail
    }

    public E remove(int i) {                      // 0 <= i < size
        checkIndex(i, size);
        return unlinkAfter(i == 0 ? null : nodeAt(i - 1));
    }

    public E get(int i) { checkIndex(i, size); return nodeAt(i).item; }

    public int indexOf(Object x) {
        int i = 0;
        for (Node<E> n = head; n != null; n = n.next, i++)
            if (Objects.equals(n.item, x)) return i;
        return -1;
    }

    public void reverse() {
        Node<E> prev = null, curr = head;
        tail = head;
        while (curr != null) {
            Node<E> next = curr.next;
            curr.next = prev;
            prev = curr;
            curr = next;
        }
        head = prev;
    }

    @Override public Iterator<E> iterator() {
        return new Iterator<>() {
            private Node<E> cur = head;
            public boolean hasNext() { return cur != null; }
            public E next() {
                if (cur == null) throw new NoSuchElementException();
                E x = cur.item; cur = cur.next; return x;
            }
        };
    }
}
```

`linkAfter` sets `tail` when the new node has no successor, which covers both "appended at the end" and "inserted into an empty list". `unlinkAfter` repairs `tail` when it removes the last node, which covers both "removed the tail" and "removed the only node" (then `pred` is `null`, so `tail` becomes `null`). Handling those cases in one place is the point of the factoring.

The reversal is the same three-pointer loop used by the [Linked List Reversal](/notes/leetcode-patterns/linked-list-reversal/) pattern. Note the line `tail = head` before the loop: the old head becomes the new tail.

## Time and space

**Cost model.** Count links followed, one per `current = current.next`. Allocation, comparison and a reference write are `O(1)`, so the two primitives are `O(1)` and the cost of each operation is the number of links followed to find its predecessor.

**Indexed access.** `nodeAt(i)` runs its loop body `i` times, so it is `Θ(i)` and `Θ(n)` in the worst case. For an index chosen uniformly from the `n` positions, the expected number of links is

$$\frac{1}{n}\sum_{i=0}^{n-1} i = \frac{n-1}{2} \in \Theta(n)$$

So random access is slow typically, not just in the worst case.

**Search.** A successful `indexOf`, with the target equally likely at each position, compares `(n+1)/2` nodes on average. An unsuccessful one compares exactly `n`. Sorting does not help, because binary search needs `O(1)` access to the middle.

**Why the tail reference matters.** Appending `n` items without a tail walks `0, 1, 2, …, n−1` links:

$$\sum_{k=0}^{n-1} k = \frac{n(n-1)}{2} \in \Theta(n^2)$$

With a tail reference each append is `O(1)` and the same build is `Θ(n)`. The same arithmetic shows that draining a list with repeated `removeLast` is `Θ(n²)` while draining with repeated `removeFirst` is `Θ(n)`. This is why a linked-list queue adds at the tail and removes from the head, never the reverse.

**A loop of `get(i)` calls.** `for (i = 0; i < n; i++) list.get(i)` costs `Σ Θ(i) = Θ(n²)`. Use the iterator, which follows each link once.

**Space.** The structure is `Θ(n)`. Every method above uses `O(1)` extra space. A *recursive* traversal or reversal uses `Θ(n)` stack frames, and on a very long list that ends in `StackOverflowError`. See [Recursion](/notes/dsa/foundations/recursion/) for why.

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| Overwriting `next` before saving it | The rest of the list is lost | Save `next` first. Connect the new node to the successor before redirecting the old link |
| Not moving `tail` when the last node is removed | Later appends attach to a detached node and vanish | Keep the check in one primitive: `if (target == tail) tail = pred` |
| Leaving `tail` set after removing the only node | `isEmpty()` and `getLast()` disagree | Invariant 1. Test the single-node case explicitly |
| Forgetting `head` when appending to an empty list | `head` stays `null` while `tail` is set | Treat "empty" as "insert at the front" |
| `current.next.next` on the last node | `NullPointerException` | Check `fast != null && fast.next != null` before a double step |
| Calling `removeLast` "O(1) because I have a tail" | A wrong complexity claim | Deletion writes to the predecessor, which is `O(n)` to find |
| Saying "insertion is O(1)" with no qualifier | Misleading | Separate the cost of *finding* the position from the cost of relinking |
| Comparing values with `==` | Works for small `Integer`, fails above 127 | Use `Objects.equals` |
| Comparing nodes with `equals` in cycle detection | False positives when values repeat | Cycle checks ask about node identity: use `==` |
| Advancing `prev` after a deletion | Consecutive matches get skipped | Advance `prev` only when the current node is kept |
| Recursing over a long list | `StackOverflowError` | Iterate |
| Removing inside a for-each | `ConcurrentModificationException` (in Java's built-in lists) | Use the iterator's `remove` or `removeIf` |

## Comparison

| | Singly linked (head + tail) | [Doubly linked](/notes/dsa/data-structures/linked-lists/doubly-linked-list/) | `ArrayList` | `ArrayDeque` |
|---|---|---|---|---|
| Index access | `O(n)` | `O(n)`, from the nearer end | `O(1)` | none |
| Add at front | `O(1)` | `O(1)` | `O(n)` | amortised `O(1)` |
| Remove at front | `O(1)` | `O(1)` | `O(n)` | `O(1)` |
| Add at back | `O(1)` | `O(1)` | amortised `O(1)` | amortised `O(1)` |
| Remove at back | `O(n)` | `O(1)` | `O(1)` | `O(1)` |
| Splice at a node you hold | `O(1)` | `O(1)` | `O(n)` | not supported |
| Memory per element | node: header + 1 link | node: header + 2 links | one slot | one slot |
| Cache locality | poor | poor | excellent | excellent |

"Amortised" is explained in [Amortised Analysis](/notes/dsa/foundations/amortised-analysis/). How to choose:

- Need indexing or binary search: a dynamic array.
- Need a stack or queue: `ArrayDeque` in Java. Use a singly linked list when you are building one yourself, or need a hard `O(1)` per operation with no amortisation.
- Need to remove arbitrary nodes you hold, such as an LRU cache: a doubly linked list.
- Need to cycle round: a [circular list](/notes/dsa/data-structures/linked-lists/circular-linked-list/).

## Interview use

Interviews almost always give you a bare `ListNode` with `val` and `next`, and no list object, no tail and no size. The tricks that come up again and again:

- **Dummy node.** Make a node in front of the head so that "the head" stops being a special case. Insert, delete and merge then all follow the same code.
- **Two pointers.** A slow and a fast pointer find the middle or a cycle, and a gap of `k` between two pointers finds the `k`-th from the end. See [Fast and Slow Pointers](/notes/leetcode-patterns/fast-and-slow-pointers/) and [Two Pointers](/notes/leetcode-patterns/two-pointers/).
- **Reverse in place.** The three-pointer loop in [Linked List Reversal](/notes/leetcode-patterns/linked-list-reversal/).
- **Say the cost of finding the node.** "Insertion is `O(1)` once I hold the predecessor" is the sentence that shows you understand.

| Problem | LeetCode | Idea |
|---------|----------|------|
| Reverse Linked List | 206 | Three-pointer loop |
| Merge Two Sorted Lists | 21 | Dummy node, splice the smaller head |
| Remove Linked List Elements | 203 | Dummy node, advance `prev` only on a keep |
| Remove Nth Node From End | 19 | Two pointers `n` apart |
| Middle of the Linked List | 876 | Slow and fast pointers |
| Linked List Cycle | 141 | Slow and fast pointers, compare by identity |
| Palindrome Linked List | 234 | Find the middle, reverse the second half |
| Intersection of Two Linked Lists | 160 | Two pointers that swap lists at the end |
| Add Two Numbers | 2 | Walk both lists with a carry |
| Delete Node in a Linked List | 237 | Copy the successor into the node, then bypass it |

## Key takeaways

- A singly linked list stores order in `next` references, so it trades `O(1)` indexing for `O(1)` relinking at positions you already hold.
- Every structural change goes through the **predecessor**. The cost of an operation is the cost of finding it.
- Head operations are `O(1)`. With a tail, append is `O(1)`. `removeLast` is `O(n)` no matter what.
- Keep the invariants (empty consistency, count, tail) in two primitives instead of repeating them in every method.
- Connect the new node first, then redirect the old reference. Save `next` before you overwrite it.
- A dummy node removes the head special case. It is the single most useful list trick in interviews.
- "Good on paper" is not the same as fast: `ArrayDeque` and `ArrayList` usually win in Java.

## References

- Sedgewick and Wayne, *Algorithms* (4th ed.), Section 1.3, "Linked lists", pp. 142 to 146: the recursive definition (p. 142), insert at the beginning (p. 144), remove from the beginning and insert at the end (p. 145), traversal (p. 146). Why removing the last node needs a walk and what to do about it (p. 145); Exercise 1.3.19 (p. 164) and Exercise 1.3.30 on reversal (pp. 165 to 166).
- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 10.2, "Linked lists", pp. 258 to 264. Exercise 10.2-1 (delete from a singly linked list is `Θ(n)`), 10.2-2 and 10.2-3 (stack and queue from a singly linked list), 10.2-5 (reverse in `Θ(n)` time, constant space), p. 264.
- La Rocca, *Grokking Data Structures*, Chapter 6, "Linked lists: A flexible dynamic collection", pp. 77 to 101: arrays versus lists (p. 78), the two-tier design (p. 81), keeping nodes private (pp. 85 to 86), sorted lists (pp. 89 to 90).
- Bhargava, *Grokking Algorithms*, Chapter 2, "Arrays and linked lists", pp. 25 to 30.
