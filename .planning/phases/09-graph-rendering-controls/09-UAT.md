---
status: partial
phase: 09-graph-rendering-and-controls
source: [ROADMAP.md success criteria, 09-01 commit messages]
started: 2026-04-13T00:00:00Z
updated: 2026-04-13T11:20:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Node Limit Slider Range
expected: Open the control panel. The node limit slider now spans 64 to 512 (was 10–200). Tick marks appear at 64, 128, 256, and 512. Default value is 256.
result: pass

### 2. Spatial Arrow Navigation (no node selected)
expected: Load the graph with no node selected. Press any arrow key. The focused node jumps to the nearest node in that direction spatially (not topologically). This works regardless of whether the detail panel is open or closed.
result: pass

### 3. Spatial Arrow Navigation (node selected)
expected: Select a node. Press arrow keys. Navigation still uses spatial direction (nearest node in that direction on screen), NOT topology (connected neighbors). Confirm by pressing Left/Right — it should move to whatever node is spatially closest in that direction, not necessarily a connected artist.
result: pass

### 4. Larger Artist Labels
expected: Artist name labels on nodes are visibly larger than before (now ~20px screen-space, bold for selected node). Labels remain legible and correctly scaled when zooming in and out.
result: pass
note: reduced from 20px to 10px screen-space during UAT

### 5. Thin Genre Rings
expected: Genre outline rings around nodes are thin and subtle — 2px borders with no glow or shadow. Compare to the previous thick neon rings; the difference should be obvious.
result: pass

### 6. Particles Off by Default
expected: Load the graph fresh (or hard-reload the page). Particle animation does NOT play on load — the canvas shows static nodes and edges only.
result: pass

### 7. Particle Toggle in Control Panel
expected: A particle toggle button is visible in the control panel. Clicking it turns particles on (they animate smoothly). A toast notification appears: "Particles on". Clicking again turns particles off with a fade-out over ~300ms and a "Particles off" toast.
result: pass

## Summary

total: 8
passed: 7
issues: 1
pending: 0
skipped: 0

## Additional Issues

### 8. Node Expansion Failure
reported: "expanding upon a new node, it just rejects totally, says 'Expansion failed. Try again.'"
severity: blocker

## Gaps

- truth: "Clicking an unexpanded node to expand it should load and display its similar artists in the graph"
  status: failed
  reason: "User reported: expanding upon a new node, it just rejects totally, says 'Expansion failed. Try again.'"
  severity: blocker
  test: 8
  artifacts: []
  missing: []
