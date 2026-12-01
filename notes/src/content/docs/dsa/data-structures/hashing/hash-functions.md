---
title: Hash Functions
description: "From a key to a slot number: direct addressing, the division and multiplication methods, hashing strings, the hashCode and equals contract, and why a fixed hash function can be attacked. Examples checked in Java and Python."
sidebar:
  order: 1
---

A **hash table** stores items in an array and finds each one by computing its position from its key, instead of searching. The computation is the **hash function**: it turns a key into a slot number. Everything else about hashing, the collision handling on the next two pages and the constant-time lookups, depends on this one step being fast and well spread.

:::note[Two jobs, not one]
A hash function does two things, and it helps to keep them apart. First it turns the key into an **integer** (a string is read as a number, an object is combined from its fields). Then it **reduces** that integer to a valid index, between `0` and `m − 1` for a table of `m` slots. Grokking Data Structures draws it as key, then integer, then index (Ch. 12, p. 211). Java's `hashCode()` does the first job. The `% m` (or a mask) does the second.
:::

## At a glance

| Question | Answer |
|----------|--------|
| What is the contract? | The same key always gives the same hash. Equal keys must give equal hashes. |
| What makes one good? | Fast to compute and spreads keys evenly, so few keys share a slot. |
| Cost to compute | `O(1)` for a fixed-size key, `O(length)` for a string or a sequence |
| Can collisions be avoided? | No. There are more possible keys than slots, so two keys must share one (CLRS p. 275, GDS p. 214) |
| Can a fixed function be attacked? | Yes. An adversary who knows it can pick keys that all collide (CLRS p. 286) |

## Direct addressing: no hash function at all

If the keys are small integers, the key can simply **be** the index. A **direct-address table** is an array `T[0 .. m − 1]` with one slot per possible key. Search, insert and delete are each one array access, so each takes `O(1)` in the worst case, not just on average (CLRS Section 11.1, pp. 273 to 274).

It fails when the range of keys is large. Student numbers up to `10^9` would need a billion slots to store a few hundred students, and string keys have no useful upper bound at all. CLRS states the problem directly: the table has to be as large as the whole universe of keys, even when only a few are stored (p. 275). A hash function fixes this by mapping a huge universe into `m` slots, where `m` is about the number of keys you expect to hold. When the keys are small integers and the range is modest, direct addressing is still the right tool, and it is also what a [frequency array](/notes/leetcode-patterns/hashing-and-frequency-maps/) over 26 letters is.

## Collisions cannot be avoided

A hash function is a map `h : U → {0, 1, …, m − 1}`, where `U` is the set of all possible keys and `m` is much smaller than `|U|`. We say a key `k` **hashes to** slot `h(k)`. Because there are more keys than slots, two different keys must share a slot, which is the pigeonhole principle (CLRS p. 275; GDS p. 214 uses five pigeons and four holes). A shared slot is a **collision**, and every hash table needs a plan for it: [separate chaining](/notes/dsa/data-structures/hashing/separate-chaining/) or [open addressing](/notes/dsa/data-structures/hashing/open-addressing/).

The best a hash function can do is make collisions *rare* and *unpredictable*. CLRS describes the ideal as **independent uniform hashing**: each key's hash is chosen randomly and independently from the `m` slots, and then stays fixed (p. 276). This cannot be built, but it is the assumption behind the average-case bounds on the next two pages. Sedgewick and Wayne call it Assumption J, the uniform hashing assumption, and note that it is much stronger than the assumptions used elsewhere and hard to verify (pp. 463 and 467).

## The division method

`h(k) = k mod m`

The remainder after dividing by the table size. It is one division, so it is fast. CLRS gives `m = 12`, `k = 100`, `h = 4` (p. 284).

The choice of `m` matters. If `m` is a power of two, `k mod 2^p` is just the lowest `p` bits of `k`, so the hash ignores every higher bit. Keys that differ only in their high bits, such as all the multiples of 1024, then land in a single slot. Both CLRS and Grokking Data Structures say to prefer a **prime** `m` that is not close to a power of two (CLRS p. 284; GDS pp. 212 to 213), although CLRS also notes that this ties the table size to primes.

The step that gets overlooked is the sign. In Java `%` follows the sign of the left side, and `hashCode()` can be negative:

```java
Integer.MIN_VALUE % 5                   // -3   (not a valid index)
Math.abs(Integer.MIN_VALUE)             // -2147483648  (abs overflows, still negative)
(Integer.MIN_VALUE & 0x7fffffff) % 5    // 0    (clear the sign bit first)
Math.floorMod(Integer.MIN_VALUE, 5)     // 2    (always in 0..4)
```

Sedgewick and Wayne reduce a hash code with `(key.hashCode() & 0x7fffffff) % M` for exactly this reason (p. 465). `Math.abs(h) % m` looks equivalent and is wrong for one input, `Integer.MIN_VALUE`. Python's `%` already returns a non-negative result for a positive `m`, so `hash(key) % m` is safe there.

## The multiplication method

Multiply the key by a constant `A` between 0 and 1, keep the fractional part, then scale by `m`:

`h(k) = ⌊ m · (k·A mod 1) ⌋`

The advantage over division is that `m` does not matter, so a power of two is fine (CLRS p. 284; GDS p. 213). Knuth suggests `A = (√5 − 1) / 2` (GDS p. 213). With `m = 1000` that spreads consecutive keys far apart:

| key | 61 | 62 | 63 | 64 | 65 |
|-----|----|----|----|----|----|
| `⌊1000 · (kA mod 1)⌋` | 700 | 318 | 936 | 554 | 172 |

(computed with `A = (√5 − 1) / 2`; this is CLRS Exercise 11.3-4 on p. 292.) GDS makes the same point about this method: keys that are close together end up far apart (p. 213).

### Multiply-shift: the fast integer version

For `m = 2^ℓ`, the multiplication method becomes integer arithmetic. Take a `w`-bit word key `k` and a fixed `w`-bit odd constant `a`, multiply, discard everything above `w` bits (the overflow does that for free), and keep the top `ℓ` bits:

`h_a(k) = (k · a mod 2^w) >> (w − ℓ)`

That is a multiply and a shift, with no division (CLRS equation 11.2, p. 285). CLRS works one example: `k = 123456`, `ℓ = 14`, `w = 32`, `a = 2654435769` gives `h = 67` (pp. 285 to 286). Computing it again gives the same: the product is `76300 · 2^32 + 17612864`, and the top 14 bits of `17612864` are 67. In Java, with `int` arithmetic that wraps on overflow, it is `(k * a) >>> (32 - l)` where `a` is the odd constant stored as an `int` (this gives 67 for the example). CLRS recommends this family in practice, with a random odd `a` (Theorem 11.5, p. 290).

## Hashing strings and objects

A string is a sequence of characters, so it needs to become one integer first. Skiena treats the characters as digits in a base equal to the alphabet size (Section 3.7, p. 93). The standard way to compute that cheaply is **Horner's rule**: for each character, multiply the running value by a constant and add the character. Sedgewick and Wayne use a small prime, 31, so that the bits of every character play a part, and note that Java's `String` uses a method like this (p. 460):

```java
int h = 0;
for (char c : s.toCharArray()) h = 31 * h + c;     // "hello" gives 99162322
```

`"hello".hashCode()` is `99162322`, the same value. A common mistake is to **add the characters** with no multiplier: then every anagram collides (`"stop"` and `"pots"` both give 454), and a table of anagrams degrades toward one long list. Sedgewick and Wayne's advice is that the most common mistake in a hash function is ignoring significant bits of the key, and that a bad hash function is a performance bug: everything still works, just far more slowly (p. 462).

For an object with several fields, combine the field hashes in the same way:

```java
@Override public int hashCode() {
    int h = 17;
    h = 31 * h + name.hashCode();
    h = 31 * h + Integer.hashCode(age);
    return h;
}
```

This is the pattern in Sedgewick and Wayne's `Transaction` example (p. 462). `java.util.Objects.hash(name, age)` does the same job in one call, and a Java `record` generates `equals` and `hashCode` for you.

### The contract between `hashCode` and `equals`

Sedgewick and Wayne state the rule (p. 461): if `a.equals(b)` is true then `a.hashCode()` must equal `b.hashCode()`. The reverse need not hold, since different objects may share a hash. If you override one of the two methods you must override the other, because a table that finds the bucket with `hashCode` and then confirms with `equals` will otherwise look in the wrong bucket for an equal key and miss it.

**Do not mutate a key after inserting it.** The table stored it under the hash it had at that moment:

```java
Map<List<Integer>, String> m = new HashMap<>();
List<Integer> k = new ArrayList<>(List.of(1, 2));
m.put(k, "v");
k.add(3);                       // the key's hash code changes
m.get(k);                       // null: looked in the wrong bucket
m.containsKey(List.of(1, 2));   // false: the stored key no longer equals this
m.size();                       // 1: it is still in the table, just unreachable
```

That output is from running it. Use immutable keys: `String`, boxed numbers, `record`s, or a `List.copyOf` snapshot. Python draws the line for you: only hashable objects can be dict keys, and a `list` is not hashable (`hash([1])` raises `TypeError: unhashable type: 'list'`), while a `tuple` of hashable values is. Two Python details to know: `hash(5)` is `5` and `hash(-1)` is `-2`, and string hashes **change between runs** of the program, so never store `hash(s)` in a file or depend on its value.

## Random hashing and universal families

A fixed hash function can be defeated. CLRS points out that if an adversary chooses the keys for a fixed function, they can choose `n` keys that all hash to the same slot, so every operation takes `Θ(n)` (p. 286). This is not hypothetical for Java strings: `"Aa"` and `"BB"` have the same hash, `2112`, and because string hashes combine character by character, every concatenation of those two blocks collides as well: `"AaAa"`, `"AaBB"`, `"BBAa"` and `"BBBB"` all hash to `2031744`. A sequence of `n` such blocks gives `2^n` colliding strings.

The defence is **random hashing**: pick the hash function at random, when the program starts, from a family of functions. An adversary who does not know which one was picked cannot aim at it. A family `𝓗` is **universal** if, for any two different keys, at most `|𝓗| / m` of its functions send them to the same slot, so a randomly chosen function collides them with probability at most `1/m` (CLRS p. 286). CLRS then proves that with chaining and a universal family, any sequence of `s` operations with `n = O(m)` inserts takes `Θ(s)` expected time (Corollary 11.3, p. 287).

A classic universal family uses a prime `p` larger than every key and picks random `a` in `1..p−1` and `b` in `0..p−1`:

`h_{a,b}(k) = ((a·k + b) mod p) mod m`

(CLRS equation 11.3, p. 288, proved universal as Theorem 11.4 on pp. 289 to 290.) CLRS's example: `p = 17`, `m = 6`, `a = 3`, `b = 4`, `k = 8` gives `((3·8 + 4) mod 17) mod 6 = 11 mod 6 = 5`, which is reproduced exactly by computing it. The multiply-shift family with a random odd `a` is `2/m`-universal and faster, and is the one CLRS recommends in practice (Theorem 11.5, p. 290).

Real libraries use cheaper defences. **Python randomises string and bytes hashes** per process, so an attacker cannot precompute collisions (run it with different `PYTHONHASHSEED` values and `hash("a")` differs each time). **Java** keeps `hashCode()` fixed, but its `HashMap` limits the damage: since Java 8 a bucket that grows to 8 entries is converted to a balanced tree once the table has at least 64 slots, so a long collision chain costs `O(log n)` instead of `O(n)` (constants `TREEIFY_THRESHOLD = 8` and `MIN_TREEIFY_CAPACITY = 64` in the OpenJDK source). Java's `HashMap` also **spreads** the hash before using it, `h ^ (h >>> 16)`, and indexes with `(n − 1) & hash` because its table size is always a power of two. The source comment explains why: with power-of-two masking, hashes that differ only in the high bits would always collide, so the high bits are folded into the low ones. That is the multiple-of-1024 problem from the division method, handled in one XOR.

## Cryptographic hashes are a different tool

A cryptographic hash function such as SHA-256 maps any byte string to a fixed 256-bit value and is built so that nobody can find collisions on purpose. CLRS notes they can be used as hash-table functions, `SHA-256(k) mod m`, and that this is a sensible stand-in for the random oracle ideal, but they are much slower than the functions above (pp. 290 to 291). Skiena's other uses for hashing are listed on pp. 95 to 97: spotting duplicate documents by comparing hash codes, finding plagiarism by hashing overlapping windows, and committing to a bid by publishing its hash before revealing it. For a hash table you almost never want a cryptographic hash.

## Hashing for grouping, not just for tables

Skiena observes that for a hash table collisions are bad, but for pattern matching they are exactly what you want (p. 97). **Canonicalisation** maps every variant of something to one standard form, so that equal things collide on purpose. Sort the letters of each word and `"kale"`, `"lake"` and `"leak"` all become `"aekl"`; put those in a table keyed by the sorted string and the anagram groups appear. The same idea is behind [Group Anagrams](/notes/leetcode-patterns/hashing-and-frequency-maps/) and many "find the duplicate" problems.

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| `h % m` with a negative `h` in Java | Negative index, `ArrayIndexOutOfBoundsException` | `(h & 0x7fffffff) % m` or `Math.floorMod(h, m)` |
| `Math.abs(h) % m` | Still negative for `Integer.MIN_VALUE` | Clear the sign bit instead |
| Overriding `equals` but not `hashCode` | Equal keys land in different buckets, so lookups miss | Override both, from the same fields |
| Mutating a key after inserting it | The entry becomes unreachable | Immutable keys, or remove, change, re-insert |
| Table size a power of two with `k mod m` | Only the low bits of the key matter | Prime `m`, a mixing step, or multiply-shift |
| Summing characters | Every anagram collides | Multiply by a constant at each step (Horner) |
| Storing `hash()` of a Python string | Changes every run | Hash only inside the running process |
| Using a cryptographic hash for a table | Slow for no benefit | Use a fast hash and a universal or randomised family |
| Assuming `O(1)` is guaranteed | It is an average, under uniform hashing (CLRS p. 275) | Good function, bounded load factor, immutable keys |

## Interview use

| Problem | LeetCode | Idea |
|---------|----------|------|
| Two Sum | 1 | One pass with a map from value to index |
| Group Anagrams | 49 | Canonical key: sorted letters or a 26-count tuple |
| Design HashSet / Design HashMap | 705, 706 | Exactly the structure on these three pages: array of buckets, `% m`, a chain per bucket |
| Repeated DNA Sequences | 187 | Hash every 10-letter window |
| Longest Consecutive Sequence | 128 | Put all numbers in a set and only start counting at a run's first number |

The sentence to say: "A hash table gives expected constant-time lookup if the hash function spreads the keys, the table is kept from getting too full, and the keys do not change while they are stored." The patterns that lean on maps and sets are collected in [Hashing and Frequency Maps](/notes/leetcode-patterns/hashing-and-frequency-maps/).

## Key takeaways

- Hashing is two steps: key to integer, integer to index. Java's `hashCode()` does the first, `% m` or a mask the second.
- A collision between two keys is guaranteed once there are more keys than slots, so the table needs a collision strategy. The hash function only decides how rarely collisions happen.
- The division method wants a prime `m` that is not close to a power of two. In Java clear the sign bit before `%`. `Math.abs` is wrong for `Integer.MIN_VALUE`.
- Multiply-shift is fast and is the recommended practical choice for integer keys.
- Equal keys must have equal hashes. Never mutate a key that is inside a table.
- A fixed hash function can be attacked. Random choice from a universal family, Python's randomised string hashes and Java's tree bins are the three defences covered here.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Chapter 11, "Hash Tables": direct addressing, Section 11.1 (pp. 273 to 274); the definition, collisions and independent uniform hashing, Section 11.2 (pp. 275 to 276); good hash functions, static hashing, the division, multiplication and multiply-shift methods, Section 11.3 (pp. 282 to 286); random and universal hashing, Corollary 11.3, Theorems 11.4 and 11.5 (pp. 286 to 290); hashing long inputs and cryptographic hashing (pp. 290 to 291). Exercises 11.3-3 and 11.3-4, p. 292.
- Sedgewick and Wayne, *Algorithms* (4th ed.), Section 3.4, "Hash Tables": hash functions, modular hashing, strings and `hashCode()` consistency with `equals()`, software caching, and the three requirements for a good hash function (pp. 458 to 463); `hash()` with `0x7fffffff` (p. 465).
- Skiena, *The Algorithm Design Manual* (2nd ed.), Section 3.7, "Hashing": strings as base-α numbers (p. 93), duplicate detection, canonicalisation and compaction (pp. 95 to 97).
- La Rocca, *Grokking Data Structures*, Chapter 12: hashing, the division and multiplication methods (pp. 211 to 213) and conflicts and the pigeonhole principle (pp. 213 to 214).
- OpenJDK `java.util.HashMap` source: `hash()`, `TREEIFY_THRESHOLD`, `MIN_TREEIFY_CAPACITY`, `DEFAULT_LOAD_FACTOR` (read from the JDK 25 `src.zip`).
