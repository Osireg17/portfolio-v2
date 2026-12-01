---
title: Linked List Reversal
description: Reversing a whole list or a sublist in place by rewiring next pointers, with an interactive trace and Java and Python.
sidebar:
  order: 11
---

Reverse the direction of each `next` pointer as you walk the list. No nodes are copied and no extra list is built.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | In-place reversal of all or part of a linked list |
| Avoid when | The input is an array, or the task requires preserving every original next pointer without a copy. |
| Template | Save next; point current to previous; advance. |
| Cost | O(n) / O(1) |
| Pitfall | Save next before overwriting it. |

## Learning

:::note[Correctness invariant]
`prev` is the reversed prefix that has already been processed, and `curr` is the first unprocessed node. Save `curr.next` before you overwrite it.
:::

## When to recognise it

- Reverse a whole list, or a sublist between two positions.
- Reorder or rotate a list, or check a palindrome, by reversing half of it.
- Any problem that says "in place" for a linked list.

### Why the algorithm follows

Split the list conceptually into a reversed prefix and untouched suffix. Save the next node, redirect the current edge, then advance both boundaries.

## Worked example

`1 → 2 → 3`:

1. Reverse node 1: `null ← 1`, with `2 → 3` still to go.
2. Reverse node 2: `null ← 1 ← 2`.
3. Reverse node 3: `null ← 1 ← 2 ← 3`, so the new head is 3.

## Interactive visualisation

Watch the three pointers walk down the list. Each step saves the next node, flips one arrow to point backwards, then moves prev and curr forward. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/linked-list-reversal/walkthrough.html" title="linked list reversal walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

## Java implementation

```java
public static final class Node {
    int value;
    Node next;
    Node(int value) { this.value = value; }
}

public static Node reverse(Node head) {
    Node prev = null, curr = head;
    while (curr != null) {
        Node next = curr.next;   // save before overwriting
        curr.next = prev;
        prev = curr;
        curr = next;
    }
    return prev;
}
```

### Python equivalent

```python
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def reverse(head):
    prev, curr = None, head
    while curr is not None:
        next_node = curr.next
        curr.next = prev
        prev, curr = curr, next_node
    return prev
```

## Complexity

O(n) time and O(1) auxiliary space on an acyclic list.

## Edge cases and pitfalls

- Null and single-node lists.
- Preserve the original `next` before rewiring.
- Update the tail if a wrapper class tracks it.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Reverse Linked List (206)

### Intermediate

- Reverse Linked List II (92)
- Reorder List (143)

### Advanced

- Reverse Nodes in k-Group (25)
