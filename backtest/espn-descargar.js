// Baja de ESPN (gratis) los partidos terminados con su resultado, momio de cierre de DraftKings y box score.
// Uso: node backtest/espn-descargar.js <basketball|football|soccer> <salida.jsonl> <desde> <hasta> <liga...>
//   node backtest/espn-descargar.js basketball data/nba.jsonl 2025-10-21 2026-12-28 nba
//   node backtest/espn-descargar.js football   data/nfl.jsonl 2025-09-01 2026-12-28 nfl
//   node backtest/espn-descargar.js soccer     data/fut.jsonl 2025-07-15 2026-12-28 eng.1 esp.1 mex.1
// ESPN trae momios desde ~enero 2026; antes solo resultado y estadísticas. Si se corta, volver a correrlo sigue donde iba.
const fs = require('fs');
const [, , sport, OUT, from, to, ...leagues] = process.argv;
const B = `https://site.api.espn.com/apis/site/v2/sports/${sport}/`;
async function get(u, tries = 4) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(B + u); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    catch (e) { if (i >= tries) throw e; await new Promise(r => setTimeout(r, 1000 * 2 ** i)); }
  }
}
async function pool(xs, n, f) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < xs.length) { const x = xs[i++]; try { await f(x); } catch (e) { console.error('falló', String(x).slice(0, 60), String(e)); } } }));
}
const stats = xs => Object.fromEntries((xs || []).map(x => [x.name, x.displayValue]));
(async () => {
  const done = new Set(fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l).id) : []);
  const days = [];
  for (let d = new Date(from); d <= new Date(to); d = new Date(+d + 864e5)) for (const l of leagues) days.push([l, d.toISOString().slice(0, 10).replace(/-/g, '')]);
  const evs = new Map();
  await pool(days, 8, async ([l, d]) => { for (const e of (await get(`${l}/scoreboard?dates=${d}`)).events || []) if (e.status.type.completed) evs.set(e.id, [e.id, l, e]); });
  console.log('partidos', evs.size);
  await pool([...evs.values()].filter(e => !done.has(e[0])), 8, async ([id, l, e]) => {
    const s = await get(`${l}/summary?event=${id}`), c = e.competitions[0];
    const r = { id, l, date: e.date, season: e.season, st: e.status.type.name };
    for (const t of c.competitors) r[t.homeAway] = { id: t.id, n: t.team.displayName, g: +t.score, st: stats(t.statistics) };
    for (const t of (s.boxscore && s.boxscore.teams) || []) (r.home.id === t.team.id ? r.home : r.away).bx = stats(t.statistics);
    if (sport !== 'soccer') r.players = ((s.boxscore && s.boxscore.players) || []).map(t => ({ team: { id: t.team.id }, statistics: (t.statistics || []).map(g => ({ name: g.name, keys: g.keys, athletes: (g.athletes || []).map(a => ({ athlete: { id: a.athlete.id, displayName: a.athlete.displayName }, stats: a.stats, didNotPlay: a.didNotPlay })) })) }));
    r.pc = (s.pickcenter || []).slice(0, 1).map(p => ({ s: p.spread, t: p.overUnder, oo: p.overOdds, uo: p.underOdds, hm: p.homeTeamOdds?.moneyLine, am: p.awayTeamOdds?.moneyLine, dm: p.drawOdds?.moneyLine }));
    fs.appendFileSync(OUT, JSON.stringify(r) + '\n');
  });
  console.log('listo');
})();
