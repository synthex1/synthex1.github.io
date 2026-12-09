# Pathing lab

Goal: pin down the game's movement and targeting rules exactly, one simple scenario at a time,
by comparing screen recordings of real attacks with the simulator run from the same drop point.
Start with single troops, then add walls, defences, several troops and full bases.

No automation of the game: the owner plays and records, Claude reads the recordings.

## How a recording is read

1. **Grid.** The battle camera is a pure isometric projection with no perspective: both wall
   directions have slope ±0.750 on screen everywhere. On the owner's iPhone recording
   (2852 × 1602, landscape, fully zoomed out) one tile step is (±34.42, 25.81) px. The lattice
   phase comes from the wall tops (light-grey, low-saturation pixels), so every wall tile is found
   automatically. Ground positions sit about 22 px below the wall tops (estimated from building
   bases; uncertain by about ±0.3 tile, the main precision limit so far).
2. **Troop track.** Before the troop is hurt: difference from the frame before the drop, largest
   blob, foot point (rough: the sprite is translucent). Once it is hurt its green health bar shows,
   and the bar's left end follows the troop to a pixel (`bars.py`). A wall's or building's
   purple bar appears with the first hit and drops one step per hit, which times every hit.
3. **Events.** Walls that disappear between frames, buildings destroyed, attack positions.
4. **Replay in the simulator.** The mapped walls and nearby buildings go into a layout and the
   same troop is spawned at the measured drop point (`pilot1/pilot.mjs`).

`vision.py` does the grid for any recording or screenshot: lattice fit from the wall tops, wall
tiles, ground coordinates, and alignment of one image's wall set onto another's (so every clip of
the same map gets the same tile numbers). The scripts in `pilot1/` are the first, rough versions.

Pitfall: when streaming raw frames, crop to even sizes and offsets. ffmpeg rounds odd crops on
4:2:0 video, and the raw stream then shears by a row per frame.

## Recording checklist

- Zoom fully out before the battle starts and do not pan or zoom during the clip.
- Start recording a second before the drop. Single player has no battle timer, so the video
  clock is the timer: if a clip has to be split, cut it so the parts follow on (or overlap).
- One troop per clip unless the test says otherwise. Say which map, troop and level.

## Pilot 1 (8 Dec 2026): one P.E.K.K.A (level 13), single-player map "Paper Map"

Dropped at the map's top corner, outside the walls. Tile coordinates below are this
recording's (top corner of the grass near (-2, 0)).

| Question | Game | Simulator today | Verdict |
|---|---|---|---|
| Walking speed | 1.95 ± 0.05 tiles/s | 2.0 (table value 200) | Match |
| First target | Left Multi-Archer-style tower (6..8, 6..8) | Same | Match, but the drop was nearly equidistant from two towers, so it does not separate the distance rules |
| Path shape | Grid path, not smoothed: diagonal, short straight, diagonal | Grid path, diagonal then straight | Close; order of segments differs |
| Wall broken | (5, 5), diagonally up from the target's top corner (first read as (5, 6): that wall is hidden behind the tower on screen; corrected 8 Dec with the repeat) | Ideal path: (5, 6). Actual units: (5, 6) in only 10 of 20 seeds; 4 other walls otherwise | Mismatch by one tile, and the per-unit random offset changes which wall is broken. Recheck after the full map is in |
| After the wall fell | Went for the Hidden Tesla (revealed while it walked in), then both towers, then a wall | Keeps its first target until it dies | Mismatch. Either troops pick a new target after breaking a wall, or the Tesla reveal pulled it. Needs a designed test |
| Survival | About 20 s | 6.8 s | Not a pathing question: the simulator used the owner's TH19 defence levels, not the map's |

### Repeat (same drop, second recording)

Same map, troop and drop spot. Times are seconds after the troop appears (pilot drop frame
b 0.158 s, repeat c 0.535 s; the repeat's second clip starts 10.875 s into the first).

| | Pilot | Repeat |
|---|---|---|
| Drop | (-2.3, -0.4) | 0.2-0.3 tile further in on both axes |
| First target (the game's crosshair) | Left tower | Left tower |
| Walk until +3.9 s | Same path | Same path: the frames match to a few pixels at every 0.6 s |
| Last 1.5 tiles of the approach (from +3.9 s, when the Hidden Tesla appears) | Kept going diagonally | Stepped about 1 tile along +i first, then diagonally |
| Stops at the wall | +5.2 s | +5.1 s |
| Where it stands (health-bar anchor) | (2.57, 4.29) | (2.73, 3.17): 1.1 tiles apart along j |
| Wall hits | +6.63, +8.37, about +10.2, about +12.0 (each about 26 % of the wall) | +6.63, about +8.3, then the same cadence |
| Wall broken | (5, 5) at about +12 s | (5, 5) at about +12 s |
| After the wall | Walks about 1 tile in; Hidden Tesla, left tower, right tower, then a wall | Same order; stand positions within 0.15 tile by the third target; phase times within 0.2-0.7 s |

Verdict: the same drop gives the same targets, the same wall and the same timing. Only the
route over the last tile and a half differed. Either the game's path is sensitive to a
quarter-tile change in drop position (grid-cell quantisation), or something random happens when
the Hidden Tesla is revealed. A third drop on the same spot, plus one deliberately a tile
to the side, would separate the two.

Health-bar anchor to feet: the troop's feet sit about (+27, +114) px from the left end of its
bar at this zoom, i.e. about (+2.2, +1.4) tiles in anchor coordinates. Uncertain by about half
a tile until it is checked against a known stand position.

### What the repeat suggests

In the repeat the P.E.K.K.A changed course at the moment the Hidden Tesla appeared, and in both
runs the wall it broke, (5, 5), leads to the Tesla rather than to its first target, the left tower.
The simplest reading: a troop picks a new target when a Hidden Tesla is revealed, not only when its
target dies. Test B below checks this directly.

## Map

`paper_map.json`: 344 walls stitched from the three screenshots (each screenshot gets its own grid
fit; they are aligned to each other and to the recordings by matching wall sets, about 95 % of
overlapping walls agree). Buildings are placed for the top of the base only. Building types are by
eye. The rest of the buildings still have to be placed before a full-base replay.

## Next tests (sent 8 Dec 2026; spots superseded by "Revised tests (9 Dec 2026)" below)

Same set-up as before: single player, Paper Map, fully zoomed out with the top corner in view, no
panning, start recording before the first drop. Exact tapping does not matter: every drop is
measured from the video.

**Test A — how is "nearest" measured?** About 10 Barbarians (any troop with no target preference
will do), dropped one at a time about half a second apart, in a short row above the top corner:
start where the P.E.K.K.A was dropped and finish about 1.5 wall-block widths to the right. Each
Barbarian goes for the left tower or the right tower. Where the choice flips tells the rule:
measured to the centre, the flip is about half a block right of the pilot drop; measured to the
footprint edge, about 0.8 of a block right (positions (-1.4, -0.6) and (-1.1, -0.9) on the line
four tiles above the corner). Also note whether every Barbarian gets its own crosshair.

**Test B — does a Hidden Tesla's reveal pull a walking troop?** One P.E.K.K.A at about (3, -2):
one wall block right of the top corner and three to four blocks above it. Its first target is the
right tower under every distance rule (by about 1.3 tiles), and the Tesla should appear within a
second of walking. If the troop switches, it breaks a wall at (6, 2) or (7, 2) and hits the Tesla
first; if not, it breaks one of (8..10, 2) and hits the right tower first.

**Test C (optional)** — the original P.E.K.K.A drop a third time, to see whether the side-step
in the repeat comes back.

### Test A, first run (8 Dec 2026, 10 Barbarians)

Clip `ScreenRecording_12-08-2026_17-43-25` (5 s; a little more zoomed out than before, 38.4 px
between wall lines instead of 41.2; the grid fit handles it). Drop times come from the card counter
(x10 to x0): the first tap put down two at once, then one roughly every 0.13 s until 1.12 s. Drop
points are the centres of the deploy rings, read on a quarter-tile grid (about ±0.15 tile).

All ten went for the left tower: each walked straight down the screen towards it, and none moved
towards the right tower's side. The drops ran from about (-2.5, 0.9) to about (-0.3, -0.4), i.e.
from far left of the flip up to just past it.

On this row (i + j = -0.75) the left/right flip should be at:

| Rule | Flip at u = i - j | Right-most drops (u = 0.0 to 0.25) |
|---|---|---|
| Distance to the building's centre | -0.55 | Should have gone right: contradicted by about 0.6 tile |
| Distance to a 2 x 2 hitbox inside the 3 x 3 footprint | -0.15 | Should have gone right: contradicted by 0.2-0.4 tile |
| Distance to the footprint edge | +0.05 | Right on the line: consistent |

So far this points away from centre distance, towards edge distance. It is not conclusive: the drops
stopped just short of where the edge rule flips. The crosshair showed on the left tower once and
stayed; with every troop picking the same target, it cannot tell whether it is drawn per troop.

Next: the run stopped at the right-hand edge of the map, because that row sits at the map's top tip
where the map is narrow. See "Revised tests (9 Dec 2026)" below.

### Revised tests (9 Dec 2026)

The owner could not drop further right on the first row without leaving the map. On the frame
of the first run, the map's top-right edge (where the rocks meet the trees) is the line
j = -0.5 to -1. The first run's right-most drop, at j = -0.45, was already against it.

The fix is to move the row down, not right. In the corner region every rule's flip line is a
straight line in tile space, along (3, 2). On screen that runs almost straight down, passing
just right of straight-above the left tower. The three rules' lines stay a fixed distance apart:
- centre to footprint edge: 0.42 tile;
- centre to the 2 x 2 hitbox: 0.28 tile;
- hitbox to footprint edge: 0.14 tile.
On a row nearer the base, the map is wider, so the row can cross all three lines with room on
both sides.

Flip positions on screen rows (u = i - j):

| Row i + j | Centre | 2 x 2 hitbox | Footprint edge |
|---|---|---|---|
| -0.75 (first run) | -0.55 | -0.15 | +0.05 |
| 1 | -0.2 | 0.2 | 0.4 |
| 2 (Test A again) | 0.0 | 0.4 | 0.6 |
| 3 | 0.2 | 0.6 | 0.8 |

The simulator (latest code: `claude/happy-faraday-vlbm91`) measures to the game-data hitbox
(`hitbox_width`, 2 for most 3 x 3 buildings). The first run is consistent with that within the
reading error, with mild tension. The hitbox and footprint-edge rules differ by only 0.14 tile.
That is below what these videos resolve, and too small to change a replay. So Test A is now a
check that the simulator's rule holds: drops right of the orange/green lines should go right.
If they still all go left a tile past the lines, something else is going on.

**Test A again.** 10 Barbarians, one attack, quick taps (all down within about a second, before
any reaches the Hidden Tesla). Row i + j = 2, from u = -1.5 to u = +2.0: (0.25, 1.75) to (2.0, 0.0).
- On screen: about 3.5 wall blocks above the wall corner's height.
- From a little left of straight-above the left tower to about two-thirds of the way across
  towards straight-above the wall corner.
- Above the faint red no-deploy line.

**Test B, moved.** The old spot, (3, -2), is past the map edge. New spot: (3.25, -0.25), about
3 wall blocks straight above the wall corner and slightly right of it, just below the trees.
- The right tower is first under every rule, by about 1.0 tile.
- The Hidden Tesla's centre is 6.45 tiles away. In the repeat, the P.E.K.K.A was first hurt
  (the Tesla had appeared) with its feet about 4-5 tiles from that centre. So the troop should
  walk 1-2 tiles before the Tesla shows.
- Outcomes are as before:
  - a switch shows as it turning towards the corner and hitting the Tesla first;
  - no switch shows as it carrying on to the wall above the right tower.
- Do it as a separate attack from Test A.

The owner was sent a picture of both spots drawn on a frame of the first run. The picture is
not in the repo: it is a game screenshot. To redraw it, draw on a frame at the first run's
grid: lattice P = 38.4 and shift (-25, 21), using `ground_px`.

Optional: zoom in so this area fills the screen, which roughly doubles the position precision.
Keep the zoom fixed while recording.

Older open questions, in order:
1. Does a troop choose a new target after it breaks a wall (and how is "nearest" measured then)?
2. Is "nearest" measured to the building's centre or to the edge of its hitbox? Needs a drop
   where the two answers differ by at least a tile, because positions are only good to ±0.3.
3. Pin the ground offset (wall height on screen) to tighten every position.

## Test A again and Test B (9 Dec 2026)

One screen recording, sent as three clips:
- `c`: 10 Barbarians, Test A again;
- `b` then `a`: one P.E.K.K.A, Test B (clip `a` continues clip `b`).

Grid fits: clip `c` has 39.8 px between wall lines and shift (-24, 19); clips `a` and `b` have
38.3 px and shift (-25, 21).

### Test A again: 10 Barbarians

Drop times come from the card counter. The finger was held down, so one Barbarian landed every
0.12 s: at about 0.15, 0.25, 0.36, 0.48, 0.60, 0.73, 0.86, 0.98, 1.10 and 1.23 s. Drop points
are the deploy rings, fitted to an ellipse (about ±0.15 tile).

| Barbarian | Drop (i, j) | u = i - j | Went |
|---|---|---|---|
| 1-4 | (0.72, 2.57) | -1.85 | left side |
| 5 | (1.26, 2.40) | -1.14 | left side |
| 6 | (1.62, 2.00) | -0.38 | left side |
| 7 | (1.66, 1.99) | -0.33 | left side |
| 8 | (1.80, 1.85) | -0.05 | left side |
| 9 | (1.98, 1.66) | 0.32 | left side |
| 10 | (2.60, 1.07) | 1.53 | straight down, towards the left side of the corner |

The row came out at i + j = 3.3 to 3.7, a little lower than planned. On i + j = 3.66 the flip
lines are at:
- centre: u = 0.33;
- 2 x 2 hitbox: u = 0.73;
- footprint edge: u = 0.93.

Barbarians 1-8 are left of every line, and 9 is on the centre line, so all nine say nothing new.

Barbarian 10 is right of every line. It should have taken the right tower, by 0.26-0.37 tile of
distance. It did not, but its timing rules it out as evidence:
- it landed at 1.23 s;
- the Hidden Tesla started to rise at about 1.5 s, before it had walked far;
- once the Tesla is up, it is Barbarian 10's nearest building by more than a tile under every rule.

With the reveal rule below, its walk is explained. So this run gives no new evidence on the
distance rule, and the simulator's hitbox rule stays.

All the Barbarians broke wall (5, 5): its purple bar sat centred over that wall. That is the same
wall as the pilot P.E.K.K.A broke.

### Test B: one P.E.K.K.A

| | Game |
|---|---|
| Drop | Counter x1 to x0 between 1.41 and 1.53 s. Ring at (3.30, -0.62); planned (3.25, -0.25) |
| First target | Right tower (the crosshair) |
| Walk | Starts within about 0.2 s. Straight line to (5.5, 1.6), arriving at about 3.3 s (head track) |
| Hidden Tesla | Starts rising between 2.46 and 2.56 s; first zap 2.96 s. The P.E.K.K.A is at about (4.4, 0.6) then: 5.1 tiles from the Tesla's centre |
| Wall | (6, 2), hit from its top corner. Its purple bar sits centred over (6, 2) |
| After the wall | Walks in along +j. Hits the Hidden Tesla, then the right tower, then the left tower |

Where it stood at the wall gives a check on the health-bar method. The bar gives (5.72, 1.72), the
head track gives (5.5, 1.64): they agree to 0.2 tile. So the bar-to-feet offset holds to about
0.2 tile.

From this drop, the right tower and the Tesla are both reached through (6, 2). So neither the
wall nor the walk separates the two targets. What separates them is the first building hit after
the wall: the Hidden Tesla, not the first target.

### Simulator against the game

Latest simulator code (`claude/happy-faraday-vlbm91`), same drops, 20 seeds each.

Test B drop:
- first target: right tower in every run, as in the game;
- wall broken: (5, 2) in 7 runs, (7, 2) in 6, (6, 2) in 4, (8, 2) in 3. The game broke (6, 2);
- first building hit after the wall: right tower in all 20. The game hit the Hidden Tesla.

Pilot drop:
- first target: left tower in every run, as in the game;
- wall broken: (5, 6) in 10 runs, (5, 4) in 5, (5, 2) in 3, (5, 5) in 1, (5, 3) in 1. The game
  broke (5, 5);
- first building hit: left tower in all 20. The game hit the Hidden Tesla.

**Prototype** (`proto/reveal_retarget.diff`, against that code; run with `proto/testb.mjs`).
When a hidden building is revealed, any attacker that is on a building target switches to it if it
is now that attacker's nearest choice.
- Test B drop, reveal at 6 tiles: Tesla first in 20 of 20 runs; wall (6, 2) in 13, (5, 2) in 7.
- Pilot drop, reveal at 5 tiles: Tesla first in 16 of 20 runs.

Supercell's Home Village Changes post of 26 June 2022 lists: "Reduce the retargeting delay when
entering Jump Spell and when Hidden Tesla pops up in front of troops." So the game does retarget
when a Hidden Tesla pops up.

**Reveal distance.** Three readings of how close the nearest troop was to the Tesla's centre when
the Tesla started to rise:
- Test B: about 5.1 tiles;
- pilot repeat: about 5.1 tiles. The troop was first hurt with its feet 4.2 tiles away, about
  0.45 s after the rise started;
- Barbarians: about 4.8-5.0 tiles for the nearest one.

The simulator reveals at 6 tiles (`revealR`), the value commonly quoted. All three readings say
about 5 tiles from the centre, give or take 0.3.

### Verdicts

1. **Retarget on reveal: confirmed.** Three recordings and Supercell's patch note agree. The
   simulator lacks it.
2. **Reveal distance about 5 tiles from the centre, not 6.** A strong lead from three recordings.
3. **Distance rule: no new evidence.** Keep the hitbox rule.
4. **Which wall breaks.** The game is deterministic: the pilot and the repeat broke the same wall.
   The simulator varies by seed, because of the per-unit random offset. Its route also slides
   along the wall line, where the game walks straight to the wall's corner. This can be fixed and
   checked against the recordings we already have:
   - pilot and repeat: (5, 5);
   - Test B: (6, 2);
   - Barbarians: (5, 5).
5. **Still unknown.** Whether troops also choose a new target after breaking a wall, with no
   Hidden Tesla involved.

### Test A, third run (requested 9 Dec 2026)

The owner suggested placing the Barbarians right to left. That fixes the timing problem above:
the right-hand Barbarians land first and walk for about a second before the Hidden Tesla rises.

**Row.** i + j = 2, about one row of tiles above the last run.
- Start at (2.25, -0.25), u = 2.5, about one tile right of where the last run's Barbarian 10
  landed. It is 7.1 tiles from the Tesla's centre.
- Hold the finger down and drag left to (0.25, 1.75), u = -1.5.

**Flip lines on this row.**
- centre: u = 0.0;
- hitbox: u = 0.4;
- footprint edge: u = 0.6.

**What it can show.** It checks that Barbarians clearly right of the lines take the right tower.
No Barbarian has done that yet. A walk straight down from up there, before the Tesla rises, would
mean the "nearest building" model itself is wrong.

The hitbox and footprint-edge lines are only 0.2 apart in u, closer than one drop can be read. So
this run will not separate those two rules.

### Test A, third run: results (9 Dec 2026)

Clip `ScreenRecording_12-08-2026_22-39-44`. The owner zoomed in to 64.8 px between wall lines.
That is past the grid finder's old pitch range (34-46), which locked onto two thirds of the real
pitch (43.3). The fit is now done with the range (55, 75); shift (-16, 11), with 114 of 146 walls
matching. **When a clip is zoomed in, widen the pitch range.** A wrong fit shows up as the inner
walls landing in the wrong place while the outer corner still matches.

Drop times come from the counter. The finger was held down and dragged right to left:
1.44 (between 1.38 and 1.51), 1.54, 1.66, 1.79, 1.91, 2.02, 2.16, 2.27, 2.41 and 2.54 s.

| Barbarian | Drop (i, j) | u = i - j | Prediction |
|---|---|---|---|
| 1-3 | (2.32, -0.40) | 2.72 | right tower under every rule |
| 4 | (2.03, -0.01) | 2.03 | right |
| 5, 6 | (1.89, 0.21) | 1.68 | right |
| 7 | (1.60, 0.50) | 1.11 | right |
| 8 | (1.20, 0.97) | 0.24 | centre: right; hitbox and edge: left |
| 9 | (1.05, 1.22) | -0.17 | left |
| 10 | (0.85, 1.56) | -0.71 | left |

The row is i + j = 1.9 to 2.4, as planned. On i + j = 2.1 the flip lines are at:
- centre: u = 0.02;
- hitbox: u = 0.42;
- edge: u = 0.62.

**What happened.**
- Barbarians 1-7 walked straight down the screen to the corner wall (5, 2) and were hitting it
  when the clip ends (6.2 s).
- The left-side Barbarians of the two earlier runs went for (5, 6) and (5, 5) instead.
- The simulator, from Barbarian 1's drop, also takes the right tower and breaks (5, 2).
- So the right-hand Barbarians took the right tower, as every rule says. This is the first time
  any Barbarian has done so: a sanity check passed.
- Barbarian 8, the one that separates the centre rule from the others, landed at 2.27 s. The
  Hidden Tesla rose at about 2.65 s, so again it could not be read.
- The Tesla rose when the first Barbarians had walked about 2 tiles, about 5 tiles from its
  centre. That matches the 5-tile reveal distance.

**Distance rule: stop here.** From this corner, the simulator's left-tower route breaks (5, 5) or
(5, 4) and its right-tower route breaks (5, 3). The two routes differ by a wall or two, so even a
clean run here cannot separate the rules. The rules differ by 0.3 tile at most. Keep the hitbox
rule.

### The crosshair marks the first troop's wall

The orange crosshair that appears when the first troop lands is drawn on that troop's first
target. When walls are in the way, that target is the wall it has decided to break. It appears
0.1-0.2 s after landing, before the troop moves, and stays put. Checked in five clips:

| Drop | First target | Crosshair (game's wall) | Simulator, as is (20 seeds) | Simulator, no random offset |
|---|---|---|---|---|
| Pilot / repeat P.E.K.K.A (-2.3, -0.4) | left tower | (5, 5) | (5, 6) x10, (5, 4) x5, (5, 2) x3, (5, 5) x1, (5, 3) x1 | (5, 6) |
| Test B P.E.K.K.A (3.30, -0.62) | right tower | (6, 2) | (5, 2) x7, (7, 2) x6, (6, 2) x4, (8, 2) x3 | (6, 2) |
| Run 1 Barbarian 1 (about (-2.5, 0.9)) | left tower | (5, 6) | (5, 6) x14, (5, 3) x3, (5, 5) x2, (5, 4) x1 | (5, 6) |
| Run 2 Barbarian 1 (0.72, 2.57) | left tower | (5, 5) | (5, 6) x11, (5, 5) x6, (5, 4) x3 | (5, 6) |
| Run 3 Barbarian 1 (2.32, -0.40) | right tower | (5, 2) | (5, 2) x10, (5, 3) x4, (8, 2) x3, (6, 2) x3 | (5, 2) |

Simulator runs used `proto/walls5.mjs`, with defences switched off so the troop lives.

- The game picks its wall the moment a troop lands, and always the same one.
- The simulator varies by seed, because of the per-unit random offset in `groundStep`. Its most
  common wall matches the game in 2 of 5 drops.
- Planning the route from the exact drop point, with no offset, makes it deterministic and right
  in 3 of 5. Both misses are at the left tower: it breaks (5, 6) where the game breaks (5, 5).

**Correction to the Hidden Tesla evidence.** The pilot's crosshair sat on (5, 5) 0.2 s after
landing, long before the Tesla appeared. So the pilot's wall was chosen for the left tower, and
is not evidence of a Tesla switch. That argument is withdrawn.

What remains:
- **A switch happened.** In Test B and the pilot, the first building hit after the wall was the
  Tesla, not the first target.
- **When it happens.** Two explanations fit every recording so far: a switch when the Tesla
  appears, or a new choice of target after breaking a wall.
- **What points to the Tesla appearing.** Supercell's patch note on the retargeting delay when a
  Hidden Tesla pops up, and the repeat's change of course at the moment the Tesla appeared.
- **How to tell the two apart.** It needs a wall break with no Hidden Tesla nearby; this corner
  cannot give one.

## Next tests (sent 9 Dec 2026, evening)

**Does the Hidden Tesla pull only when it is nearer?** Use Balloons: they fly, so no wall break
can be the reason for a switch. One Balloon per attack.

- **Balloon 1 at (3.30, -0.62)**, the Test B spot.
  - First target: the right tower. It is about 1 tile nearer than the left tower.
  - Flying straight at it, the Balloon reaches 5 tiles from the Tesla's centre at about (4.7, 0.5).
  - At that point the Tesla is 0.46 tile nearer than the right tower (hitbox distances).
  - Switch-if-nearer predicts a turn to the Tesla.
- **Balloon 2 at (9.0, -0.5)**, straight above the right tower, just below the trees.
  - First target: the right tower, by at least 1.3 tiles.
  - The Tesla pops up when the Balloon is at about (9.15, 0.5).
  - There the right tower is 1.3 tiles nearer than the Tesla.
  - Switch-if-nearer predicts no turn. Switch-always predicts a turn.

Both runs also time the Balloon's bombs. The simulator's `balloonFirst` (0.7 s before the first
bomb on a new target) is a guess, and `SIMULATOR.md` says it moves LaLo results a lot. Readings to
take:
- when the Balloon stops over its target;
- when the target's purple bar first appears, which is the first bomb;
- each later step of that bar, which gives the bomb interval (3 s in the game data).

**Update: a single Balloon is shot down before it bombs anything.**
- **Tesla tests.** Use a Dragon instead: it flies, targets any building and is much tougher. Same
  two spots.
  - Spot 1: a Dragon stops about 3 tiles short of the right tower (its range). The Tesla still
    pops up while it is flying.
  - Spot 2: the Tesla pops up at about the time the Dragon stops. If it turns to the Tesla anyway,
    the rule is switch-always.
- **What the Dragon runs settle, and what they don't.**
  - They show directly whether the pop-up itself causes the switch: a flyer breaks no walls, so a
    wall break cannot be the reason.
  - Spot 2 tests the "only if nearer" half of the rule.
  - They do not show whether troops also choose a new target after every wall break. That needs a
    wall break with no Hidden Tesla nearby: another part of the map, or a test base on the
    owner's low-level account.
  - The runs are optional if the patch note and the "only if nearer" assumption are taken as given.
- **Bomb timing.** The owner will do one Balloon against an easy single-player level. Any level
  will do: the timing needs no tile grid, only when the Balloon stops, when the target's health
  bar first appears, and each later step of that bar.

**Do Barbarians follow the first one?** Two Barbarians per attack, about 0.3 s apart:
- one attack A then B, the next B then A;
- A = (2.32, -0.40), where run 3's first Barbarian went for the corner wall (5, 2);
- B = (-2.5, 0.9), where run 1's first Barbarian went straight down to (5, 6).

Each on its own walks straight down the screen, to its own wall, 6 u apart. A Barbarian that
follows the first one walks diagonally across towards that one's wall. Both land at least 7 tiles
from the Tesla, so both walk for about 1 s before it rises.

## Dragon and Balloon runs (9 Dec 2026, evening)

Four clips:
- `23-15-34` (two clips): one Dragon per attack on Paper Map;
- `23-14-07`: one Balloon on the easy single-player level "Payback";
- `23-24-12`: one Balloon on the hard level "Raging Headache", with Freeze spells on the defences.

### Dragons: does the Hidden Tesla pull only when it is nearer?

**Where a flyer is.** A flyer is drawn high above its ground point, and no deploy ring was visible.
Its ground position comes from where it stopped (Dragon range 2.5 tiles), so it is only good to about
±0.5 tile. Grid fits: 38.8 px between wall lines, shift (-25, 20); and 41.4 px, shift (-22, 17).

| | Dragon at spot 2 (above and right of the right tower) | Dragon at spot 1 (Test B spot) |
|---|---|---|
| First target (crosshair) | Right tower | Right tower |
| Tesla starts to rise | 1.22 s | 3.42 s |
| Dragon then, about | (9.2, 0.5), 5.0-5.4 tiles from the Tesla's centre | (5.2, 0.3), 5.0-5.6 tiles from the Tesla's centre |
| Nearer at that moment | Right tower, by 1.2-1.4 tiles (any rule) | Tesla, by 0.15-0.2 tile (hitbox and edge rules); 1.0 (centre rule) |
| What it did | Kept attacking the right tower (first hit 2.73 s) | Turned, flew to the Tesla and attacked it (first hit 5.58 s) |

Verdicts:
- **The pop-up itself causes the switch.** A Dragon breaks no walls, and it still switched.
- **Only when the Tesla is nearer.** The Dragon that had the right tower nearer did not switch. This
  is what the owner expected.
- **Reveal distance.** Both readings fit about 5 tiles, as before. They are looser here because of
  the flight height.
- **Open: the next target.** After the right tower fell (about 5 s), the spot-2 Dragon went to the
  red-and-silver cylinder at (12, 3), not the Tesla. By the position estimate the Tesla was about
  0.4 tile nearer. Half a tile of error in the Dragon's position flips that, so this is not counted
  against the "nearest building" rule. It may be worth a look with a ground troop.

### Balloon bomb timing

"Arrives" means the frame where the Balloon stops moving, from template tracking.

| Run | Arrives over target | Damage lands | Delay |
|---|---|---|---|
| Easy level, Town Hall | 4.71 s | Town Hall collapses between 5.41 and 5.46 s | 0.73 s |
| Easy level, Cannon | 12.52 s | Cannon collapses between 13.16 and 13.21 s | 0.67 s |
| Hard level, frozen defence | 2.52 s | Purple bar appears at 3.21 s | 0.70 s |

Later bombs on the hard-level defence:
- bar steps at 3.21 s and 6.22 s, a 3.00 s interval;
- destroyed at about 9.2 s by the third bomb.

On the easy level the bomb can be seen:
- it hangs under the basket after arrival;
- it is let go about 0.45 s after arrival;
- it lands about 0.25 s later, when the building collapses.

Verdicts:
- **First bomb: 0.70 s ± 0.03 after the Balloon stops.** The simulator's `balloonFirst` of 0.7 s
  (the time from reaching a new target to the first damage) is right.
- **Bomb interval: 3.0 s.** As in the game data.
- **Retire the uncertainty.** `SIMULATOR.md` lists the Balloon first-drop delay as a guess. It can
  be marked as measured.
- **Not checked.** Whether the 3 s cooldown keeps running while the Balloon flies between targets.
  Both flights in these clips took longer than 3 s.
