# Nonogram Solver — make.fun entry

Exact line DP + propagation, trial probing with agreement, and bounded
depth-first search. Pure Node, stdlib only, deterministic (work-budgeted,
no wall-clock dependence).

## Method

- `lineForce`: exact forward/backward DP over a line's clue. Counts
  placements (capped at 2) to find cells forced filled / forced empty in
  every placement, or reports the line impossible.
- `propagate`: worklist fixed point over rows and columns, seeded by the
  lines that changed.
- `probe`: for each unknown cell, try it filled and empty (seeded
  propagation on a copy). A value that contradicts proves the other value
  (adopt that trial's grid). If both survive, fix every cell both trials
  agree on — sound, because any solution agrees with one of the trials.
  Repeat until a full pass moves nothing.
- `dfs`: probe at every node, then branch on the first unknown cell of
  the line with the fewest unknown cells. Both values tried.
- Work budget: the search counts exact line-DP calls (deterministic),
  capped globally and per puzzle by size, so two runs are byte-identical
  and the 60 s wall is respected with margin.

## Local results (practice set, kit grade-local)

- i001–i006 solved (6/10) → 600,000 points, ~7 s for all 10 puzzles.
- i007–i010 (60–70 cells/side): single-cell probing finds almost no
  forced cells; these need belief-propagation guidance (future work).
