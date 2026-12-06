---
title: Hashing and Frequency Maps
description: "Complements, counts, grouping by a canonical key, sets for membership and consecutive runs, and bijection checks with hash maps, with an interactive trace, Java and Python."
sidebar:
  order: 4
---

Trade `O(n)` memory for `O(1)` lookups. A hash map answers "have I seen this?" and "how many times?" without a second pass or a nested loop. Most hashing problems are a nested loop in disguise, where the inner loop only asks whether a matching value exists.

:::note[Correctness invariant]
Before processing index `i`, the map contains exactly the information about indices before `i`. Looking up a complement therefore finds a different, earlier index, and storing the current value afterwards keeps that true for the next step. The key you choose must be a **canonical form**: two items that should be treated as equal must produce the same key, and different items must produce different keys.
:::

## When to recognise it

- Membership, complements (Two Sum), duplicates, or counts.
- Grouping items by a computed key (anagrams share a sorted or counted key).
- Any nested loop whose inner loop only checks "does a matching value exist?".
- "First non-repeating", "most frequent", "appears more than `n / 2` times".
- Checking that two things are the same up to renaming (isomorphic strings, word patterns).
- A set of numbers where you need runs of consecutive values without sorting.
- Caches and lookups by key: memoisation, LRU caches, visited sets in a search.

## When to use something else

- **The input is sorted, or ordering is part of the question.** [Two pointers](/notes/leetcode-patterns/two-pointers/) uses `O(1)` space, and [binary search](/notes/leetcode-patterns/binary-search-patterns/) handles lookups in sorted data.
- **You need the order of keys,** the smallest key above a value, or a range of keys. A hash map is unordered. Use a tree map (`TreeMap`, a sorted list with `bisect`) or sort.
- **Keys are small integers in a known range.** A plain array indexed by the key is faster and simpler (`int[26]` for lowercase letters).
- **The answer is a sum over a contiguous range.** Use [prefix sums](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/), which combine with a map for exact sums.
- **Memory is tight and data is huge.** A sort followed by a scan uses less memory than a map of every value.
- **Adversarial or poorly hashed keys.** Worst-case lookups degrade to `O(n)`. Custom key types need correct `equals` and `hashCode`.

## How to derive it

1. **Say what you would search for in a nested loop,** for example "an earlier value equal to `target - x`".
2. **Choose the key and the value.** The key is what you look up. The value is what you need to recover: an index, a count, a list of items.
3. **Decide the order of lookup and insert.** Look up **before** inserting the current item when the item must not match itself.
4. **Choose the data structure.** A set if you only need membership, a map for counts or indices, a map to lists for grouping, an array when keys are small integers.
5. **Pick a canonical key for grouping.** Sorted letters, a count vector, a normalised form, a tuple.
6. **Reduce the work.** For consecutive runs, start only at the beginning of a run.
7. **Check duplicates and the empty input.**

## Worked example

`[3, 3]`, target `6`. Store the first 3 at index 0. At the second 3, the complement 3 is already in the map, giving indices `[0, 1]`. Looking up before inserting is what stops a single 3 from pairing with itself.

## Interactive visualisation

Watch the hash map fill as the array is scanned. In Two Sum each value looks for its complement before it is stored, and in the frequency mode one pass counts characters and a second pass finds the first one that appears once. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/hashing-and-frequency-maps/walkthrough.html" title="hashing and frequency maps walkthrough" loading="lazy" allowfullscreen style="height:780px"></iframe>

The code below assumes `import java.util.*;` in Java and `from collections import Counter, defaultdict` in Python.

## Complement lookup: Two Sum

```java
static int[] twoSum(int[] a, int target) {
    Map<Long, Integer> seen = new HashMap<>();             // value -> index
    for (int i = 0; i < a.length; i++) {
        long need = (long) target - a[i];                  // long avoids overflow
        if (seen.containsKey(need)) return new int[]{seen.get(need), i};
        seen.put((long) a[i], i);                          // insert after the lookup
    }
    return new int[0];
}
```

```python
def two_sum(a, target):
    seen = {}                                              # value -> index
    for i, x in enumerate(a):
        if target - x in seen:
            return [seen[target - x], i]
        seen[x] = i                                        # insert after the lookup
    return []
```

`O(n)` expected time and `O(n)` space. Storing the latest index for a repeated value is fine because the earlier occurrence has already had its chance to match.

## Grouping by a canonical key: Group Anagrams

Words are anagrams when their letter counts match, so the count vector is the key. This avoids sorting each word (`O(k log k)`) and costs `O(k)` for a word of length `k`.

```java
static List<List<String>> groupAnagrams(String[] words) {
    Map<String, List<String>> g = new HashMap<>();
    for (String w : words) {
        int[] cnt = new int[26];
        for (char c : w.toCharArray()) cnt[c - 'a']++;
        g.computeIfAbsent(Arrays.toString(cnt), k -> new ArrayList<>()).add(w);   // the count vector is the key
    }
    return new ArrayList<>(g.values());
}
```

```python
def group_anagrams(words):
    g = defaultdict(list)
    for w in words:
        cnt = [0] * 26
        for c in w:
            cnt[ord(c) - ord("a")] += 1
        g[tuple(cnt)].append(w)                            # tuples are hashable, lists are not
    return list(g.values())
```

Use `Arrays.toString(cnt)` as the Java key because arrays compare by identity, not by contents. Using `sorted(w)` as a key is simpler and fine when words are short.

## A set for runs: Longest Consecutive Sequence

Sorting would take `O(n log n)`. Put the values in a set, and start counting only from a value whose predecessor is absent, which means it begins a run. Each run is then walked once, so the total work is `O(n)`.

```java
static int longestConsecutive(int[] a) {
    Set<Integer> s = new HashSet<>();
    for (int x : a) s.add(x);                              // also removes duplicates
    int best = 0;
    for (int x : s) {
        if (s.contains(x - 1)) continue;                   // not the start of a run
        int y = x;
        while (s.contains(y + 1)) y++;
        best = Math.max(best, y - x + 1);
    }
    return best;
}
```

```python
def longest_consecutive(a):
    s = set(a)                                             # also removes duplicates
    best = 0
    for x in s:
        if x - 1 not in s:                                 # only start at the beginning of a run
            y = x
            while y + 1 in s:
                y += 1
            best = max(best, y - x + 1)
    return best
```

Skipping non-starts is what turns a nested loop into linear work. Without it, each element would re-walk the rest of its run.

## Frequency counts: first unique character

One pass to count, a second to find the first character whose count is one. For lowercase letters a 26-slot array beats a map.

```java
static int firstUniqChar(String s) {
    int[] cnt = new int[26];
    for (char c : s.toCharArray()) cnt[c - 'a']++;
    for (int i = 0; i < s.length(); i++)
        if (cnt[s.charAt(i) - 'a'] == 1) return i;
    return -1;
}
```

```python
def first_uniq_char(s):
    cnt = Counter(s)
    for i, c in enumerate(s):
        if cnt[c] == 1:
            return i
    return -1
```

`Counter` (or a map) generalises to any alphabet. Valid Anagram is the same idea: two strings are anagrams when their counters are equal.

## Bijections: isomorphic strings

Two strings are isomorphic if the letters of one can be consistently renamed to give the other. Each letter must map to exactly one letter **and** no two letters may map to the same one, so check both directions.

```java
static boolean isIsomorphic(String s, String t) {
    if (s.length() != t.length()) return false;
    Map<Character, Character> st = new HashMap<>(), ts = new HashMap<>();
    for (int i = 0; i < s.length(); i++) {
        char a = s.charAt(i), b = t.charAt(i);
        if (st.putIfAbsent(a, b) != null && st.get(a) != b) return false;   // a already maps elsewhere
        if (ts.putIfAbsent(b, a) != null && ts.get(b) != a) return false;   // b already comes from elsewhere
    }
    return true;
}
```

```python
def is_isomorphic(s, t):
    if len(s) != len(t):
        return False
    st, ts = {}, {}
    for a, b in zip(s, t):
        if st.setdefault(a, b) != b or ts.setdefault(b, a) != a:
            return False                                   # the mapping is not one-to-one
    return True
```

Checking only one direction accepts `"badc"` and `"baba"`, which is wrong because two different letters map to the same one.

## Splitting a four-way sum: meet in the middle

For four arrays and a target of zero, store all `n²` sums of the first two in a map, then look up the negated sums of the last two. The cost is `O(n²)` instead of `O(n⁴)`.

```java
static int fourSumCount(int[] a, int[] b, int[] c, int[] d) {
    Map<Integer, Integer> ab = new HashMap<>();
    for (int x : a) for (int y : b) ab.merge(x + y, 1, Integer::sum);
    int count = 0;
    for (int x : c) for (int y : d) count += ab.getOrDefault(-(x + y), 0);
    return count;
}
```

```python
def four_sum_count(a, b, c, d):
    ab = Counter(x + y for x in a for y in b)
    return sum(ab[-(x + y)] for x in c for y in d)         # a missing key counts as 0 in a Counter
```

For exact subarray sums, combine a map with [prefix sums](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/).

## Choosing the container

| Need | Use |
|------|-----|
| Membership only | `HashSet` / `set` |
| Count per key | `HashMap<K, Integer>` / `Counter` |
| Value or index per key | `HashMap<K, V>` / `dict` |
| Several values per key | Map to a list: `computeIfAbsent` / `defaultdict(list)` |
| Keys are small integers or letters | A plain array, such as `int[26]` |
| Ordered keys, or floor and ceiling lookups | `TreeMap` / sorted list with `bisect` |
| Insertion or access order | `LinkedHashMap` / `dict` (insertion-ordered) |
| Key is a list or array | Convert to a string or tuple (Python lists cannot be keys; Java arrays compare by identity) |

## Complexity

Expected `O(1)` per insert and lookup, so a single pass is `O(n)` time with `O(n)` extra space. Worst case, with many collisions, an operation is `O(n)` (Java's `HashMap` falls back to a tree for heavy buckets, so it degrades to `O(log n)`). Building a canonical key costs time proportional to the item's size, so grouping `n` words of length `k` is `O(n · k)`.

## Edge cases and pitfalls

- **Duplicates.** Decide whether a repeated value should match itself, and look up before inserting.
- **No match.** Return the problem's required value (empty array, `-1`, `0`), not a stale result.
- **Overflow** when computing a complement. Use `long` for `target - a[i]`.
- **Bad keys.** Java arrays and Python lists are not safe keys. Convert them to a string or tuple. Custom key classes need `equals` and `hashCode` that agree.
- **Mutating a key** after inserting it, so the lookup hashes to a different bucket.
- **Insertion order.** Java's `HashMap` and `HashSet` iterate in an unspecified order. Do not rely on it for output order unless you use `LinkedHashMap`.
- **Counting versus presence.** A `Counter` that reaches zero still holds the key, so delete it when comparing sizes or equality of maps.
- **Boxed `Integer` comparison** with `==` fails beyond the cached range. Use `equals`.
- **Using a map where an array is enough.** For lowercase letters, `int[26]` is faster and simpler.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 1 | [Two Sum](https://leetcode.com/problems/two-sum/) | Easy | Complement lookup before insert. |
| Fundamentals | 217 | [Contains Duplicate](https://leetcode.com/problems/contains-duplicate/) | Easy | A set for membership. |
| Fundamentals | 242 | [Valid Anagram](https://leetcode.com/problems/valid-anagram/) | Easy | Comparing frequency counts. |
| Fundamentals | 387 | [First Unique Character in a String](https://leetcode.com/problems/first-unique-character-in-a-string/) | Easy | Count, then scan in order. |
| Fundamentals | 383 | [Ransom Note](https://leetcode.com/problems/ransom-note/) | Easy | Counting with a deficit check. |
| Intermediate | 49 | [Group Anagrams](https://leetcode.com/problems/group-anagrams/) | Medium | A canonical key and a map to lists. |
| Intermediate | 128 | [Longest Consecutive Sequence](https://leetcode.com/problems/longest-consecutive-sequence/) | Medium | A set, starting only at run beginnings. |
| Intermediate | 205 | [Isomorphic Strings](https://leetcode.com/problems/isomorphic-strings/) | Easy | A two-way mapping. |
| Intermediate | 290 | [Word Pattern](https://leetcode.com/problems/word-pattern/) | Easy | The same bijection check between letters and words. |
| Intermediate | 347 | [Top K Frequent Elements](https://leetcode.com/problems/top-k-frequent-elements/) | Medium | Count, then a [heap](/notes/leetcode-patterns/heap-and-top-k/) or buckets. |
| Intermediate | 560 | [Subarray Sum Equals K](https://leetcode.com/problems/subarray-sum-equals-k/) | Medium | A map of prefix sums. |
| Intermediate | 454 | [4Sum II](https://leetcode.com/problems/4sum-ii/) | Medium | Meet in the middle with a map of pair sums. |
| Advanced | 146 | [LRU Cache](https://leetcode.com/problems/lru-cache/) | Medium | A hash map plus a doubly linked list. |
| Advanced | 380 | [Insert Delete GetRandom O(1)](https://leetcode.com/problems/insert-delete-getrandom-o1/) | Medium | A map from value to index plus an array, swapping with the last on delete. |
| Advanced | 36 | [Valid Sudoku](https://leetcode.com/problems/valid-sudoku/) | Medium | Sets for rows, columns and boxes with a box-index formula. |

## Key takeaways

- A hash map replaces an inner "does a match exist?" loop, giving expected `O(1)` lookups and `O(n)` extra space.
- Look up before inserting, so an item does not match itself.
- Group by a canonical key (counts or sorted letters), and use a set with run-start detection for consecutive sequences.
- Use an array when keys are small integers, and a tree map when you need ordered keys.
