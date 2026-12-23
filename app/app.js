import { rank, REST } from './model.js';
import { readList, group, same, greet } from './read.js';
import { WORDS, LANGS, message, thanks } from './words.js';
import { PLACES, waNumber } from './places.js';
import { sample } from './sample.js';
import { draw, tally, ENOUGH } from './check.js';
import * as store from './store.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], A_DAY = 3;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`), id = () => crypto.randomUUID?.() || String(Math.random()).slice(2);
const pref = { get: k => { try { return localStorage.getItem('ask-kindly-' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('ask-kindly-' + k, v); } catch { /* private window */ } } };
const day = () => new Date().toLocaleDateString('en-CA');

let lang = pref.get('lang') || (navigator.language?.startsWith('ms') ? 'ms' : 'en'), mode = pref.get('mode') === 'mine' ? 'mine' : 'sample';
let S, w = WORDS[lang], current = null, opened = false, undo = null, review = null, openPerson = null, editAnimal = null, warned = false;

const money = n => `${S.me.money || ''}${Number(n).toLocaleString('en', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const month = iso => { const d = new Date(iso + 'T12:00'); return d.toLocaleDateString(lang, { month: 'long', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }); };
const last = p => p.gifts.reduce((a, b) => (b.date >= a.date ? b : a));
const animal = x => S.animals.find(a => a.id === x), person = x => S.people.find(p => p.id === x);
const raised = () => S.need ? S.people.flatMap(p => p.gifts).filter(g => g.need === S.need.id).reduce((t, g) => t + g.amount, 0) : 0;
const needNow = () => S.need && raised() < S.need.cost ? { ...S.need, who: animal(S.need.animal)?.name || '' } : null;

let rev = 0, saving = Promise.resolve(), typing = false;
const tabs = globalThis.BroadcastChannel ? new BroadcastChannel('ask-kindly') : null;
const persist = () => { S.rev = rev = Math.max(Date.now(), rev + 1); const m = mode, data = S; return saving = saving.then(() => store.save(m, data)).then(() => tabs?.postMessage(m)).catch(() => { if (!warned) { warned = true; say(w.noStore); } }); };
/** Another tab, or the home-screen app, may have saved or deleted the list. Take the newest before changing anything, so nothing is overwritten or brought back. */
async function catchUp() {
  if (!S) return; await saving; const mine = rev; let got; try { got = await store.load(mode); } catch { return; }
  if (rev !== mine || warned) return;
  if (!got) { if (!S.rev) return; const was = mode; await open('sample'); if (was === 'mine') go('today'); return render(); }
  if ((got.rev || 0) <= rev) return;
  S = got; rev = got.rev; undo = null; $('#say').classList.add('hidden'); opened = Boolean(S.day.opened); current = S.day.opened || (person(current) ? current : null); if (!typing) render();
}
async function open(m) {
  mode = m; pref.set('mode', m); let got = null; try { got = await store.load(m); } catch { /* works, but forgets */ }
  S = got || (m === 'sample' ? sample(lang) : store.empty()); rev = S.rev || 0;
  if (S.day.date !== day()) { if (m === 'sample') S = sample(lang); S.day = { date: day(), sent: [], skipped: [] }; S.drafts = {}; }
  if (m === 'sample') S.me.pay = new URL('practice.html', location.href.split('#')[0]).href;
  current = S.day.opened || null; opened = Boolean(current); review = null; openPerson = null; editAnimal = null; undo = null; $('#say').classList.add('hidden');
}

/* ---------- today ---------- */
function ranked() { return rank(S.people.filter(p => !p.never)); }
function picks(all) {
  const free = all.filter(p => !p.resting && !S.day.skipped.includes(p.id) && !S.day.sent.includes(p.id));
  if (S.day.chance === undefined && all.length) { S.day.chance = draw(free, mode === 'mine' && S.me.check !== false); persist(); }
  const sent = S.day.sent.map(person).filter(Boolean), room = Math.max(0, A_DAY - sent.length), lucky = free.find(p => p.id === S.day.chance), others = free.filter(p => p !== lucky);
  return [...sent, ...(lucky && room ? [...others.slice(0, room - 1), lucky] : others.slice(0, room))];
}
function suggest(p) {
  const told = (p.asked || []).map(a => a.animal), theirs = p.gifts.map(g => g.animal), fresh = S.animals.filter(a => a.news && !told.includes(a.id)).sort((a, b) => b.newsDate.localeCompare(a.newsDate));
  return (fresh.find(a => theirs.includes(a.id)) || fresh[0])?.id || '';
}
function draft(p, about) {
  const a = animal(about), g = [...p.gifts].reverse().find(x => a && x.animal === a.id) || last(p), n = needNow(), got = raised();
  return message(lang, { person: p.name, me: S.me.name, animal: a, theirs: Boolean(a) && g.animal === a.id, amount: money(g.amount), when: month(g.date), need: n, cost: n && money(n.cost), raised: got ? money(got) : '', ask: n && money(Math.min(last(p).amount, n.cost - got)), pay: mode === 'sample' ? `${S.me.pay}?who=${p.id}` : S.me.pay });
}
const wa = (p, text) => { const n = waNumber(p.phone, S.me.dial); return `https://wa.me/${n}?text=${encodeURIComponent(text)}`; };
const bowlArt = (i, cls = '') => `<svg class="${cls}" viewBox="0 0 100 50" aria-hidden="true"><defs><clipPath id="c${i}"><path d="M0-30h100v45H0z"/></clipPath></defs>
    <g clip-path="url(#c${i})"><g class="food"><path d="M14 18c4-9 12-7 15-12 5-6 11-1 15-4 6-4 11 1 15 1 6-1 8 5 13 5 6 1 8 6 13 10z"/><circle cx="31" cy="11" r="3"/><circle cx="46" cy="7" r="3"/><circle cx="60" cy="9" r="3"/><circle cx="73" cy="13" r="3"/></g></g>
    <path class="body" d="M8 16h84C91 35 80 46 66 46H34C20 46 9 35 8 16z"/><path class="shade" d="M75 16h17C91 35 80 46 66 46h-8C69 41 75 31 75 16z"/><path class="rim" d="M7 16h86"/><path class="chip" d="M25 18l6 .3-2.4 3.6z"/></svg>`;
const bowl = (p, i) => { const sent = p && S.day.sent.includes(p.id), now = p && p.id === current; return `<li class="${sent ? 'full' : ''} ${now ? 'now' : ''}"><button type="button" ${p ? `data-pick="${p.id}"` : 'disabled'} ${now ? 'aria-current="step"' : ''} aria-label="${p ? `${esc(p.name)}, ${sent ? w.sent : w.notSent}` : w.noOne}">${bowlArt(i)}<span>${p ? esc(p.name) : ''}</span></button></li>`; };
const picture = (a, big) => a?.photo ? `<img src="${esc(a.photo)}" alt="${esc([a.name, a.kind].filter(Boolean).join(', '))}" width="1000" height="680">` : big ? `<div class="nophoto">${bowlArt('big')}</div>` : bowlArt('s' + (a?.id || ''));

function viewToday() {
  if (!S.people.length) return `<div class="page"><h1 tabindex="-1">${w.noPeople}</h1><p class="reason">${w.noPeople2}</p><a class="main" href="#${S.me.name ? 'add' : 'settings'}">${w.addPeople}</a></div>`;
  const all = ranked(), list = picks(all), todo = list.filter(p => !S.day.sent.includes(p.id));
  if (!todo.some(p => p.id === current)) { current = todo[0]?.id || null; opened = false; }
  const bowls = `<ol class="bowls" aria-label="${w.today}">${Array.from({ length: Math.max(A_DAY, list.length) }, (_, i) => bowl(list[i], i)).join('')}</ol>`;
  if (!current) {
    const names = S.day.sent.map(person).filter(Boolean).map(p => p.name), n = animal(S.need?.animal) || S.animals.find(a => a.photo);
    return `${bowls}<article class="person"><figure>${picture(n, true)}</figure><div class="words"><h1 tabindex="-1">${names.length ? w.done : w.nobody}</h1>
      <p class="reason">${names.length ? esc(w.wrote(names)) : w.resting}</p>${needLine()}${giftForm()}${mode === 'sample' ? `<button type="button" class="second" data-do="reset">${w.again}</button>` : ''}</div></article>`;
  }
  const p = all.find(x => x.id === current), kept = S.drafts[p.id], about = kept?.animal ?? suggest(p), a = animal(about), g = last(p), free = all.filter(x => !x.resting), news = S.animals.filter(x => x.news);
  return `${bowls}<article class="person"><figure>${picture(a, true)}</figure><div class="words">
      <h1 tabindex="-1">${esc(a ? w.tell(p.name, a.name) : w.write(p.name))}</h1>
      <p class="reason">${esc(w.gave(p.name, p.gifts.length, money(g.amount), month(g.date)))}${p.id === S.day.chance ? ` ${w.byChance}` : ''}</p>
      <label for="msg">${w.yourMsg} <span>${w.change}</span></label>
      <textarea id="msg" rows="8">${esc(kept?.text ?? draft(p, about))}</textarea>
      <div class="act" id="act"></div>
      ${news.length ? `<label class="pick">${w.about} <select id="about">${news.map(x => `<option value="${x.id}" ${x.id === about ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="" ${about ? '' : 'selected'}>${w.noAnimal}</option></select></label>` : ''}
      <details><summary>${esc(w.why(p.name))}</summary><p>${esc(w.place(p.name, free.indexOf(p) + 1))}</p><p>${w.odds(Math.max(2, Math.round(1 / p.chance)))}</p><p>${w.rest(REST)}</p></details>
      <button type="button" class="quiet" data-do="never">${esc(w.never(p.name))}</button></div></article>`;
}
function actions() {
  const p = person(current), box = $('#act'); if (!p || !box) return; const text = $('#msg').value.trim();
  box.innerHTML = opened ? `<p class="ask">${w.didSend}</p><button type="button" class="main" data-do="sent">${w.yesSent}</button><button type="button" class="second" data-do="back">${w.notYet}</button>`
    : `<a class="main ${text ? '' : 'off'}" ${text ? `href="${esc(wa(p, text))}" target="_blank" rel="noopener"` : 'aria-disabled="true" role="link"'} data-do="open">${text ? w.openWa : w.writeFirst}</a><button type="button" class="second" data-do="skip">${w.notToday}</button><p class="note">${waNumber(p.phone, S.me.dial) ? w.noSend : w.noPhone}</p>`;
}
const needLine = () => { if (!S.need) return ''; const got = raised(), n = S.need, who = animal(n.animal)?.name; return `<div class="need"><p>${esc(w.need(money(got), money(n.cost), n.what))}${who ? ` (${esc(who)})` : ''}</p><progress max="${n.cost}" value="${Math.min(got, n.cost)}">${Math.round(got / n.cost * 100)}%</progress>${got >= n.cost ? `<p>${w.needMet}</p>` : ''}</div>`; };
function giftForm(p) {
  const recent = p ? [p] : S.people.filter(x => (x.asked || []).length).sort((a, b) => b.asked.at(-1).date.localeCompare(a.asked.at(-1).date)).slice(0, 40); if (!recent.length) return '';
  return `<form data-form="gift" class="box">${p ? '' : `<h2>${w.gaveQ}</h2><p>${w.gaveSub}</p>`}<div class="row">${p ? `<input type="hidden" name="who" value="${p.id}">` : `<label>${w.who}<select name="who">${recent.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>`}
    <label>${w.amount}<input name="amount" inputmode="decimal" required placeholder="${esc(money(50))}"></label><label>${w.date}<input name="date" type="date" value="${day()}" max="${day()}" required></label><button class="second">${w.addGift}</button></div></form>`;
}

/* ---------- people ---------- */
function viewPeople() {
  if (!S.people.length) return viewToday();
  const all = ranked(), state = p => p.never ? w.stNever : all.find(x => x.id === p.id)?.resting ? w.stRest : w.stReady, order = [...all.map(x => person(x.id)), ...S.people.filter(p => p.never)];
  return `<div class="page"><div class="top"><h1 tabindex="-1">${w.peopleH}</h1><a class="second" href="#add">${w.addPeople}</a></div>${needLine()}${giftForm()}
    <ul class="list">${order.map(p => `<li><details class="who" data-id="${p.id}" ${openPerson === p.id ? 'open' : ''}><summary><b>${esc(p.name)}</b><span>${esc(w.row(p.gifts.length, money(last(p).amount), month(last(p).date)))}</span><em>${state(p)}</em></summary>
      ${openPerson === p.id ? personForm(p) : ''}</details></li>`).join('')}</ul>${checkBox()}</div>`;
}
function checkBox() {
  if (mode !== 'mine' || S.me.check === false) return ''; const t = tally(S.people, day()), line = (k, x) => `<li>${esc(w[k](x.asked, x.gave, money(x.money)))}</li>`;
  return `<section class="box"><h2>${w.checkQ}</h2><p>${w.checkSub}</p><ul class="gifts">${line('byPick', t.pick)}${line('byLuck', t.chance)}</ul><p>${t.chance.asked < ENOUGH ? w.tooEarly : ''}</p>${t.pick.asked ? `<button type="button" class="second" data-do="totals">${w.copyTotals}</button>` : ''}</section>`;
}
const personForm = p => `<ol class="gifts">${[...p.gifts].sort((a, b) => b.date.localeCompare(a.date)).map(g => `<li>${esc(money(g.amount))}, ${esc(month(g.date))}${animal(g.animal) ? `, ${esc(animal(g.animal).name)}` : ''}</li>`).join('')}</ol>
  <form data-form="person" class="row"><input type="hidden" name="id" value="${p.id}"><label>${w.greet}<input name="name" value="${esc(p.name)}" required maxlength="80"></label><label>${w.phone}<input name="phone" type="tel" value="${esc(p.phone)}" maxlength="30"></label><button class="second">${w.saveIt}</button></form>
  ${giftForm(p)}<button type="button" class="quiet" data-do="${p.never ? 'allow' : 'neverHere'}" data-id="${p.id}">${esc(p.never ? w.allow(p.name) : w.never(p.name))}</button><button type="button" class="quiet" data-do="remove" data-id="${p.id}">${esc(w.remove(p.name))}</button>`;

/* ---------- add people ---------- */
function viewAdd() {
  if (review) return viewReview();
  return `<div class="page"><h1 tabindex="-1">${w.addH}</h1><p class="reason">${w.addSub}</p>
    <form data-form="read"><label for="paste" class="sr">${w.addH}</label><textarea id="paste" name="text" rows="7" placeholder="${esc(w.ph)}" spellcheck="false"></textarea>
    <div class="acts"><button class="main">${w.readIt}</button><label class="second filebtn">${w.file}<input type="file" id="file" accept=".csv,.txt,.tsv,.xlsx,text/plain,text/csv"></label><p class="note">${w.fileHint}. ${w.stays}</p></div></form>
    <p class="tip">${w.paper}</p>
    <form data-form="one" class="box"><h2>${w.oneH}</h2><div class="row"><label>${w.greet}<input name="name" required maxlength="80"></label><label>${w.amount}<input name="amount" inputmode="decimal" required></label><label>${w.date}<input name="date" type="date" max="${day()}" required></label>
    <label>${w.phoneOpt}<input name="phone" type="tel" maxlength="30"></label>${S.animals.length ? `<label>${w.forAnimal}<select name="animal"><option value="">${w.anyone}</option>${S.animals.map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join('')}</select></label>` : ''}<button class="second">${w.saveIt}</button></div></form></div>`;
}
function viewReview() {
  const r = review, n = r.people.length, gifts = r.people.reduce((t, p) => t + p.gifts.length, 0);
  return `<div class="page"><h1 tabindex="-1">${n || r.fix.length ? w.checkH : w.addH}</h1><p class="reason">${n ? w.found(n, gifts) : r.fix.length ? '' : w.nothing} ${r.out ? w.out(r.out) : ''}</p>
    ${r.unclear ? `<fieldset class="either"><legend>${w.unclear}</legend>${['dmy', 'mdy'].map(o => `<label><input type="radio" name="order" value="${o}" ${r.order === o ? 'checked' : ''}> ${w[o]}</label>`).join('')}</fieldset>` : ''}
    <form data-form="keep">${n ? `<ul class="list check">${r.people.map((p, i) => `<li><label>${w.greet}<input name="n${i}" value="${esc(p.name)}" maxlength="80"></label><p>${esc([...p.gifts].sort((a, b) => a.date.localeCompare(b.date)).map(g => `${money(g.amount)} ${month(g.date)}`).slice(-4).join(', '))}${p.gifts.length > 4 ? ` (${p.gifts.length})` : ''}${p.phone ? `<br>${esc(p.phone)}` : ''}</p><label class="drop"><input type="checkbox" name="x${i}"> ${w.notRight}</label></li>`).join('')}</ul>` : ''}
    ${r.fix.length ? `<h2>${w.fixH(r.fix.length)}</h2><p>${w.fixSub}</p><ul class="list fix">${r.fix.map((f, i) => `<li><q>${esc(f.line)}</q><div class="row"><label>${w.name}<input name="fn${i}" value="${esc(f.name)}" maxlength="80"></label><label>${w.amount}<input name="fa${i}" inputmode="decimal" value="${esc(f.amount)}"></label><label>${w.date}<input name="fd${i}" type="date" max="${day()}" value="${esc(f.date)}"></label></div></li>`).join('')}</ul>` : ''}
    <div class="acts">${n || r.fix.length ? `<button class="main" id="keep">${n ? w.keep(n) : w.saveIt}</button>` : ''}<button type="button" class="second" data-do="unread">${w.startOver}</button></div></form></div>`;
}
function addPeople(list) {
  let n = 0;
  for (const p of list) {
    p.gifts.forEach(g => { const words = ` ${String(g.note || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ')} `; g.animal ||= S.animals.find(a => words.includes(` ${a.name.toLowerCase()} `))?.id || ''; g.need ||= ''; delete g.note; });
    const old = S.people.find(x => same(x, p));
    if (old) { old.phone ||= p.phone; for (const g of p.gifts) if (!old.gifts.some(x => x.date === g.date && x.amount === g.amount)) old.gifts.push(g); }
    else { S.people.push({ id: id(), name: p.name, full: p.full || p.name, phone: p.phone || '', never: false, asked: [], gifts: p.gifts }); n++; }
  }
  return n;
}
async function readFile(f) {
  try {
    const buf = await f.arrayBuffer(), b = new Uint8Array(buf); let input;
    if (b[0] === 0x50 && b[1] === 0x4b) input = await (await import('./xlsx.js')).readXlsx(buf);
    else if (b[0] === 0xd0 && b[1] === 0xcf || b[0] === 0x25 && b[1] === 0x50) throw new Error('old Excel or PDF');
    else input = b[0] === 0xff && b[1] === 0xfe ? new TextDecoder('utf-16le').decode(buf) : (() => { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { return new TextDecoder('windows-1252').decode(buf); } })().replace(/^\ufeff/, '');
    review = { ...readList(input), input }; render(true);
  } catch { say(w.badFile); }
}

/* ---------- animals ---------- */
function viewAnimals() {
  const n = S.need || {};
  return `<div class="page"><h1 tabindex="-1">${w.animalsH}</h1><p class="reason">${w.animalsSub}</p>
    <ul class="pets">${S.animals.map(a => editAnimal === a.id ? `<li class="wide">${animalForm(a)}</li>` : `<li><button type="button" data-do="edit" data-id="${a.id}"><span class="thumb">${picture(a)}</span><b>${esc(a.name)}</b><span>${esc(a.news || w.noNews)}</span></button></li>`).join('')}
    ${editAnimal === 'new' ? `<li class="wide">${animalForm({ id: '', they: 'him' })}</li>` : ''}</ul>${editAnimal === 'new' ? '' : `<button type="button" class="second" data-do="newAnimal">${w.addAnimal}</button>`}
    <form data-form="need" class="box"><h2>${w.needH}</h2><p>${w.needSub}</p>${needLine()}<div class="row"><label>${w.what}<input name="what" value="${esc(n.what)}" placeholder="${esc(w.whatPh)}" maxlength="80"></label><label>${w.cost}<input name="cost" inputmode="decimal" value="${esc(n.cost)}"></label>
    <label>${w.forWho}<select name="animal"><option value="">${w.general}</option>${S.animals.map(a => `<option value="${a.id}" ${a.id === n.animal ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></label><button class="second">${w.saveIt}</button></div></form></div>`;
}
const animalForm = a => `<form data-form="animal" class="box"><input type="hidden" name="id" value="${a.id}"><input type="hidden" name="picture" value=""><div class="petedit"><span class="thumb" id="shot">${picture(a)}</span><label class="second filebtn">${a.photo ? w.changePhoto : w.photo}<input type="file" id="photo" accept="image/*"></label></div>
  <div class="row"><label>${w.name}<input name="name" required maxlength="40" value="${esc(a.name)}"></label><label>${w.they}<select name="they">${['him', 'her', 'them'].map(t => `<option value="${t}" ${a.they === t ? 'selected' : ''}>${w[t]}</option>`).join('')}</select></label></div>
  <label>${w.kind}<input name="kind" maxlength="80" value="${esc(a.kind)}" placeholder="${esc(w.kindPh)}"></label><label>${w.news}<textarea name="news" rows="2" maxlength="300" placeholder="${esc(w.newsPh)}">${esc(a.news)}</textarea></label>
  <div class="acts"><button class="main">${w.saveIt}</button><button type="button" class="second" data-do="closeAnimal">${w.startOver}</button></div>${a.id ? `<button type="button" class="quiet" data-do="removeAnimal" data-id="${a.id}">${esc(w.removeAnimal(a.name))}</button>` : ''}</form>`;

/* ---------- settings ---------- */
function viewSettings() {
  const m = S.me, fresh = mode === 'mine' && !m.name, region = fresh ? navigator.language?.split('-')[1] : m.country, known = PLACES.find(p => p.code === region), names = new Intl.DisplayNames([lang], { type: 'region' });
  const list = PLACES.map(p => ({ ...p, name: names.of(p.code) })).sort((a, b) => a.name.localeCompare(b.name, lang));
  return `<div class="page"><h1 tabindex="-1">${fresh ? w.startH : w.setH}</h1>${fresh ? `<p class="reason">${w.startSub}</p>` : ''}
    <form data-form="me"><label>${w.myName}<input name="name" required maxlength="40" value="${esc(m.name)}" autocomplete="given-name"></label>
    <div class="row"><label>${w.country}<select name="country" id="country"><option value="">${w.other}</option>${list.map(p => `<option value="${p.code}" ${p.code === region ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
    <label>${w.money}<input name="money" required maxlength="6" value="${esc(m.money || known?.money)}"></label><label>${w.dial}<input name="dial" required inputmode="numeric" maxlength="5" value="${esc(m.dial || known?.dial)}"></label></div>
    <label>${w.pay}<input name="pay" maxlength="200" value="${esc(m.pay)}" placeholder="${esc(w.payPh)}"><small>${w.payHint}</small></label>${mode === 'mine' ? `<label class="drop"><input type="checkbox" name="check" ${m.check === false ? '' : 'checked'}> ${w.checkOn}</label>` : ''}<button class="main">${fresh ? w.next : w.saveIt}</button></form>
    <label class="pick langpick">${w.lang} <select id="lang">${Object.entries(LANGS).map(([k, v]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    ${mode === 'mine' ? `<section class="box"><h2>${w.backupH}</h2><p>${w.backupSub}</p><div class="acts">${fresh ? '' : `<button type="button" class="second" data-do="backup">${w.backup}</button>`}<label class="second filebtn">${w.restore}<input type="file" id="restore" accept=".json,application/json"></label></div>${fresh ? '' : `<button type="button" class="quiet" data-do="wipe">${w.wipe}</button>`}</section>` : ''}</div>`;
}

/* ---------- drawing ---------- */
const VIEWS = { today: viewToday, people: viewPeople, add: viewAdd, animals: viewAnimals, settings: viewSettings };
const where = () => { const v = location.hash.slice(1); return VIEWS[v] ? v : 'today'; };
function render(focus) {
  typing = false; w = WORDS[lang]; document.documentElement.lang = lang; const v = where();
  $('#nav').innerHTML = ['today', 'people', 'animals'].map(k => `<a href="#${k}" ${k === v || (k === 'people' && v === 'add') ? 'aria-current="page"' : ''}>${w[k]}</a>`).join('');
  $('#bar').innerHTML = mode === 'sample' ? `${w.sampleBar} <button type="button" data-do="mine">${w.useMine}</button>` : ''; $('#bar').hidden = mode !== 'sample';
  $('#foot').innerHTML = `<a href="#settings">${w.settings}</a>${mode === 'mine' ? `<button type="button" data-do="sample">${w.seeSample}</button><span>${w.mineBar}</span>` : ''}`;
  const html = VIEWS[v](), now = `${v} ${v === 'today' ? current : ''}`; $('#stage').classList.toggle('still', now === render.was); render.was = now; $('#stage').innerHTML = html; if (v === 'today') { actions(); fit(); }
  if (focus) $('h1')?.focus({ preventScroll: true });
}
const go = v => { if (where() === v) { render(true); scrollTo(0, 0); } else location.hash = v; };
function fit() { const t = $('#msg'); if (t) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 4}px`; } }
function say(text, { back, link, label } = {}) {
  undo = back; const s = $('#say'); s.classList.remove('hidden'); s.innerHTML = `<span>${esc(text)}</span>${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${esc(label)}</a>` : ''}${back ? `<button type="button" data-do="undo">${w.undo}</button>` : ''}`;
  clearTimeout(say.t); say.t = setTimeout(() => { s.classList.add('hidden'); undo = null; }, link ? 20000 : 9000);
}
/** Every change goes through here, so every change can be undone. */
function change(text, fn, extra = {}) {
  const before = structuredClone(S), was = current; fn(); opened = false; delete S.day.opened; persist(); render(true);
  say(text, { ...extra, back: () => { S = before; delete S.day.opened; current = was; opened = false; persist(); render(true); } });
}
const value = n => { const v = String(n).match(/\d[\d.,]*/)?.[0] || ''; const m = v.replace(/[.,](?=\d{3}(?:\D|$))/g, '').replace(',', '.'); return Math.round(Number(m) * 100) / 100; };

const DO = {
  open: (e) => { if (!$('#msg').value.trim()) return e.preventDefault(); S.day.opened = current; persist(); setTimeout(() => { opened = true; actions(); }, 400); },
  back: () => { opened = false; delete S.day.opened; persist(); actions(); },
  sent: () => { const p = person(current), about = S.drafts[p.id]?.animal ?? suggest(p); change(w.full(p.name), () => { S.day.sent.push(p.id); (person(p.id).asked ||= []).push({ date: day(), animal: about, by: p.id === S.day.chance ? 'chance' : 'pick' }); delete S.drafts[p.id]; }); scrollTo({ top: 0, behavior: 'smooth' }); },
  skip: () => { change(w.waits(person(current).name), () => S.day.skipped.push(current)); scrollTo({ top: 0, behavior: 'smooth' }); },
  never: () => { change(w.neverDone(person(current).name), () => { person(current).never = true; }); scrollTo({ top: 0, behavior: 'smooth' }); },
  neverHere: (e, b) => change(w.neverDone(person(b.dataset.id).name), () => { person(b.dataset.id).never = true; }),
  allow: (e, b) => change(w.savedMsg, () => { person(b.dataset.id).never = false; }),
  remove: (e, b) => change(w.removed(person(b.dataset.id).name), () => { S.people = S.people.filter(p => p.id !== b.dataset.id); }),
  undo: () => { const u = undo; $('#say').classList.add('hidden'); undo = null; u?.(); },
  reset: () => { S = sample(lang); S.day.date = day(); current = null; $('#say').classList.add('hidden'); undo = null; persist(); render(true); scrollTo(0, 0); },
  mine: async () => { await open('mine'); go(S.me.name ? (S.people.length ? 'today' : 'add') : 'settings'); }, sample: async () => { await open('sample'); go('today'); },
  totals: async () => { const t = tally(S.people, day()); try { await navigator.clipboard.writeText(`Ask Kindly ${day()} ${S.me.money} pick ${t.pick.asked}/${t.pick.gave}/${t.pick.money} chance ${t.chance.asked}/${t.chance.gave}/${t.chance.money}`); say(w.copied); } catch { say(w.noCopy); } },
  unread: () => { review = null; render(true); }, edit: (e, b) => { editAnimal = b.dataset.id; render(); $('.wide input[name=name]').focus(); }, newAnimal: () => { editAnimal = 'new'; render(); $('.wide input[name=name]').focus(); }, closeAnimal: () => { editAnimal = null; render(true); },
  removeAnimal: (e, b) => change(w.removed(animal(b.dataset.id).name), () => { S.animals = S.animals.filter(a => a.id !== b.dataset.id); S.drafts = {}; editAnimal = null; }),
  backup: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'ask-kindly', saved: day(), data: S })], { type: 'application/json' })); a.download = `ask-kindly-${day()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
  wipe: (e, b) => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = w.wipeSure; return; } saving.then(store.clear).catch(() => {}).then(async () => { tabs?.postMessage('wiped'); await open('sample'); go('today'); say(w.wiped); }); },
};
const FORM = {
  gift: f => { const a = value(f.amount), p = person(f.who); if (!(a > 0)) return say(w.needAll); if (f.date > day()) return say(w.future); const n = needNow(); change(w.giftAdded(p.name, money(a)), () => { person(p.id).gifts.push({ date: f.date, amount: a, animal: n?.animal || '', need: n?.id || '' }); S.drafts = {}; }, { link: wa(p, thanks(lang, { person: p.name, me: S.me.name, amount: money(a), need: n })), label: w.thank }); },
  person: f => change(w.savedMsg, () => { Object.assign(person(f.id), { name: f.name.trim(), phone: f.phone.trim() }); delete S.drafts[f.id]; }),
  read: f => { if (!f.text.trim()) return $('#paste').focus(); review = { ...readList(f.text), input: f.text }; render(true); scrollTo(0, 0); },
  one: f => { const a = value(f.amount); if (!f.name.trim() || !(a > 0) || !f.date) return say(w.needAll); if (f.date > day()) return say(w.future); change(w.kept(1), () => addPeople([{ name: f.name.trim(), full: f.name.trim(), phone: f.phone.trim(), gifts: [{ date: f.date, amount: a, animal: f.animal || '' }] }])); },
  keep: f => {
    const list = review.people.map((p, i) => ({ ...p, gifts: p.gifts.map(g => ({ ...g })), name: f['n' + i].trim() || p.name, drop: f['x' + i] })).filter(p => !p.drop);
    const more = review.fix.map((x, i) => ({ name: f['fn' + i].trim(), amount: value(f['fa' + i]), date: f['fd' + i], phone: x.phone, note: x.line })).filter(x => x.name && x.amount > 0 && x.date && x.date <= day());
    if (!list.length && !more.length) return say(w.needAll);
    for (const p of group(more)) { const old = list.find(x => same(x, p)); if (old) old.gifts.push(...p.gifts); else list.push(p); }
    change(w.kept(list.length), () => { addPeople(list); review = null; }); navigator.storage?.persist?.(); go(S.animals.length ? 'today' : 'animals');
  },
  animal: f => change(w.savedMsg, () => { const old = animal(f.id), a = old || { id: id(), photo: '' }, news = f.news.trim(); Object.assign(a, { name: f.name.trim(), they: f.they, kind: f.kind.trim().replace(/[.,]+$/, ''), newsDate: news === a.news ? a.newsDate : day(), news }); if (f.picture) a.photo = f.picture; if (!old) S.animals.push(a); S.drafts = {}; editAnimal = null; }),
  need: f => { const c = value(f.cost), what = f.what.trim().replace(/[.,]+$/, ''); if (Boolean(what) !== c > 0) return say(`${w.what}, ${w.cost}?`); change(w.savedMsg, () => { S.need = what ? { id: S.need?.what === what ? S.need.id : id(), what, cost: c, animal: f.animal } : null; S.drafts = {}; }); },
  me: f => { const first = !S.me.name; Object.assign(S.me, { name: f.name.trim(), country: f.country, money: f.money.trim(), dial: f.dial.replace(/\D/g, ''), pay: f.pay.trim(), check: mode !== 'mine' || Boolean(f.check) }); if (!S.me.check) S.day.chance = ''; S.drafts = {}; persist(); if (first && !S.people.length) go('add'); else { render(true); say(w.savedMsg); } },
};

document.addEventListener('click', e => {
  const pick = e.target.closest('[data-pick]'), b = e.target.closest('[data-do]'), sum = e.target.closest('.who > summary');
  if (pick) { if (S.day.sent.includes(pick.dataset.pick)) return say(w.already(person(pick.dataset.pick).name)); current = pick.dataset.pick; opened = false; delete S.day.opened; persist(); return render(true); }
  if (sum) { e.preventDefault(); const x = sum.parentElement.dataset.id; openPerson = openPerson === x ? null : x; render(); $(`.who[data-id="${CSS.escape(x)}"] > summary`)?.focus({ preventScroll: true }); return; }
  if (b) DO[b.dataset.do]?.(e, b);
});
document.addEventListener('submit', e => { const f = e.target.closest('[data-form]'); if (!f) return; e.preventDefault(); FORM[f.dataset.form](Object.fromEntries(new FormData(f))); });
document.addEventListener('input', e => { if (e.target.id === 'msg') { S.drafts[current] = { animal: $('#about')?.value ?? suggest(person(current)), text: e.target.value }; persist(); fit(); actions(); } });
document.addEventListener('change', async e => {
  const t = e.target, f = t.files?.[0];
  if (t.id === 'about') { S.drafts[current] = { animal: t.value, text: draft(person(current), t.value) }; opened = false; delete S.day.opened; persist(); render(); $('#about')?.focus({ preventScroll: true }); }
  if (t.id === 'lang') { lang = t.value; pref.set('lang', lang); S.drafts = {}; if (mode === 'sample') { S = sample(lang); S.day.date = day(); current = null; } persist(); render(); $('#lang').focus(); }
  if (t.id === 'country') { const p = PLACES.find(x => x.code === t.value); if (p) { t.form.money.value = p.money; t.form.dial.value = p.dial; } }
  if (t.name === 'order' && review) { review = { ...readList(review.input, { order: t.value }), input: review.input }; render(); $('[name=order]:checked')?.focus(); }
  if (t.id === 'file' && f) readFile(f);
  if (t.id === 'photo' && f) { try { const d = await store.shrink(f); t.form.picture.value = d; $('#shot').innerHTML = `<img src="${d}" alt="">`; } catch { say(w.badPhoto); } }
  if (t.id === 'restore' && f) { try { const d = store.fromBackup(await f.text()), old = S; S = d; S.day.date = day(); persist(); go('today'); render(true); say(w.restored, { back: () => { S = old; persist(); render(true); } }); } catch { say(w.badBackup); } }
});
addEventListener('hashchange', () => { if (where() !== 'add') review = null; editAnimal = null; render(true); scrollTo(0, 0); });
addEventListener('resize', fit); document.fonts?.ready.then(fit);
document.addEventListener('visibilitychange', async () => { if (document.hidden || !S) return; await catchUp(); if (S.day.date !== day()) { await open(mode); render(); } });
tabs?.addEventListener('message', () => { if (!document.hidden) catchUp(); });
document.addEventListener('input', e => { if (e.target.closest('form')) typing = true; });

await open(mode); render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
