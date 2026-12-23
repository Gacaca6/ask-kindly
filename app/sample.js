// Invented people and animals, for trying the app. Dates move with today so the sample never looks old.
import { empty } from './store.js';
const ago = m => { const d = new Date(); d.setDate(12); d.setMonth(d.getMonth() - m); if (d > new Date()) d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 10); };
const T = {
  en: { boss: ['the grumpy tabby', 'He went home with a family on Saturday, and he already owns their sofa.'], biscuit: ['the scruffy one who hid behind the washing machine', 'She was adopted last week. She sleeps on the bed now.'], captain: ['the hound with the bad leg', 'His leg healed, and he moved in with his new family on Sunday.'], kopi: 'the new puppy', need: 'puppy vaccines' },
  ms: { boss: ['kucing belang yang garang tu', 'Hari Sabtu lalu dia dah ikut keluarga baru, dan sofa mereka dah jadi milik dia.'], biscuit: ['yang selekeh dan suka menyorok belakang mesin basuh', 'Dia dah ada keluarga sejak minggu lepas. Sekarang dia tidur atas katil.'], captain: ['anjing yang sakit kaki tu', 'Kaki dia dah sembuh, dan hari Ahad lalu dia pindah ke rumah keluarga baru.'], kopi: 'anak anjing yang baru sampai', need: 'vaksin anak anjing' },
};
export function sample(lang) {
  const t = T[lang] || T.en, s = empty(), day = new Date().toISOString().slice(0, 10);
  const p = (name, animal, ...gifts) => ({ id: name.toLowerCase().replace(/\W/g, ''), name, full: name, phone: '', never: false, asked: [], gifts: gifts.map(([m, amount]) => ({ date: ago(m), amount, animal, need: '' })) });
  s.me = { name: 'Mei', country: 'MY', dial: '60', money: 'RM', pay: 'https://example.org/kopi' };
  s.animals = [['boss', 'Boss', 'him'], ['biscuit', 'Biscuit', 'her'], ['captain', 'Captain', 'him']].map(([id, name, they]) => ({ id, name, they, photo: `pets/${id}.jpg`, kind: t[id][0], news: t[id][1], newsDate: day }));
  s.animals.push({ id: 'kopi', name: 'Kopi', they: 'her', photo: 'pets/kopi.jpg', kind: t.kopi, news: '', newsDate: '' });
  s.need = { id: 'n1', animal: 'kopi', what: t.need, cost: 180 };
  s.people = [p('Aisha', 'boss', [27, 50], [19, 50], [11, 80], [5, 100]), p('Daniel', 'captain', [30, 100], [14, 150]), p('Priya', 'biscuit', [22, 30], [16, 50], [9, 50], [4, 50]), p('Wei Jie', 'boss', [9, 200]), p('Farah', 'biscuit', [40, 20], [31, 20], [20, 20]), p('Tom', 'captain', [15, 50]), p('Siti', 'boss', [8, 100], [1, 100]), p('Grace', 'biscuit', [33, 50], [12, 30]), p('Hafiz', 'captain', [18, 10], [13, 10], [7, 10]), p('Lena', 'boss', [47, 100]), p('Kumar', 'captain', [6, 50]), p('Yuki', 'biscuit', [26, 20])];
  return s;
}
