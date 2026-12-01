---
title: Doubly Linked List
description: "A previous link beside each next link: O(1) removal of any node you hold and O(1) work at both ends. The four-write insert and two-write unlink, with a sentinel variant and a step-through in Java and Python."
sidebar:
  order: 2
---

A doubly linked list gives every node a second reference, `prev`, pointing at the node before it. That one extra link fixes the main weakness of the [singly linked list](/notes/dsa/data-structures/linked-lists/singly-linked-list/): a node can now find its own predecessor, so removing a node you hold, and removing the last node, no longer need a walk.

:::note[What the extra link buys]
In a singly linked list every change is made through the predecessor, and finding the predecessor costs a walk. With `prev`, a node *is* its own predecessor lookup. `unlink(node)` becomes two writes whether the node is at the head, the tail or the middle. The price is one more reference per node and one more write to keep correct on every change.
:::

CLRS describes the general picture: each element has `key`, `next` and `prev`, and a list can be singly or doubly linked, sorted or unsorted, circular or not. Its own pseudocode then assumes the unsorted, doubly linked case (p. 259).

## At a glance

| Operation | Time | Why |
|-----------|------|-----|
| `addFirst`, `addLast`, `removeFirst`, `removeLast` | `O(1)` | Both ends are stored, and every node knows its neighbours |
| Insert before or after a node you hold | `O(1)` | Four writes |
| Remove a node you hold | `O(1)` | Two writes, no search |
| `get(i)`, `add(i, x)`, `remove(i)` | `O(min(i, n − i))` to reach the node, so `O(n)` worst case | Walk from whichever end is nearer |
| `indexOf`, remove by value | `O(n)` | Linear search. `prev` does not help it |
| Concatenate two lists | `O(1)` | Link one tail to the other head |
| Space | `Θ(n)`, one extra reference per node | `item`, `prev`, `next` |

## Representation and invariants

```java
private static final class Node<E> {
    E item;
    Node<E> prev, next;
}

private Node<E> head, tail;   // both null when empty
private int size;
```

Grokking Data Structures shows the same shape and notes that the list now stores a link to the tail too, which makes deleting from the end fast at the cost of keeping that link correct (Ch. 6, p. 92). The invariants are the singly linked ones plus the two that tie the directions together:

1. **Empty state:** `size == 0` if and only if `head == null` if and only if `tail == null`.
2. **Forward chain:** following `next` from `head` visits exactly `size` nodes and ends at `tail`, and `tail.next == null`.
3. **Mirror:** for every node `x`, `x.next != null` implies `x.next.prev == x`, and `x.prev != null` implies `x.prev.next == x`.
4. **Ends:** `head.prev == null`.

Invariant 3 is the one that makes doubly linked lists easy to break. Every insertion and removal changes links in *two* nodes, and forgetting either half leaves the list looking fine in one direction and corrupt in the other.

## When you need the second direction

Grokking Data Structures motivates it with a side-scrolling game whose hero must be able to go back to a previous room, which a singly linked list cannot do (p. 93). The same need shows up whenever you move both ways through a sequence: undo and redo, a browser's back and forward buttons, layers in a document, the lines of a text editor. The book's rule of thumb is that the best reason to choose a doubly linked list is to move through the list in both directions (recap, p. 101). The other big reason is the one CLRS stresses: deleting an element you already have a pointer to is `O(1)` (pp. 260 to 261).

## How the operations work

Insertion is the interesting one. To put a node between `pred` and `succ`, four references change: the new node's own `prev` and `next`, then `pred.next` and `succ.prev`. The code below inserts *before* a given node and uses `null` to mean "at the end", which lets one method serve `addFirst`, `addLast` and `add(i, x)`.

Removal is two writes: make the node's predecessor skip forward over it, and make its successor skip backward over it. Each write has an end-of-list branch, because at the head there is no predecessor to write into (so `head` changes) and at the tail there is no successor (so `tail` changes).

Step through both operations below. Try `add(1, 6)` and `add(4, 6)` on the default list and watch `nodeAt` choose the nearer end, then try `remove(5)` on the tail and compare the links followed with what a singly linked list would need.

<iframe class="viz" src="/notes/viz/doubly-linked-list/walkthrough.html" title="Doubly linked list operations" loading="lazy" allowfullscreen style="height:1130px"></iframe>

**Why the order of writes is safe.** The new node is built with both of its links already set, so it can reach the rest of the list immediately. Only then do `pred.next` and `succ.prev` change. At no point is a node unreachable from both ends, and the list is only inconsistent between the last two writes.

## CLRS: LIST-INSERT and LIST-DELETE

CLRS gives the pointer version without a list object. `LIST-INSERT(x, y)` splices `x` in right after `y` in `O(1)` time, and `LIST-DELETE(L, x)` removes `x` in `O(1)` time, but a delete *by key* first needs `LIST-SEARCH`, which is `Θ(n)` (pp. 260 to 261). The book also points out that compared with an array, insertion and deletion at the front of a doubly linked list are `O(1)` against `Θ(n)`, while finding the `k`-th element is `O(1)` in an array and `Θ(k)` in a list (p. 261).

## The sentinel version

All of the `if (pred == null)` and `if (succ == null)` branches exist because the ends are special. CLRS removes them with a **sentinel**: a dummy node `nil` that sits between the tail and the head, turning the list into a circular doubly linked list (pp. 261 to 263). `nil.next` is the head and `nil.prev` is the tail. An empty list is just the sentinel pointing at itself. Then insertion and deletion have no branches at all:

```java
private Node<E> insertAfter(Node<E> y, E x) {   // y == nil inserts at the front
    Node<E> node = new Node<>(x);
    node.next = y.next;
    node.prev = y;
    y.next.prev = node;
    y.next = node;
    size++;
    return node;
}

private E unlink(Node<E> node) {                // never call this on nil
    node.prev.next = node.next;
    node.next.prev = node.prev;
    size--;
    return node.item;
}

public void addFirst(E x) { insertAfter(nil, x); }
public void addLast(E x)  { insertAfter(nil.prev, x); }
public E removeFirst()    { return unlink(nil.next); }   // check size > 0 first
public E removeLast()     { return unlink(nil.prev); }
```

`nil` is created once as `new Node<>(null)` with `nil.next = nil.prev = nil`. CLRS notes the trade-offs: a sentinel simplifies code and can shave a constant factor off a search, but it does not change the asymptotics, and with many tiny lists the extra node per list adds up, so use it where it really simplifies things (p. 264). `java.util.LinkedList` does not use a sentinel; it keeps `first` and `last` and branches, as in the main implementation below.

## A complete Java implementation

This is the `head` and `tail` version, built on `linkBefore` and `unlink`. It was compiled with `javac --release 17` and checked against `ArrayList` on 3,000 random operation sequences, comparing both the forward and the backward iteration after every step. The sentinel code above was checked the same way.

```java
import java.util.Iterator;
import java.util.NoSuchElementException;
import java.util.Objects;

public class DoublyLinkedList<E> implements Iterable<E> {

    private static final class Node<E> {
        E item;
        Node<E> prev, next;
        Node(E item, Node<E> prev, Node<E> next) { this.item = item; this.prev = prev; this.next = next; }
    }

    private Node<E> head, tail;
    private int size;

    public int size()        { return size; }
    public boolean isEmpty() { return size == 0; }

    /** Inserts x just before succ; succ == null means "at the end". */
    private void linkBefore(Node<E> succ, E x) {
        Node<E> pred = (succ == null) ? tail : succ.prev;
        Node<E> node = new Node<>(x, pred, succ);
        if (pred == null) head = node; else pred.next = node;
        if (succ == null) tail = node; else succ.prev = node;
        size++;
    }

    /** Removes node, which must be in this list. */
    private E unlink(Node<E> node) {
        if (node.prev == null) head = node.next; else node.prev.next = node.next;
        if (node.next == null) tail = node.prev; else node.next.prev = node.prev;
        size--;
        return node.item;
    }

    /** Walks from whichever end is nearer. */
    private Node<E> nodeAt(int i) {
        Node<E> n;
        if (i < size / 2) {
            n = head;
            for (int k = 0; k < i; k++) n = n.next;
        } else {
            n = tail;
            for (int k = size - 1; k > i; k--) n = n.prev;
        }
        return n;
    }

    private void checkIndex(int i, int limit) {
        if (i < 0 || i >= limit) throw new IndexOutOfBoundsException("index " + i + ", size " + size);
    }

    public void addFirst(E x) { linkBefore(head, x); }
    public void addLast(E x)  { linkBefore(null, x); }

    public void add(int i, E x) {                 // 0 <= i <= size
        checkIndex(i, size + 1);
        linkBefore(i == size ? null : nodeAt(i), x);
    }

    public E removeFirst() {
        if (head == null) throw new NoSuchElementException();
        return unlink(head);
    }

    public E removeLast() {
        if (tail == null) throw new NoSuchElementException();
        return unlink(tail);                      // O(1): the node knows its predecessor
    }

    public E remove(int i) { checkIndex(i, size); return unlink(nodeAt(i)); }

    public E get(int i) { checkIndex(i, size); return nodeAt(i).item; }

    public int indexOf(Object x) {
        int i = 0;
        for (Node<E> n = head; n != null; n = n.next, i++)
            if (Objects.equals(n.item, x)) return i;
        return -1;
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

    public Iterator<E> descendingIterator() {
        return new Iterator<>() {
            private Node<E> cur = tail;
            public boolean hasNext() { return cur != null; }
            public E next() {
                if (cur == null) throw new NoSuchElementException();
                E x = cur.item; cur = cur.prev; return x;
            }
        };
    }
}
```

Notice that `addFirst` is `linkBefore(head, x)`. When the list is empty `head` is `null`, which `linkBefore` reads as "at the end", and inserting at the end of an empty list is exactly inserting at the front. That is the kind of case collapse the predecessor-and-successor view gives you.

## Time and space

**Cost model.** Count links followed. Insert and unlink are a constant number of writes, so the cost of an operation is the cost of finding its node.

**Indexed access.** `nodeAt(i)` follows `i` links when `i < n/2` and `n − 1 − i` links otherwise, so at most about `n/2`. That is a factor of two better than a singly linked list, but still `Θ(n)`: the worst case is the middle. Random access is not what this structure is for.

**Ends.** `addFirst`, `addLast`, `removeFirst` and `removeLast` are all `O(1)`, which is what makes it a natural deque. The `removeLast` that cost `Θ(n)` in the singly linked list is a single `unlink(tail)` here.

**Concatenation.** Joining two lists is one assignment, `a.tail.next = b.head` plus `b.head.prev = a.tail` and an update of `a.tail`, as Grokking Data Structures shows for the task-list example (p. 97). Merging two arrays instead needs a new array and a full copy. Take care with the empty-list cases, because either side can have a `null` end.

**Space.** `Θ(n)`. Each node carries one more reference than in a singly linked list. The extra word is sometimes hidden by object alignment in a managed runtime, but in general a doubly linked list costs more memory per element, and the recap of Grokking Data Structures lists that as the downside (p. 100).

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| Updating `next` but not `prev` (or the reverse) | Forward traversal works, backward traversal corrupts or loops | Treat the four writes of an insert and the two of a delete as one unit. Check invariant 3 in tests |
| Not repairing `head` when removing the first node | `head` points at a removed node | The `node.prev == null` branch in `unlink` |
| Not repairing `tail` when removing the last node | Later appends attach to a removed node | The `node.next == null` branch in `unlink` |
| Removing the only node | Both `head` and `tail` must become `null` | The two branches in `unlink` both fire. Test it |
| Unlinking a node twice | Corrupts a neighbour, because its stale `prev` and `next` still point into the list | Clear `node.prev` and `node.next` after unlinking, as `java.util.LinkedList` does |
| Using a node reference after removal | Reads stale data | Do not hand out node references. If you must (an LRU cache does), document who owns them |
| Calling `unlink` on the sentinel | Destroys the list structure | Never expose the sentinel (CLRS p. 263) |
| Handing back node references to callers | They can break the mirror invariant | Keep `Node` private, as with the singly linked list |
| Concatenating without checking for empty lists | `NullPointerException` on `b.head.prev` | Handle `a` empty and `b` empty first |

## Comparison

| | Singly linked | **Doubly linked** | `ArrayList` | `ArrayDeque` |
|---|---|---|---|---|
| Remove at back | `O(n)` | `O(1)` | `O(1)` | `O(1)` |
| Remove a node you hold | `O(n)`, needs the predecessor | `O(1)` | `O(n)` | not supported |
| Backward traversal | no | yes | yes | yes |
| Memory per element | one link | two links | one slot | one slot |
| Cache locality | poor | poor | excellent | excellent |

Choose it when you need to remove arbitrary nodes you already hold (the LRU cache pairs a hash map with a doubly linked list so that "move this entry to the front" is `O(1)`), when you move both ways through the data, or when you need a deque and want a guaranteed `O(1)` with no amortisation. For most plain queue and deque work in Java, `ArrayDeque` is faster. Java's own `LinkedList` is a doubly linked list.

CLRS's exercise 10.2-6 shows that a doubly linked list can even be stored with a single reference per node by saving `next XOR prev` instead of both (p. 264). It is a good puzzle about information, but it needs raw pointer arithmetic and does not survive a garbage collector that moves objects, so it is not something you would write in Java or Python.

## Interview use

| Problem | LeetCode | Idea |
|---------|----------|------|
| LRU Cache | 146 | Hash map from key to node, plus a doubly linked list ordered by recency. Move to front and evict from the tail, both `O(1)` |
| Design Browser History | 1472 | A cursor over a doubly linked list, or two stacks |
| Design Circular Deque | 641 | Ring buffer or a doubly linked list |
| Flatten a Multilevel Doubly Linked List | 430 | DFS, splicing child lists in and keeping `prev` correct |
| Design Linked List | 707 | Implement both the singly and doubly linked versions |

Two habits from this page carry over directly. Say out loud which four references an insertion changes, and in what order. And when a problem says "given a node, remove it", reach for `prev`.

## Key takeaways

- A doubly linked list adds `prev`, so a node can find its own predecessor. Removing a node you hold is `O(1)`, and so is removing the last node.
- Inserts change four references and removals change two. Keep both directions correct (the mirror invariant) or the list silently corrupts.
- `nodeAt` walks from the nearer end, which halves the walk but leaves random access `Θ(n)`.
- A sentinel turns the list into a ring with no end cases, so insert and delete lose all their `if` branches. It simplifies code, not asymptotics.
- It costs one more reference per node. Use it when you need both directions or `O(1)` removal at a held node, such as an LRU cache. Otherwise a singly linked list or `ArrayDeque` is leaner.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 10.2, "Linked lists": forms of lists (p. 259); `LIST-SEARCH`, `LIST-PREPEND`, `LIST-INSERT` (pp. 260 to 261); `LIST-DELETE` and the comparison with arrays (p. 261); sentinels and the circular doubly linked list (pp. 261 to 264); Exercise 10.2-6, the XOR linked list (p. 264).
- La Rocca, *Grokking Data Structures*, Chapter 6, "Doubly linked lists", pp. 91 to 97: node and list classes (p. 92), the need to move both ways (pp. 93 to 94), insert (pp. 94 to 95), delete (p. 96), concatenation (p. 97); recap, pp. 100 to 101.
- Sedgewick and Wayne, *Algorithms* (4th ed.), p. 145 (the standard fix for removing the last node is a doubly linked list) and Exercise 1.3.31, "DoubleNode", p. 166.
