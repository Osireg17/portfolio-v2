---
title: Priority Queues
description: "The priority queue interface, choosing an implementation, Java PriorityQueue and Python heapq, top k, merging k sorted lists, and the indexed priority queue with decrease-key."
sidebar:
  order: 2
---

A **priority queue** is a queue where the next item out is the most important one, not the oldest. It is an interface: it says what the operations do, not how they are stored. The usual implementation is a [binary heap](/notes/dsa/data-structures/heaps/binary-heaps/).

:::note[The contract]
`push` adds an item with a priority. `pop` removes and returns an item whose priority is best (smallest for a *min*-priority queue). Items with equal priority come out in no promised order.
:::

## At a glance: implementations

| Implementation | Push | Peek | Pop | When it makes sense |
|----------------|------|------|-----|---------------------|
| Unsorted array | `O(1)` | `O(n)` | `O(n)` | Very few pops |
| Sorted array | `O(n)` | `O(1)` | `O(1)` | Items arrive rarely, or all at once |
| Balanced search tree | `O(log n)` | `O(log n)` | `O(log n)` | You also need search or ordered traversal |
| Binary heap | `O(log n)` | `O(1)` | `O(log n)` | The default |

## Using the library

Both standard libraries give you a **min**-heap.

```java
import java.util.*;

PriorityQueue<Integer> smallest = new PriorityQueue<>();
smallest.add(5);
smallest.add(1);
smallest.add(3);
smallest.peek();                                      // 1
smallest.poll();                                      // removes and returns 1

PriorityQueue<Integer> largest = new PriorityQueue<>(Comparator.reverseOrder());

// pairs of {distance, node}, closest first
PriorityQueue<int[]> frontier = new PriorityQueue<>(Comparator.comparingInt((int[] p) -> p[0]));
```

```python
import heapq

h = []
heapq.heappush(h, 5)
heapq.heappush(h, 1)
heapq.heappush(h, 3)
h[0]                                                  # 1
heapq.heappop(h)                                      # removes and returns 1

heapq.heapify(data := [5, 1, 3])                      # O(n), in place

# max-heap: store negated values
largest = []
heapq.heappush(largest, -5)
-heapq.heappop(largest)                               # 5

# pairs compare left to right: (distance, tie-breaker, item)
frontier = []
heapq.heappush(frontier, (7, 0, "node a"))
```

Things the libraries do not do:

- Java's `remove(Object)` is a linear search, `O(n)`.
- Iterating either one does **not** visit items in priority order.
- Neither can change an item's priority in place.
- In Python, if two tuples tie on priority the next field is compared. Add a unique counter as the second field when the items themselves cannot be compared.

## Top k: keep a heap of size k

To find the `k` largest of `n` items, keep a **min**-heap of the best `k` seen so far. Its root is the weakest of them, so it is the one to throw out. This costs `O(n log k)` time and `O(k)` space, and works on a stream you cannot store.

```java
static int[] kLargest(int[] items, int k) {           // returned smallest first; k >= 0
    PriorityQueue<Integer> best = new PriorityQueue<>();
    for (int x : items) {
        best.add(x);
        if (best.size() > k) best.poll();             // drop the weakest
    }
    int[] out = new int[best.size()];
    for (int i = 0; i < out.length; i++) out[i] = best.poll();
    return out;
}
```

```python
def k_largest(items, k):                              # returned smallest first; k >= 0
    best = []
    for x in items:
        heapq.heappush(best, x)
        if len(best) > k:
            heapq.heappop(best)                       # drop the weakest
    return [heapq.heappop(best) for _ in range(len(best))]
```

## Merging k sorted lists

The next item of the merged output is always at the front of one of the lists, so the heap only needs to hold one item per list. With `N` items in total that is `O(N log k)`.

```java
static List<Integer> mergeSorted(List<int[]> lists) {
    // heap entries are {value, which list, position in that list}
    PriorityQueue<int[]> front = new PriorityQueue<>(Comparator.comparingInt((int[] e) -> e[0]));
    for (int i = 0; i < lists.size(); i++)
        if (lists.get(i).length > 0) front.add(new int[] {lists.get(i)[0], i, 0});
    List<Integer> out = new ArrayList<>();
    while (!front.isEmpty()) {
        int[] e = front.poll();
        out.add(e[0]);
        int[] source = lists.get(e[1]);
        int next = e[2] + 1;
        if (next < source.length) front.add(new int[] {source[next], e[1], next});
    }
    return out;
}
```

```python
def merge_sorted(lists):
    # heap entries are (value, which list, position in that list)
    front = [(lst[0], i, 0) for i, lst in enumerate(lists) if lst]
    heapq.heapify(front)
    out = []
    while front:
        value, i, j = heapq.heappop(front)
        out.append(value)
        if j + 1 < len(lists[i]):
            heapq.heappush(front, (lists[i][j + 1], i, j + 1))
    return out
```

## Changing a priority: the indexed priority queue

Dijkstra's and Prim's algorithms need to say "node 7 is now closer than we thought". A plain heap cannot find node 7 without scanning. An **indexed priority queue** keeps a second array, `pos`, recording where each id currently sits in the heap, and updates it on every swap. CLRS calls the operation `DECREASE-KEY`; Sedgewick calls the structure an index priority queue.

:::note[The extra invariant]
For every id in the queue, `heap[pos[id]] == id`. For every id not in it, `pos[id] == -1`.
:::

Ids are integers from `0` to `capacity - 1`. Java needs `import java.util.*;`.

```java
final class IndexMinPQ {
    private final int[] heap;                         // heap position -> id
    private final int[] pos;                          // id -> heap position, or -1
    private final int[] key;                          // id -> priority
    private int n;

    IndexMinPQ(int capacity) {
        heap = new int[capacity];
        pos = new int[capacity];
        key = new int[capacity];
        Arrays.fill(pos, -1);
    }

    int size() { return n; }
    boolean contains(int id) { return pos[id] >= 0; }
    int keyOf(int id) { return key[id]; }

    void push(int id, int k) {
        if (contains(id)) throw new IllegalArgumentException("id already queued");
        key[id] = k;
        place(n, id);
        siftUp(n++);
    }

    int pop() {                                       // returns the id with the smallest key
        if (n == 0) throw new IllegalStateException("queue is empty");
        int top = heap[0];
        if (--n > 0) {
            place(0, heap[n]);
            siftDown(0);
        }
        pos[top] = -1;
        return top;
    }

    void change(int id, int k) {                      // raise or lower a key, O(log n)
        if (!contains(id)) throw new NoSuchElementException("id not queued");
        key[id] = k;
        siftUp(pos[id]);
        siftDown(pos[id]);                            // at most one of the two moves anything
    }

    private void place(int i, int id) { heap[i] = id; pos[id] = i; }

    private void swap(int i, int j) {
        int a = heap[i], b = heap[j];
        place(i, b);
        place(j, a);
    }

    private void siftUp(int i) {
        while (i > 0 && key[heap[i]] < key[heap[(i - 1) / 2]]) {
            swap(i, (i - 1) / 2);
            i = (i - 1) / 2;
        }
    }

    private void siftDown(int i) {
        while (2 * i + 1 < n) {
            int c = 2 * i + 1;
            if (c + 1 < n && key[heap[c + 1]] < key[heap[c]]) c++;
            if (key[heap[i]] <= key[heap[c]]) break;
            swap(i, c);
            i = c;
        }
    }
}
```

```python
class IndexMinPQ:
    def __init__(self, capacity):
        self.heap = []                                # heap position -> id
        self.pos = [-1] * capacity                    # id -> heap position, or -1
        self.key = [0] * capacity                     # id -> priority

    def __len__(self):
        return len(self.heap)

    def __contains__(self, i):
        return self.pos[i] >= 0

    def push(self, i, k):
        if i in self:
            raise ValueError("id already queued")
        self.key[i] = k
        self.heap.append(i)
        self.pos[i] = len(self.heap) - 1
        self._sift_up(self.pos[i])

    def pop(self):                                    # returns the id with the smallest key
        top = self.heap[0]                            # IndexError if empty
        last = self.heap.pop()
        if self.heap:
            self._place(0, last)
            self._sift_down(0)
        self.pos[top] = -1
        return top

    def change(self, i, k):                           # raise or lower a key, O(log n)
        if i not in self:
            raise KeyError("id not queued")
        self.key[i] = k
        self._sift_up(self.pos[i])
        self._sift_down(self.pos[i])                  # at most one of the two moves anything

    def _place(self, at, i):
        self.heap[at] = i
        self.pos[i] = at

    def _swap(self, x, y):
        a, b = self.heap[x], self.heap[y]
        self._place(x, b)
        self._place(y, a)

    def _less(self, x, y):
        return self.key[self.heap[x]] < self.key[self.heap[y]]

    def _sift_up(self, i):
        while i > 0 and self._less(i, (i - 1) // 2):
            self._swap(i, (i - 1) // 2)
            i = (i - 1) // 2

    def _sift_down(self, i):
        n = len(self.heap)
        while 2 * i + 1 < n:
            c = 2 * i + 1
            if c + 1 < n and self._less(c + 1, c):
                c += 1
            if not self._less(c, i):
                break
            self._swap(i, c)
            i = c
```

**The common shortcut:** skip the index, push a new `(distance, node)` entry every time a distance improves, and ignore stale entries when they are popped. The heap gets bigger, but the code is far shorter, and it is what most interview solutions do with the library heap.

## Edge cases and pitfalls

- **Comparator overflow.** `(a, b) -> a - b` overflows for large values of opposite sign. Use `Integer.compare` or `Comparator.comparingInt`.
- **`k = 0` or `k > n`** in top-k should return nothing or everything. The code above does both.
- **Empty lists** in a k-way merge must be skipped when the heap is first filled.
- **Ties** come out in no fixed order. If arrival order matters, add a sequence number to the priority.
- **Negating for a max-heap in Java** fails for `Integer.MIN_VALUE`. Use a reversed comparator.

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 347 | Top K Frequent Elements | Count, then a heap of size `k` |
| 973 | K Closest Points to Origin | A max-heap of size `k` |
| 23 | Merge k Sorted Lists | One entry per list |
| 621 | Task Scheduler | Always run the most frequent remaining task |
| 743 | Network Delay Time | Dijkstra with a priority queue |

See the [Heap and Top K](/notes/leetcode-patterns/heap-and-top-k/) pattern page for how to recognise these.

## Key takeaways

- A priority queue is the interface; a binary heap is the usual implementation.
- Both standard libraries are min-heaps. Reverse the comparator (Java) or negate (Python) for a max-heap.
- For top `k`, keep a heap of the *opposite* kind, capped at size `k`.
- Changing priorities needs an id-to-position index, or the push-again-and-skip-stale shortcut.

## References

- CLRS, *Introduction to Algorithms*, 4th ed., section 6.5, pp. 172–176.
- Sedgewick and Wayne, *Algorithms*, 4th ed.: the priority queue interface, pp. 308–309; index priority queues, pp. 320–321; multiway merge, p. 322.
- Skiena, *The Algorithm Design Manual*, section 3.5, p. 87 onwards.
- Bhargava, *Grokking Data Structures*, ch. 10, p. 160 onwards.
