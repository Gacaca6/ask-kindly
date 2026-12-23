// Are the picks better than chance? On about half the days one of the three people is drawn at random from everyone free that day.
// Comparing the two groups fairly answers the question. One rescuer's list is too small, so totals (never names) can be copied and pooled.
export const DAYS = 30, ENOUGH = 300;
export const draw = (free, on = true, random = Math.random) => on && free.length >= 6 && random() < .5 ? free[Math.floor(random() * free.length)].id : '';
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);
/** Counts messages old enough to judge, and gifts that came within 30 days of one. A gift counts once, for the last message before it. */
export function tally(people, today) {
  const t = { pick: { asked: 0, gave: 0, money: 0 }, chance: { asked: 0, gave: 0, money: 0 } };
  for (const p of people) {
    const asked = [...(p.asked || [])].sort((a, b) => a.date.localeCompare(b.date));
    asked.forEach((a, i) => {
      if (days(a.date, today) < DAYS) return; const next = asked[i + 1]?.date, g = p.gifts.filter(x => x.date >= a.date && days(a.date, x.date) <= DAYS && (!next || x.date < next)), s = t[a.by === 'chance' ? 'chance' : 'pick'];
      s.asked++; if (g.length) s.gave++; s.money += g.reduce((n, x) => n + x.amount, 0);
    });
  }
  return t;
}
