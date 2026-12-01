---
title: Arrays
description: "A contiguous block of equal-size slots, so index to address is one multiplication. O(1) access, O(n) insert and delete because of shifting, and row-major order and cache locality, with steppable Java and Python."
sidebar:
  order: 1
---

An array stores its elements side by side in one block of memory, every element the same size. Because of that, finding element `i` is arithmetic instead of a search. Almost every other data structure is built from arrays, links, or both, so this is the base everything else sits on.

:::note[The idea in one paragraph]
If the array starts at address `a` and each element takes `b` bytes, element `i` is at `a + b·i`. That is one multiplication and one addition whatever `i` is, which is why access takes constant time. The same layout is also what makes insertion in the middle expensive: there is no gap to put anything in, so the elements after it have to move.
:::

CLRS states the rule in general form. If the first element has index `s`, the array starts at address `a` and each element occupies `b` bytes, then element `i` occupies bytes `a + b(i − s)` through `a + b(i − s + 1) − 1`. In the RAM model, access to any element therefore takes constant time (p. 252).

## At a glance

| Operation | Time | Why |
|-----------|------|-----|
| Read or write `a[i]` | `O(1)` | Address arithmetic |
| Search an unsorted array | `O(n)` | Nothing to exploit but order of storage |
| Binary search a *sorted* array | `O(log n)` | Random access lets you jump to the middle |
| Append when there is spare room | `O(1)` | Write at index `n`, then `n++` |
| Insert at index `i` | `O(n − i)` | `n − i` elements shift right |
| Remove at index `i` | `O(n − 1 − i)` | `n − 1 − i` elements shift left |
| Grow the array | `O(n)` | A fixed-size array cannot grow. You allocate a bigger one and copy |
| Space | `Θ(n)`, and no per-element overhead beyond the data | See [Dynamic Arrays](/notes/dsa/data-structures/arrays-and-strings/dynamic-arrays/) for the growable kind |

## What makes it an array

Grokking Data Structures separates the idea from the implementation. As an abstract data type, an array is a collection accessed by index, where you can reach the 10th element directly without reading the first nine. As a language feature, arrays are usually a single uninterrupted block of memory, hold elements of one type, and have a size fixed at creation (Ch. 2, pp. 18 to 19). Dynamic arrays, such as Python's `list`, relax the last rule and are the subject of the next page.

Skiena lists the three advantages of arrays: constant-time access by index, space efficiency (no links, no record boundaries, the array is pure data), and memory locality, meaning that neighbouring elements are physically neighbours, which suits the processor cache (p. 70). The one big disadvantage is the fixed size: the `(n + 1)`-th item has nowhere to go.

**Indexing.** Most languages count from `0`, so an array of `n` elements has valid indices `0` to `n − 1`. Julia, MATLAB, R and Fortran count from 1 (GDS p. 20). The cost of starting at 0 is that the last valid index is `n − 1`, and trying to use `n` is an error. In Java it throws `ArrayIndexOutOfBoundsException`.

**Initial values.** A new Java `int[]` is filled with `0`, a `boolean[]` with `false` and an object array with `null`. There is no such thing as an uninitialised slot (GDS p. 20).

**Objects in arrays.** If elements are different sizes the address formula would fail, so arrays of objects store a fixed-size pointer to each object instead, and you follow the pointer to reach the object (CLRS p. 252). A Java `int[]` holds the numbers themselves, side by side. An `Integer[]` or `String[]` holds references to objects scattered around the heap. That is why a primitive array is much more compact and cache friendly than an array of boxed values. Python's `list` always holds references, and Grokking Data Structures notes it is closer to a dynamic array than to a static one (p. 21).

## Insertion and removal

Because the slots are fixed, putting an element in the middle means making room. Step through the first two tabs below. To insert at index `i`, move `a[n−1]` to `a[n]`, then `a[n−2]` to `a[n−1]`, and so on down to `a[i]`, then write the new value. Going from the **last** element backward matters: going forward would copy `a[i]` over `a[i+1]`, then copy that same value over `a[i+2]`, and wipe out the data you meant to move. Removal runs the other way, from the **first** element to be moved forward.

<iframe class="viz" src="/notes/viz/static-arrays/walkthrough.html" title="Array insertion, removal and matrix traversal" loading="lazy" allowfullscreen style="height:760px"></iframe>

Try `insert(0, 6)` and `insert(5, 6)` on the default array and compare the "items moved" counter. The front is the worst case, the end is the best, and the full array shows why a fixed-size array eventually has to be replaced by a bigger one.

### Derivation

Inserting at index `i` into `n` items moves `n − i` of them, one constant-time copy each, so it costs `Θ(n − i + 1)`. With `i` equally likely across the `n + 1` positions the expected number of moves is

$$\frac{1}{n+1}\sum_{i=0}^{n}(n-i) = \frac{n}{2}$$

so insertion at a random position is `Θ(n)` on average as well as in the worst case. Removal is the same with `n − 1 − i`. CLRS makes the same comparison with a doubly linked list: inserting or deleting at the front is `Θ(n)` for an array, because everything moves, against `O(1)` for the list, while finding the `k`-th element is `O(1)` in an array and `Θ(k)` in a list (p. 261).

### Shifting quickly in Java

You rarely write the shifting loop by hand. `System.arraycopy` copies a range inside the same array correctly even when the ranges overlap, and it is implemented natively, so it is much faster than a Java loop for the same `O(n)` work:

```java
System.arraycopy(a, i, a, i + 1, n - i);   // insert: shift a[i..n-1] right by one
a[i] = x;

System.arraycopy(a, i + 1, a, i, n - 1 - i);   // remove: shift a[i+1..n-1] left by one
a[n - 1] = 0;
```

Other everyday tools are `Arrays.copyOf(a, newLength)` (the "grow" step, which copies into a new array), `Arrays.fill`, `Arrays.equals` and `Arrays.sort`. Compare contents with `Arrays.equals`, not `==`, which only asks whether two variables refer to the same array.

## Two dimensions: row-major and column-major

A matrix has two indices, but memory has one. A two-dimensional array must therefore be flattened. CLRS describes the two standard layouts for an `m × n` matrix (pp. 253 to 254):

- **Row-major order** stores the matrix row by row. With 0-based indexing, element `(i, j)` is at index `n·i + j`.
- **Column-major order** stores it column by column. Element `(i, j)` is at `m·j + i`.

For the matrix with rows `1 2 3` and `4 5 6`, row-major order is `1 2 3 4 5 6` and column-major is `1 4 2 5 3 6`. Java, C and Python's nested lists use row-major order in spirit. Fortran and MATLAB use column-major order.

Java's `int[][]` is not one flat block. It is an array of references to separate row arrays, which CLRS calls the multiple-array representation. A single flat array is typically more efficient on modern machines, but the array-of-arrays form is more flexible and allows **ragged** arrays, where rows have different lengths (p. 254). The flat form is `m[i * cols + j]`, as in the walkthrough.

### Why the loop order matters

The last two tabs sum the same matrix with the loops swapped. Both do exactly `rows × cols` additions, so in operation counts they are identical. But in row-major storage the first reads neighbouring slots one after another, and the second jumps a whole row ahead on every step. Skiena's third advantage of arrays, memory locality, is what separates them on real hardware: physically adjacent accesses use the cache well (p. 70). For a small matrix you will not notice. For a large one the column-first order can be several times slower. The rule to remember is to make the **innermost loop run along the storage order**.

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| Off-by-one on the last index | `ArrayIndexOutOfBoundsException` at `a[n]` | The last valid index is `length − 1`. Prefer `for (x : a)` or `i < a.length` |
| Shifting in the wrong direction on insert | One value is copied over the whole tail, and data is lost | Insert shifts from the last element backward. Remove shifts from the first forward |
| Forgetting to clear the freed slot after a remove | In an object array the stale reference keeps an object alive | Set the vacated slot to `null` (Sedgewick and Wayne call this loitering, p. 137) |
| `int[] b = a` | Both names refer to the same array, so changing one changes the other | Use `a.clone()` or `Arrays.copyOf` for a copy |
| `a == b` or `a.equals(b)` | Compares references, not contents | `Arrays.equals(a, b)`, or `Arrays.deepEquals` for nested arrays |
| Shallow copy of an array of objects | The copy shares the same objects | Copy the objects too if you need independence |
| Storing a subclass object in a wider array | `ArrayStoreException` at runtime. Java arrays are covariant | Use `List<T>` for type-safe collections |
| Inserting into a full array | Nowhere to put the item | Check `n == a.length` first, and grow (next page) |
| Column-first traversal of a large matrix | Correct but much slower | Make the innermost loop follow the storage order |
| `new int[3][]` then using a row | `NullPointerException`, because the rows were never created | Create each row, or write `new int[3][4]` |

## Comparison

| | Array | [Linked list](/notes/dsa/data-structures/linked-lists/singly-linked-list/) | [Dynamic array](/notes/dsa/data-structures/arrays-and-strings/dynamic-arrays/) |
|---|---|---|---|
| Access by index | `O(1)` | `O(n)` | `O(1)` |
| Insert or remove at the front | `O(n)` | `O(1)` | `O(n)` |
| Append | needs room | `O(1)` with a tail | amortised `O(1)` |
| Grow | impossible, copy | one node at a time | amortised, by doubling |
| Memory per element | the element only | element plus a link, plus object overhead | the element, plus spare capacity |
| Cache behaviour | excellent | poor | excellent |

A **sorted** array keeps `O(log n)` search by binary search at the price of `O(n)` insertion, since every insertion must shift larger items and keep the order. Grokking Data Structures spends a chapter on exactly that trade (Ch. 3, pp. 33 to 41). Choose a plain array when the size is known and fixed and you read far more than you insert in the middle.

## Interview use

Array problems are mostly about **doing the shifting without paying for it**. Done in place with a read pointer and a write pointer, an array is rewritten in one `O(n)` pass instead of shifting `O(n)` times:

| Problem | LeetCode | Idea |
|---------|----------|------|
| Remove Duplicates from Sorted Array | 26 | Write pointer behind a read pointer. See [Two Pointers](/notes/leetcode-patterns/two-pointers/) |
| Remove Element | 27 | Same shape, keep what is not the target |
| Move Zeroes | 283 | Stable partition with a write pointer |
| Merge Sorted Array | 88 | Fill from the back so nothing is overwritten (the insert rule above) |
| Rotate Array | 189 | Three reversals, `O(1)` extra space |
| Rotate Image | 48 | Transpose, then reverse each row |
| Spiral Matrix | 54 | Four shrinking boundaries |
| Product of Array Except Self | 238 | Prefix and suffix products. See [Prefix Sums](/notes/leetcode-patterns/prefix-sums-and-difference-arrays/) |

The sentence to have ready: "access is `O(1)`, but insertion and deletion are `O(n)` because of the shift, so I will do it in place with two pointers."

## Key takeaways

- An array is a contiguous block of equal-size slots, so element `i` is at `a + b·i` and access is `O(1)`.
- Insertion and removal shift elements: `O(n)`, worst at the front. Insert from the last element backward, remove from the first forward.
- The size is fixed at creation. Growing means allocating and copying, which is what a dynamic array automates.
- Matrices are flattened in row-major or column-major order. Run the innermost loop along the storage order.
- Primitive arrays hold values side by side. Object arrays hold references, which costs memory and locality.
- Compare contents with `Arrays.equals`, copy with `Arrays.copyOf`, and clear freed object slots.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 10.1, "Simple array-based data structures": arrays and the address formula (p. 252), matrices in row-major and column-major order and ragged arrays (pp. 253 to 254). The comparison of insertion and deletion in an array and a doubly linked list is on p. 261.
- Skiena, *The Algorithm Design Manual* (3rd ed.), Section 3.1.1, "Arrays": the advantages of contiguous allocation and memory locality (p. 70).
- La Rocca, *Grokking Data Structures*, Chapter 2, "Static arrays: Building your first data structure", pp. 15 to 31 (definitions and the two views of an array, pp. 18 to 19; zero-based indexing and initial values, p. 20; Python lists versus arrays, p. 21) and Chapter 3, "Sorted arrays", pp. 33 to 41.
- Sedgewick and Wayne, *Algorithms* (4th ed.), Section 1.3, p. 137 (loitering: why a removed slot should be set to `null`).
