---
title: Trie and Prefix Search
description: "Shared prefixes, dictionary lookup, wildcard search, autocomplete and a binary trie for maximum XOR with a prefix tree, with an interactive trace, Java and Python."
sidebar:
  order: 26
---

A trie (prefix tree) stores strings along shared paths, one symbol per edge. Looking up a word or a prefix costs time proportional to its length, independent of how many words are stored, and every word with a given prefix sits in the same subtree.

:::note[Correctness invariant]
Each edge represents a symbol, and following a path from the root spells a prefix. A terminal flag on a node distinguishes complete words from mere prefixes. The node reached by a prefix is the root of exactly the set of stored words that start with it.
:::

## When to recognise it

- Many lookups of words or prefixes against one dictionary ("does any word start with ...?").
- Autocomplete, spell-check suggestions, or listing all words under a prefix.
- Wildcard search (`.` matches any letter) over a word list.
- Searching a grid for many words at once (Word Search II), where a trie prunes dead prefixes.
- Longest common prefix, shortest root replacing a word, or word-by-word building (Longest Word in Dictionary).
- Numbers treated as bit strings, such as maximum XOR of two numbers (a binary trie).

## When to use something else

- **Only whole-word membership is needed.** A hash set is simpler, and faster to write and often faster to run.
- **Prefix queries over a sorted list.** Binary search for the prefix boundary uses less memory than a trie.
- **Memory is tight.** A trie with 26 child pointers per node is large. Use a compressed trie, a map per node, or a sorted array.
- **Substring (not prefix) search.** Use a suffix array, suffix automaton or a rolling hash.
- **A single pattern against a text.** Use KMP or Z-function, with no trie needed.

## How to derive it

1. **Choose the node layout.** A fixed array `next[26]` for lowercase letters (fast), or a map for a larger alphabet (flexible).
2. **Insert:** walk from the root, creating missing children, then mark the last node as terminal.
3. **Search a word:** walk the path, and succeed only if every edge exists **and** the final node is terminal.
4. **Prefix check:** walk the path and succeed if every edge exists, terminal or not.
5. **List by prefix:** walk to the prefix node, then DFS its subtree, collecting terminals.
6. **Wildcard:** on a `.`, try every child recursively.
7. **Extra data on nodes** (counts, the word itself, the best score) answers more questions without re-walking.

## Worked example

Insert `app` and `apple`. The path `a → p → p` is shared, with a terminal flag at the second `p` (for `app`), and the path continues `l → e` with another flag (for `apple`). Searching `app` succeeds because its node is terminal. Searching `ap` fails as a word but succeeds as a prefix.

## Interactive visualisation

Watch the trie grow as words are inserted, then follow a path to look up a word or a prefix. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/trie-and-prefix-search/walkthrough.html" title="trie and prefix search walkthrough" loading="lazy" allowfullscreen style="height:780px"></iframe>

The code below assumes lowercase `a` to `z` and `import java.util.*;` in Java.

## Insert, search and prefix

```java
static final class Trie {
    private final Trie[] next = new Trie[26];
    private boolean end;                                    // a word ends here

    void insert(String w) {
        Trie n = this;
        for (char c : w.toCharArray()) {
            if (n.next[c - 'a'] == null) n.next[c - 'a'] = new Trie();   // create the missing edge
            n = n.next[c - 'a'];
        }
        n.end = true;
    }

    private Trie walk(String s) {                           // the node a string leads to, or null
        Trie n = this;
        for (char c : s.toCharArray()) {
            n = n.next[c - 'a'];
            if (n == null) return null;
        }
        return n;
    }

    boolean search(String w) { Trie n = walk(w); return n != null && n.end; }
    boolean startsWith(String p) { return walk(p) != null; }
}
```

```python
class Trie:
    def __init__(self):
        self.children = {}                                  # a map per node: any alphabet
        self.end = False                                    # a word ends here

    def insert(self, w):
        n = self
        for c in w:
            n = n.children.setdefault(c, Trie())            # create the missing edge
        n.end = True

    def _walk(self, s):                                     # the node a string leads to, or None
        n = self
        for c in s:
            n = n.children.get(c)
            if n is None:
                return None
        return n

    def search(self, w):
        n = self._walk(w)
        return n is not None and n.end

    def starts_with(self, p):
        return self._walk(p) is not None
```

`O(L)` per operation for a word of length `L`, and `O(total characters)` space in the worst case.

## Wildcard search

A `.` can match any letter, so try each child. Other letters follow the single matching edge.

```java
boolean searchDots(String w) { return go(this, w, 0); }

private static boolean go(Trie n, String w, int i) {
    if (i == w.length()) return n.end;
    char c = w.charAt(i);
    if (c == '.') {
        for (Trie ch : n.next) if (ch != null && go(ch, w, i + 1)) return true;   // try every child
        return false;
    }
    Trie ch = n.next[c - 'a'];
    return ch != null && go(ch, w, i + 1);
}
```

```python
    def search_dots(self, w):
        def go(node, i):
            if i == len(w):
                return node.end
            if w[i] == ".":
                return any(go(ch, i + 1) for ch in node.children.values())   # try every child
            ch = node.children.get(w[i])
            return ch is not None and go(ch, i + 1)

        return go(self, 0)
```

(The Java `searchDots` and `go` belong inside `Trie`, and the Python method inside the class.) Worst case a pattern of all dots visits the whole trie, `O(total characters)`.

## Autocomplete: all words under a prefix

Walk to the prefix node, then DFS its subtree. Visiting children in alphabetical order returns the words in sorted order.

```python
    def with_prefix(self, p):
        n = self._walk(p)
        out = []
        if n is None:
            return out

        def dfs(node, path):
            if node.end:
                out.append(p + "".join(path))
            for ch in sorted(node.children):                # alphabetical order
                path.append(ch)
                dfs(node.children[ch], path)
                path.pop()

        dfs(n, [])
        return out
```

The Java version is the same DFS over `next[0..25]` with a `StringBuilder` for the path. Cost is `O(L + size of the subtree)`. For "top 3 suggestions", store counts or the best words at each node instead of walking the whole subtree.

## Binary trie: maximum XOR of two numbers

Treat each number as a fixed-length bit string, most significant bit first. For each number, walk the trie preferring the **opposite** bit at each level, since a differing high bit gives a larger XOR than any lower bits could.

```java
static int maxXor(int[] nums) {
    int[][] ch = new int[nums.length * 31 + 2][2];          // ch[node][bit] = child, 0 = none
    int size = 1;                                           // node 0 is the root
    for (int x : nums) {
        int n = 0;
        for (int b = 30; b >= 0; b--) {
            int bit = (x >> b) & 1;
            if (ch[n][bit] == 0) ch[n][bit] = size++;
            n = ch[n][bit];
        }
    }
    int best = 0;
    for (int x : nums) {
        int n = 0, cur = 0;
        for (int b = 30; b >= 0; b--) {
            int bit = (x >> b) & 1;
            if (ch[n][1 - bit] != 0) { cur |= 1 << b; n = ch[n][1 - bit]; }   // the opposite bit wins this position
            else n = ch[n][bit];
        }
        best = Math.max(best, cur);
    }
    return best;
}
```

```python
def max_xor(nums, bits=31):
    root = {}
    for x in nums:
        n = root
        for b in range(bits - 1, -1, -1):
            n = n.setdefault((x >> b) & 1, {})              # one dict per bit level
    best = 0
    for x in nums:
        n, cur = root, 0
        for b in range(bits - 1, -1, -1):
            bit = (x >> b) & 1
            if 1 - bit in n:
                cur |= 1 << b                               # the opposite bit wins this position
                n = n[1 - bit]
            else:
                n = n[bit]
        best = max(best, cur)
    return best
```

`O(n · bits)` time. The 31 bits suit non-negative 32-bit integers.

## Trie or hash set?

| Need | Trie | Hash set |
|------|------|----------|
| Is this whole word present? | `O(L)` | `O(L)` expected |
| Does any word start with this prefix? | `O(L)` | Needs every prefix stored, or a scan |
| List words under a prefix | Walk the subtree | Scan everything |
| Wildcards | Natural | Hard |
| Memory | Higher | Lower |
| Code | More | Less |

## Complexity

Insert, search and prefix check are `O(L)` time for a word of length `L`. Space is up to `O(total characters × alphabet)` for array nodes, or `O(total characters)` with maps. Shared prefixes reduce the real size, and a dictionary with long common prefixes is where a trie pays off.

## Edge cases and pitfalls

- **Word versus prefix.** `search("app")` is false if only `apple` was inserted, even though `startsWith("app")` is true. Keep the terminal flag.
- **Empty string.** The empty prefix always matches (the root exists), and the empty word is a word only if you marked the root.
- **Duplicates.** Inserting a word twice is harmless. Use a count if you need frequencies.
- **Alphabet assumptions.** `c - 'a'` crashes on uppercase or non-letters. Use a map or a larger array when the alphabet is not guaranteed.
- **Memory blow-up.** `26` pointers per node is wasteful for sparse tries. Use maps or compress paths.
- **Deleting a word.** Unmark the terminal flag, and prune nodes that no longer lead to any word.
- **Python recursion limit** for long words, and wildcard recursion over many `.` characters.
- **Binary trie bit width.** Use enough bits for the largest value, and handle negative numbers separately.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 208 | [Implement Trie (Prefix Tree)](https://leetcode.com/problems/implement-trie-prefix-tree/) | Medium | Insert, search and prefix. |
| Fundamentals | 14 | [Longest Common Prefix](https://leetcode.com/problems/longest-common-prefix/) | Easy | A prefix walk, or a direct scan for comparison. |
| Fundamentals | 720 | [Longest Word in Dictionary](https://leetcode.com/problems/longest-word-in-dictionary/) | Medium | Words built one letter at a time. |
| Intermediate | 211 | [Design Add and Search Words Data Structure](https://leetcode.com/problems/design-add-and-search-words-data-structure/) | Medium | Wildcard search by trying every child. |
| Intermediate | 648 | [Replace Words](https://leetcode.com/problems/replace-words/) | Medium | The shortest stored root that prefixes each word. |
| Intermediate | 677 | [Map Sum Pairs](https://leetcode.com/problems/map-sum-pairs/) | Medium | A value stored on nodes. |
| Intermediate | 1268 | [Search Suggestions System](https://leetcode.com/problems/search-suggestions-system/) | Medium | Autocomplete, or binary search on a sorted list. |
| Advanced | 212 | [Word Search II](https://leetcode.com/problems/word-search-ii/) | Hard | A grid [backtracking](/notes/leetcode-patterns/backtracking/) search guided by a trie. |
| Advanced | 421 | [Maximum XOR of Two Numbers in an Array](https://leetcode.com/problems/maximum-xor-of-two-numbers-in-an-array/) | Medium | A binary trie. |
| Advanced | 1032 | [Stream of Characters](https://leetcode.com/problems/stream-of-characters/) | Hard | A trie of reversed words matched against a recent-history suffix. |
| Advanced | 336 | [Palindrome Pairs](https://leetcode.com/problems/palindrome-pairs/) | Hard | A trie of reversed words and palindrome checks of the remainder. |

## Key takeaways

- A trie shares prefixes, so word and prefix lookups cost `O(length)` regardless of dictionary size.
- A terminal flag separates words from prefixes. The empty prefix always matches.
- Wildcards recurse into every child, and prefix listing is a DFS of the prefix node's subtree.
- A binary trie over bits answers maximum-XOR questions by choosing the opposite bit at each level.
