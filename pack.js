/* =====================================================================
   Doggie Date: Meet people (friend matching). Demo build.
   - Opt-in human profile (Bumble BFF-style: interests, prompts, "looking for", verification).
   - Suggestions = people who liked at least one of the same dogs, ranked by shared dogs.
   - Mutual "Say hi" -> connected -> book a 30-min meetup at the dogs' shelter (Muttville or SF SPCA; Tue/Thu 6-8 PM, max 2 dogs, one shelter per meetup).
   - $20 per person, fake checkout. Split between a donation to the host shelter and a service charge (placeholder %).
   - Shared data goes through store.js (artifact database when available, else localStorage). Staff view: staff.js.
   ===================================================================== */
(() => {
const DD = window.DD;
if (!DD) return;
const {$, $$, esc, LS, plural} = DD;

/* ---------------- settings + storage ---------------- */
const FEE = 20;
const SLOTS = ['18:00', '18:30', '19:00', '19:30'];
const DAYS = [2, 4]; // Tue, Thu
const MAX_DOGS = 2;
// Meetups happen at the dogs' own shelter. SF SPCA address from dogtrekker.com's directory (sfspca.org is behind a bot check).
const VENUES = {
  muttville: {name: 'Muttville Senior Dog Rescue', short: 'Muttville', addr: '750 Florida Street, San Francisco, CA 94110'},
  sfspca: {name: 'SF SPCA Mission Adoption Center', short: 'SF SPCA', addr: '201 Alabama Street, San Francisco, CA 94103'},
};
const shelterKey = u => String(u).split(':')[0];
const venueOf = m => VENUES[m.venue || shelterKey(m.dogs?.[0] || 'muttville')] || VENUES.muttville;
const settings = () => Object.assign({muttvilleShare: 50, perDogPerEvening: 2, slotCapacity: 3, weeksAhead: 3}, DDStore.get('settings'));
const K = {profiles: 'ddf.pack.profiles', links: 'ddf.pack.links', passes: 'ddf.pack.passes', blocks: 'ddf.pack.blocks',
  reports: 'ddf.pack.reports', meetups: 'ddf.pack.meetups', dogs: 'ddf.staff.dogs', seeded: 'ddf.pack.seeded.v1'};
// Shared collections live in DDStore; skipped people ("Not now") stay on this device.
const get = k => k === 'passes' ? LS.get(K.passes, {}) : DDStore.get(k);
const put = (k, v) => k === 'passes' ? LS.set(K.passes, v) : DDStore.put(k, v);
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');
const money = n => `$${n.toFixed(2)}`;
const split = () => { const m = Math.round(FEE * settings().muttvilleShare) / 100; return {muttville: m, service: FEE - m}; };

/* ---------------- avatars (understated cartoon SVG) ---------------- */
const SKIN = ['#f6d7c3', '#eac09f', '#d39b74', '#b07650', '#8a5636', '#5f3a24'];
const HAIRC = ['#2b2420', '#4a3426', '#7a5434', '#b88a4e', '#d9c7a7', '#8c8c8c', '#a6452c'];
const BG = ['#d6ebeb', '#f1e6d2', '#dde6f2', '#e1ead7', '#f2e0da', '#e6e0f0'];
const SHIRT = ['#1AA7C8', '#F66C16', '#3b464c', '#89CBCB', '#6b4aa0', '#c9a227', '#7a9a6b', '#b8574a'];
function avatarSVG(a, size = 100) {
  const s = SKIN[a.skin], h = HAIRC[a.hairColor], bg = BG[a.bg], sh = SHIRT[a.shirt];
  const back = {long: `<path d="M29 44c0-17 9-27 21-27s21 10 21 27v30H29z" fill="${h}"/>`, bob: `<path d="M30 46c0-17 8-27 20-27s20 10 20 27v14H30z" fill="${h}"/>`}[a.hair] || '';
  const front = {
    short: `<path d="M32 42c0-14 8-22 18-22s18 8 18 22c-3-6-9-10-18-10s-15 4-18 10z" fill="${h}"/>`,
    long: `<path d="M32 44c0-15 8-23 18-23s18 8 18 23c-5-8-11-11-18-12-4 5-10 9-18 12z" fill="${h}"/>`,
    bob: `<path d="M32 44c0-15 8-23 18-23s18 8 18 23c-6-7-12-10-18-10s-12 3-18 10z" fill="${h}"/>`,
    bun: `<circle cx="50" cy="17" r="7" fill="${h}"/><path d="M33 42c0-13 7-20 17-20s17 7 17 20c-4-6-10-9-17-9s-13 3-17 9z" fill="${h}"/>`,
    curly: [[36, 33], [42, 26], [50, 23], [58, 26], [64, 33], [34, 41], [66, 41]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="${h}"/>`).join(''),
    buzz: `<path d="M33 41c0-13 7-19 17-19s17 6 17 19c-4-4-10-6-17-6s-13 2-17 6z" fill="${h}" opacity=".85"/>`,
    bald: '',
  }[a.hair] || '';
  const beard = a.beard ? `<path d="M36 50c2 11 7 16 14 16s12-5 14-16c-3 5-8 6-14 6s-11-1-14-6z" fill="${h}"/>` : '';
  const glasses = a.glasses ? `<g fill="none" stroke="#2b2420" stroke-width="1.6"><circle cx="43.5" cy="47" r="5"/><circle cx="56.5" cy="47" r="5"/><path d="M48.5 47h3"/></g>` : '';
  return `<svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" width="${size}" height="${size}" aria-hidden="true" style="display:block;width:100%;height:100%">
    <rect width="100" height="100" fill="${bg}"/>${back}
    <path d="M18 100c2-17 15-26 32-26s30 9 32 26z" fill="${sh}"/>
    <rect x="44" y="58" width="12" height="16" rx="5" fill="${s}"/>
    <ellipse cx="50" cy="46" rx="17" ry="20" fill="${s}"/>${beard}${front}
    <circle cx="43.5" cy="47" r="1.7" fill="#2b2420"/><circle cx="56.5" cy="47" r="1.7" fill="#2b2420"/>
    <path d="M46 55.5q4 3 8 0" fill="none" stroke="#2b2420" stroke-width="1.5" stroke-linecap="round"/>${glasses}
    ${a.earrings ? `<circle cx="33.5" cy="53" r="1.6" fill="#e0b84a"/><circle cx="66.5" cy="53" r="1.6" fill="#e0b84a"/>` : ''}
  </svg>`;
}
const randomAvatar = () => {
  const r = n => Math.floor(Math.random() * n);
  return {skin: r(6), hair: ['short', 'long', 'bob', 'bun', 'curly', 'buzz', 'bald'][r(7)], hairColor: r(7), bg: r(6), shirt: r(8), glasses: Math.random() < .3, beard: Math.random() < .2, earrings: Math.random() < .25};
};

/* ---------------- fictional profiles ---------------- */
// Fictional people. Their avatars are cartoons on purpose, and every card says "Sample profile".
const P = (key, name, age, gender, hood, meet, ageMin, ageMax, looking, interests, prompts, avatar, opts = {}) =>
  ({id: 'f:' + key, fictional: true, name, age, gender, hood, meet, ageMin, ageMax, looking, interests, prompts, avatar, phoneVerified: true, ...opts});
const FICTIONAL = [
  P('maya', 'Maya', 31, 'woman', 'Bernal Heights', 'everyone', 23, 55, 'Walking buddies', ['Dog walks', 'Hiking', 'Coffee', 'Photography'],
    [['Ideal Saturday with a dog', 'Bernal Hill at 8, then a long coffee while they nap under the table.'], ['Let\'s talk about', 'Whether every senior dog deserves a sweater. (Yes.)']],
    {skin: 1, hair: 'long', hairColor: 1, bg: 0, shirt: 0, glasses: false}, {eager: true}),
  P('daniel', 'Daniel', 44, 'man', 'Noe Valley', 'everyone', 28, 70, 'Fellow adopters to swap tips with', ['Cooking', 'Wine', 'Board games', 'Dog walks'],
    [['The dog I grew up with', 'A beagle named Pretzel who ate an entire birthday cake and felt no remorse.'], ['After work you can find me', 'Braising something for four hours and calling it a weeknight dinner.']],
    {skin: 2, hair: 'short', hairColor: 0, bg: 1, shirt: 2, beard: true}),
  P('priya', 'Priya', 27, 'woman', 'Mission', 'everyone', 22, 45, 'New to SF, building a crew', ['Climbing', 'Live music', 'Brunch', 'Trivia'],
    [['I moved here for', 'A job, and stayed for the burritos and the fog.'], ['A friend would describe me as', 'The one who already found the good taco truck.']],
    {skin: 3, hair: 'bun', hairColor: 0, bg: 4, shirt: 1, earrings: true}, {eager: true}),
  P('marcus', 'Marcus', 36, 'man', 'Bayview', 'everyone', 25, 60, 'Walking buddies', ['Running', 'Cycling', 'Volunteering', 'Coffee'],
    [['Ideal Saturday with a dog', 'An easy loop around Heron\'s Head Park. Senior pace is my pace.'], ['Let\'s talk about', 'Your best "my dog did a weird thing" story.']],
    {skin: 4, hair: 'buzz', hairColor: 0, bg: 2, shirt: 6}),
  P('june', 'June', 68, 'woman', 'Outer Sunset', 'everyone', 35, 99, 'Just open to meeting people', ['Gardening', 'Books', 'Volunteering', 'Dog walks'],
    [['The dog I grew up with', 'Rufus, a collie mix who walked me to school every day.'], ['After work you can find me', 'Retired! So: in the garden, or at the library sale.']],
    {skin: 0, hair: 'bob', hairColor: 5, bg: 3, shirt: 4, glasses: true}, {eager: true}),
  P('theo', 'Theo', 29, 'nonbinary', 'Haight-Ashbury', 'everyone', 22, 50, 'New to SF, building a crew', ['Art museums', 'Film', 'Thrifting', 'Coffee'],
    [['A friend would describe me as', 'Calm, curious, always has snacks.'], ['Let\'s talk about', 'The best dog in a movie. I have a ranked list.']],
    {skin: 1, hair: 'curly', hairColor: 2, bg: 5, shirt: 3, glasses: true}),
  P('rosa', 'Rosa', 52, 'woman', 'Excelsior', 'women', 30, 75, 'Fellow adopters to swap tips with', ['Cooking', 'Gardening', 'Dog walks', 'Live music'],
    [['The dog I grew up with', 'Chispa, a chihuahua who ran the whole house.'], ['Ideal Saturday with a dog', 'Farmers market in the morning, porch in the afternoon.']],
    {skin: 2, hair: 'long', hairColor: 0, bg: 4, shirt: 7, earrings: true}),
  P('kenji', 'Kenji', 41, 'man', 'Inner Richmond', 'everyone', 25, 65, 'Walking buddies', ['Photography', 'Beach days', 'Coffee', 'Hiking'],
    [['After work you can find me', 'At Ocean Beach, trying to photograph a dog mid-zoomie.'], ['Let\'s talk about', 'Lenses, tide charts, dumplings.']],
    {skin: 1, hair: 'short', hairColor: 0, bg: 0, shirt: 2, glasses: true}, {shy: true}),
  P('alicia', 'Alicia', 34, 'woman', 'Potrero Hill', 'everyone', 25, 55, 'Just open to meeting people', ['Yoga', 'Trivia', 'Wine', 'Brunch'],
    [['A friend would describe me as', 'Will remember your dog\'s name before yours. Sorry in advance.'], ['I moved here for', 'Grad school. Twelve years ago.']],
    {skin: 3, hair: 'bob', hairColor: 0, bg: 1, shirt: 4}, {shy: true}),
  P('sam', 'Sam', 25, 'nonbinary', 'Temescal, Oakland', 'everyone', 21, 40, 'New to SF, building a crew', ['Board games', 'Climbing', 'Live music', 'Volunteering'],
    [['Ideal Saturday with a dog', 'Lake Merritt loop, then board games with the dog on the couch.'], ['Let\'s talk about', 'Co-op games where everyone wins.']],
    {skin: 0, hair: 'short', hairColor: 6, bg: 3, shirt: 5, earrings: true}),
  P('walter', 'Walter', 71, 'man', 'Glen Park', 'everyone', 40, 99, 'Walking buddies', ['Books', 'Dog walks', 'Live music', 'Volunteering'],
    [['The dog I grew up with', 'Duke, a basset hound with ears longer than my arms.'], ['After work you can find me', 'Glen Canyon in the morning, jazz on the radio at night.']],
    {skin: 5, hair: 'bald', hairColor: 5, bg: 2, shirt: 6, glasses: true, beard: true}),
  P('nadia', 'Nadia', 39, 'woman', 'Dogpatch', 'everyone', 27, 60, 'Volunteering partners', ['Running', 'Brunch', 'Volunteering', 'Cooking'],
    [['A friend would describe me as', 'Early riser, planner, first to show up.'], ['Let\'s talk about', 'Which shelters need volunteers this month.']],
    {skin: 2, hair: 'bun', hairColor: 1, bg: 5, shirt: 0}),
  P('chris', 'Chris', 47, 'man', 'Castro', 'everyone', 30, 70, 'Fellow adopters to swap tips with', ['Film', 'Cooking', 'Hiking', 'Wine'],
    [['The dog I grew up with', 'Two dachshunds, Salt and Pepper. Pepper was in charge.'], ['Ideal Saturday with a dog', 'Twin Peaks at sunrise, then pancakes.']],
    {skin: 0, hair: 'short', hairColor: 3, bg: 1, shirt: 7}, {shy: true}),
  P('imani', 'Imani', 30, 'woman', 'Hayes Valley', 'everyone', 23, 50, 'Walking buddies', ['Live music', 'Art museums', 'Coffee', 'Yoga'],
    [['After work you can find me', 'Hayes Valley, coffee in hand, petting every dog that allows it.'], ['I moved here for', 'A design job and a very small apartment.']],
    {skin: 4, hair: 'curly', hairColor: 0, bg: 4, shirt: 3, earrings: true}),
  P('luis', 'Luis', 33, 'man', 'Outer Sunset', 'everyone', 24, 55, 'Just open to meeting people', ['Beach days', 'Cooking', 'Cycling', 'Board games'],
    [['Ideal Saturday with a dog', 'Fort Funston, then fish tacos.'], ['Let\'s talk about', 'Your dream dog name. Mine is Chorizo.']],
    {skin: 2, hair: 'short', hairColor: 0, bg: 0, shirt: 1, beard: true}),
];
// Deterministic "liked dogs" for each fictional person, drawn from the current dog list.
function seeded(seed) { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
let fLikes = null;
function fictionalLikes(f) {
  if (!fLikes) {
    fLikes = {};
    const pool = DD.pets.filter(p => (p.photos || []).length).map(p => p.uid).sort();
    const mv = pool.filter(u => u.startsWith('muttville:')), other = pool.filter(u => !u.startsWith('muttville:'));
    FICTIONAL.forEach(x => {
      const r = seeded(x.id), pick = (arr, n) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
      fLikes[x.id] = [...pick(mv, 12), ...pick(other, 6)];
    });
  }
  return fLikes[f.id] || [];
}

/* ---------------- people ---------------- */
// A real person's id is a random key per account (never the email), so nothing identifying goes into shared data.
const myKey = () => DD.S && !DD.S.expired ? DD.personKey(DD.S.email) : null;
const me = () => myKey() ? 'u:' + myKey() : null;
const myProfile = () => me() ? get('profiles')[myKey()] || null : null;
const optedIn = () => !!myProfile()?.optIn;
function realPeople() {
  return Object.entries(get('profiles')).filter(([k, p]) => p.optIn && !p.paused && 'u:' + k !== me()).map(([k, p]) => ({...p, id: 'u:' + k, likes: p.likes || []}));
}
function person(id) {
  if (!id) return null;
  if (id.startsWith('f:')) { const f = FICTIONAL.find(x => x.id === id); return f ? {...f, likes: fictionalLikes(f)} : null; }
  const p = get('profiles')[id.slice(2)];
  if (!p) return null;
  return {...p, id, likes: id === me() ? DD.sw.liked : (p.likes || [])};
}
const everyone = () => [...FICTIONAL.map(f => ({...f, likes: fictionalLikes(f)})), ...realPeople()];
const avatarHTML = (p, cls = '') => `<span class="pk-av ${cls}">${p.photo ? `<img src="${esc(p.photo)}" alt="">` : avatarSVG(p.avatar || {skin: 0, hair: 'short', hairColor: 0, bg: 0, shirt: 0})}</span>`;
const linkKey = (a, b) => [a, b].sort().join('|');
const blockedBetween = (a, b) => get('blocks').some(x => (x.by === a && x.who === b) || (x.by === b && x.who === a));
const wants = (pref, g) => pref === 'everyone' || (pref === 'women' && g === 'woman') || (pref === 'men' && g === 'man') || (pref === 'nonbinary' && g === 'nonbinary');
const sharedDogs = (a, b) => { const s = new Set(b.likes); return a.likes.filter(u => s.has(u) && DD.byId(u)); };
const dogNames = ids => {
  const n = ids.map(DD.byId).filter(Boolean).map(p => p.name);
  if (n.length <= 2) return n.join(' and ');
  return `${n.slice(0, 2).join(', ')} and ${plural(n.length - 2, 'more dog')}`;
};
function compatible(a, b) {
  return wants(a.meet, b.gender) && wants(b.meet, a.gender) && b.age >= a.ageMin && b.age <= a.ageMax && a.age >= b.ageMin && a.age <= b.ageMax;
}
function suggestions() {
  const mine = person(me());
  if (!mine) return [];
  const links = get('links'), passed = new Set(get('passes')[me()] || []);
  return everyone().filter(o => o.id !== mine.id && !passed.has(o.id) && !links[linkKey(mine.id, o.id)] && !blockedBetween(mine.id, o.id) && compatible(mine, o))
    .map(o => ({o, shared: sharedDogs(mine, o), common: (o.interests || []).filter(i => (mine.interests || []).includes(i))}))
    .filter(x => x.shared.length)
    .sort((x, y) => y.shared.length - x.shared.length || y.common.length - x.common.length);
}
function myLinks() {
  const m = me(), links = get('links');
  return Object.entries(links).filter(([k]) => k.split('|').includes(m)).map(([k, l]) => ({...l, key: k, other: k.split('|').find(x => x !== m)}))
    .filter(l => !blockedBetween(m, l.other) && person(l.other));
}
const incoming = () => myLinks().filter(l => l.status === 'pending' && l.from !== me());
const outgoing = () => myLinks().filter(l => l.status === 'pending' && l.from === me());
const connections = () => myLinks().filter(l => l.status === 'connected');

function setLink(a, b, patch) {
  const links = get('links'), k = linkKey(a, b);
  links[k] = Object.assign(links[k] || {from: a, at: Date.now()}, patch);
  put('links', links);
  return links[k];
}
// Simulated replies from fictional people. Most say hi back a few seconds later; a few never answer.
function settleFictional() {
  const links = get('links'); let changed = false;
  for (const [k, l] of Object.entries(links)) {
    if (!k.split('|').includes(me())) continue;
    if (l.status === 'pending' && l.respondAt && Date.now() >= l.respondAt) { l.status = 'connected'; l.connectedAt = l.respondAt; delete l.respondAt; changed = true; l.notify = true; }
  }
  const ms = get('meetups');
  for (const m of ms) {
    if (![m.a, m.b].includes(me())) continue;
    if (m.status === 'awaiting' && m.respondAt && Date.now() >= m.respondAt) {
      const other = [m.a, m.b].find(x => x.startsWith('f:') && !m.paid[x]);
      if (other) m.paid[other] = {at: m.respondAt, amount: FEE, card: 'demo'};
      m.status = 'booked'; delete m.respondAt; m.notify = true; changed = true;
    }
  }
  if (changed) { put('links', links); put('meetups', ms); }
  return changed;
}
// When you opt in, a couple of fictional people who liked the same dogs have already said hi.
function seedIncoming() {
  const mine = person(me());
  if (!mine) return;
  const links = get('links');
  FICTIONAL.filter(f => f.eager).forEach(f => {
    const o = {...f, likes: fictionalLikes(f)}, k = linkKey(mine.id, f.id);
    if (!links[k] && compatible(mine, o) && sharedDogs(mine, o).length && !blockedBetween(mine.id, f.id)) links[k] = {from: f.id, at: Date.now() - 36e5 * (1 + Math.random() * 20), status: 'pending'};
  });
  put('links', links);
}

/* ---------------- dates and slots ---------------- */
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const t12 = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)}`; };
const slotEnd = t => { const [h, m] = t.split(':').map(Number); const e = h * 60 + m + 30; return `${pad(Math.floor(e / 60))}:${pad(e % 60)}`; };
const whenTxt = (day, t) => `${parseDay(day).toLocaleDateString(undefined, {weekday: 'short', month: 'short', day: 'numeric'})} · ${t12(t)}–${t12(slotEnd(t))} PM`;
const slotStart = (day, t) => { const d = parseDay(day); const [h, m] = t.split(':').map(Number); d.setHours(h, m, 0, 0); return d; };
function meetupDays() {
  const out = [], d = new Date(); d.setHours(0, 0, 0, 0);
  for (let i = 0; i < settings().weeksAhead * 7 + 1; i++) {
    const x = new Date(d.getTime() + i * 864e5);
    if (DAYS.includes(x.getDay()) && SLOTS.some(t => slotStart(ymd(x), t) > new Date(Date.now() + 2 * 36e5))) out.push(ymd(x));
  }
  return out;
}
const active = m => m.status === 'booked' || m.status === 'awaiting';
// Why a slot can't be booked (null = available). Checks venue capacity, per-dog caps and the people's own bookings.
function slotProblem(day, t, dogs, a, b, ignoreId) {
  if (slotStart(day, t) <= new Date(Date.now() + 2 * 36e5)) return 'Too soon';
  const venue = shelterKey(dogs[0] || 'muttville');
  const ms = get('meetups').filter(m => active(m) && m.id !== ignoreId && m.day === day);
  if (ms.filter(m => m.time === t && (m.venue || 'muttville') === venue).length >= settings().slotCapacity) return 'Full';
  for (const u of dogs) {
    const dm = ms.filter(m => m.dogs.includes(u));
    if (dm.some(m => m.time === t)) return `${DD.byId(u)?.name || 'Dog'} is booked`;
    if (dm.length >= settings().perDogPerEvening) return `${DD.byId(u)?.name || 'Dog'} has had enough visitors that evening`;
  }
  if (ms.some(m => m.time === t && [m.a, m.b].some(x => x === a || x === b))) return 'You already have a meetup then';
  return null;
}
const dogVetoed = u => !!get('dogs')[u]?.veto;

/* ---------------- sample bookings for the staff view ---------------- */
function seedSamples() {
  if (get('meta').seeded || !DD.pets.length || !DDStore.loadedAll || DDStore.canWrite === false) return;
  const days = meetupDays(), ms = get('meetups');
  const pairs = [['maya', 'imani'], ['daniel', 'chris'], ['june', 'walter'], ['priya', 'sam'], ['nadia', 'marcus'], ['rosa', 'alicia'], ['theo', 'luis']];
  pairs.forEach(([x, y], i) => {
    const a = FICTIONAL.find(f => f.id === 'f:' + x), b = FICTIONAL.find(f => f.id === 'f:' + y);
    const want = i % 3 === 2 ? 'sfspca' : 'muttville';
    const sh = sharedDogs({likes: fictionalLikes(a)}, {likes: fictionalLikes(b)}).filter(u => shelterKey(u) === want);
    const dogs = (sh.length ? sh : fictionalLikes(a).filter(u => shelterKey(u) === want)).slice(0, 1 + (i % 2));
    const day = days[Math.min(days.length - 1, Math.floor(i / 2))], time = SLOTS[i % SLOTS.length];
    if (!day || !dogs.length) return;
    ms.push({id: uid(), a: a.id, b: b.id, dogs, venue: want, day, time, status: 'booked', proposedBy: a.id, sample: true, createdAt: Date.now() - 864e5 * (1 + i),
      paid: {[a.id]: {at: Date.now() - 864e5, amount: FEE, card: 'demo'}, [b.id]: {at: Date.now() - 864e5, amount: FEE, card: 'demo'}}});
  });
  put('meetups', ms); put('meta', Object.assign(get('meta'), {seeded: {at: Date.now()}}));
}

/* ---------------- rendering: People tab ---------------- */
let tab = 'discover', idx = 0;
const NEED_LIKES = `<div class="empty pk-empty"><h2>Like a few dogs first</h2><p>We suggest people who liked the same dogs you did. Swipe right on some dogs, then come back.</p><button class="btn" data-go="meet">Meet the dogs</button></div>`;
function render() {
  const el = $('#people');
  if (!el || !optedIn()) return;
  settleFictional();
  const inc = incoming(), con = connections(), sug = suggestions();
  updateBadge();
  const mp = myProfile();
  el.innerHTML = `<div class="pk-seg" role="tablist">
      <button data-pktab="discover" aria-selected="${tab === 'discover'}">Discover</button>
      <button data-pktab="requests" aria-selected="${tab === 'requests'}">Said hi${inc.length ? `<b>${inc.length}</b>` : ''}</button>
      <button data-pktab="connections" aria-selected="${tab === 'connections'}">Connected${con.length ? `<i>${con.length}</i>` : ''}</button>
    </div>
    ${mp.paused ? `<div class="pk-note">You're paused, so new people won't see you. <button class="link" data-pkresume>Resume</button></div>` : ''}
    <div class="pk-body scroller" id="pkBody"></div>`;
  const note = document.createElement('p'); note.className = 'note pk-sync ' + DDStore.status; note.textContent = DDStore.statusText();
  el.appendChild(note);
  const body = $('#pkBody');
  if (tab === 'discover') {
    if (!DD.sw.liked.length) { body.innerHTML = NEED_LIKES; return; }
    if (idx >= sug.length) idx = 0;
    const s = sug[idx];
    body.innerHTML = s ? `<p class="pk-count">${plural(sug.length, 'person', 'people')} liked the same dogs as you</p>${profileCard(s.o, s.shared, s.common)}
        <div class="pk-acts sticky"><button class="btn ghost" data-pkpass="${esc(s.o.id)}">Not now</button><button class="btn" data-pkhi="${esc(s.o.id)}">Say hi</button></div>
        <p class="note">If you both say hi, you're connected and can plan a meetup at the dogs' shelter.</p>`
      : `<div class="empty pk-empty"><h2>That's everyone for now</h2><p>${outgoing().length ? `You said hi to ${plural(outgoing().length, 'person', 'people')}. ` : ''}Like more dogs to meet more people. New people join every week.</p><button class="btn" data-go="meet">Meet more dogs</button>${(get('passes')[me()] || []).length ? '<button class="btn ghost" data-pkunpass>Show people I skipped</button>' : ''}</div>`;
  } else if (tab === 'requests') {
    const out = outgoing();
    body.innerHTML = (inc.length ? inc.map(l => { const o = person(l.other), sh = sharedDogs(person(me()), o); return rowHTML(o, sh, `<span class="pk-st">Said hi ${ago(l.at)}</span>`,
      `<button class="chip" data-pkview="${esc(o.id)}">View profile</button><button class="chip x" data-pkdecline="${esc(o.id)}">Not now</button><button class="chip pk-go" data-pkaccept="${esc(o.id)}">Say hi back</button>`); }).join('')
      : `<div class="empty pk-empty"><h2>No one yet</h2><p>When someone who liked the same dogs says hi, they show up here.</p></div>`) +
      (out.length ? `<h3 class="pk-h">Waiting on them</h3>` + out.map(l => { const o = person(l.other); return rowHTML(o, sharedDogs(person(me()), o), `<span class="pk-st">You said hi ${ago(l.at)}</span>`, `<button class="chip" data-pkview="${esc(o.id)}">View profile</button>`); }).join('') : '');
  } else {
    body.innerHTML = con.length ? con.map(l => connRow(l)).join('') : `<div class="empty pk-empty"><h2>No connections yet</h2><p>When you and someone else both say hi, you can book a meetup with the dogs you both liked, at their shelter.</p><button class="btn" data-pktab="discover">Discover people</button></div>`;
  }
}
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : `${Math.round(m / 1440)} days ago`; };
function dogStrip(ids, max = 6) {
  return `<div class="pk-dogs">${ids.slice(0, max).map(u => { const p = DD.byId(u); return p ? `<button class="pk-dog" data-pkdog="${esc(u)}"><img src="${esc(p.photos[0])}" alt=""><span>${esc(p.name)}</span></button>` : ''; }).join('')}${ids.length > max ? `<span class="pk-more">+${ids.length - max}</span>` : ''}</div>`;
}
const GENDER = {woman: 'Woman', man: 'Man', nonbinary: 'Nonbinary'};
function profileCard(o, shared, common = []) {
  return `<article class="pk-card">
    <div class="pk-hero">${avatarHTML(o, 'big')}
      <div class="pk-badges">${o.fictional ? '<span class="pk-b sample">Sample profile</span>' : ''}${o.phoneVerified ? '<span class="pk-b ok">✓ Phone verified</span>' : ''}</div>
      <button class="pk-menu" data-pkmenu="${esc(o.id)}" aria-label="Report or block ${esc(o.name)}">•••</button>
      <div class="pk-name"><h2>${esc(o.name)}, ${esc(o.age)}</h2><p>${esc(o.hood || '')}</p></div></div>
    <div class="pk-sec pk-shared"><h3>You both liked ${esc(dogNames(shared))}</h3>${dogStrip(shared)}</div>
    ${o.looking ? `<div class="pk-sec"><h4>Here for</h4><p class="pk-look">${esc(o.looking)}</p></div>` : ''}
    ${(o.prompts || []).filter(p => p[1]).map(([q, a]) => `<div class="pk-sec pk-prompt"><h4>${esc(q)}</h4><p>${esc(a)}</p></div>`).join('')}
    ${(o.interests || []).length ? `<div class="pk-sec"><h4>Interests</h4><div class="pk-tags">${o.interests.map(i => `<span class="${common.includes(i) ? 'on' : ''}">${esc(i)}</span>`).join('')}</div></div>` : ''}
  </article>`;
}
function rowHTML(o, shared, status, actions) {
  return `<div class="item pk-row">${avatarHTML(o, 'thumb')}
    <div><h3>${esc(o.name)}, ${esc(o.age)}${o.fictional ? ' <small class="pk-b sample">Sample</small>' : ''}</h3>
      <p class="sub">Both liked ${esc(dogNames(shared)) || 'no dogs in common now'}</p>${status || ''}
      <div class="links">${actions}</div></div></div>`;
}
function meetupFor(other) { const m = me(); return get('meetups').filter(x => [x.a, x.b].includes(m) && [x.a, x.b].includes(other)).sort((a, b) => b.createdAt - a.createdAt)[0]; }
function connRow(l) {
  const o = person(l.other), mine = person(me()), sh = sharedDogs(mine, o), m = meetupFor(o.id);
  let st = '', act = `<button class="chip" data-pkview="${esc(o.id)}">Profile</button>`;
  if (m && m.status === 'booked') { st = `<span class="pk-st ok">Meetup booked: ${esc(whenTxt(m.day, m.time))}</span>`; act += `<button class="chip pk-go" data-pkmeetup="${esc(m.id)}">Meetup details</button>`; }
  else if (m && m.status === 'awaiting' && m.proposedBy === me()) { st = `<span class="pk-st">Waiting for ${esc(o.name)} to confirm ${esc(whenTxt(m.day, m.time))}</span>`; act += `<button class="chip" data-pkmeetup="${esc(m.id)}">Details</button>`; }
  else if (m && m.status === 'awaiting') { st = `<span class="pk-st ok">${esc(o.name)} picked ${esc(whenTxt(m.day, m.time))}</span>`; act += `<button class="chip pk-go" data-pkmeetup="${esc(m.id)}">Review and confirm</button>`; }
  else {
    if (m && m.status === 'vetoed') st = `<span class="pk-st warn">${esc(venueOf(m).short)} cancelled your meetup. You've been refunded.</span>`;
    else if (m && m.status === 'declined') st = `<span class="pk-st warn">${m.declinedBy === me() ? 'You' : esc(o.name)} asked for a different time.</span>`;
    else if (m && m.status === 'cancelled') st = `<span class="pk-st warn">Meetup cancelled. Refunded.</span>`;
    else st = `<span class="pk-st">Connected ${ago(l.connectedAt || l.at)}</span>`;
    act += `<button class="chip pk-go" data-pkbook="${esc(o.id)}">Plan a meetup</button>`;
  }
  return rowHTML(o, sh, st, act);
}
function updateBadge() {
  const t = $('#tabPeople'), b = $('#peopleCount');
  if (!t) return;
  t.hidden = !optedIn();
  if (!optedIn()) return;
  const n = incoming().length + get('meetups').filter(m => m.status === 'awaiting' && m.proposedBy !== me() && [m.a, m.b].includes(me())).length;
  b.hidden = !n; b.textContent = n;
}

/* ---------------- sheets ---------------- */
const sheet = html => { $('#pk2').classList.remove('open'); $('#pkPanel').innerHTML = `<button class="icon-btn close" data-close aria-label="Close">✕</button><div class="pad pk-pad">${html}</div>`; $('#pkPanel').scrollTop = 0; DD.openSheet('#pk'); };
function viewProfile(id) {
  const o = person(id), mine = person(me());
  if (!o) return;
  const k = get('links')[linkKey(me(), id)];
  $('#pk2Panel').innerHTML = `<button class="icon-btn close" data-close aria-label="Close">✕</button><div class="pad pk-pad">${profileCard(o, sharedDogs(mine, o), (o.interests || []).filter(i => (mine.interests || []).includes(i)))}
    ${k?.status === 'pending' && k.from !== me() ? `<div class="pk-acts"><button class="btn ghost" data-pkdecline="${esc(id)}">Not now</button><button class="btn" data-pkaccept="${esc(id)}">Say hi back</button></div>` : ''}</div>`;
  $('#pk2Panel').scrollTop = 0; DD.openSheet('#pk2');
}
function menu(id) {
  const o = person(id);
  sheet(`<h2>${esc(o.name)}</h2><p class="pk-sub">Your safety comes first. ${esc(o.name)} isn't told if you block or report them.</p>
    <div class="pk-stack"><button class="btn ghost block" data-pkreport="${esc(id)}">Report ${esc(o.name)}</button>
    <button class="btn ghost block" data-pkblock="${esc(id)}">Block ${esc(o.name)}</button></div>
    <p class="fine">Blocking hides you from each other everywhere in the app and cancels any meetup you have together, with a full refund.</p>`);
}
const REASONS = ['Fake profile or spam', 'Inappropriate photo or profile', 'Made me feel unsafe', 'May be under 18', 'Behaviour at a meetup', 'Something else'];
function reportForm(id) {
  const o = person(id);
  sheet(`<h2>Report ${esc(o.name)}</h2><p class="pk-sub">The shelters' meetup staff review every report.</p>
    <form id="pkRep"><div class="pk-radios">${REASONS.map((r, i) => `<label><input type="radio" name="r" value="${esc(r)}" ${i ? '' : 'checked'}> ${esc(r)}</label>`).join('')}</div>
    <label class="field"><span>Anything else we should know? (optional)</span><textarea name="note" rows="3" maxlength="500"></textarea></label>
    <label class="pk-check"><input type="checkbox" name="block" checked> Also block ${esc(o.name)}</label>
    <button class="btn block">Send report</button></form>`);
  $('#pkRep').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.target);
    put('reports', [...get('reports'), {id: uid(), by: me(), byName: DD.S.name, who: id, whoName: o.name, reason: f.get('r'), note: f.get('note') || '', at: Date.now(), status: 'open'}]);
    if (f.get('block')) doBlock(id, true);
    DD.closeSheets(); DD.toast('Report sent. Thank you for telling us.', null); render();
  });
}
function doBlock(id, quiet) {
  put('blocks', [...get('blocks'), {by: me(), who: id, at: Date.now()}]);
  put('meetups', get('meetups').map(m => active(m) && [m.a, m.b].includes(me()) && [m.a, m.b].includes(id) ? {...m, status: 'cancelled', cancelledBy: me(), cancelReason: 'block', refunded: true} : m));
  if (!quiet) { DD.closeSheets(); DD.toast(`${person(id)?.name || 'They'} won't see you again`, null); render(); }
}

/* ---------------- booking ---------------- */
let bk = null;
function startBooking(otherId, existing) {
  const o = person(otherId), mine = person(me());
  const sh = sharedDogs(mine, o);
  const either = [...new Set([...mine.likes, ...o.likes])].filter(u => DD.byId(u));
  bk = {other: otherId, step: 'dogs', dogs: [], day: null, time: null, existing};
  const choosable = u => !dogVetoed(u);
  bk.sharedMv = sh.filter(choosable);
  bk.otherMv = either.filter(u => choosable(u) && !sh.includes(u));
  bk.dogs = bk.sharedMv.slice(0, 1);
  bookingStep();
}
function dogPick(u) {
  const p = DD.byId(u), on = bk.dogs.includes(u), foster = /foster/i.test(p.location || '');
  return `<button class="pk-pick ${on ? 'on' : ''}" data-pkpick="${esc(u)}" aria-pressed="${on}"><img src="${esc(p.photos[0])}" alt=""><span><b>${esc(p.name)}</b><small>${esc(VENUES[shelterKey(u)]?.short || '')} · ${esc(DD.facts(p))}${foster ? ' · In foster: Muttville confirms they can come' : ''}${DD.isHospice(p) ? ' · Hospice' : ''}</small></span><i>${on ? '✓' : ''}</i></button>`;
}
function bookingStep() {
  const o = person(bk.other), sp = split();
  const steps = ['dogs', 'time', 'pay'];
  const head = `<div class="pk-steps">${steps.map(s => `<i class="${steps.indexOf(s) <= steps.indexOf(bk.step) ? 'on' : ''}"></i>`).join('')}</div>`;
  if (bk.step === 'dogs') {
    const v = bk.dogs.length ? VENUES[shelterKey(bk.dogs[0])] : null;
    sheet(`${head}<h2>Which dogs should join?</h2><p class="pk-sub">Pick up to ${MAX_DOGS} from the same shelter. You'll meet at that shelter.</p>
      ${v ? `<div class="pk-note">Meeting at ${esc(v.name)}, ${esc(v.addr)}</div>` : ''}
      ${bk.sharedMv.length ? `<h3 class="pk-h">You both liked</h3>${bk.sharedMv.map(dogPick).join('')}` : `<p class="pk-note">You and ${esc(o.name)} don't share an available dog right now. Pick one either of you liked.</p>`}
      ${bk.otherMv.length ? `<details class="more" ${bk.sharedMv.length ? '' : 'open'}><summary>Other dogs one of you liked (${bk.otherMv.length})</summary>${bk.otherMv.map(dogPick).join('')}</details>` : ''}
      <button class="btn block" data-pknext="time" ${bk.dogs.length ? '' : 'disabled'}>Next: pick a time</button>`);
  } else if (bk.step === 'time') {
    const days = meetupDays();
    if (!bk.day || !days.includes(bk.day)) bk.day = days[0];
    sheet(`${head}<h2>Pick a time</h2><p class="pk-sub">Tuesdays and Thursdays, 6 to 8 PM. Each meetup is 30 minutes.</p>
      <div class="pk-days">${days.map(d => { const x = parseDay(d); return `<button class="pk-day ${d === bk.day ? 'on' : ''}" data-pkday="${d}"><small>${x.toLocaleDateString(undefined, {weekday: 'short'})}</small><b>${x.getDate()}</b><small>${x.toLocaleDateString(undefined, {month: 'short'})}</small></button>`; }).join('')}</div>
      <div class="pk-slots">${SLOTS.map(t => { const why = slotProblem(bk.day, t, bk.dogs, me(), bk.other, bk.existing?.id); return `<button class="pk-slot ${bk.time === t ? 'on' : ''}" data-pkslot="${t}" ${why ? 'disabled' : ''}><b>${t12(t)}–${t12(slotEnd(t))} PM</b>${why ? `<small>${esc(why)}</small>` : ''}</button>`; }).join('')}</div>
      <div class="pk-acts"><button class="btn ghost" data-pknext="dogs">Back</button><button class="btn" data-pknext="pay" ${bk.time && !slotProblem(bk.day, bk.time, bk.dogs, me(), bk.other, bk.existing?.id) ? '' : 'disabled'}>Next</button></div>`);
  } else if (bk.step === 'pay') {
    checkout({title: 'Book your meetup', other: o, day: bk.day, time: bk.time, dogs: bk.dogs, cta: `Pay ${money(FEE)} and send to ${o.name}`,
      after: `${o.name} confirms and pays their own ${money(FEE)}. If they don't, you get a full refund.`, back: 'time', onPay: card => {
        const m = {id: uid(), a: me(), b: o.id, dogs: bk.dogs, venue: shelterKey(bk.dogs[0]), day: bk.day, time: bk.time, status: 'awaiting', proposedBy: me(), createdAt: Date.now(), paid: {[me()]: {at: Date.now(), amount: FEE, card}}};
        if (o.fictional) m.respondAt = Date.now() + 4000;
        put('meetups', [...get('meetups'), m]);
        bk = null; done(m);
      }});
  }
}
function checkout({title, other, day, time, dogs, cta, after, back, onPay}) {
  const sp = split(), v = VENUES[shelterKey(dogs[0])] || VENUES.muttville;
  sheet(`${back ? `<div class="pk-steps"><i class="on"></i><i class="on"></i><i class="on"></i></div>` : ''}<h2>${esc(title)}</h2>
    <div class="pk-sum">${avatarHTML(other, 'thumb')}<div><b>${esc(whenTxt(day, time))}</b><p>With ${esc(other.name)} and ${esc(dogNames(dogs))}</p><p>${esc(v.name)}, ${esc(v.addr)}</p></div></div>
    <div class="pk-bill"><div><span>Donation to ${esc(v.short)}</span><b>${money(sp.muttville)}</b></div><div><span>Service charge (keeps the app running)</span><b>${money(sp.service)}</b></div><div class="tot"><span>You pay</span><b>${money(FEE)}</b></div></div>
    <div class="demo-bar"><span>Demo checkout. No card is charged.</span></div>
    <form id="pkPay" class="pk-card-form">
      <label class="field"><span>Card number</span><input name="cc" inputmode="numeric" value="4242 4242 4242 4242" autocomplete="off"></label>
      <div class="pk-2"><label class="field"><span>Expiry</span><input name="exp" value="12/29" autocomplete="off"></label><label class="field"><span>CVC</span><input name="cvc" value="123" inputmode="numeric" autocomplete="off"></label></div>
      <button class="btn block">${esc(cta)}</button></form>
    <p class="fine" style="text-align:left">${esc(after)} Cancel at least 24 hours ahead for a full refund. If the shelter has to cancel, you're refunded automatically.</p>
    ${back ? `<p class="fine"><button class="link" data-pknext="${back}">Back</button></p>` : ''}`);
  $('#pkPay').addEventListener('submit', e => {
    e.preventDefault();
    const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = 'Processing…';
    const last4 = String(new FormData(e.target).get('cc')).replace(/\D/g, '').slice(-4) || '4242';
    setTimeout(() => onPay('•••• ' + last4), 900);
  });
}
function done(m) {
  const o = person([m.a, m.b].find(x => x !== me()));
  const booked = m.status === 'booked';
  sheet(`<div class="pk-done"><div class="pk-pair">${avatarHTML(person(me()), 'mid')}${m.dogs.slice(0, 2).map(u => `<span class="pk-av mid"><img src="${esc(DD.byId(u).photos[0])}" alt=""></span>`).join('')}${avatarHTML(o, 'mid')}</div>
    <h2>${booked ? "You're booked" : 'Request sent'}</h2>
    <p>${booked ? `See you at ${esc(venueOf(m).short)} on ${esc(whenTxt(m.day, m.time))}.` : `Paid ${money(FEE)}. We'll tell you when ${esc(o.name)} confirms.`}</p>
    <button class="btn block" data-pkmeetup="${esc(m.id)}">Meetup details</button><button class="btn ghost block" data-close>Done</button></div>`);
  render();
}
function meetupSheet(id) {
  settleFictional();
  const m = get('meetups').find(x => x.id === id);
  if (!m) return;
  const o = person([m.a, m.b].find(x => x !== me())), mineConfirm = m.status === 'awaiting' && m.proposedBy !== me();
  const st = {booked: 'Booked', awaiting: m.proposedBy === me() ? `Waiting for ${o.name} to confirm` : `${o.name} picked this time`, vetoed: `Cancelled by ${venueOf(m).short} (refunded)`, cancelled: 'Cancelled (refunded)', declined: 'Declined'}[m.status];
  sheet(`<h2>Meetup with ${esc(o.name)}</h2><p class="pk-sub">${esc(st)}</p>
    <div class="pk-sum">${avatarHTML(o, 'thumb')}<div><b>${esc(whenTxt(m.day, m.time))}</b><p>${esc(venueOf(m).name)}<br>${esc(venueOf(m).addr)}</p></div></div>
    <h3 class="pk-h">With</h3>${m.dogs.map(u => { const p = DD.byId(u); return p ? `<button class="pk-pick" data-pkdog="${esc(u)}"><img src="${esc(p.photos[0])}" alt=""><span><b>${esc(p.name)}</b><small>${esc(DD.facts(p))}</small></span></button>` : ''; }).join('')}
    ${m.status === 'vetoed' && m.vetoReason ? `<p class="pk-note">Note from ${esc(venueOf(m).short)}: ${esc(m.vetoReason)}</p>` : ''}
    ${m.status === 'booked' || m.status === 'awaiting' ? `<h3 class="pk-h">What to expect</h3><ul class="pk-list">
      <li>Check in at the front desk a few minutes early. Staff will introduce you to each other and to the dogs.</li>
      <li>You'll have 30 minutes in the meet area. Shelter staff are nearby the whole time.</li>
      <li>First meetups happen only at the shelter. What you do after that is up to you.</li>
      <li>Fell for one of the dogs? Tell staff. They'll walk you through adopting.</li></ul>` : ''}
    <h3 class="pk-h">Payment</h3><p class="pk-pay">${m.paid[me()] ? `You paid ${money(FEE)} (${esc(m.paid[me()].card)})${['vetoed', 'cancelled', 'declined'].includes(m.status) ? ', refunded' : ''}.` : 'Not paid yet.'}</p>
    ${mineConfirm ? `<div class="pk-acts"><button class="btn ghost" data-pkdeclinemeet="${esc(m.id)}">Different time</button><button class="btn" data-pkconfirm="${esc(m.id)}">Confirm and pay ${money(FEE)}</button></div>` : ''}
    ${active(m) && !mineConfirm ? `<p class="fine"><button class="link" data-pkcancel="${esc(m.id)}">Cancel this meetup</button></p>` : ''}`);
}

/* ---------------- opt-in onboarding ---------------- */
const INTERESTS = ['Dog walks', 'Hiking', 'Coffee', 'Cooking', 'Board games', 'Live music', 'Running', 'Yoga', 'Gardening', 'Photography', 'Books', 'Volunteering', 'Beach days', 'Brunch', 'Film', 'Cycling', 'Climbing', 'Art museums', 'Trivia', 'Wine', 'Thrifting'];
const LOOKING = ['Walking buddies', 'New to SF, building a crew', 'Fellow adopters to swap tips with', 'Volunteering partners', 'Just open to meeting people'];
const PROMPTS = ['Ideal Saturday with a dog', 'The dog I grew up with', 'After work you can find me', 'A friend would describe me as', 'Let\'s talk about', 'I moved here for'];
const HOODS = ['Bayview', 'Bernal Heights', 'Castro', 'Dogpatch', 'Excelsior', 'Glen Park', 'Haight-Ashbury', 'Hayes Valley', 'Inner Richmond', 'Inner Sunset', 'Marina', 'Mission', 'Nob Hill', 'Noe Valley', 'North Beach', 'Outer Richmond', 'Outer Sunset', 'Pacific Heights', 'Potrero Hill', 'SoMa', 'Tenderloin', 'Western Addition', 'East Bay', 'North Bay', 'Peninsula'];
let ob = null;
function startOptIn(edit) {
  const cur = myProfile();
  ob = {step: edit ? 1 : 0, edit: !!edit, d: Object.assign({phone: LS.get('ddf.pack.phone.' + myKey(), ''), name: DD.S.name || '', age: '', gender: '', hood: '', meet: 'everyone', ageMin: 21, ageMax: 99, looking: '', interests: [], prompts: [[PROMPTS[0], ''], [PROMPTS[2], '']], photo: null, avatar: randomAvatar(), phone: '', phoneVerified: false, agreed: false}, cur || {})};
  obStep();
}
const OB_STEPS = 5;
function obHead() { return `<div class="pk-steps">${Array.from({length: OB_STEPS}, (_, i) => `<i class="${i < ob.step ? 'on' : ''}"></i>`).join('')}</div>`; }
function obStep() {
  const d = ob.d, sp = split();
  if (ob.step === 0) {
    sheet(`<div class="pk-intro"><div class="pk-pair">${FICTIONAL.slice(0, 3).map(f => avatarHTML(f, 'mid')).join('')}</div>
      <h2>Meet people who fell for the same dog</h2>
      <p class="pk-sub">Liking the same dog says more than most profiles do, and it gives you something to talk about.</p>
      <ol class="pk-how"><li><span><b>We suggest people</b> who liked at least one of the same dogs as you.</span></li>
      <li><span><b>If you both say hi</b>, you're connected.</span></li>
      <li><span><b>Meet for 30 minutes at the dogs' shelter</b>, Muttville or the SF SPCA, on a Tuesday or Thursday evening. Staff are there the whole time.</span></li></ol>
      <div class="pk-note">Joining is free. Booking a meetup is ${money(FEE)} per person: ${money(sp.muttville)} goes to the shelter you visit and ${money(sp.service)} keeps the app running.</div>
      <button class="btn block" data-obnext>Set up my profile</button>
      <p class="fine">Only people who also opt in can see your profile. You can pause or delete it any time.</p></div>`);
  } else if (ob.step === 1) {
    sheet(`${obHead()}<h2>The basics</h2>
      <div class="pk-photo">${avatarHTML(d, 'big')}<div class="pk-photo-btns">
        <label class="chip"><input type="file" accept="image/*" id="obFile" hidden>Upload a photo</label>
        <button class="chip" data-obav>${d.photo ? 'Use a cartoon instead' : 'Try another cartoon'}</button></div></div>
      <p class="fine" style="text-align:left;margin-top:0">A real photo helps people recognize you at the shelter. A cartoon is fine too.</p>
      <label class="field"><span>First name</span><input id="obName" maxlength="30" value="${esc(d.name)}"></label>
      <div class="pk-2"><label class="field"><span>Age</span><input id="obAge" type="number" min="18" max="110" inputmode="numeric" value="${esc(d.age)}"></label>
      <label class="field"><span>Neighborhood</span><select id="obHood"><option value="">Choose</option>${HOODS.map(h => `<option ${h === d.hood ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select></label></div>
      <div class="field"><span>Gender</span><div class="pk-opts" data-obradio="gender">${Object.entries(GENDER).map(([k, v]) => `<button class="${d.gender === k ? 'on' : ''}" data-v="${k}">${v}</button>`).join('')}</div></div>
      <p class="err" id="obErr" hidden></p>
      <button class="btn block" data-obnext>Next</button>`);
    $('#obFile').addEventListener('change', e => { const f = e.target.files[0]; if (f) resize(f).then(u => { saveOb1(); d.photo = u; obStep(); }); });
  } else if (ob.step === 2) {
    sheet(`${obHead()}<h2>Who you'd like to meet</h2>
      <div class="field"><span>Show me</span><div class="pk-opts" data-obradio="meet">${[['everyone', 'Everyone'], ['women', 'Women'], ['men', 'Men'], ['nonbinary', 'Nonbinary people']].map(([k, v]) => `<button class="${d.meet === k ? 'on' : ''}" data-v="${k}">${v}</button>`).join('')}</div></div>
      <div class="pk-2"><label class="field"><span>Ages from</span><input id="obMin" type="number" min="18" max="110" value="${esc(d.ageMin)}"></label><label class="field"><span>to</span><input id="obMax" type="number" min="18" max="110" value="${esc(d.ageMax)}"></label></div>
      <div class="field"><span>I'm here for</span><div class="pk-opts col" data-obradio="looking">${LOOKING.map(v => `<button class="${d.looking === v ? 'on' : ''}" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div></div>
      <p class="err" id="obErr" hidden></p>
      <div class="pk-acts"><button class="btn ghost" data-obback>Back</button><button class="btn" data-obnext>Next</button></div>`);
  } else if (ob.step === 3) {
    sheet(`${obHead()}<h2>A bit about you</h2>
      <div class="field"><span>Interests (pick up to 5)</span><div class="pk-opts" data-obmulti="interests">${INTERESTS.map(v => `<button class="${d.interests.includes(v) ? 'on' : ''}" data-v="${esc(v)}">${esc(v)}</button>`).join('')}</div></div>
      ${d.prompts.map(([q, a], i) => `<div class="pk-pq"><select data-obq="${i}">${PROMPTS.map(p => `<option ${p === q ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select><textarea data-oba="${i}" rows="2" maxlength="140" placeholder="Your answer">${esc(a)}</textarea></div>`).join('')}
      <p class="err" id="obErr" hidden></p>
      <div class="pk-acts"><button class="btn ghost" data-obback>Back</button><button class="btn" data-obnext>Next</button></div>`);
  } else if (ob.step === 4) {
    sheet(`${obHead()}<h2>Verify your phone</h2><p class="pk-sub">Everyone who meets people here verifies a phone number. We never show it to anyone.</p>
      ${d.phoneVerified ? `<div class="pk-note ok">✓ ${esc(d.phone)} is verified.</div><div class="pk-acts"><button class="btn ghost" data-obback>Back</button><button class="btn" data-obnext>Next</button></div>`
      : `<label class="field"><span>Mobile number</span><input id="obPhone" type="tel" inputmode="tel" placeholder="(415) 555-0123" value="${esc(d.phone)}"></label>
      <div id="obCode" ${ob.code ? '' : 'hidden'}><div class="demo-bar"><span>Demo mode: your code is ${esc(ob.code || '')}. No text is sent.</span></div><label class="field" style="margin-top:10px"><span>6-digit code</span><input id="obCodeIn" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label></div>
      <p class="err" id="obErr" hidden></p>
      <div class="pk-acts"><button class="btn ghost" data-obback>Back</button><button class="btn" data-obphone>${ob.code ? 'Verify' : 'Send code'}</button></div>`}`);
  } else if (ob.step === 5) {
    sheet(`${obHead()}<h2>Our ground rules</h2>
      <ul class="pk-list"><li>You're 18 or older and you are who your profile says.</li><li>Be kind. No means no, and "just friends" means just friends.</li>
      <li>First meetups happen only at the dogs' shelter during meetup hours, with staff nearby.</li><li>The dogs' comfort comes first. Staff can end or cancel a meetup at any time.</li>
      <li>Report anyone who makes you uncomfortable. Block them with one tap.</li></ul>
      <label class="pk-check"><input type="checkbox" id="obAgree" ${d.agreed ? 'checked' : ''}> I agree</label>
      <p class="err" id="obErr" hidden></p>
      <div class="pk-acts"><button class="btn ghost" data-obback>Back</button><button class="btn" data-obfinish>${ob.edit ? 'Save' : 'Start meeting people'}</button></div>`);
  }
}
function obErr(m) { const e = $('#obErr'); if (e) { e.textContent = m; e.hidden = false; } return false; }
function saveOb1() { const d = ob.d; if ($('#obName')) { d.name = $('#obName').value.trim(); d.age = +$('#obAge').value || ''; d.hood = $('#obHood').value; } }
function obValidate() {
  const d = ob.d;
  if (ob.step === 1) { saveOb1(); if (!d.name) return obErr('Add your first name.'); if (!(d.age >= 18 && d.age <= 110)) return obErr('You need to be 18 or older to meet people here.'); if (!d.gender) return obErr('Choose a gender. It only affects who sees you.'); if (!d.hood) return obErr('Choose a neighborhood.'); }
  if (ob.step === 2) { d.ageMin = +$('#obMin').value || 18; d.ageMax = +$('#obMax').value || 110; if (d.ageMin < 18) d.ageMin = 18; if (d.ageMax < d.ageMin) return obErr('Check the age range.'); if (!d.looking) return obErr('Pick what you\'re here for.'); }
  if (ob.step === 3) { saveOb3(); if (!d.interests.length) return obErr('Pick at least one interest.'); if (!d.prompts.some(p => p[1].trim())) return obErr('Answer at least one prompt.'); }
  if (ob.step === 4 && !d.phoneVerified) return obErr('Verify your phone to continue.');
  return true;
}
function saveOb3() { $$('[data-oba]').forEach(t => { ob.d.prompts[+t.dataset.oba][1] = t.value; }); $$('[data-obq]').forEach(s => { ob.d.prompts[+s.dataset.obq][0] = s.value; }); }
function finishOptIn() {
  if (!$('#obAgree').checked) return obErr('Please agree to the ground rules.');
  const all = get('profiles'), was = all[myKey()];
  const {phone, ...shared} = ob.d; // the phone number stays on this device
  LS.set('ddf.pack.phone.' + myKey(), phone);
  all[myKey()] = Object.assign({}, shared, {agreed: true, optIn: true, paused: false, likes: [...DD.sw.liked], created: was?.created || Date.now(), updated: Date.now()});
  put('profiles', all);
  DD.Track.log(ob.edit ? 'people_profile_edit' : 'people_optin');
  const edit = ob.edit; ob = null;
  if (!edit) { seedIncoming(); tab = 'discover'; idx = 0; }
  DD.closeSheets(); updateBadge(); DD.renderList();
  DD.showTab('people');
  if (!edit) DD.toast('You\'re in. Here are people who liked the same dogs.', null);
}
function resize(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 360; c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 360, 360); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', .82)); };
    img.onerror = rej; img.src = url;
  });
}

/* ---------------- events ---------------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button, label');
  if (!t || !t.dataset) return;
  const d = t.dataset;
  // onboarding
  if (d.obnext !== undefined) { if (ob.step === 0 || obValidate()) { ob.step++; obStep(); } }
  else if (d.obback !== undefined) { if (ob.step === 1) saveOb1(); if (ob.step === 3) saveOb3(); ob.step--; obStep(); }
  else if (d.obav !== undefined) { saveOb1(); ob.d.photo = null; ob.d.avatar = randomAvatar(); obStep(); }
  else if (t.parentElement?.dataset.obradio) { e.preventDefault(); if (ob.step === 1) saveOb1(); ob.d[t.parentElement.dataset.obradio] = d.v; $$(`[data-obradio="${t.parentElement.dataset.obradio}"] button`).forEach(b => b.classList.toggle('on', b === t)); }
  else if (t.parentElement?.dataset.obmulti) {
    e.preventDefault(); const a = ob.d.interests, i = a.indexOf(d.v);
    if (i >= 0) a.splice(i, 1); else if (a.length < 5) a.push(d.v); else { DD.toast('Pick up to 5', null); return; }
    t.classList.toggle('on', a.includes(d.v));
  }
  else if (d.obphone !== undefined) {
    if (!ob.code) {
      const ph = $('#obPhone').value.replace(/\D/g, '');
      if (ph.length < 10) return obErr('Enter a 10-digit mobile number.');
      ob.d.phone = $('#obPhone').value.trim(); ob.code = String(Math.floor(100000 + Math.random() * 900000)); obStep();
    } else if ($('#obCodeIn').value.trim() === ob.code) { ob.d.phoneVerified = true; ob.code = null; obStep(); }
    else obErr('That code doesn\'t match. Check the demo code above.');
  }
  else if (d.obfinish !== undefined) finishOptIn();
  // entry points
  else if (d.pkoptin !== undefined) startOptIn(false);
  else if (d.pkedit !== undefined) startOptIn(true);
  else if (d.pkpause !== undefined) { const a = get('profiles'); a[myKey()].paused = !a[myKey()].paused; put('profiles', a); DD.closeSheets(); DD.toast(a[myKey()].paused ? 'Paused. New people won\'t see you.' : 'You\'re visible again', null); render(); }
  else if (d.pkresume !== undefined) { const a = get('profiles'); a[myKey()].paused = false; put('profiles', a); render(); }
  else if (d.pkleave !== undefined) {
    if (t.dataset.confirm !== '1') { t.dataset.confirm = '1'; t.textContent = 'Tap again to delete'; return; }
    const a = get('profiles'); delete a[myKey()]; put('profiles', a);
    const m = me(), links = get('links'); for (const k in links) if (k.split('|').includes(m)) delete links[k]; put('links', links);
    put('meetups', get('meetups').map(x => active(x) && [x.a, x.b].includes(m) ? {...x, status: 'cancelled', cancelledBy: m, refunded: true} : x));
    DD.closeSheets(); updateBadge(); DD.showTab('meet'); DD.renderList(); DD.toast('Your people profile is deleted', null);
  }
  // people tab
  else if (d.pktab) { tab = d.pktab; render(); }
  else if (d.pkpass) { const p = get('passes'); p[me()] = [...(p[me()] || []), d.pkpass]; put('passes', p); render(); }
  else if (d.pkunpass !== undefined) { const p = get('passes'); p[me()] = []; put('passes', p); render(); }
  else if (d.pkhi) {
    const o = person(d.pkhi), k = get('links')[linkKey(me(), o.id)];
    if (k && k.status === 'pending' && k.from !== me()) { accept(o.id); return; }
    setLink(me(), o.id, {from: me(), status: 'pending', at: Date.now(), ...(o.fictional && !o.shy ? {respondAt: Date.now() + 3500} : {})});
    DD.toast(`You said hi to ${o.name}`, null); render();
  }
  else if (d.pkaccept) accept(d.pkaccept);
  else if (d.pkdecline) { setLink(me(), d.pkdecline, {status: 'declined', declinedBy: me()}); DD.closeSheets(); render(); }
  else if (d.pkview) viewProfile(d.pkview);
  else if (d.pkdog) DD.openDetail(DD.byId(d.pkdog), 'people');
  else if (d.pkmenu) menu(d.pkmenu);
  else if (d.pkreport) reportForm(d.pkreport);
  else if (d.pkblock) { if (t.dataset.confirm !== '1') { t.dataset.confirm = '1'; t.textContent = 'Tap again to block'; return; } doBlock(d.pkblock); }
  // booking
  else if (d.pkbook) startBooking(d.pkbook, meetupFor(d.pkbook));
  else if (d.pkpick) {
    const i = bk.dogs.indexOf(d.pkpick);
    if (i < 0 && bk.dogs.length && shelterKey(bk.dogs[0]) !== shelterKey(d.pkpick)) { bk.dogs = []; DD.toast('One shelter per meetup, so we switched shelters', null); }
    if (i >= 0) bk.dogs.splice(i, 1); else if (bk.dogs.length < MAX_DOGS) bk.dogs.push(d.pkpick); else { DD.toast(`Up to ${MAX_DOGS} dogs per meetup`, null); return; }
    bk.time = null; const y = $('#pkPanel').scrollTop; bookingStep(); $('#pkPanel').scrollTop = y;
  }
  else if (d.pknext) { if (bk) { bk.step = d.pknext; bookingStep(); } }
  else if (d.pkday) { bk.day = d.pkday; bk.time = null; bookingStep(); }
  else if (d.pkslot) { bk.time = d.pkslot; const y = $('#pkPanel').scrollTop; bookingStep(); $('#pkPanel').scrollTop = y; }
  else if (d.pkmeetup) meetupSheet(d.pkmeetup);
  else if (d.pkconfirm) {
    const m = get('meetups').find(x => x.id === d.pkconfirm), o = person(m.proposedBy);
    const why = slotProblem(m.day, m.time, m.dogs, m.a, m.b, m.id);
    if (why && why !== 'Too soon') { DD.toast(`That time no longer works: ${why}`, null); return; }
    checkout({title: 'Confirm your meetup', other: o, day: m.day, time: m.time, dogs: m.dogs, cta: `Confirm and pay ${money(FEE)}`, after: `${o.name} has already paid.`, onPay: card => {
      const ms = get('meetups'), x = ms.find(y => y.id === m.id); x.paid[me()] = {at: Date.now(), amount: FEE, card}; x.status = 'booked'; put('meetups', ms); done(x);
    }});
  }
  else if (d.pkdeclinemeet) { const ms = get('meetups'), x = ms.find(y => y.id === d.pkdeclinemeet); x.status = 'declined'; x.declinedBy = me(); x.refunded = true; put('meetups', ms); DD.closeSheets(); DD.toast('Declined. Pick a time that works for you.', null); tab = 'connections'; render(); }
  else if (d.pkcancel) {
    if (t.dataset.confirm !== '1') { t.dataset.confirm = '1'; t.textContent = 'Tap again to cancel the meetup'; return; }
    const ms = get('meetups'), x = ms.find(y => y.id === d.pkcancel); x.status = 'cancelled'; x.cancelledBy = me(); x.refunded = true; put('meetups', ms); DD.closeSheets(); DD.toast('Meetup cancelled. You\'ve been refunded.', null); render();
  }
});
document.addEventListener('input', e => { if (e.target.matches?.('[data-oba]')) ob.d.prompts[+e.target.dataset.oba][1] = e.target.value; });
document.addEventListener('change', e => { if (e.target.matches?.('[data-obq]')) ob.d.prompts[+e.target.dataset.obq][0] = e.target.value; });
function accept(id) {
  setLink(me(), id, {status: 'connected', connectedAt: Date.now()});
  DD.closeSheets(); celebrate(id); render();
}
function celebrate(id) {
  const o = person(id), sh = sharedDogs(person(me()), o);
  $('#match').innerHTML = `<div class="pk-pair">${avatarHTML(person(me()), 'mid')}${sh.slice(0, 1).map(u => `<span class="pk-av mid"><img src="${esc(DD.byId(u).photos[0])}" alt=""></span>`).join('')}${avatarHTML(o, 'mid')}</div>
    <h1 style="font-size:clamp(34px,10vw,48px)">You're connected</h1><p>You and ${esc(o.name)} both liked ${esc(dogNames(sh))}. Want to meet them together at the shelter?</p>
    <div class="btns"><button class="btn" data-pkbook="${esc(id)}" data-closematch>Plan a meetup</button><button class="btn ghost" data-closematch>Later</button></div>`;
  $('#match').classList.add('on');
}
/* ---------------- background: replies from fictional people ---------------- */
setInterval(() => {
  if (!me() || !optedIn()) return;
  if (!settleFictional()) return;
  const links = get('links'), ms = get('meetups');
  for (const [k, l] of Object.entries(links)) if (l.notify && k.split('|').includes(me())) {
    delete l.notify; put('links', links);
    const o = person(k.split('|').find(x => x !== me()));
    if (o && $('#match').classList.contains('on') === false) { celebrate(o.id); }
  }
  for (const m of ms) if (m.notify && [m.a, m.b].includes(me())) { delete m.notify; put('meetups', ms); DD.toast(`${person([m.a, m.b].find(x => x !== me()))?.name} confirmed. Your meetup is booked.`, null); }
  render();
}, 1500);

/* ---------------- hooks for index.html ---------------- */
// Keep my liked dogs on my shared profile, so people on other phones can match with me.
function syncLikes() {
  const k = myKey(), all = get('profiles'), p = all[k];
  if (!p || !p.optIn || DDStore.canWrite === false) return;
  if (JSON.stringify(p.likes || []) !== JSON.stringify(DD.sw.liked)) { p.likes = [...DD.sw.liked]; p.updated = Date.now(); put('profiles', all); }
}
setInterval(() => { if (me() && DDStore.loadedAll) syncLikes(); }, 3000);
// Other phones' changes arrive here.
let rt = null;
DDStore.onChange(why => {
  if (why === 'put') return;
  clearTimeout(rt);
  rt = setTimeout(() => {
    if (!me()) return;
    seedSamples(); updateBadge();
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '');
    if (!$('#people')?.hidden && !typing) render();
    window.Staff?.refresh();
  }, 150);
});

window.Pack = {
  optedIn,
  enter() { DDStore.ready.then(() => { seedSamples(); settleFictional(); updateBadge(); }); updateBadge(); },
  render,
  reset() { tab = 'discover'; idx = 0; bk = null; ob = null; },
  listBanner() {
    if (!me() || !DD.sw.liked.length) return '';
    if (optedIn()) return '';
    // Count people (fictional + real) who liked at least one of your dogs.
    const mine = new Set(DD.sw.liked);
    const others = everyone().filter(o => o.id !== me() && o.likes.some(u => mine.has(u)));
    if (!others.length) return '';
    const top = DD.sw.liked.map(u => ({u, n: others.filter(o => o.likes.includes(u)).length})).sort((a, b) => b.n - a.n)[0];
    return `<div class="pk-banner"><div class="pk-pair sm">${others.slice(0, 3).map(o => avatarHTML(o, 'sm')).join('')}</div>
      <div><b>${plural(top.n, 'person', 'people')} also liked ${esc(DD.byId(top.u)?.name || 'your dogs')}</b><p>Opt in to meet people who liked the same dogs, then visit them together at the shelter.</p>
      <button class="btn teal" data-pkoptin>Meet people too</button></div></div>`;
  },
  meSection() {
    const p = myProfile();
    if (!p?.optIn) return `<div class="pk-me"><h3>Meet people too</h3><p>Opt in to meet people who liked the same dogs. First meetups happen at the dogs' shelter.</p><button class="btn teal" data-pkoptin>Set up my people profile</button></div>`;
    return `<div class="pk-me"><h3>Your people profile</h3><div class="pk-sum">${avatarHTML(p, 'thumb')}<div><b>${esc(p.name)}, ${esc(p.age)}</b><p>${esc(p.hood)} · ${esc(p.looking)}${p.paused ? ' · Paused' : ''}</p></div></div>
      <div class="cta"><button class="chip" data-pkedit>Edit</button><button class="chip" data-pkpause>${p.paused ? 'Resume' : 'Pause'}</button><button class="chip x" data-pkleave>Delete people profile</button></div></div>`;
  },
};
})();
