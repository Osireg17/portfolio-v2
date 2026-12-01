---
title: Stacks
description: "Last in, first out: push and pop at one end in O(1). Array and linked implementations, overflow and underflow, and the two classic uses, matching brackets and evaluating postfix, with steppable Java and Python."
sidebar:
  order: 1
---

A stack is a container with one rule: the element removed is always the one most recently added. That is **LIFO**, last in first out. You can add only on top and remove only from the top, so there is no way to reach anything underneath without taking off what is above it. The restriction is the point. It is what makes every operation constant time, and it matches a surprising number of problems.

:::note[A stack is an interface, not a layout]
"Stack" names a set of operations and their order of removal. It can be built on an array, a dynamic array or a linked list. Grokking Data Structures makes this distinction explicit: the stack is first defined as an abstract data type with just two operations, `push` and `pop` (sometimes `top`), and only then implemented as a data structure (Ch. 8, pp. 120 to 122). CLRS does the same: a stack is a dynamic set whose delete operation is prespecified, and several efficient implementations exist (p. 254).
:::

## At a glance

| Operation | Time | Notes |
|-----------|------|-------|
| `push(x)` | `O(1)` (amortised on a resizing array) | Add on top |
| `pop()` | `O(1)` (amortised on a resizing array) | Remove and return the top |
| `peek()` | `O(1)` | Read the top without removing it |
| `isEmpty()`, `size()` | `O(1)` | A counter |
| Search for a value | `O(n)` | Not what a stack is for |
| Space | `Θ(n)` | Array: one slot per item. Linked: one node per item |

CLRS puts the cost plainly: `STACK-EMPTY`, `PUSH` and `POP` each take `O(1)` time (p. 255).

## Array implementation

Keep the items in `s[0 .. top-1]` with `s[0]` at the bottom, and a counter `top` that is both the size and the index of the next free slot. CLRS describes exactly this (Figure 10.2, pp. 254 to 255). Push writes at `top` and increments it. Pop decrements it and reads.

Two failure modes have names. Popping an empty stack is **underflow**. Pushing onto a full fixed-size stack is **overflow**. Both are normally errors (CLRS p. 255). A resizing array removes overflow by growing, as the [dynamic array](/notes/dsa/data-structures/arrays-and-strings/dynamic-arrays/) does.

Step through the first walkthrough. The preset "CLRS Figure 10.2" reproduces the book's example: after `pop`, the value `3` is still sitting in the array, but it is no longer part of the stack, because only `s[0 .. top-1]` is.

<iframe class="viz" src="/notes/viz/stacks/walkthrough.html" title="Array stack push and pop" loading="lazy" allowfullscreen style="height:640px"></iframe>

Try "Overflow" and "Underflow" to see the two error cases. The shown Java leaves the popped value in the array, as CLRS's figure does. For an array of objects you should also clear the slot, otherwise the stack keeps a reference to an object it no longer holds (Sedgewick and Wayne call this loitering, p. 137).

## Linked implementation

Use a singly linked list and treat the head as the top. `push` creates a node pointing at the old head, and `pop` moves the head forward. Both are two or three writes and worst-case `O(1)`, with no resizing. This is the "insert and remove at the front" case from the [singly linked list](/notes/dsa/data-structures/linked-lists/singly-linked-list/), and it is why the list's weak spots (indexing, removal at the end) never matter here. Sedgewick and Wayne develop their stack both ways and give the linked version as Algorithm 1.2 (p. 149).

### Which one is faster?

On paper the linked stack wins: its operations are worst-case `O(1)`, while an array push can trigger an `O(n)` resize. In practice the array usually wins. Grokking Data Structures measured a Python stack on a list against one on a linked list and found `push` more than four times faster and `pop` more than three times faster on the list. The reasons are that the array's cost is amortised `O(1)` anyway, that list operations are implemented in C, and that the linked version allocates and frees a node on every call (Ch. 8, pp. 128 to 130). The same pattern holds in Java: `ArrayDeque` beats `LinkedList` for stack work because arrays are compact and cache friendly. The lesson the book draws is to choose by big-O first, and profile when two options are close (p. 130).

Use a linked stack when you need a hard worst case per operation or when pushes and pops are interleaved with other list operations. Otherwise use an array.

## A complete Java implementation

Both classes were compiled with `javac --release 17` and compared with `java.util.ArrayDeque` on 3,000 random operation sequences, including empty-stack errors.

```java
import java.util.Arrays;
import java.util.EmptyStackException;

/** A LIFO stack on a resizing array: push and pop are amortised O(1). */
public class ArrayStack<E> {
    private Object[] items = new Object[4];
    private int top;                          // number of items; also the index of the next free slot

    public boolean isEmpty() { return top == 0; }
    public int size()        { return top; }

    public void push(E x) {
        if (top == items.length) items = Arrays.copyOf(items, 2 * items.length);   // full: double
        items[top++] = x;
    }

    @SuppressWarnings("unchecked")
    public E peek() {
        if (top == 0) throw new EmptyStackException();
        return (E) items[top - 1];
    }

    @SuppressWarnings("unchecked")
    public E pop() {
        if (top == 0) throw new EmptyStackException();
        E x = (E) items[--top];
        items[top] = null;                    // do not loiter
        if (top > 0 && top == items.length / 4) items = Arrays.copyOf(items, items.length / 2);   // a quarter full: halve
        return x;
    }
}
```

```java
import java.util.EmptyStackException;

/** A LIFO stack on a singly linked list: every operation is worst-case O(1). */
public class LinkedStack<E> {
    private static final class Node<E> {
        final E item;
        final Node<E> next;
        Node(E item, Node<E> next) { this.item = item; this.next = next; }
    }

    private Node<E> head;                     // the top of the stack
    private int size;

    public boolean isEmpty() { return head == null; }
    public int size()        { return size; }

    public void push(E x) { head = new Node<>(x, head); size++; }

    public E peek() {
        if (head == null) throw new EmptyStackException();
        return head.item;
    }

    public E pop() {
        if (head == null) throw new EmptyStackException();
        E x = head.item;
        head = head.next;
        size--;
        return x;
    }
}
```

**In real Java code, use `ArrayDeque`.** `java.util.Stack` is a legacy class built on `Vector`, which synchronizes every call and exposes index operations that break the LIFO rule. The `Deque` documentation recommends `Deque` implementations for stack use:

```java
Deque<Integer> stack = new ArrayDeque<>();
stack.push(1);          // addFirst
stack.peek();           // peekFirst: null if empty
stack.pop();            // removeFirst: throws NoSuchElementException if empty
```

In Python a `list` is already a stack: `append` pushes and `pop()` removes the last item, both amortised `O(1)`. Do not use `list.pop(0)` or `insert(0, x)`, which are `O(n)`. If you need a queue as well, use `collections.deque`.

## Where stacks are used

Anything that must be undone in the reverse order it was done is a stack problem. Grokking Data Structures works through the call stack and postfix evaluation (pp. 131 to 134), and its recap lists expression evaluation, undo and redo, tracking brackets in editors, and depth-first search (p. 135). The second walkthrough runs two of these.

**The call stack.** Each function call pushes a frame holding its arguments, local variables and return address, and each return pops it. That is the stack the [Recursion](/notes/dsa/foundations/recursion/) page draws, and the reason very deep recursion overflows: the stack has a limited size (GDS p. 131). It is also why any recursion can be rewritten as a loop with an explicit stack.

**Matching brackets.** Push each opener. On a closer, pop and check that the types match. At the end the stack must be empty. The most recent unclosed opener is the one that has to be closed first, which is LIFO exactly.

**Postfix evaluation.** In postfix notation the operator follows its operands, so `3 + 2 * 4` is `3 2 4 * +` and the brackets and precedence rules disappear. Push numbers. On an operator, pop two values, apply it and push the result (GDS pp. 132 to 133). Sedgewick and Wayne use two stacks, one for operands and one for operators, for Dijkstra's evaluation of fully parenthesised infix expressions (pp. 128 to 129).

<iframe class="viz" src="/notes/viz/stack-applications/walkthrough.html" title="Stack applications: balanced brackets and postfix evaluation" loading="lazy" allowfullscreen style="height:960px"></iframe>

Try `([)]` and `(()` in the first tab. They fail in different ways: the first closes the wrong opener, and the second leaves an opener unclosed, so the final emptiness check is what catches it. In the second tab, note that the **right** operand comes off the stack first, so for `-` and `/` the order of the two pops decides the answer.

Other common uses are undo and redo history (two stacks), the back button of a browser, depth-first search (an explicit stack in place of recursion), and the [monotonic stack](/notes/leetcode-patterns/monotonic-stack/) pattern for "next greater element" problems.

## Edge cases and pitfalls

| Mistake | What goes wrong | How to avoid it |
|---------|-----------------|-----------------|
| Popping an empty stack | Underflow: an exception or garbage | Check `isEmpty()` first, or decide to treat it as the answer (a closer with nothing to match is `false`) |
| Pushing onto a full fixed array | Overflow | Use a resizing array, or check the capacity |
| Forgetting the final emptiness check in bracket matching | `"(("` is reported balanced | `return stack.isEmpty()` |
| Popping operands in the wrong order | `a − b` computed as `b − a` | The first pop is the right operand |
| Using `java.util.Stack` | Synchronized, `Vector` baggage, index access that breaks LIFO | `ArrayDeque` |
| Using `list.pop(0)` as a stack top in Python | `O(n)` per call | Pop and append at the end |
| `LinkedList` as a stack in Java | Works but allocates a node per push | `ArrayDeque` |
| Not clearing a popped slot in an object array | A stale reference keeps an object alive | `items[top] = null` |
| Confusing `peek` and `pop` | Items vanish, or an infinite loop | `peek` reads, `pop` removes |
| Deep recursion on a long input | `StackOverflowError` | Use an explicit stack in a loop |

## Comparison

| | Array stack | Linked stack | Python `list` | `ArrayDeque` |
|---|---|---|---|---|
| `push` | amortised `O(1)` | `O(1)` | amortised `O(1)` | amortised `O(1)` |
| `pop` | amortised `O(1)` | `O(1)` | amortised `O(1)` | `O(1)` |
| Worst single operation | `O(n)` (resize) | `O(1)` | `O(n)` | `O(n)` |
| Memory per item | slot plus spare | node plus link | slot plus spare | slot plus spare |
| Speed in practice | fast | slower | fast | fast |

## Interview use

| Problem | LeetCode | Idea |
|---------|----------|------|
| Valid Parentheses | 20 | Push openers, pop on closers, check emptiness |
| Evaluate Reverse Polish Notation | 150 | Postfix evaluation. Pop `b` first, then `a` |
| Min Stack | 155 | Keep a second stack of running minimums |
| Daily Temperatures | 739 | [Monotonic stack](/notes/leetcode-patterns/monotonic-stack/) of indices |
| Decode String | 394 | Stack of counts and partial strings |
| Simplify Path | 71 | Stack of directory names, popping on `..` |
| Implement Queue using Stacks | 232 | Two stacks, reverse when the output stack is empty |
| Basic Calculator | 224 | Stack of running results and signs |

The stack to name: "this looks like matching or undoing, where the most recent unfinished thing has to be dealt with first, so a stack."

## Key takeaways

- A stack gives LIFO access: push, pop and peek at one end, all `O(1)`.
- On an array, `top` is both the size and the next free slot. Popping leaves the old value in the array, but it is no longer in the stack.
- Underflow (pop on empty) and overflow (push on full) are the two error cases. A resizing array removes overflow.
- Linked stacks have worst-case `O(1)` but allocate per push. Array stacks are usually faster in practice, which is why `ArrayDeque` is the Java default.
- Brackets, postfix, undo and recursion are all "deal with the most recent thing first".
- In Java use `ArrayDeque`, not `Stack`. In Python use a list.

## References

- Cormen, Leiserson, Rivest and Stein, *Introduction to Algorithms* (4th ed.), Section 10.1.3, "Stacks and queues": the stack with `S.top`, underflow and overflow, `STACK-EMPTY`, `PUSH` and `POP` (pp. 254 to 255). Exercise 10.1-3, two stacks in one array, p. 258.
- La Rocca, *Grokking Data Structures*, Chapter 8, "Stacks: Piling up data before processing it", pp. 119 to 135: the ADT (pp. 120 to 122), linked implementation (p. 125), theory versus the real world and the benchmark (pp. 128 to 130), applications: the call stack and postfix (pp. 131 to 134), recap (p. 135).
- Sedgewick and Wayne, *Algorithms* (4th ed.), Section 1.3: resizing-array stack (Algorithm 1.1, pp. 136 to 141), loitering (p. 137), linked-list stack (Algorithm 1.2, p. 149), Dijkstra's two-stack expression evaluation (pp. 128 to 129).
