# Improve the harness

Run this at Deploy, after the review fixes and before the merge. If a review finding isn't fixed yet, a new check that catches it may fail until it is. That's fine: it stops the merge until the fix lands. Say so to the person.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. The person's corrections show in the branch's commits (`git log main..HEAD`) and in what they say in the session. Ask if neither shows them.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
   - To find earlier occurrences, read the earlier review fixes in git (`git log --grep "review fixes" -p`), not the other change folders.
   - Count the same kind of mistake, not just the same line. For example, a contrast pair that no test checks.
   - Run a new check before handing it over, and confirm that it fails on this change's mistake and passes everywhere else.
   - If the check adds a rule, put that rule in `docs/spec.md` too, so the spec still describes the code.
3. Remove anything out of date.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.
