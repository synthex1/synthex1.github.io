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
2. **Troop track.** Difference from the frame before the drop, largest blob, foot point. 60 fps.
3. **Events.** Walls that disappear between frames, buildings destroyed, attack positions.
4. **Replay in the simulator.** The mapped walls and nearby buildings go into a layout and the
   same troop is spawned at the measured drop point (`pilot1/pilot.mjs`).

The scripts in `pilot1/` are the first, rough versions; the constants in `calib.py` belong to
that one recording.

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
| Wall broken | (5, 6), the wall touching the target's corner | Ideal path: (5, 6). Actual units: (5, 6) in only 10 of 20 seeds; 4 other walls otherwise | Rule matches; the per-unit random offset changes which wall is broken. Simulator artifact to fix |
| After the wall fell | Went for the Hidden Tesla (revealed while it walked in), then both towers, then a wall | Keeps its first target until it dies | Mismatch. Either troops pick a new target after breaking a wall, or the Tesla reveal pulled it. Needs a designed test |
| Survival | About 20 s | 6.8 s | Not a pathing question: the simulator used the owner's TH19 defence levels, not the map's |

Open questions for the next tests, in order:
1. Does a troop choose a new target after it breaks a wall (and how is "nearest" measured then)?
2. Is "nearest" measured to the building's centre or to the edge of its hitbox? Needs a drop
   where the two answers differ by at least a tile, because positions are only good to ±0.3.
3. Pin the ground offset (wall height on screen) to tighten every position.
