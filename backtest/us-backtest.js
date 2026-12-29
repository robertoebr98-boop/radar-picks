// NBA / NFL con el mismo código de la página (nba.js, nfl.js): calibra jugadores y líneas de partido.
// Uso: node backtest/us-backtest.js <nba|nfl> <archivo.jsonl de espn-descargar.js> [desde AAAA-MM-DD]
// Cada partido se predice solo con partidos anteriores de la misma temporada.
const fs = require('fs');
const [, , lg, file, since = '0'] = process.argv;
const N = require(`../${lg}.js`), P = N.PCFG, nba = lg === 'nba';
const G = [...new Map(fs.readFileSync(file, 'utf8').trim().split('\n').map(l => { const r = JSON.parse(l); return [r.id, r]; })).values()]
  .filter(r => r.season.type === 2 || r.season.type === 3).sort((a, b) => (a.date < b.date ? -1 : 1));
const B = {};
const add = (k, p, y) => {
  if (p < 0.5) { p = 1 - p; y = !y; }
  if (p < 0.6) return;
  const b = p < 0.7 ? '60-70' : p < 0.8 ? '70-80' : '80+', c = (B[k] = B[k] || {})[b] = B[k][b] || [0, 0, 0];
  c[0]++; c[1] += p; c[2] += y ? 1 : 0;
};
const hist = new Map(); // equipo|temporada → box scores anteriores
for (const r of G) {
  const box = N.parseBox({ boxscore: { players: r.players } }).filter(x => !x.dnp);
  for (const t of ['home', 'away']) {
    const id = String(r[t].id), key = id + '|' + r.season.year, h = hist.get(key) || [];
    if (r.date >= since && h.length >= 5) for (const pl of N.playerLines(h.slice(-P.GAMES), id)) {
      const now = box.find(x => x.id === pl.id && x.team === id);
      if (!now) continue; // no jugó: la apuesta se anula
      for (const l of pl.legs) add(l.stat, l.p, (l.stat === 'td' ? now.rushTd + now.recTd : now[l.stat]) >= l.line);
    }
    h.push(box); hist.set(key, h);
  }
  const o = r.pc[0];
  if (r.date >= since && o && o.s != null && o.t) {
    const pr = { margin: -o.s, total: o.t }, m = r.home.g - r.away.g, tot = r.home.g + r.away.g;
    for (const d of [-10, -7, -4, 4, 7, 10]) {
      const x = Math.floor(pr.margin) + 0.5 + d, y = Math.floor(pr.total) + 0.5 + d;
      add('hándicap alterno', N.pHomeBy(pr, x), m > x); add('total alterno', N.pOver(pr, y), tot > y);
    }
  }
}
for (const [k, v] of Object.entries(B)) console.log(k.padEnd(17), Object.keys(v).sort().map(b => `${b}: dijo ${(100 * v[b][1] / v[b][0]).toFixed(1)} pasó ${(100 * v[b][2] / v[b][0]).toFixed(1)} (${v[b][0]})`).join(' | '));
