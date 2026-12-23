// Stands in for the rescuer's real payment link in the sample. No money moves and nothing is asked for.
import { load, save } from './store.js'; import { sample } from './sample.js'; import { WORDS } from './words.js';
const lang = (() => { try { return localStorage.getItem('ask-kindly-lang') === 'ms' ? 'ms' : 'en'; } catch { return 'en'; } })(), w = WORDS[lang], $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
document.documentElement.lang = lang; document.title = w.pracTitle;
let S; try { S = await load('sample'); } catch { /* private window */ } S ||= sample(lang);
const q = new URLSearchParams(location.search), who = () => S.people.find(x => x.id === q.get('who')) || S.people[0], pet = S.animals.find(a => a.id === S.need.animal), money = n => S.me.money + n;
const got = () => S.people.flatMap(x => x.gifts).filter(g => g.need === S.need.id).reduce((t, g) => t + g.amount, 0), left = () => Math.max(0, S.need.cost - got());
function draw(done) {
  const l = left(), sums = [...new Set([20, 50, 100, l].filter(n => n > 0 && n <= l))].sort((a, b) => a - b);
  $('#stage').innerHTML = `<p class="practice">${w.pracNote}</p><figure class="give"><img src="${esc(pet.photo)}" alt="${esc(pet.name)}" width="1000" height="715"></figure>
    <h1 tabindex="-1">${done ? esc(w.pracDone(who().name)) : esc(w.pracH(pet.name))}</h1><p class="reason">${esc(w.need(money(got()), money(S.need.cost), S.need.what))}</p><progress max="${S.need.cost}" value="${Math.min(got(), S.need.cost)}"></progress>
    ${done || !l ? `<p class="reason">${l ? '' : w.needMet}</p><a class="main" href="./#today">${w.pracBack}</a>` : `<div class="acts">${sums.map(n => `<button type="button" class="second" data-n="${n}">${esc(w.pracGive(money(n)))}</button>`).join('')}</div>`}`;
  if (done) $('h1').focus();
}
document.addEventListener('click', async e => { const n = Number(e.target.closest('[data-n]')?.dataset.n); if (!n) return; try { S = await load('sample') || S; } catch { /* keep this one */ } S.drafts = {}; S.rev = Math.max(Date.now(), (S.rev || 0) + 1); who().gifts.push({ date: new Date().toLocaleDateString('en-CA'), amount: n, animal: S.need.animal, need: S.need.id }); try { await save('sample', S); if (globalThis.BroadcastChannel) { const tabs = new BroadcastChannel('ask-kindly'); tabs.postMessage('sample'); tabs.close(); } } catch { /* shown, not kept */ } draw(true); });
draw();
