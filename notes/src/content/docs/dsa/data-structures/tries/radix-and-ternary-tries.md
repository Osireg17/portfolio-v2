---
title: Radix Trees and Ternary Search Tries
description: "Two ways to cut a trie's memory use: merge single-child chains into one edge, or replace each node's child array with a small search tree. With Java, Python and a step-through walkthrough."
sidebar:
  order: 2
---

A plain [trie](/notes/dsa/data-structures/tries/tries/) is fast and wasteful. It spends one node on every character, and each node reserves a slot for every letter of the alphabet. These two variants each attack one of those costs.

| Variant | What it removes |
|---------|-----------------|
| **Radix tree** (compressed trie) | Long chains of nodes with a single child |
| **Ternary search trie** | The large, mostly empty child array in each node |

## Radix trees

A radix tree merges every chain into a single edge labelled with a whole substring. Here are `romane`, `romanus` and `romulus`:

```text
plain trie: 12 nodes below the root        radix tree: 5 nodes

r-o-m-a-n-e*                               (root)
    |   |                                     |
    |   u-s*                                 rom
    |                                       /   \
    u-l-u-s*                              an     ulus*
                                         /  \
                                        e*   us*
```

:::note[The invariant]
Every node except the root either ends a word or has at least two children. The labels on a node's child edges all start with **different** characters, so at most one edge can match the next character of a key.
:::

That first rule caps the size: `n` words need at most `2n` nodes, however long the words are.

### Inserting, and when an edge splits

Follow edges while their whole label matches the key. Three things can happen:

1. **No edge starts with the next character.** Attach the rest of the key as one new leaf.
2. **The edge matches completely.** Move down it and carry on.
3. **The edge matches only partly.** Split it: a new node takes the shared part, and the old child keeps the remainder underneath.

The walkthrough's **radix** mode shows all three. Its **ternary** mode covers the structure in the second half of this page.

<iframe class="viz" src="/notes/viz/radix-tree/walkthrough.html" title="radix tree and ternary search trie insert walkthrough" loading="lazy" allowfullscreen style="height:900px"></iframe>

### Implementation

Java's version needs `import java.util.*;`.

```java
final class RadixTree {
    private static final class Node {
        String label;                                       // the text on the edge into this node
        final Map<Character, Node> next = new HashMap<>();  // keyed by first character of the child's label
        boolean word;

        Node(String label) { this.label = label; }
    }

    private final Node root = new Node("");

    void add(String key) {
        Node x = root;
        int i = 0;                                          // characters of key already matched
        while (i < key.length()) {
            Node child = x.next.get(key.charAt(i));
            if (child == null) {                            // 1. nothing starts this way
                child = new Node(key.substring(i));
                x.next.put(key.charAt(i), child);
            }
            int n = common(child.label, key, i);
            if (n < child.label.length()) {                 // 3. partial match: split the edge
                Node mid = new Node(child.label.substring(0, n));
                child.label = child.label.substring(n);
                mid.next.put(child.label.charAt(0), child);
                x.next.put(key.charAt(i), mid);
                child = mid;
            }
            x = child;                                      // 2. move down
            i += n;
        }
        x.word = true;
    }

    boolean contains(String key) {
        Node x = root;
        int i = 0;
        while (i < key.length()) {
            x = x.next.get(key.charAt(i));
            if (x == null || !key.startsWith(x.label, i)) return false;
            i += x.label.length();
        }
        return x.word;
    }

    private static int common(String label, String key, int i) {
        int n = 0;
        while (n < label.length() && i + n < key.length() && label.charAt(n) == key.charAt(i + n)) n++;
        return n;
    }
}
```

```python
class RadixNode:
    def __init__(self, label):
        self.label = label                              # the text on the edge into this node
        self.next = {}                                  # first character of a child's label -> child
        self.word = False


class RadixTree:
    def __init__(self):
        self.root = RadixNode("")

    def add(self, key):
        x, i = self.root, 0                             # i = characters of key already matched
        while i < len(key):
            child = x.next.get(key[i])
            if child is None:                           # 1. nothing starts this way
                child = x.next[key[i]] = RadixNode(key[i:])
            n = 0
            while n < len(child.label) and i + n < len(key) and child.label[n] == key[i + n]:
                n += 1
            if n < len(child.label):                    # 3. partial match: split the edge
                mid = RadixNode(child.label[:n])
                child.label = child.label[n:]
                mid.next[child.label[0]] = child
                x.next[key[i]] = mid
                child = mid
            x, i = child, i + n                         # 2. move down
        x.word = True

    def contains(self, key):
        x, i = self.root, 0
        while i < len(key):
            x = x.next.get(key[i])
            if x is None or not key.startswith(x.label, i):
                return False
            i += len(x.label)
        return x.word
```

Insert and lookup are still `O(L)` for a key of length `L`: every character is compared once. What improves is the number of nodes and the number of pointers followed.

The price is fiddlier code, especially for delete, which has to merge a node with its only child to keep the invariant. Radix trees are what you meet in HTTP routers and IP routing tables.

CLRS uses the name *radix tree* for a trie over bit strings without this compression, so check which one a source means.

## Ternary search tries

A ternary search trie (TST) keeps one node per character, but each node has just **three** links instead of 26:

| Link | Follow it when the key's current character is | Consumes the character? |
|------|-----------------------------------------------|-------------------------|
| Left | Smaller than the node's | No |
| Middle | Equal to the node's | Yes |
| Right | Larger than the node's | No |

In effect each trie node's child array has been replaced by a small [binary search tree](/notes/dsa/data-structures/trees/binary-search-trees/) of the characters that are actually used.

:::note[The invariant]
Everything in a node's left subtree has a smaller character **at the same position** of the key, everything in its right subtree a larger one, and the middle subtree holds what comes **after** this character.
:::

### Implementation

Keys must not be empty, since every node stands for a character.

```java
final class TernaryTrie {
    private static final class Node {
        final char c;
        Node lo, eq, hi;
        boolean word;

        Node(char c) { this.c = c; }
    }

    private Node root;

    void add(String key) {
        if (key.isEmpty()) throw new IllegalArgumentException("empty key");
        root = add(root, key, 0);
    }

    private Node add(Node x, String key, int d) {
        char c = key.charAt(d);
        if (x == null) x = new Node(c);
        if (c < x.c)                   x.lo = add(x.lo, key, d);        // same character
        else if (c > x.c)              x.hi = add(x.hi, key, d);        // same character
        else if (d < key.length() - 1) x.eq = add(x.eq, key, d + 1);    // next character
        else                           x.word = true;
        return x;
    }

    boolean contains(String key) {
        Node x = root;
        int d = 0;
        while (x != null && d < key.length()) {
            char c = key.charAt(d);
            if (c < x.c)                  x = x.lo;
            else if (c > x.c)             x = x.hi;
            else if (++d == key.length()) return x.word;
            else                          x = x.eq;
        }
        return false;
    }
}
```

```python
class TSTNode:
    def __init__(self, c):
        self.c = c
        self.lo = self.eq = self.hi = None
        self.word = False


class TernaryTrie:
    def __init__(self):
        self.root = None

    def add(self, key):
        if not key:
            raise ValueError("empty key")
        self.root = self._add(self.root, key, 0)

    def _add(self, x, key, d):
        c = key[d]
        if x is None:
            x = TSTNode(c)
        if c < x.c:
            x.lo = self._add(x.lo, key, d)              # same character
        elif c > x.c:
            x.hi = self._add(x.hi, key, d)              # same character
        elif d < len(key) - 1:
            x.eq = self._add(x.eq, key, d + 1)          # next character
        else:
            x.word = True
        return x

    def contains(self, key):
        x, d = self.root, 0
        while x is not None and d < len(key):
            c = key[d]
            if c < x.c:
                x = x.lo
            elif c > x.c:
                x = x.hi
            else:
                d += 1
                if d == len(key):
                    return x.word
                x = x.eq
        return False
```

### The trade

A TST has between `3n` and `3nL` links for `n` keys of average length `L`, where a 26-way trie has between `26n` and `26nL`. It also works with any alphabet, including all of Unicode, without changing anything.

The cost is a few extra comparisons per character, to search left and right. A lookup miss takes about `ln n` character comparisons for random keys.

Unlike a plain trie, its shape **does** depend on insertion order. Inserting keys in sorted order turns the left-right links into long one-sided chains. Shuffle them first if you can.

## Which trie

| | Array trie | Radix tree | Ternary search trie |
|-|-----------|------------|---------------------|
| Nodes | One per distinct prefix | At most `2n` | One per distinct prefix |
| Links per node | `R` | As many as it has children | 3 |
| Lookup speed | Fastest | Fast | A little slower |
| Large alphabet | Wasteful | Fine, with a map | Fine |
| Shape depends on insertion order | No | No | Yes |
| Code | Short | Splitting and merging | Short |

Start with a plain trie, using a map if the alphabet is large. Reach for these when measurements say memory is the problem.

## Edge cases and pitfalls

- **A key that ends in the middle of an edge.** Adding `rom` after `romane` splits the edge and marks the new middle node as a word.
- **A key that ends exactly at an existing node.** Nothing is created; only the flag changes.
- **`contains` with a key shorter than the label.** `startsWith` must fail, not run off the end of the key.
- **Delete in a radix tree.** If it leaves a non-word node with one child, merge the two labels.
- **Empty key in a TST.** Reject it, or keep a separate flag for it.
- **Confusing the TST links.** Only the middle link advances to the next character.

## Key takeaways

- A radix tree labels edges with substrings and never keeps a pointless single-child node, so it has `O(n)` nodes.
- Its one tricky step is splitting an edge when a new key matches only part of it.
- A ternary search trie swaps each child array for a binary search tree on characters: far less memory, slightly more comparisons.
- Both keep the property that matters: cost grows with the key's length far more than with the number of keys.

## References

- Sedgewick and Wayne, *Algorithms*, 4th ed.: one-way branching, pp. 744–745; ternary search tries, pp. 746–747; their space and cost, p. 749; comparison of string symbol tables, p. 752.
- Skiena, *The Algorithm Design Manual*: collapsing unbranched paths in suffix trees, p. 449.
- CLRS, *Introduction to Algorithms*, 4th ed.: problem 12-2, radix trees over bit strings, p. 327.
