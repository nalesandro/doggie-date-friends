# Doggie Date: meet people (demo)

A separate, disposable codebase for an opt-in friend-matching layer on top of [Doggie Date](https://github.com/nalesandro/doggie-date).
People who liked the same adoptable dogs can connect and book a 30-minute first meetup with the dog(s) at the dogs' shelter (Muttville or the SF SPCA).

Nothing here changes doggie-date. If the idea is dropped, delete this repo and its Claude artifact.

## What's in it

| File | What it is |
|---|---|
| `index.html` | Copy of the Doggie Date front end (demo sign-in only), with a People tab and hooks for `pack.js`. Storage keys use the `ddf.` prefix so it never collides with Doggie Date. |
| `pack.js`, `pack.css` | All friend-matching code: opt-in profile, suggestions, mutual "Say hi", booking, fake checkout, block/report, 15 fictional profiles. |
| `store.js` | Shared data. Uses the Claude artifact's database inside Claude, Supabase on GitHub Pages (`config.js`), and this browser's storage otherwise. |
| `staff.js` | Shelter staff view (overlay): upcoming meetups by shelter, veto with reason, per-dog on/off, reports, settings (per-dog cap, slot capacity, shelter share placeholder). Profile > Demo tools > "Shelter staff view". |
| `config.js`, `supabase/ddf_docs.sql` | Supabase project and the one table the Pages site needs. Run the SQL once in the Supabase SQL editor. |
| `data/pets.json`, `photos/` | Read-only snapshot of doggie-date's dog data (dogs with photos only, up to 3 photos each). |
| `scripts/sync_dogs.py` | Refreshes the snapshot from a local clone of doggie-date. |

## Rules built in

- Suggestions: people who liked at least one of the same dogs, ranked by number of shared dogs, then shared interests. Gender preference and age range must match both ways.
- Both people must say hi before anything else unlocks.
- Meetups: Tuesdays and Thursdays, 6:00 to 8:00 PM, 30-minute slots, up to 2 dogs, all from one shelter. The meetup is at that shelter (Muttville, 750 Florida St; SF SPCA Mission Adoption Center, 201 Alabama St). Staff settings cap meetups per dog per evening and pairs per slot per shelter.
- $20 per person, paid when booking (proposer) or confirming (the other person). Simulated. Split = donation to the host shelter (placeholder %, default 50) + service charge.
- Phone verification step (demo code shown on screen), 18+ check, ground rules, block, report.
- Fictional profiles use cartoon avatars and a "Sample profile" label. Most reply to "Say hi" within a few seconds; three never do.

## Shared data and its limits

- **GitHub Pages:** Settings > Pages > Deploy from a branch > `main` / root. Shared data goes to the `ddf_docs` table in the Supabase project in `config.js`. Access is demo-grade: anyone with the public key can read and change rows. Add Supabase Auth and per-user policies before real users.
- **Claude artifact:** uses the artifact's own database. People can save only if the artifact is shared with them at Contributor level or above (Editor where Contributor isn't offered), and they must be signed in to claude.ai.
- Sign-in is still the demo magic link (no real email). Phone numbers stay on the device; shared profiles hold a random id, never the email.

## Run locally

`python3 -m http.server` in this folder, then open http://localhost:8000.
