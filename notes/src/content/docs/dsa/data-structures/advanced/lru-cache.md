---
title: LRU Cache
description: "A fixed-size cache that evicts the least recently used entry: a hash map plus a doubly linked list for O(1) get and put, with Java, Python and a step-through walkthrough."
sidebar:
  order: 6
---

A **cache** keeps a limited number of results close at hand. When it is full and something new arrives, one entry has to go. A **least recently used** (LRU) cache evicts the entry that has gone longest without being read or written.

:::note[The invariant]
A [hash map](/notes/dsa/data-structures/hashing/separate-chaining/) finds the node for a key. A [doubly linked list](/notes/dsa/data-structures/linked-lists/doubly-linked-list/) holds the same nodes **ordered by last use**, most recent at the front.
:::

## At a glance

| Operation | Cost |
|-----------|------|
| `get` | `O(1)` on average |
| `put`, including eviction | `O(1)` on average |
| Space | `O(capacity)` |

The "on average" comes from the hash map.

## Why two structures

Neither can do the job alone.

- A hash map finds a key quickly but has no idea of age. Finding the oldest entry would mean scanning everything.
- A linked list keeps age order, but finding a key means walking it.

Together, the map jumps straight to a node, and because the list is doubly linked, that node can be unlinked and moved to the front with a few pointer writes.

## The two operations

**`get(key)`.** Look the key up. If it is missing, report a miss. Otherwise move its node to the front and return the value.

**`put(key, value)`.** If the key is present, change its value and move it to the front. If not, evict the node at the back when the cache is full, then add the new node at the front.

Two **sentinel** nodes, one at each end, hold no data. With them there is always a node before and after, so unlinking has no special cases.

## Implementation

Keys and values are integers and the capacity is at least `1`. A miss returns `null` in Java and `None` in Python, so that every integer can be stored.

```java
import java.util.*;

final class LRUCache {
    private static final class Node {
        final int key;
        int value;
        Node prev, next;
        Node(int key, int value) { this.key = key; this.value = value; }
    }

    private final int capacity;
    private final Map<Integer, Node> nodes = new HashMap<>();
    private final Node head = new Node(0, 0), tail = new Node(0, 0);   // sentinels

    LRUCache(int capacity) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be positive");
        this.capacity = capacity;
        head.next = tail;
        tail.prev = head;
    }

    Integer get(int key) {
        Node node = nodes.get(key);
        if (node == null) return null;
        unlink(node);
        addFirst(node);
        return node.value;
    }

    void put(int key, int value) {
        Node node = nodes.get(key);
        if (node != null) {
            node.value = value;
            unlink(node);
        } else {
            if (nodes.size() == capacity) {
                Node oldest = tail.prev;
                unlink(oldest);
                nodes.remove(oldest.key);               // why a node stores its key
            }
            node = new Node(key, value);
            nodes.put(key, node);
        }
        addFirst(node);
    }

    private void unlink(Node node) {
        node.prev.next = node.next;
        node.next.prev = node.prev;
    }

    private void addFirst(Node node) {
        node.prev = head;
        node.next = head.next;
        head.next.prev = node;
        head.next = node;
    }
}
```

```python
class LRUCache:
    class Node:
        def __init__(self, key=None, value=None):
            self.key, self.value = key, value
            self.prev = self.next = None

    def __init__(self, capacity):
        if capacity < 1:
            raise ValueError("capacity must be positive")
        self.capacity = capacity
        self.nodes = {}
        self.head, self.tail = self.Node(), self.Node() # sentinels
        self.head.next, self.tail.prev = self.tail, self.head

    def get(self, key):
        node = self.nodes.get(key)
        if node is None:
            return None
        self._unlink(node)
        self._add_first(node)
        return node.value

    def put(self, key, value):
        node = self.nodes.get(key)
        if node is not None:
            node.value = value
            self._unlink(node)
        else:
            if len(self.nodes) == self.capacity:
                oldest = self.tail.prev
                self._unlink(oldest)
                del self.nodes[oldest.key]              # why a node stores its key
            node = self.Node(key, value)
            self.nodes[key] = node
        self._add_first(node)

    def _unlink(self, node):
        node.prev.next, node.next.prev = node.next, node.prev

    def _add_first(self, node):
        node.prev, node.next = self.head, self.head.next
        self.head.next.prev = node
        self.head.next = node
```

<iframe class="viz" src="/notes/viz/lru-cache/walkthrough.html" title="LRU cache walkthrough" loading="lazy" allowfullscreen style="height:950px"></iframe>

## The library version

Both languages ship an ordered map that does the list work for you. Say which you are using in an interview, and be ready to write the version above.

```java
import java.util.*;

final class LinkedLRUCache extends LinkedHashMap<Integer, Integer> {
    private final int capacity;

    LinkedLRUCache(int capacity) {
        super(16, 0.75f, true);                         // true: order by access, not insertion
        this.capacity = capacity;
    }

    @Override
    protected boolean removeEldestEntry(Map.Entry<Integer, Integer> eldest) {
        return size() > capacity;
    }
}
```

```python
from collections import OrderedDict


class OrderedLRUCache:
    def __init__(self, capacity):
        self.capacity = capacity
        self.data = OrderedDict()                       # most recent at the end

    def get(self, key):
        if key not in self.data:
            return None
        self.data.move_to_end(key)
        return self.data[key]

    def put(self, key, value):
        self.data[key] = value
        self.data.move_to_end(key)
        if len(self.data) > self.capacity:
            self.data.popitem(last=False)
```

## How good is LRU?

If the whole sequence of requests were known in advance, the best rule would be to evict the entry whose next use is **furthest in the future**. A real cache cannot see ahead, and LRU uses the past as its guess.

CLRS measure this with a **competitive ratio**: how many times more misses an algorithm can suffer than that perfect rule, in the worst case. For a cache holding `k` entries, LRU's is `Θ(k)`, and no deterministic rule that cannot see the future does asymptotically better.

The worst case for LRU is real: cycling through `k + 1` keys with room for `k` misses every time.

## Edge cases and pitfalls

- **`get` counts as a use.** Forgetting to move the node on a read turns the cache into a different policy.
- **Updating a key that is present.** It must not evict anything.
- **Key in the node.** Eviction starts from the list, and needs the key to remove the map entry.
- **Returning `-1` for a miss.** Some problem statements ask for it, but it is ambiguous if `-1` can be stored.
- **Threads.** Even `get` changes the list, so a plain read lock is not enough.

## LRU or something else

| Policy | Evicts | Suits |
|--------|--------|-------|
| LRU | Least recently used | Recently used items are likely to be used again |
| LFU | Least often used | Stable popularity |
| FIFO | Oldest arrival | Simplicity |

Caching in a distributed system is covered in [Caching and Distributed Caches](/notes/system-design/data-and-storage/caching-and-distributed-caches/).

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 146 | LRU Cache | The structure above, returning `-1` for a miss |
| 460 | LFU Cache | One recency list per use count |

## Key takeaways

- A hash map finds the node, and a doubly linked list orders the nodes by use.
- Both reads and writes move a node to the front.
- Eviction removes the back node from the list and its key from the map.
- Sentinels remove the special cases at the ends.

## References

- CLRS, *Introduction to Algorithms*, 4th ed.: offline caching and furthest-in-future, pp. 440–446; online caching and the analysis of LRU, pp. 802–806.
