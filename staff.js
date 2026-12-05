/* =====================================================================
   Shelter staff view (Muttville and SF SPCA): upcoming meetups, veto, dogs on/off,
   reports, settings. A full-screen overlay inside the app, reading the same shared
   data as pack.js. Opened from Profile > Demo tools > "Shelter staff view".
   ===================================================================== */
(() => {
const DD = window.DD, S = window.DDStore;
if (!DD || !S) return;
const {esc} = DD;
const FEE = 20;
const SH = {muttville: 'Muttville', sfspca: 'SF SPCA'};
const settings = () => Object.assign({muttvilleShare: 50, perDogPerEvening: 2, slotCapacity: 3, weeksAhead: 3}, S.get('settings'));
let tab = 'meetups', shelter = 'all';
const pad = n => String(n).padStart(2, '0');
const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const t12 = t => { const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${pad(m)}`; };
const end = t => { const [h, m] = t.split(':').map(Number); const e = h * 60 + m + 30; return `${pad(Math.floor(e / 60))}:${pad(e % 60)}`; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const venue = m => m.venue || String(m.dogs?.[0] || 'muttville').split(':')[0];
const inShelter = m => shelter === 'all' || venue(m) === shelter;
function who(id) {
  if (id.startsWith('f:')) return {name: id[2].toUpperCase() + id.slice(3), sample: true};
  const p = S.get('profiles')[id.slice(2)];
  return {name: p?.name || 'Member', age: p?.age, sample: false};
}

const el = document.createElement('div');
el.id = 'staffView'; el.className = 'stf'; el.hidden = true;
el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Shelter staff view');
document.body.appendChild(el);

function tiles() {
  const ms = S.get('meetups').filter(inShelter), s = settings();
  const up = ms.filter(m => (m.status === 'booked' || m.status === 'awaiting') && m.day >= today());
  let paid = 0;
  ms.forEach(m => Object.values(m.paid || {}).forEach(() => { if (!['vetoed', 'cancelled', 'declined'].includes(m.status)) paid += FEE; }));
  const people = Object.values(S.get('profiles')).filter(p => p.optIn).length;
  return [
    [up.filter(m => m.status === 'booked').length, 'Upcoming meetups booked'],
    [up.filter(m => m.status === 'awaiting').length, 'Waiting on second person'],
    [`$${paid}`, 'Collected (net of refunds)'],
    [`$${(paid * s.muttvilleShare / 100).toFixed(0)}`, `Shelter share (${s.muttvilleShare}%, placeholder)`],
    [S.get('reports').filter(r => r.status === 'open').length, 'Open reports'],
    [people, 'Real people opted in'],
  ].map(([b, t]) => `<div class="tile"><b>${esc(b)}</b><span>${esc(t)}</span></div>`).join('');
}
function dogChip(u) { const p = DD.byId(u); return p ? `<span class="dog"><img src="${esc(p.photos[0])}" alt="">${esc(p.name)}${/foster/i.test(p.location || '') ? ' (in foster)' : ''}</span>` : ''; }
function meetups() {
  const ms = S.get('meetups').filter(m => m.day >= today() && inShelter(m)).sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
  if (!ms.length) return `<div class="scard"><p class="sempty">No upcoming meetups${shelter === 'all' ? '' : ' at ' + SH[shelter]}.</p></div>`;
  const byDay = {};
  ms.forEach(m => (byDay[m.day] = byDay[m.day] || []).push(m));
  return Object.entries(byDay).map(([d, list]) => `<div class="scard day"><h3>${parseDay(d).toLocaleDateString(undefined, {weekday: 'long', month: 'long', day: 'numeric'})} · ${list.filter(m => m.status === 'booked').length} booked</h3>
    ${list.map(m => { const a = who(m.a), b = who(m.b), np = Object.keys(m.paid || {}).length;
      return `<div class="mt"><div class="t">${t12(m.time)}–${t12(end(m.time))} PM<small>${esc(SH[venue(m)] || '')}</small></div>
        <div><div class="who">${[a, b].map(p => `${esc(p.name)}${p.age ? `, ${esc(p.age)}` : ''}${p.sample ? ' <span class="st">Sample</span>' : ''}`).join(' &amp; ')}</div>
          <div class="dogs">${m.dogs.map(dogChip).join('')}</div>
          <div class="meta"><span class="st ${esc(m.status)}">${esc(m.status === 'awaiting' ? 'Awaiting 2nd person' : m.status)}</span> · ${np} of 2 paid${m.vetoReason ? ` · Reason: ${esc(m.vetoReason)}` : ''}</div></div>
        <div>${m.status === 'booked' || m.status === 'awaiting' ? `<form class="veto" data-veto="${esc(m.id)}"><input name="r" placeholder="Reason (shown to both)" maxlength="140"><button class="sbtn sm warn">Veto</button></form>` : ''}</div></div>`; }).join('')}</div>`).join('');
}
function dogs() {
  const ms = S.get('meetups').filter(m => (m.status === 'booked' || m.status === 'awaiting') && m.day >= today());
  const dv = S.get('dogs');
  const list = DD.pets.filter(p => shelter === 'all' || p.source === shelter).sort((a, b) => a.source.localeCompare(b.source) || a.name.localeCompare(b.name));
  return `<div class="scard"><h2>Dogs available for meetups</h2><p class="meta">Turning a dog off removes them from new bookings. Existing bookings stay until you veto them.</p>
    <table><tr><th>Dog</th><th>Shelter</th><th>Upcoming</th><th>Meetups</th></tr>
    ${list.map(p => { const n = ms.filter(m => m.dogs.includes(p.uid)).length, off = dv[p.uid]?.veto;
      return `<tr><td><img src="${esc(p.photos[0])}" alt="">${esc(p.name)}${(p.tags || []).some(t => /hospice/i.test(t)) ? ' <span class="st">Hospice</span>' : ''}</td><td>${esc(SH[p.source] || p.source)}</td><td>${n}</td>
        <td><button class="sbtn sm ${off ? '' : 'ghost'}" data-sdog="${esc(p.uid)}">${off ? 'Off: turn on' : 'On: turn off'}</button></td></tr>`; }).join('')}</table></div>`;
}
function reports() {
  const rs = S.get('reports').sort((a, b) => b.at - a.at);
  return `<div class="scard"><h2>Reports</h2>${rs.length ? `<table><tr><th>When</th><th>Reported</th><th>By</th><th>Reason</th><th></th></tr>${rs.map(r => `<tr><td>${new Date(r.at).toLocaleString()}</td><td>${esc(r.whoName)}</td><td>${esc(r.byName || '')}</td>
    <td>${esc(r.reason)}${r.note ? `<br><small>${esc(r.note)}</small>` : ''}</td><td>${r.status === 'open' ? `<button class="sbtn sm ghost" data-resolve="${esc(r.id)}">Mark reviewed</button>` : 'Reviewed'}</td></tr>`).join('')}</table>` : '<p class="sempty">No reports.</p>'}</div>`;
}
function settingsView() {
  const s = settings();
  return `<div class="scard"><h2>Settings</h2><form id="stfSet" class="settings">
    <label><span>Max meetups per dog per evening</span><input name="perDogPerEvening" type="number" min="1" max="4" value="${s.perDogPerEvening}"><small>Welfare cap. A dog is never booked twice in the same slot.</small></label>
    <label><span>Meetups at the same time, per shelter</span><input name="slotCapacity" type="number" min="1" max="8" value="${s.slotCapacity}"><small>How many pairs the space and staff can host per 30-minute slot.</small></label>
    <label><span>Shelter share of each $${FEE} booking (%)</span><input name="muttvilleShare" type="number" min="0" max="100" value="${s.muttvilleShare}"><small>Placeholder until partnership terms are set. Goes to the shelter that hosts the meetup.</small></label>
    <label><span>Weeks open for booking</span><input name="weeksAhead" type="number" min="1" max="8" value="${s.weeksAhead}"></label>
    <div><button class="sbtn">Save</button></div></form>
    <p>Meetup hours: Tuesdays and Thursdays, 6:00 to 8:00 PM, in 30-minute slots. Up to 2 dogs per meetup, all from one shelter.</p>
    <p><button class="sbtn ghost sm" id="stfClear">Remove sample meetups</button> <button class="sbtn ghost sm" id="stfReseed">Add sample meetups again</button></p></div>`;
}
function render() {
  el.innerHTML = `<div class="wrap">
    <header><h1>Meetups<small>Shelter staff view</small></h1><button class="sbtn ghost" data-sclose>Back to the app</button></header>
    <p class="sync ${esc(S.status)}">${esc(S.statusText())}</p>
    <div class="stabs">${[['all', 'All shelters'], ['muttville', 'Muttville'], ['sfspca', 'SF SPCA']].map(([k, v]) => `<button data-sshelter="${k}" aria-pressed="${shelter === k}">${v}</button>`).join('')}</div>
    <div class="tiles">${tiles()}</div>
    <div class="stabs">${[['meetups', 'Meetups'], ['dogs', 'Dogs'], ['reports', 'Reports'], ['settings', 'Settings']].map(([k, v]) => `<button data-stab="${k}" aria-selected="${tab === k}">${v}</button>`).join('')}</div>
    <div>${{meetups, dogs, reports, settings: settingsView}[tab]()}</div></div>`;
}
el.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.sclose !== undefined) { el.hidden = true; document.body.style.overflow = ''; window.Pack?.render(); }
  else if (d.stab) { tab = d.stab; render(); }
  else if (d.sshelter) { shelter = d.sshelter; render(); }
  else if (d.sdog) { const dv = S.get('dogs'); dv[d.sdog] = {veto: !dv[d.sdog]?.veto, at: Date.now()}; S.put('dogs', dv); render(); }
  else if (d.resolve) { const rs = S.get('reports'); rs.find(r => r.id === d.resolve).status = 'reviewed'; S.put('reports', rs); render(); }
  else if (b.id === 'stfClear') { S.put('meetups', S.get('meetups').filter(m => !m.sample)); render(); }
  else if (b.id === 'stfReseed') { S.put('meetups', S.get('meetups').filter(m => !m.sample)); const mt = S.get('meta'); delete mt.seeded; S.put('meta', mt); DD.toast('Sample meetups added', null); setTimeout(render, 300); }
});
el.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target;
  if (f.dataset.veto) {
    const ms = S.get('meetups'), m = ms.find(x => x.id === f.dataset.veto);
    m.status = 'vetoed'; m.vetoReason = f.r.value.trim() || 'The shelter needed to cancel this meetup.'; m.refunded = true; m.vetoedAt = Date.now();
    S.put('meetups', ms); render();
  } else if (f.id === 'stfSet') {
    const s = {}; new FormData(f).forEach((v, k) => s[k] = Math.max(0, +v));
    S.put('settings', s); DD.toast('Settings saved', null); render();
  }
});
window.Staff = {
  open() { tab = 'meetups'; render(); el.hidden = false; el.scrollTop = 0; document.body.style.overflow = 'hidden'; },
  refresh() { if (!el.hidden && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) render(); },
};
})();
