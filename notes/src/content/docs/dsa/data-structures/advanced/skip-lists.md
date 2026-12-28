---
title: Skip Lists
description: "A sorted linked list with express lanes: coin flips for node height, search, insert and delete in expected O(log n), with Java, Python and a step-through walkthrough."
sidebar:
  order: 4
---

A **skip list** is a sorted [linked list](/notes/dsa/data-structures/linked-lists/singly-linked-list/) with extra lanes that skip ahead. It gives search, insert and delete in **expected** `O(log n)`, with no rotations or rebalancing.

A plain sorted linked list has to be walked one node at a time, so finding a key costs `O(n)`.

:::note[The invariant]
Level `0` is a sorted linked list of every key. Each higher level is also a sorted list, holding a **subset** of the level below.
:::

## At a glance

`n` is the number of keys.

| Operation | Expected | Worst case |
|-----------|----------|------------|
| Search | `O(log n)` | `O(n)` |
| Insert | `O(log n)` | `O(n)` |
| Delete | `O(log n)` | `O(n)` |
| Space | `O(n)` | `O(n)` for a fixed maximum height |

"Expected" is an average over the coin flips the structure makes, not over the input. No particular order of insertions forces the bad case.

## Heights from coin flips

When a key is inserted, its node is given a height: start at `1`, and keep flipping a coin, adding one level for each head. About half the nodes reach level `1`, a quarter reach level `2`, and so on.

```text
level 2:  head ----------------> 9 -------------------------> nil
level 1:  head ------> 6 ------> 9 ------------> 17 --------> nil
level 0:  head -> 3 -> 6 -> 7 -> 9 -> 12 -> 14 -> 17 -> 19 -> nil
```

The `head` node holds no key and is as tall as the list allows.

## Searching

Start at `head` on the highest level in use. **Move right while the next key is smaller than the target.** When it is not, drop down a level. After level `0`, the next node is the target or the target is absent.

To find `14` above: on level `2` move to `9`, then drop, because the next is `nil`. On level `1` the next key `17` is too big, so drop. On level `0` move to `12`. The next node is `14`.

## Inserting and deleting

Both first run a search, remembering on every level the **last node before the target**. Those are the only nodes whose pointers change.

- **Insert:** pick a height, then on each level up to it, splice the new node in after the remembered node.
- **Delete:** on each level where the node appears, point the remembered node past it.

## Implementation

A set of integers: adding a key that is already there does nothing. The `head` node's key is never read, so every integer value is a legal key.

```java
import java.util.Random;

final class SkipList {
    private static final int MAX_LEVEL = 32;

    private static final class Node {
        final int key;
        final Node[] next;                              // next[i] is the successor on level i
        Node(int key, int height) { this.key = key; next = new Node[height]; }
    }

    private final Node head = new Node(0, MAX_LEVEL);   // its key is never read
    private final Random random = new Random();
    private int level = 1;                              // levels in use
    private int size;

    private Node[] predecessors(int key) {
        Node[] before = new Node[MAX_LEVEL];
        Node x = head;
        for (int i = level - 1; i >= 0; i--) {
            while (x.next[i] != null && x.next[i].key < key) x = x.next[i];
            before[i] = x;
        }
        return before;
    }

    boolean contains(int key) {
        Node x = predecessors(key)[0].next[0];
        return x != null && x.key == key;
    }

    boolean add(int key) {                              // false if already present
        Node[] before = predecessors(key);
        Node found = before[0].next[0];
        if (found != null && found.key == key) return false;
        int height = 1;
        while (height < MAX_LEVEL && random.nextBoolean()) height++;
        while (level < height) before[level++] = head;
        Node node = new Node(key, height);
        for (int i = 0; i < height; i++) {
            node.next[i] = before[i].next[i];
            before[i].next[i] = node;
        }
        size++;
        return true;
    }

    boolean remove(int key) {                           // false if absent
        Node[] before = predecessors(key);
        Node x = before[0].next[0];
        if (x == null || x.key != key) return false;
        for (int i = 0; i < x.next.length; i++) before[i].next[i] = x.next[i];
        while (level > 1 && head.next[level - 1] == null) level--;
        size--;
        return true;
    }

    int size() { return size; }
}
```

```python
import random


class SkipList:
    MAX_LEVEL = 32

    class Node:
        def __init__(self, key, height):
            self.key = key
            self.next = [None] * height                 # next[i] is the successor on level i

    def __init__(self):
        self.head = self.Node(None, self.MAX_LEVEL)     # its key is never read
        self.level = 1                                  # levels in use
        self.size = 0

    def _predecessors(self, key):
        before = [self.head] * self.MAX_LEVEL
        x = self.head
        for i in range(self.level - 1, -1, -1):
            while x.next[i] is not None and x.next[i].key < key:
                x = x.next[i]
            before[i] = x
        return before

    def contains(self, key):
        x = self._predecessors(key)[0].next[0]
        return x is not None and x.key == key

    def add(self, key):                                 # False if already present
        before = self._predecessors(key)
        found = before[0].next[0]
        if found is not None and found.key == key:
            return False
        height = 1
        while height < self.MAX_LEVEL and random.random() < 0.5:
            height += 1
        self.level = max(self.level, height)            # unused levels already point back to head
        node = self.Node(key, height)
        for i in range(height):
            node.next[i] = before[i].next[i]
            before[i].next[i] = node
        self.size += 1
        return True

    def remove(self, key):                              # False if absent
        before = self._predecessors(key)
        x = before[0].next[0]
        if x is None or x.key != key:
            return False
        for i in range(len(x.next)):
            before[i].next[i] = x.next[i]
        while self.level > 1 and self.head.next[self.level - 1] is None:
            self.level -= 1
        self.size -= 1
        return True
```

<iframe class="viz" src="/notes/viz/skip-list/walkthrough.html" title="skip list walkthrough" loading="lazy" allowfullscreen style="height:1150px"></iframe>

## Why the cost is logarithmic

**Height.** A node reaches level `i` with probability `1 / 2^i`, so the expected number of nodes there is `n / 2^i`. That drops below one at about `i = lg n`, so there are about `lg n` useful levels.

**Steps per level.** Trace a search path backwards, from the target up to `head`. At each node the path either goes **up**, if the node is tall enough, or **left**. Each happens with probability one half, so on average there is about one step left for every level climbed. With about `lg n` levels, that is `O(log n)` steps in all.

This assumes the maximum height is at least about `lg n`. With far more keys than that, the top level itself grows long and has to be walked. A cap of 32 is enough for about four billion keys, which is every distinct Java `int`.

**Space.** A node has two pointers on average (`1 + 1/2 + 1/4 + …`), so about `2n` in total.

## Edge cases and pitfalls

- **Unlinking only level 0.** A deleted node must be removed from every level it is on.
- **New highest level.** If a new node is taller than the list, its predecessor on the extra levels is `head`.
- **Using a special key for head or tail.** Any sentinel value could also be a real key. Use `null` for the end and never compare the head's key.
- **A biased or fixed coin.** The bounds depend on heights being random and independent of the keys.
- **Duplicates.** This version is a set. To allow repeats, keep a count in the node.

## Skip list or something else

| Need | Choice |
|------|--------|
| Lookup by exact key only | [Hash table](/notes/dsa/data-structures/hashing/separate-chaining/) |
| Sorted order with a worst-case guarantee | [AVL](/notes/dsa/data-structures/trees/avl-trees/) or [red-black tree](/notes/dsa/data-structures/trees/red-black-trees/) |
| Sorted order with simpler code, expected bounds are fine | Skip list |
| Sorted order on disk | [B-tree](/notes/dsa/data-structures/trees/b-trees/) |

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 1206 | Design Skiplist | The structure itself, with duplicates allowed |

## Key takeaways

- Every level is a sorted list, and each is a subset of the one below.
- Search goes right while the next key is smaller, then down.
- Insert and delete change only the last node before the target on each level.
- Bounds are expected, not guaranteed.

## References

- Skiena, *The Algorithm Design Manual*: skip lists among the dictionary implementations, pp. 443–444.
