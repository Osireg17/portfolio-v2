---
title: Trie and Prefix Search
description: Shared prefixes, dictionary lookup and autocomplete with a prefix tree, with an interactive trace and Java.
sidebar:
  order: 19
---

A trie stores words as paths in a tree, one character per edge. Words that share a prefix share the start of their path, so prefix queries cost the length of the prefix, not the size of the dictionary.

:::note[Correctness invariant]
Each edge represents a symbol, and following a path spells a prefix. A terminal flag distinguishes complete words from mere prefixes.
:::

## When to recognise it

- Many lookups by prefix: autocomplete, spell check, dictionary search.
- Searching a grid or text against a set of words (Word Search II).
- Shortest unique prefix problems.

## Worked example

Insert `cat` and `car`. Both share the path `c → a`, then branch to `t` and `r`. `ca` is a prefix but not necessarily a word, so only the nodes for `cat` and `car` carry the terminal flag.

## Interactive visualisation

Watch words become paths. Shared prefixes share nodes, green rings mark where a word ends, and search and startsWith walk one edge per letter. A walk that ends on a node without a ring found a prefix but not a word. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/trie-and-prefix-search/walkthrough.html" title="trie and prefix search walkthrough" loading="lazy" allowfullscreen style="height:780px"></iframe>

## Java implementation

```java
public static final class Trie {
    private static final class Node {
        final java.util.Map<Character, Node> children = new java.util.HashMap<>();
        boolean end;
    }

    private final Node root = new Node();

    public void insert(String s) {
        Node n = root;
        for (char c : s.toCharArray()) {
            n = n.children.computeIfAbsent(c, k -> new Node());
        }
        n.end = true;
    }

    private Node walk(String s) {
        Node n = root;
        for (char c : s.toCharArray()) {
            n = n.children.get(c);
            if (n == null) return null;
        }
        return n;
    }

    public boolean search(String s) {
        Node n = walk(s);
        return n != null && n.end;
    }

    public boolean startsWith(String s) {
        return walk(s) != null;
    }
}
```

## Complexity

Expected O(L) time per operation for a word of length L, with hash-based child maps. Storage is bounded by the total number of inserted characters. `toCharArray` adds O(L) temporary space.

## Edge cases and pitfalls

- The empty string, duplicate insertions, and a prefix that is not a word.
- Characters are UTF-16 code units.

## LeetCode connections

- Implement Trie (Prefix Tree) (208)
- Design Add and Search Words Data Structure (211)
- Word Search II (212)
