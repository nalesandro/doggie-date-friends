# Doggie Date: meet people (demo)

A separate, disposable codebase for an opt-in friend-matching layer on top of [Doggie Date](https://github.com/nalesandro/doggie-date).
People who liked the same adoptable dogs can connect and book a 30-minute first meetup at Muttville, with the dog(s).

Nothing here changes doggie-date. If the idea is dropped, delete this repo and its Claude artifact.

## What's in it

| File | What it is |
|---|---|
| `index.html` | Copy of the Doggie Date front end (demo sign-in only), with a People tab and hooks for `pack.js`. Storage keys use the `ddf.` prefix so it never collides with Doggie Date. |
| `pack.js`, `pack.css` | All friend-matching code: opt-in profile, suggestions, mutual "Say hi", booking, fake checkout, block/report, 15 fictional profiles. |
| `staff.html` | Muttville staff view: upcoming meetups, veto with reason, per-dog on/off, reports, settings (per-dog cap, slot capacity, Muttville share placeholder). Reached from Profile > Demo tools > "Muttville staff view". |
| `data/pets.json`, `photos/` | Read-only snapshot of doggie-date's dog data (dogs with photos only, up to 3 photos each). |
| `scripts/sync_dogs.py` | Refreshes the snapshot from a local clone of doggie-date. |

## Rules built in

- Suggestions: people who liked at least one of the same dogs, ranked by number of shared dogs, then shared interests. Gender preference and age range must match both ways.
- Both people must say hi before anything else unlocks.
- Meetups: Tuesdays and Thursdays, 6:00 to 8:00 PM, 30-minute slots, up to 2 dogs, Muttville dogs only. Staff settings cap meetups per dog per evening and pairs per slot.
- $20 per person, paid when booking (proposer) or confirming (the other person). Simulated. Split = Muttville donation (placeholder %, default 50) + service charge.
- Phone verification step (demo code shown on screen), 18+ check, ground rules, block, report.
- Fictional profiles use cartoon avatars and a "Sample profile" label. Most reply to "Say hi" within a few seconds; three never do.

## Limits of the demo

All data is in the browser's localStorage. Two real people can match each other only when they use the same browser (sign out, sign in as the other). Cross-device matching needs a backend.

## Run locally

`python3 -m http.server` in this folder, then open http://localhost:8000.
