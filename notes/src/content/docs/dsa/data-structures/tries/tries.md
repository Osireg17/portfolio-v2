---
title: Tries
description: "A tree keyed by the characters of a string: insert, lookup, delete with pruning, longest prefix and listing by prefix, with the cost, the memory bill, Java, Python and a step-through walkthrough."
sidebar:
  order: 1
---

A **trie** (pronounced "try", and also called a prefix tree) stores strings by spelling them out as paths from a root, one character per step. Words that start the same way share the start of their path.

A [binary search tree](/notes/dsa/data-structures/trees/binary-search-trees/) or a [hash table](/notes/dsa/data-structures/hashing/separate-chaining/) treats a key as one opaque value. A trie looks inside it, and that is what makes prefix questions cheap.

:::note[The invariant]
The path from the root to a node spells exactly one string, and that node exists only if **some stored word starts with that string**. A flag on the node says whether the string is itself a stored word. So every leaf is a word (apart from the root of an empty trie).
:::

## At a glance

`L` is the length of the string you pass in. None of these times depend on how many words are stored.

| Operation | Time | Notes |
|-----------|------|-------|
| Insert | `O(L)` | Creates at most `L` nodes |
| Look up a word | `O(L)` | A miss often stops after a few characters |
| Delete | `O(L)` | Unmark, then prune nodes that lead nowhere |
| Longest stored prefix of a string | `O(L)` | One walk down |
| List the words under a prefix | `O(L + size of that subtree)` | In alphabetical order |
| Space | `O(R × total characters)` worst case | `R` is the alphabet size, 26 here |

## What is in a node

A node holds one child slot per letter and a flag. The letters are not stored anywhere: a child's position in the array **is** its letter.

Here are the words `to`, `tea`, `ten` and `in`. A `*` marks a node where a word ends.

```text
            (root)
           /      \
          i        t
          |       / \
          n*     e   o*
                / \
               a*  n*
```

`te` is a path but not a word. `to` is a word with a node of its own, marked by the flag.

The shape depends only on **which** words are stored, not on the order they arrived. That is unlike a binary search tree, where insertion order decides everything.

## How the operations work

**Insert** walks down one letter at a time, creating any child that is missing, then sets the flag on the last node.

**Look up** walks the same way but never creates. It fails if a child is missing, or if the walk succeeds but the final node is not flagged.

**Delete** has two parts. Clear the flag on the word's node. Then, walking back up, remove every node that has no flag and no children, because it no longer leads to any word. Stop at the first node that is still needed.

**Longest prefix** walks down the query and remembers the last flagged node it passed. This is how a router picks the most specific route, and how a tokeniser finds the longest known word.

<iframe class="viz" src="/notes/viz/trie/walkthrough.html" title="trie insert, delete and longest prefix walkthrough" loading="lazy" allowfullscreen style="height:900px"></iframe>

## Implementation

A set of words over `a` to `z`. Java's version needs `import java.util.*;`.

```java
final class Trie {
    private static final class Node {
        final Node[] next = new Node[26];
        boolean word;                                   // a stored word ends here
    }

    private final Node root = new Node();
    private int size;

    boolean add(String key) {                           // false if it was already there
        Node x = root;
        for (char ch : key.toCharArray()) {
            int c = ch - 'a';
            if (x.next[c] == null) x.next[c] = new Node();
            x = x.next[c];
        }
        if (x.word) return false;
        x.word = true;
        size++;
        return true;
    }

    boolean contains(String key) {
        Node x = find(key);
        return x != null && x.word;
    }

    boolean remove(String key) {                        // false if it was not there
        if (!contains(key)) return false;
        prune(root, key, 0);
        size--;
        return true;
    }

    // Returns true if x no longer leads to any word, so its parent should drop it.
    private boolean prune(Node x, String key, int d) {
        if (d == key.length()) {
            x.word = false;
        } else {
            int c = key.charAt(d) - 'a';
            if (prune(x.next[c], key, d + 1)) x.next[c] = null;
        }
        if (x.word) return false;
        for (Node child : x.next)
            if (child != null) return false;
        return true;
    }

    String longestPrefixOf(String s) {                  // null if no stored word is a prefix of s
        Node x = root;
        int best = x.word ? 0 : -1;
        for (int d = 0; d < s.length(); d++) {
            x = x.next[s.charAt(d) - 'a'];
            if (x == null) break;
            if (x.word) best = d + 1;
        }
        return best < 0 ? null : s.substring(0, best);
    }

    List<String> keysWithPrefix(String prefix) {        // alphabetical order
        List<String> out = new ArrayList<>();
        Node x = find(prefix);
        if (x != null) collect(x, new StringBuilder(prefix), out);
        return out;
    }

    int size() { return size; }

    private Node find(String s) {                       // the node s leads to, or null
        Node x = root;
        for (int d = 0; d < s.length() && x != null; d++)
            x = x.next[s.charAt(d) - 'a'];
        return x;
    }

    private void collect(Node x, StringBuilder path, List<String> out) {
        if (x.word) out.add(path.toString());
        for (int c = 0; c < 26; c++) {
            if (x.next[c] == null) continue;
            path.append((char) ('a' + c));
            collect(x.next[c], path, out);
            path.deleteCharAt(path.length() - 1);
        }
    }
}
```

```python
class TrieNode:
    def __init__(self):
        self.next = {}                                  # letter -> TrieNode
        self.word = False                               # a stored word ends here


class Trie:
    def __init__(self):
        self.root = TrieNode()
        self.size = 0

    def add(self, key):                                 # False if it was already there
        x = self.root
        for c in key:
            if c not in x.next:
                x.next[c] = TrieNode()
            x = x.next[c]
        if x.word:
            return False
        x.word = True
        self.size += 1
        return True

    def contains(self, key):
        x = self._find(key)
        return x is not None and x.word

    def remove(self, key):                              # False if it was not there
        if not self.contains(key):
            return False
        self._prune(self.root, key, 0)
        self.size -= 1
        return True

    # Returns True if x no longer leads to any word, so its parent should drop it.
    def _prune(self, x, key, d):
        if d == len(key):
            x.word = False
        else:
            c = key[d]
            if self._prune(x.next[c], key, d + 1):
                del x.next[c]
        return not x.word and not x.next

    def longest_prefix_of(self, s):                     # None if no stored word is a prefix of s
        x = self.root
        best = 0 if x.word else -1
        for d, c in enumerate(s):
            x = x.next.get(c)
            if x is None:
                break
            if x.word:
                best = d + 1
        return None if best < 0 else s[:best]

    def keys_with_prefix(self, prefix):                 # alphabetical order
        out = []
        x = self._find(prefix)
        if x is not None:
            self._collect(x, prefix, out)
        return out

    def _find(self, s):                                 # the node s leads to, or None
        x = self.root
        for c in s:
            x = x.next.get(c)
            if x is None:
                return None
        return x

    def _collect(self, x, path, out):
        if x.word:
            out.append(path)
        for c in sorted(x.next):
            self._collect(x.next[c], path + c, out)
```

Wildcard search and the binary trie for maximum XOR are on the [Trie and Prefix Search](/notes/leetcode-patterns/trie-and-prefix-search/) pattern page.

## Why the time ignores the number of words

Each step down consumes one character, so a walk visits at most `L + 1` nodes whether the trie holds ten words or ten million.

Misses are usually even cheaper. For random keys over an alphabet of size `R`, a failed lookup examines about `log_R n` nodes, because most of the time the path falls off long before the key runs out.

A hash table also costs `O(L)`, since it must read the whole key to hash it. The difference is what else you get: a hash table cannot tell you which keys start with `te`.

## The memory bill

Speed is paid for in space. With a 26-slot array, every node carries 26 references, mostly empty. In Java that is over 100 bytes per node, and there can be one node per character stored.

| Child storage | Lookup per step | Memory | Use when |
|---------------|-----------------|--------|----------|
| Array of size `R` | Direct index, fastest | `R` slots per node | Small, fixed alphabet |
| Hash map | Hash one character | Only real children, plus map overhead | Large or unknown alphabet |
| Sorted children or a [ternary search trie](/notes/dsa/data-structures/tries/radix-and-ternary-tries/#ternary-search-tries) | A short search | Compact | Large alphabet, memory matters |

Long words that share nothing create long single-child chains. A [radix tree](/notes/dsa/data-structures/tries/radix-and-ternary-tries/) squeezes each chain into one edge.

## Edge cases and pitfalls

- **Word or prefix.** If only `tea` is stored, `contains("te")` must be false even though the path exists.
- **Deleting a prefix of another word.** Removing `to` when `top` is stored only clears the flag. No node goes.
- **Deleting a word that extends another.** Removing `top` when `to` is stored drops only the `p`, and pruning stops at the flagged node.
- **Deleting something absent.** Check first, as above, or the walk follows a missing child.
- **The empty string** is a valid key: it is just the flag on the root.
- **Characters outside the alphabet.** `ch - 'a'` goes out of bounds on `A` or `-`. Validate input, or use a map.
- **Recursion depth.** `prune` and `collect` recurse once per character, which matters for very long keys in Python.

## Trie or something else

| Need | Best choice |
|------|-------------|
| Prefix lookups, autocomplete, longest-prefix match | Trie |
| Only whole-key lookups | [Hash table](/notes/dsa/data-structures/hashing/separate-chaining/): simpler and smaller |
| Prefix queries on a list that never changes | Sorted array and binary search |
| Order and range queries on keys that are not strings | A balanced search tree |
| Find a pattern anywhere inside a text | A suffix tree or suffix array (a trie of all the suffixes) |

## In interviews

| # | Problem | What it tests |
|---|---------|---------------|
| 208 | Implement Trie (Prefix Tree) | Insert, lookup and prefix check |
| 648 | Replace Words | The shortest stored prefix of each word |
| 1268 | Search Suggestions System | Listing words under a growing prefix |
| 211 | Design Add and Search Words Data Structure | Wildcards by trying every child |
| 212 | Word Search II | Pruning a grid search with a trie |

The technique and a longer practice list are on the [Trie and Prefix Search](/notes/leetcode-patterns/trie-and-prefix-search/) pattern page.

## Key takeaways

- A trie spells keys out as paths, so shared prefixes are stored once.
- Lookup, insert and delete cost the length of the key, however many keys there are.
- The word flag is what separates a stored word from a mere prefix.
- Delete clears the flag, then prunes upwards until it reaches a node that is still needed.
- The weakness is memory. Use a map, a radix tree or a ternary search trie when that matters.

## References

- Sedgewick and Wayne, *Algorithms*, 4th ed.: tries, search and insert, pp. 732–734; implementation, p. 737; keys by prefix and longest prefix, pp. 738–740; deletion, pp. 740–741; cost and space, pp. 742–744.
- Skiena, *The Algorithm Design Manual*: tries as the basis of suffix trees, pp. 448–449.
- CLRS, *Introduction to Algorithms*, 4th ed.: problem 12-2, a trie over bit strings, p. 327.
