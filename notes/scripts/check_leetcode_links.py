#!/usr/bin/env python3
"""Check the LeetCode problem tables in notes/src/content/docs against leetcode.com.

Each table row looks like:
  | Level | 733 | [Flood Fill](https://leetcode.com/problems/flood-fill/) | Easy | explanation |

For every row this confirms that the slug exists, the number and title match, and the difficulty
matches. Rows for premium problems are reported so the page can say so.

  python3 notes/scripts/check_leetcode_links.py            check everything
  python3 notes/scripts/check_leetcode_links.py --dry-run  only list what would be checked
"""
import json
import pathlib
import re
import sys
import time
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[1] / "src" / "content" / "docs"
ROW = re.compile(r"^\|\s*(?:[A-Za-z ]+)\s*\|\s*(\d+)\s*\|\s*\[([^\]]+)\]\(https://leetcode\.com/problems/([a-z0-9-]+)/\)\s*\|\s*(Easy|Medium|Hard)\s*\|")
QUERY = "query q($s:String!){question(titleSlug:$s){questionFrontendId title difficulty isPaidOnly}}"


def rows():
    for path in sorted(ROOT.rglob("*.md")):
        for n, line in enumerate(path.read_text().splitlines(), 1):
            m = ROW.match(line)
            if m:
                yield path.relative_to(ROOT), n, m.group(1), m.group(2), m.group(3), m.group(4)


def lookup(slug):
    body = json.dumps({"query": QUERY, "variables": {"s": slug}}).encode()
    req = urllib.request.Request(
        "https://leetcode.com/graphql", body,
        {"Content-Type": "application/json", "Referer": f"https://leetcode.com/problems/{slug}/"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return (json.load(r).get("data") or {}).get("question")


def main():
    dry = "--dry-run" in sys.argv
    found = list(rows())
    print(f"{len(found)} problem rows in {len({r[0] for r in found})} pages")
    if dry:
        for page, n, num, title, slug, diff in found:
            print(f"  {page}:{n}  {num} {title} ({diff}) -> {slug}")
        return 0
    bad = 0
    cache = {}
    for page, n, num, title, slug, diff in found:
        if slug not in cache:
            try:
                cache[slug] = lookup(slug)
            except Exception as e:  # network or HTTP error: report it, keep going
                cache[slug] = e
            time.sleep(0.4)
        q = cache[slug]
        where = f"{page}:{n} {num} {title}"
        if isinstance(q, Exception):
            print(f"ERROR   {where}: {q}")
            bad += 1
        elif not q:
            print(f"MISSING {where}: no problem with slug '{slug}'")
            bad += 1
        else:
            problems = []
            if q["questionFrontendId"] != num:
                problems.append(f"number is {q['questionFrontendId']}")
            if q["title"] != title:
                problems.append(f"title is '{q['title']}'")
            if q["difficulty"] != diff:
                problems.append(f"difficulty is {q['difficulty']}")
            if problems:
                print(f"MISMATCH {where}: " + ", ".join(problems))
                bad += 1
            if q["isPaidOnly"]:
                print(f"premium {where}")
    print("all rows match" if not bad else f"{bad} problem(s) need fixing")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
