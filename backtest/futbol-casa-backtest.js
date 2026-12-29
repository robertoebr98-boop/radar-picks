// Fútbol: cuánto debe pesar la casa frente al modelo, con momios de cierre reales (ESPN / DraftKings).
// Uso: node backtest/futbol-casa-backtest.js <archivo.jsonl de espn-descargar.js> <peso de la casa 0–1> [liga,liga]
// Cada partido se predice solo con los anteriores (tabla, local/visita, rival y remates a puerta) y pasa por M.analyze, igual que la página.
const fs = require('fs'), M = require('../model.js');
const [, , file, w = '0.9', only] = process.argv;
M.CFG.MARKET_WEIGHT = +w;
const G = [...new Map(fs.readFileSync(file, 'utf8').trim().split('\n').map(l => { const r = JSON.parse(l); return [r.id, r]; })).values()]
  .filter(r => !only || only.split(',').includes(r.l)).sort((a, b) => (a.date < b.date ? -1 : 1));
const dec = M.americanToDecimal, defs = M.marketDefs('L', 'V');
const IDS = ['1', 'X', '2', '1X', 'X2', '12', 'O1.5', 'O2.5', 'U2.5', 'U3.5', 'H0.5', 'A0.5', 'BTTS'];
const S = {}, B = {}, seasons = new Map(); let n = 0;
const blank = () => ({ gp: 0, gf: 0, ga: 0 });
for (const r of G) {
  const key = r.l + r.season.year;
  if (!seasons.has(key)) seasons.set(key, { T: new Map(), hist: [], prev: (seasons.get(r.l + (r.season.year - 1)) || { hist: [] }).hist.map(m => ({ ...m, prevSeason: true })) });
  const { T, hist, prev } = seasons.get(key), h = r.home, a = r.away, o = r.pc[0];
  const g = id => { if (!T.has(id)) T.set(id, { ...blank(), sf: 0, home: blank(), away: blank() }); return T.get(id); };
  const sot = t => { const v = (t.st && t.st.shotsOnTarget) ?? (t.bx && t.bx.shotsOnTarget); return v == null ? null : +v; };
  const th = T.get(h.id), ta = T.get(a.id);
  if (th && ta && th.gp >= 4 && ta.gp >= 4 && o && o.hm && o.am && o.dm && o.t && o.oo && o.uo && /FULL_TIME|FINAL$/.test(r.st)) {
    const all = [...T.values()], avg = M.leagueAverage(all), conv = avg / (all.reduce((s, x) => s + x.sf, 0) / all.reduce((s, x) => s + x.gp, 0) || Infinity);
    const opp = id => { const x = T.get(id); return x && x.gp ? M.strength(x, avg) : null; };
    const side = (id, team, split) => {
      const ev = [...hist, ...prev].filter(m => m.homeId === id || m.awayId === id);
      const se = conv ? ev.filter(m => m.sh != null && m.sa != null).map(m => ({ ...m, hs: m.sh * conv, as: m.sa * conv })) : [];
      const goals = M.adjustedStrength(ev, id, opp, avg);
      return { team, split, adj: se.length >= 4 ? M.combineAdj(goals, M.adjustedStrength(se, id, opp, avg)) : goals };
    };
    const L = +o.t, tot = L === 2.5 ? { over25: dec(o.oo), under25: dec(o.uo) } : { line: L, over: dec(o.oo), under: dec(o.uo) };
    const res = M.analyze({ avg, home: side(h.id, th, th.home), away: side(a.id, ta, ta.away) }, +w ? { odds1: dec(o.hm), oddsX: dec(o.dm), odds2: dec(o.am), ...tot } : null, { home: 'L', away: 'V' });
    n++;
    for (const id of IDS) {
      const p = res.markets.find(m => m.id === id).p, y = defs.find(d => d.id === id).fn(h.g, a.g) ? 1 : 0;
      S[id] = (S[id] || 0) + (p - y) ** 2;
      if (p >= 0.6) { const b = p < 0.7 ? '60-70' : p < 0.8 ? '70-80' : p < 0.9 ? '80-90' : '90+', c = B[b] = B[b] || [0, 0, 0]; c[0]++; c[1] += p; c[2] += y; }
    }
  }
  const H = g(h.id), A = g(a.id);
  for (const [t, s, x, y] of [[H, H.home, h.g, a.g], [A, A.away, a.g, h.g]]) for (const z of [t, s]) { z.gp++; z.gf += x; z.ga += y; }
  H.sf += sot(h) || 0; A.sf += sot(a) || 0;
  hist.push({ date: r.date, homeId: h.id, awayId: a.id, hs: h.g, as: a.g, sh: sot(h), sa: sot(a) });
}
console.log(`casa ${w} · ${n} partidos · Brier 1X2 ${((S['1'] + S.X + S['2']) / n).toFixed(4)} · ` + ['O1.5', 'O2.5', 'U3.5', 'BTTS'].map(k => `${k} ${(S[k] / n).toFixed(4)}`).join(' · '));
console.log('  ' + Object.keys(B).sort().map(b => `${b}: dijo ${(100 * B[b][1] / B[b][0]).toFixed(1)} pasó ${(100 * B[b][2] / B[b][0]).toFixed(1)} (${B[b][0]})`).join(' | '));
