---
title: Linked List Reversal
description: "Reversing a whole list, a sublist, pairs and k-groups in place by rewiring next pointers, plus reordering a list, with an interactive trace, Java and Python."
sidebar:
  order: 11
---

Reverse the direction of each `next` pointer as you walk the list. No nodes are copied and no extra list is built. Most harder list problems (sublists, k-groups, reorder, palindrome) are this one move applied to a part of the list, with a dummy node to keep the surrounding links safe.

:::note[Correctness invariant]
`prev` is the head of the reversed prefix that has already been processed, and `curr` is the first unprocessed node. Save `curr.next` before you overwrite it. After each step the prefix is reversed and the rest of the list is untouched, so when `curr` is null, `prev` is the head of the reversed list.
:::

## When to recognise it

- Reverse a whole list, or a sublist between two positions.
- Reverse in groups of `k`, or swap nodes in pairs.
- Reorder or rotate a list, or check a palindrome, by reversing half of it.
- Any problem that says "in place" or "`O(1)` extra space" for a linked list.

## When to use something else

- **Extra memory is allowed and clarity matters.** Copy the values into an array, reverse it, and write them back.
- **You only need to read the list backwards.** Use recursion or a stack instead of changing the structure.
- **The list is doubly linked.** Swap `prev` and `next` in each node, or just walk from the tail.
- **You need the middle first.** Combine with [fast and slow pointers](/notes/leetcode-patterns/fast-and-slow-pointers/).
- **Reversing a tree or graph structure.** Different pointer problem, so use [tree recursion](/notes/leetcode-patterns/tree-dfs-and-subtree-recursion/).

## How to derive it

1. **Draw three pointers:** `prev`, `curr`, `next`.
2. **Loop while `curr` is not null.** Save `next = curr.next`, set `curr.next = prev`, then move `prev = curr` and `curr = next`.
3. **Return `prev`.** It is the new head.
4. **For a sublist or a group,** keep a pointer to the node just **before** the segment (`before`), reverse only the segment, then reconnect `before` to the new segment head and the old segment head to the node after the segment.
5. **Use a dummy node** in front of the head so reversing a segment that includes the head needs no special case.

## Worked example

`1 → 2 → 3`:

1. Reverse node 1: `null ← 1`, with `2 → 3` still to go.
2. Reverse node 2: `null ← 1 ← 2`.
3. Reverse node 3: `null ← 1 ← 2 ← 3`, so the new head is 3.

## Interactive visualisation

Watch the three pointers walk down the list. Each step saves the next node, flips one arrow to point backwards, then moves prev and curr forward. It plays on its own: pause, step, switch between Java and Python, try the examples, or edit the input.

<iframe class="viz" src="/notes/viz/linked-list-reversal/walkthrough.html" title="linked list reversal walkthrough" loading="lazy" allowfullscreen style="height:760px"></iframe>

The code below assumes this node class (Python uses `val` and a constructor taking an optional next).

```java
static final class Node {
    int value;
    Node next;
    Node(int value) { this.value = value; }
}
```

```python
class Node:
    def __init__(self, val, nxt=None):
        self.val = val
        self.next = nxt
```

## Reverse a whole list

```java
static Node reverse(Node head) {
    Node prev = null, curr = head;
    while (curr != null) {
        Node next = curr.next;                            // save before overwriting
        curr.next = prev;                                 // flip the arrow
        prev = curr;
        curr = next;
    }
    return prev;
}
```

```python
def reverse(head):
    prev, curr = None, head
    while curr:
        nxt = curr.next                                   # save before overwriting
        curr.next = prev                                  # flip the arrow
        prev = curr
        curr = nxt
    return prev
```

`O(n)` time and `O(1)` space. The recursive version reverses the rest, then makes the next node point back at this one. It uses `O(n)` stack.

```java
static Node reverseRec(Node head) {
    if (head == null || head.next == null) return head;
    Node newHead = reverseRec(head.next);                 // reverse everything after head
    head.next.next = head;                                // the old second node now points back
    head.next = null;                                     // head becomes the tail
    return newHead;
}
```

```python
def reverse_rec(head):
    if not head or not head.next:
        return head
    new_head = reverse_rec(head.next)                     # reverse everything after head
    head.next.next = head                                 # the old second node now points back
    head.next = None                                      # head becomes the tail
    return new_head
```

## Reverse a sublist (positions `left` to `right`, 1-indexed)

Walk to the node before the segment. Then repeatedly take the node after `curr` and move it to the front of the segment, which reverses it with no extra pointer bookkeeping.

```java
static Node reverseBetween(Node head, int left, int right) {
    Node dummy = new Node(0);
    dummy.next = head;
    Node before = dummy;
    for (int i = 1; i < left; i++) before = before.next;  // the node just before the segment
    Node curr = before.next;                              // curr stays as the segment's tail
    for (int i = 0; i < right - left; i++) {
        Node moved = curr.next;
        curr.next = moved.next;                           // unlink moved
        moved.next = before.next;                         // put it at the front of the segment
        before.next = moved;
    }
    return dummy.next;
}
```

```python
def reverse_between(head, left, right):
    dummy = Node(0, head)
    before = dummy
    for _ in range(left - 1):
        before = before.next                              # the node just before the segment
    curr = before.next                                    # curr stays as the segment's tail
    for _ in range(right - left):
        moved = curr.next
        curr.next = moved.next                            # unlink moved
        moved.next = before.next                          # put it at the front of the segment
        before.next = moved
    return dummy.next
```

## Swap nodes in pairs

```java
static Node swapPairs(Node head) {
    Node dummy = new Node(0);
    dummy.next = head;
    Node prev = dummy;
    while (prev.next != null && prev.next.next != null) {
        Node a = prev.next, b = a.next;
        a.next = b.next;                                  // a skips over b
        b.next = a;                                       // b goes first
        prev.next = b;
        prev = a;                                         // a is now the tail of the swapped pair
    }
    return dummy.next;
}
```

```python
def swap_pairs(head):
    dummy = Node(0, head)
    prev = dummy
    while prev.next and prev.next.next:
        a, b = prev.next, prev.next.next
        a.next = b.next                                   # a skips over b
        b.next = a                                        # b goes first
        prev.next = b
        prev = a                                          # a is now the tail of the swapped pair
    return dummy.next
```

## Reverse in groups of `k`

For each group, find its `k`th node first. If there are fewer than `k` nodes left, stop and leave the rest as is. Otherwise reverse the group, pointing the first node at the node after the group, then reconnect.

```java
static Node reverseKGroup(Node head, int k) {
    Node dummy = new Node(0);
    dummy.next = head;
    Node groupPrev = dummy;
    while (true) {
        Node kth = groupPrev;
        for (int i = 0; i < k; i++) {
            kth = kth.next;
            if (kth == null) return dummy.next;           // fewer than k nodes left: leave as is
        }
        Node groupNext = kth.next;
        Node prev = groupNext, curr = groupPrev.next;     // the reversed group ends by pointing at groupNext
        while (curr != groupNext) {
            Node next = curr.next;
            curr.next = prev;
            prev = curr;
            curr = next;
        }
        Node first = groupPrev.next;                      // the old first node is now the group's tail
        groupPrev.next = kth;
        groupPrev = first;
    }
}
```

```python
def reverse_k_group(head, k):
    dummy = Node(0, head)
    group_prev = dummy
    while True:
        kth = group_prev
        for _ in range(k):
            kth = kth.next
            if not kth:
                return dummy.next                         # fewer than k nodes left: leave as is
        group_next = kth.next
        prev, curr = group_next, group_prev.next          # the reversed group ends by pointing at group_next
        while curr is not group_next:
            nxt = curr.next
            curr.next = prev
            prev = curr
            curr = nxt
        first = group_prev.next                           # the old first node is now the group's tail
        group_prev.next = kth
        group_prev = first
```

`O(n)` time and `O(1)` space.

## Reorder list: L0 → Ln → L1 → Ln-1 → ...

Three steps: find the middle, reverse the second half, then interleave the two halves.

```java
static void reorderList(Node head) {
    if (head == null || head.next == null) return;
    Node slow = head, fast = head;
    while (fast.next != null && fast.next.next != null) { slow = slow.next; fast = fast.next.next; }
    Node second = reverse(slow.next);                     // the second half, reversed
    slow.next = null;                                     // cut the list in two
    Node first = head;
    while (second != null) {
        Node a = first.next, b = second.next;
        first.next = second;                              // take one from each half in turn
        second.next = a;
        first = a;
        second = b;
    }
}
```

```python
def reorder_list(head):
    if not head or not head.next:
        return
    slow = fast = head
    while fast.next and fast.next.next:
        slow = slow.next
        fast = fast.next.next
    second = reverse(slow.next)                           # the second half, reversed
    slow.next = None                                      # cut the list in two
    first = head
    while second:
        a, b = first.next, second.next
        first.next = second                               # take one from each half in turn
        second.next = a
        first, second = a, b
```

Here the loop stops when `fast.next.next` is null, so for an even length the first half is the larger one, which is what the interleave expects.

## Complexity

All the in-place reversals are `O(n)` time and `O(1)` extra space. The recursive reversal uses `O(n)` stack, which can overflow on a list of 10⁵ nodes. Sublist and group versions touch each node a constant number of times.

## Edge cases and pitfalls

- **Null and single-node lists.** The loops handle them, but check recursive base cases.
- **Save `curr.next` first,** or the rest of the list is lost.
- **Connect the ends.** After reversing a segment, the node before it must point to the new head, and the old head must point to the node after.
- **Use a dummy node** when the head may change (sublist from position 1, swap pairs, k-groups).
- **`left == right`** reverses nothing, and `right` beyond the length needs a guard if the statement allows it.
- **Group shorter than `k`** stays unchanged. Check the length **before** reversing.
- **Do not create a cycle.** The old head must end up pointing at the following part, never back into the reversed part.
- **A wrapper class that tracks the tail** must update it after reversal.
- **Mutating the caller's list.** Restore it if the problem needs the original afterwards.

## Practice progression

| Level | # | Problem | Difficulty | What it practises |
|-------|---|---------|------------|-------------------|
| Fundamentals | 206 | [Reverse Linked List](https://leetcode.com/problems/reverse-linked-list/) | Easy | The three-pointer loop, then the recursive form. |
| Fundamentals | 21 | [Merge Two Sorted Lists](https://leetcode.com/problems/merge-two-sorted-lists/) | Easy | A dummy node and tail pointer. |
| Fundamentals | 83 | [Remove Duplicates from Sorted List](https://leetcode.com/problems/remove-duplicates-from-sorted-list/) | Easy | Pointer rewiring without reversal. |
| Intermediate | 92 | [Reverse Linked List II](https://leetcode.com/problems/reverse-linked-list-ii/) | Medium | A sublist with a node before it. |
| Intermediate | 24 | [Swap Nodes in Pairs](https://leetcode.com/problems/swap-nodes-in-pairs/) | Medium | Local reversals with a dummy node. |
| Intermediate | 143 | [Reorder List](https://leetcode.com/problems/reorder-list/) | Medium | Middle, reverse, interleave. |
| Intermediate | 234 | [Palindrome Linked List](https://leetcode.com/problems/palindrome-linked-list/) | Easy | Reverse the second half and compare. |
| Intermediate | 61 | [Rotate List](https://leetcode.com/problems/rotate-list/) | Medium | Find the new head and cut. |
| Intermediate | 2 | [Add Two Numbers](https://leetcode.com/problems/add-two-numbers/) | Medium | Digit lists with a carry. |
| Advanced | 25 | [Reverse Nodes in k-Group](https://leetcode.com/problems/reverse-nodes-in-k-group/) | Hard | Check the group length, reverse, reconnect. |
| Advanced | 445 | [Add Two Numbers II](https://leetcode.com/problems/add-two-numbers-ii/) | Medium | Reverse both lists, or use stacks. |
| Advanced | 148 | [Sort List](https://leetcode.com/problems/sort-list/) | Medium | Merge sort that splits at the middle. |
| Advanced | 138 | [Copy List with Random Pointer](https://leetcode.com/problems/copy-list-with-random-pointer/) | Medium | Rewiring with an extra pointer per node. |

## Key takeaways

- Save `curr.next`, flip `curr.next` to `prev`, then advance both. `prev` ends as the new head.
- For a segment, find the node before it, reverse only the segment, and reconnect both ends.
- A dummy node removes the special case for changing the head.
- Reorder and palindrome problems are three steps: find the middle, reverse a half, then merge or compare.
