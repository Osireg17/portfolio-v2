---
title: Strings
description: "A string is an immutable array of characters. Why s = s + c in a loop is O(n²), what a StringBuilder does about it, and why length() is not a character count. Walkthroughs in Java and Python."
sidebar:
  order: 3
---

A string is a sequence of characters stored as an array. Most of what is true of [arrays](/notes/dsa/data-structures/arrays-and-strings/arrays/) is true of strings: indexing is constant time, the characters sit side by side, and changing the middle costs a shift. Two things make strings different, and they cause most string bugs and most string interview questions. In Java and Python a string is **immutable**, and a "character" is not always one array slot.

:::note[The idea in one paragraph]
Because a string cannot be changed, every operation that looks like a change builds a **new** string and copies into it. One concatenation costs the length of the result. Doing it in a loop therefore costs the sum of all the intermediate lengths, which is quadratic. The cure is a mutable buffer (`StringBuilder` in Java, a list of parts joined once in Python) that writes into spare capacity, exactly like a [dynamic array](/notes/dsa/data-structures/arrays-and-strings/dynamic-arrays/).
:::

## At a glance

| Operation | Time | Notes |
|-----------|------|-------|
| `length()`, `charAt(i)` | `O(1)` | Sedgewick and Wayne expect both to be constant time, "as if the string were stored in a `char[]`" (p. 696) |
| `s + t` | `O(\|s\| + \|t\|)` | Proportional to the length of the result (p. 697) |
| `s = s + c` in a loop of `n` | `Θ(n²)` | The walkthrough below counts it |
| `substring(i, j)` | `O(j − i)` in modern Java and in Python slicing | A copy. See the note below |
| `equals(t)` | `O(n)` worst case | Stops at the first difference |
| `compareTo`, `indexOf` of a short pattern | `O(n)` and `O(n·m)` worst case | Faster algorithms come in the string-matching pages |
| `StringBuilder.append(c)` | amortised `O(1)` | Writes into spare capacity |
| `sb.toString()` | `O(n)` | One copy |
| `hashCode()` | `O(n)` the first time, then cached in Java | The string never changes, so the hash can be stored |

:::note[Substring is a copy now]
The textbook describes the older Java implementation, in which `substring` creates a small new object that shares the original character array, so it takes constant time and constant extra space (Sedgewick and Wayne, pp. 80 and 204). That sharing was removed in modern JDKs: `substring` now copies the characters it covers. Plan for `O(k)` time and space for a `k`-character substring. The same is true of Python slices.
:::

## Representation

A Java `String` holds an array of its characters (a `byte[]` plus a flag in modern JDKs, which store Latin-1 text in one byte per character and everything else in two). Python's `str` stores each *code point* in 1, 2 or 4 bytes depending on the widest character present. In both, the length is stored, so `length()` does not scan.

Sedgewick and Wayne's "rules of the game" for strings list exactly the operations an algorithm may assume are cheap: a character at an index, the length, a substring and concatenation, with the costs above (pp. 696 to 697). Most string algorithms are written against `charAt` and `length` only, so they also work on a plain `char[]`.

## Immutability

An immutable object never changes after it is created. Sedgewick and Wayne give the reason strings are immutable: you can pass them around, assign them and return them without worrying that someone will alter the value behind your back (p. 696, and the discussion of immutability in Section 1.2). The consequences are all useful:

- A string can be a hash map key, because its hash can never change.
- Strings can be shared freely between threads without locking.
- The hash is computed once and cached.
- Literals can be shared. In Java, equal literals usually refer to one object in the string pool.

The cost is that nothing can be changed in place. `s.toUpperCase()`, `s.replace(a, b)` and `s + t` all leave `s` as it was and return a different string. Forgetting that is a classic bug: `s.trim();` on its own line does nothing.

## The cost of building a string

Step through the first tab. The input is built one character at a time with `s = s + c`. Each step allocates a new string one character longer than the last and copies the whole old string into it, so step `k` copies `k` characters:

$$1 + 2 + \dots + n = \frac{n(n+1)}{2} \in \Theta(n^2)$$

Nine characters cost 45 copies. A thousand cost about half a million, and a hundred thousand cost five billion. This is the "quadratic process" that Sedgewick and Wayne warn against, and their remedy is the one in the second tab (p. 697).

<iframe class="viz" src="/notes/viz/strings/walkthrough.html" title="Building strings, and characters versus code units" loading="lazy" allowfullscreen style="height:720px"></iframe>

A **`StringBuilder`** is a mutable character array with spare capacity: a dynamic array of `char`. `append` writes into the next free slot, and only when the array is full does it allocate a bigger one and copy. Growth is geometric, so the copies add up to `O(n)` and the cost per append is amortised `O(1)`. The second tab starts the builder at capacity 2 so growth appears quickly. OpenJDK grows its builder to `2 × capacity + 2`, which I confirmed by watching `capacity()` run 2, 6, 14, 30, 62 as characters were appended. Convert once at the end with `toString()`.

In Python the same pattern is a list of parts that you join once:

```python
parts = []
for c in text:
    parts.append(c)          # amortised O(1)
result = "".join(parts)      # one O(n) pass
```

:::note[CPython and `+=`]
In current CPython, `s += c` can sometimes extend a string in place when nothing else refers to it, so a simple loop may not be quadratic in practice. That is an optimisation of one implementation, not a guarantee of the language. Other Python implementations do not have it, and it disappears as soon as another variable refers to the string. Use `join` when you care about the complexity.
:::

Not every concatenation needs a builder. Joining a small, fixed number of pieces, `"Hello, " + name + "!"`, is a handful of copies and is fine. The problem is only a concatenation **inside a loop**.

## Characters, code points and code units

The third tab is about a different surprise. Java stores text as UTF-16 **code units**, 16 bits each. A character in the first 65,536 code points takes one unit. A character outside that range, such as most emoji, takes **two** units, called a surrogate pair. So `"😀".length()` is `2`, not `1`, and `charAt(0)` returns half a character.

```java
// count characters the way a person would, not the way length() does
static int countCodePoints(String s) {
    int count = 0;
    for (int i = 0; i < s.length(); i += Character.charCount(s.codePointAt(i)))
        count++;
    return count;
}
```

`s.codePointCount(0, s.length())` does the same. Python avoids the problem at this level: `len("😀")` is `1`, because a Python string is a sequence of code points. The Python version in the walkthrough decodes UTF-16 to show what Java sees.

Even a code point is not always what a reader calls a character. An accented letter can be one code point (`é`, U+00E9) or two (`e` followed by the combining accent U+0301), and the two look identical but compare as different strings unless you normalise them (`java.text.Normalizer`, `unicodedata.normalize`). A full "user-perceived character" is called a grapheme cluster. For interview problems the usual assumption is lowercase ASCII, and it is worth stating that assumption out loud.

## Equality, ordering and hashing

- **`==` compares references, `equals` compares contents.** `new String("a") == "a"` is `false` in Java. Always use `equals` (or `Objects.equals` when either side can be `null`). Python's `==` compares contents. Use `is` only for identity.
- **`compareTo`** orders strings lexicographically by UTF-16 unit in Java, and by code point in Python. It is not a dictionary order for human languages.
- **Case conversion depends on locale.** In a Turkish locale `"I".toLowerCase()` is not `"i"`. For identifiers and keys use `toLowerCase(Locale.ROOT)`.
- **Hashing.** Java's `String.hashCode` is a polynomial over the characters, computed on first use and cached. See the hashing pages for the formula and its collisions.

## Everyday techniques

These show up in almost every string problem, and they follow from the structure.

```java
int[] counts = new int[26];
for (char c : s.toCharArray()) counts[c - 'a']++;     // frequency of each lowercase letter

char[] cs = s.toCharArray();
Arrays.sort(cs);
String key = new String(cs);                          // anagram key: sorted characters

String joined = String.join(",", parts);              // one pass, no quadratic loop
```

`c - 'a'` works because `char` is a number, so subtraction gives the letter's position in the alphabet. A fixed array of 26 (or 128 for ASCII) replaces a hash map when the alphabet is small. Both are only valid if the assumption holds, so check what characters the problem allows. To modify a string in place, as many interview problems ask, copy it into a `char[]` first, change the array, and build a new string at the end.

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| `s = s + c` or `s += c` in a loop | `Θ(n²)` copying | `StringBuilder`, or `"".join(parts)` |
| `s.trim();` with the result ignored | Nothing changes, because strings are immutable | `s = s.trim();` |
| `s1 == s2` in Java | Compares references. Works by accident for literals, fails for computed strings | `s1.equals(s2)` |
| `s.length()` as a character count | Wrong for characters outside the first 65,536 | `codePointCount`, or decide the input is ASCII |
| Reversing with `charAt` | Splits surrogate pairs and breaks combining marks | `new StringBuilder(s).reverse()` handles surrogate pairs. Grapheme clusters need a library |
| `substring(i, j)` with `j` inclusive | Off by one. The end index is exclusive | The length of the result is `j − i` |
| `charAt(s.length())` | `StringIndexOutOfBoundsException` | The last index is `length() − 1` |
| Comparing case-insensitively with `toLowerCase()` | Locale surprises | `equalsIgnoreCase`, or `toLowerCase(Locale.ROOT)` |
| Building a key by joining without a separator | `"ab" + "c"` and `"a" + "bc"` collide | Use a delimiter, or encode the length |
| Assuming `null` and `""` are the same | `NullPointerException`, or a wrong answer | Decide how to treat both, and test them |
| Calling `toCharArray()` inside a loop | A fresh `O(n)` copy per iteration | Call it once, outside the loop |

## Comparison

| | `String` | `StringBuilder` | `char[]` |
|---|---|---|---|
| Mutable | no | yes | yes |
| Append | `O(n)` per append, new object | amortised `O(1)` | needs spare room |
| Index | `O(1)` | `O(1)` | `O(1)` |
| Usable as a map key | yes | no | no (identity hash) |
| Typical use | values, keys, results | building a string | in-place algorithms |

## Interview use

| Problem | LeetCode | Idea |
|---------|----------|------|
| Valid Anagram | 242 | Frequency array of 26, or sort the characters |
| Valid Palindrome | 125 | Two pointers, skipping non-alphanumeric characters. See [Two Pointers](/notes/leetcode-patterns/two-pointers/) |
| Reverse String | 344 | In place on a `char[]`, two pointers |
| Group Anagrams | 49 | Sorted characters as the hash-map key. See [Hashing and Frequency Maps](/notes/leetcode-patterns/hashing-and-frequency-maps/) |
| Longest Substring Without Repeating Characters | 3 | Sliding window with a last-seen index. See [Sliding Window](/notes/leetcode-patterns/sliding-window/) |
| Longest Common Prefix | 14 | Compare column by column, stopping at the first mismatch |
| Reverse Words in a String | 151 | Split, reverse, join once. Watch the repeated spaces |
| Find the Index of the First Occurrence | 28 | Naive `O(n·m)` first, then a better matching algorithm |

When you build a result character by character, say why you use a builder: "strings are immutable, so concatenating in a loop is quadratic; I use a `StringBuilder`, which is amortised `O(1)` per append."

## Key takeaways

- A string is an immutable array of characters. `length` and `charAt` are `O(1)`, and nothing can be changed in place.
- Every "modification" allocates and copies. `s = s + c` in a loop is `Θ(n²)`: step `k` copies `k` characters.
- A `StringBuilder` (or a list of parts joined once) is a dynamic array of characters, so appends are amortised `O(1)`.
- `substring` is a copy, `equals` is `O(n)`, and `==` compares references in Java.
- `length()` counts UTF-16 units, not characters. State your character-set assumption.
- For in-place algorithms, work on a `char[]` and build the string once.

## References

- Sedgewick and Wayne, *Algorithms* (4th ed.): the `String` ADT and its API, p. 80; the memory model that shares the character array on `substring`, p. 204; immutability, Section 1.2; Chapter 5, "Rules of the game", pp. 696 to 697 (characters, immutability, constant-time `charAt`, `length` and `substring`, and why appending one character at a time is quadratic).
- I confirmed the `StringBuilder` growth sequence and the UTF-16 length of an emoji by running them on the installed JDK, and the Python list growth on CPython 3.12. The notes on `substring` copying in modern JDKs and on CPython's in-place `+=` describe implementation behaviour that I did not re-measure here.
