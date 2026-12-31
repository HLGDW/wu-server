// Offsets are re-evaluated for every instant. Never assume a fixed time zone or a 24-hour local day.
const clocks = new Map();
const pad = n => String(n).padStart(2, '0');
const rad = Math.PI / 180;
const day = 86400000;

export function local(zone, ms = Date.now()) {
  if (!clocks.has(zone)) {
    try {
      clocks.set(zone, new Intl.DateTimeFormat('en-GB', {
        timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
      }));
    } catch { clocks.set(zone, null); }
  }
  const format = clocks.get(zone);
  if (!format || !Number.isFinite(ms)) return null;
  const p = Object.fromEntries(format.formatToParts(ms).map(v => [v.type, v.value]));
  const midnight = Date.UTC(+p.year, +p.month - 1, +p.day);
  const minutes = Number(p.hour) * 60 + Number(p.minute);
  return {
    date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`,
    offset: midnight / 60000 + minutes - Math.floor(ms / 60000), midnight, minutes
  };
}

export function utcOffset(minutes) {
  const n = Math.abs(minutes);
  return `UTC${minutes < 0 ? '−' : '+'}${pad(Math.floor(n / 60))}:${pad(n % 60)}`;
}

export function distance(a, b) {
  const hav = x => Math.sin(rad * x / 2) ** 2;
  const h = hav(b.lat - a.lat) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * hav(b.lon - a.lon);
  return Math.round(12742 * Math.asin(Math.sqrt(Math.min(h, 1))));
}

// Approximate sunrise equation with a level horizon, refraction and solar radius −0.833°.
// Date follows the city's calendar, even on opposite sides of the date line.
// Reference for definitions and assumptions: https://gml.noaa.gov/grad/solcalc/calcdetails.html
export function daylight({ lat, lon, zone }, ms = Date.now()) {
  const here = local(zone, ms);
  if (!here || !Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180) return null;
  const epoch = Date.UTC(2000, 0, 1, 12);
  const d = (here.midnight + day / 2 - epoch) / day + .0009 - lon / 360;
  const m = (357.5291 + .98560028 * d) * rad;
  const c = 1.9148 * Math.sin(m) + .02 * Math.sin(2 * m) + .0003 * Math.sin(3 * m);
  const lambda = m + (c + 102.9372 + 180) * rad;
  const decl = Math.asin(Math.sin(23.4397 * rad) * Math.sin(lambda));
  const cos = (Math.sin(-.833 * rad) - Math.sin(lat * rad) * Math.sin(decl)) / (Math.cos(lat * rad) * Math.cos(decl));
  const noon = epoch + day * (d + .0053 * Math.sin(m) - .0069 * Math.sin(2 * lambda));
  const half = Math.acos(Math.min(1, Math.max(-1, cos))) / (2 * Math.PI) * day;
  const time = t => local(zone, Math.round(t / 60000) * 60000).time;
  return {
    state: cos < -1 ? '极昼' : cos > 1 ? '极夜' : ms >= noon - half && ms < noon + half ? '白昼' : '夜间',
    sunrise: Math.abs(cos) > 1 ? '—' : time(noon - half), noon: time(noon),
    sunset: Math.abs(cos) > 1 ? '—' : time(noon + half), minutes: Math.round(half / 30000)
  };
}
