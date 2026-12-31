import { localDate, readTraining, TRAINING_KEY } from '../training-log.js';
import { emptyPassport, validPassport } from './passport.js';
import { validDuels } from './duels.js';

// Only aggregate records on this device. Do not pass dates, cities or race inputs via the URL.
export function annualFields(storage, now = new Date()) {
  try {
    storage ??= localStorage;
    const records = readTraining(storage.getItem(TRAINING_KEY) ?? '[]');
    const raw = storage.getItem('hlgdw25:passport');
    const passport = raw === null ? emptyPassport() : JSON.parse(raw);
    const duels = JSON.parse(storage.getItem('hlgdw25:duels') ?? '[]');
    if (!records || !validPassport(passport) || !validDuels(duels)) return null;
    const today = localDate(now);
    const year = today.slice(0, 4);
    const thisYear = row => row.at <= now.getTime() && new Date(row.at).getFullYear() === now.getFullYear();
    const days = new Set();
    let meters = 0;
    for (const row of records) {
      if (!row.date.startsWith(year) || row.date > today) continue;
      days.add(row.date);
      meters += row.distance * row.sets;
    }
    const cities = passport.cities.filter(thisYear).length;
    const runs = duels.filter(thisYear).length;
    const details = [];
    if (days.size) details.push(`训练 ${days.size} 天，累计 ${meters.toLocaleString('zh-CN')} 米`);
    if (cities) details.push(`记录 ${cities} 座城市`);
    if (runs) details.push(`保存 ${runs} 场模拟对决`);
    return details.length ? {
      title: '我的年度回顾', value: year, detail: details.join(' · '),
      note: '截至 ' + today.replaceAll('-', '.') + ' · 仅统计本机留存记录'
    } : null;
  } catch { return null; }
}
