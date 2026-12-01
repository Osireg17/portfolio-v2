---
title: Fast and Slow Pointers
description: Linked-list cycles, the middle node and fixed gaps between nodes with two pointers at different speeds, with an interactive trace and Java and Python.
sidebar:
  order: 10
---

Two pointers walk the same list at different speeds. The gap between them tells you about cycles, the middle, or the kth node from the end, using O(1) memory.

## Revision

| Recall | Check |
|--------|-------|
| Recognise | Cycle, middle, or fixed gap in a linked traversal |
| Avoid when | You need random access or a shortest path over general graph edges. |
| Template | Check `fast` and `fast.next` before a two-step move. |
| Cost | O(n) / O(1) |
| Pitfall | Compare node identity, not values. |

## Learning

:::note[Correctness invariant]
Fast advances two nodes per iteration and slow advances one. Inside a cycle the gap between them changes by one modulo the cycle length each step, so they must meet.
:::

## When to recognise it

- Detecting a cycle in a linked list (or in a sequence that follows a next-value function).
- Finding the middle node: when fast reaches the end, slow is at the middle.
- Finding the kth node from the end with a fixed gap between two pointers.

### Why the algorithm follows

Advance fast twice and slow once. In a cycle their relative position changes by one each turn, forcing a meeting; without a cycle fast reaches null.

## Worked example

`A → B → C → B` (C points back to B):

| Step | Slow | Fast |
|------|------|------|
| start | A | A |
| 1 | B | C |
| 2 | C | C |

They meet at C, so there is a cycle.

## Interactive visualisation

Watch slow and fast race along the list. If the tail loops back, fast eventually laps slow and they land on the same node; otherwise fast falls off the end. The second mode shows the same race finding the middle node. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/fast-and-slow-pointers/walkthrough.html" title="fast and slow pointers walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

## Java implementation

```java
public static final class Node {
    int value;
    Node next;
    Node(int value) { this.value = value; }
}

public static boolean hasCycle(Node head) {
    Node slow = head, fast = head;
    while (fast != null && fast.next != null) {
        slow = slow.next;
        fast = fast.next.next;
        if (slow == fast) return true;
    }
    return false;
}
```

### Python equivalent

```python
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next

def has_cycle(head):
    slow = fast = head
    while fast is not None and fast.next is not None:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False
```

## Complexity

O(n) time and O(1) extra space for n distinct reachable nodes.

## Edge cases and pitfalls

- Null head, and a node that points to itself.
- Repeated values without a cycle, so compare node identity, never values.

## LeetCode connections

These stages describe a learning progression, not LeetCode’s official difficulty.

### Fundamentals

- Linked List Cycle (141)
- Middle of the Linked List (876)

### Intermediate

- Linked List Cycle II (142)
- Remove Nth Node From End of List (19), fixed-gap variant

### Advanced

- Find the Duplicate Number (287)
