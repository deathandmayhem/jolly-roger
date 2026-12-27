---
files:
  - imports/lib/models/EngagementRollups.ts
  - imports/lib/publications/engagementForHunt.ts
  - imports/server/engagementRollup.ts
  - imports/server/interpretEngagement.ts
  - imports/server/publications/engagementForHunt.ts
updated: 2026-12-27T16:47:21-08:00
---

# Engagement

We want to know which puzzles people are spending time on, but no single signal
tells us that. Output signals (chat messages, guesses, document edits, and being
in a call) are good evidence that someone is working on a puzzle, but plenty of
puzzling doesn't produce any output. Attention signals (which puzzles someone
has open and which window is focused) cover everyone who has Jolly Roger open,
but a puzzle being open doesn't mean that anyone is working on it.

So we collect the two separately, and combine them on the server to work out
what each user is doing on each puzzle. Nothing in the UI displays the results
yet.

## Inputs

`AttentionStates` has a record for each open session (roughly, each tab that a
user has open), with the puzzle it's on and the state of its attention signals.
See [Attention Tracking](attention-tracking.md) for how those are collected.

`EngagementRollups` has a record for each user and puzzle, with the last time
that the user produced each type of output signal there.

## Interpretation

`interpretEngagement` takes one user's open sessions and recent engagement, and
gives each puzzle they have open up to two flags:

- Working: they're actively contributing to solving the puzzle. A user can be
  working on several puzzles at once.
- Focus: the puzzle has their attention right now, whether or not they're
  contributing to it. A user has at most one.

If a puzzle has neither flag, they just have it open.

We consider a user to be working on a puzzle if they recently sent a chat
message, submitted a guess, edited a document, or were in the call there. This
misses anyone who's solving without producing any output (e.g. on paper), but
the puzzle can still have their focus.

Focus is more of a guess, since we can only tell which window has focus, not
what the user is looking at. To pick it, we look at each tab's last change: when
it arrived at its current page, or when its window or sheet last gained or lost
focus, whichever is latest.

1. If any tabs have window focus, we use the one that changed most recently.
   (There can be more than one if the user has several devices.)
2. Otherwise, the user has probably switched to another app or the hunt site, so
   we use the tab they left most recently.

If the tab we pick isn't on a puzzle (e.g. it's on the puzzle list), then the
user has no focus.

Both flags expire, even if nothing new is written. How long they last is set by
constants in `interpretEngagement.ts`, which are guesses until we can replay the
data from a real hunt against them.

## Publication

The `engagementForHunt` publication sends one row for each puzzle that each user
has open. Each server keeps a tracker in memory for every hunt with subscribers.
It observes the hunt's `AttentionStates` and `EngagementRollups`, recomputes
every row once a second (which covers both new data and expiry), and sends only
the rows that changed.

We interpret on the server rather than publishing the underlying records, for a
few reasons:

- Every time someone switches windows, their records change, but usually their
  status doesn't. Publishing the records would send all of those changes to
  every subscriber.
- Working out a user's focus requires all of their tabs, so even a page that
  only cares about one puzzle would need everyone's sessions.
- The records show whenever anyone switches windows, which is more than the rest
  of the hunt needs to see.
