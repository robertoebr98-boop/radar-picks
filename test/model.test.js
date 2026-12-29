const assert = require('assert');
const M = require('../model.js');
const D = require('../data.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('matriz suma 1', () => {
  const m = M.scoreMatrix(1.6, 1.1); let s = 0; m.forEach(r => r.forEach(v => s += v));
  assert(Math.abs(s - 1) < 1e-9);
});
t('Dixon-Coles sube el 1-1 y el 0-0 con rho negativo', () => {
  const a = M.scoreMatrix(1.3, 1.1, 0), b = M.scoreMatrix(1.3, 1.1, -0.08);
  assert(b[1][1] > a[1][1] && b[0][0] > a[0][0]);
});
t('americano a decimal', () => {
  assert.strictEqual(M.americanToDecimal(-110).toFixed(3), '1.909');
  assert.strictEqual(M.americanToDecimal('+270'), 3.7);
  assert.strictEqual(M.americanToDecimal(1.45), 1.45);
});
t('sin margen suma 1', () => {
  const r = M.noVig([1.9, 3.6, 4.2]); assert(Math.abs(r.probs.reduce((a, b) => a + b) - 1) < 1e-9); assert(r.margin > 0);
});
t('equipo fuerte en casa es favorito', () => {
  const inp = { avg: 1.4, home: { team: { gp: 15, gf: 30, ga: 12 }, form: 1 }, away: { team: { gp: 15, gf: 15, ga: 25 }, form: 1 } };
  const r = M.analyze(inp, null, { home: 'A', away: 'B' });
  const p1 = r.markets.find(m => m.id === '1').p, p2 = r.markets.find(m => m.id === '2').p;
  assert(p1 > 0.55 && p2 < 0.2, `${p1} ${p2}`);
  assert(r.markets.every(m => m.worst <= m.p + 1e-9));
});
t('mezcla con mercado mueve 1X2 según MARKET_WEIGHT', () => {
  const inp = { avg: 1.4, home: { team: { gp: 15, gf: 21, ga: 21 }, form: 1 }, away: { team: { gp: 15, gf: 21, ga: 21 }, form: 1 } };
  const solo = M.analyze(inp, null, { home: 'A', away: 'B' });
  const mix = M.analyze(inp, { odds1: 1.5, oddsX: 4.2, odds2: 6.5 }, { home: 'A', away: 'B' });
  const s1 = solo.markets[0].p, m1 = mix.markets[0].p, k1 = mix.market.probs[0];
  const w = M.CFG.MARKET_WEIGHT;
  assert(Math.abs(m1 - ((1 - w) * s1 + w * k1)) < 0.02, `${s1} ${m1} ${k1}`);
});
t('veredicto', () => {
  const mk = { p: 0.8, worst: 0.74 };
  assert.strictEqual(M.verdict(mk, 1.35).tag, 'doblete');
  assert.strictEqual(M.verdict(mk, 1.2).tag, 'momio-bajo');
  assert.strictEqual(M.verdict({ p: 0.5, worst: 0.4 }, 2.2).tag, 'volado');
  assert.strictEqual(M.verdict({ p: 0.4, worst: 0.3 }, 2.8).tag, 'valor');
  assert.strictEqual(M.verdict({ p: 0.4, worst: 0.3 }, 2.4).tag, 'sin-valor');
});
t('forma', () => {
  assert(M.formFactor(['W', 'W', 'W', 'W', 'W'], 1.5) > 1);
  assert(M.formFactor(['L', 'L', 'L', 'L', 'L'], 1.5) < 1);
  assert.strictEqual(M.formFactor([], 1.5), 1);
});
t('buscar equipos y texto', () => {
  const list = [{ id: '1', name: 'Tigres UANL', short: 'Tigres', abbr: 'TIG' }, { id: '2', name: 'América', short: 'América', abbr: 'AME' }, { id: '3', name: 'Atlético de San Luis', short: 'San Luis', abbr: 'ASL' }];
  assert.deepStrictEqual(D.parseMatchText('Tigres vs America'), ['Tigres', 'America']);
  assert.strictEqual(D.findTeam(list, 'america').id, '2');
  assert.strictEqual(D.findTeam(list, 'san luis').id, '3');
  assert.strictEqual(D.findTeam(list, 'tig').id, '1');
});
t('parse de odds formato scoreboard', () => {
  const o = D.parseOdds({ provider: { name: 'DK' }, overUnder: 2.5, moneyline: { home: { close: { odds: '-120' } }, away: { close: { odds: '+300' } }, draw: { close: { odds: '+250' } } }, total: { over: { close: { odds: '-105' } }, under: { close: { odds: '-115' } } } });
  assert.strictEqual(o.ml.home, '-120'); assert.strictEqual(o.total.line, 2.5); assert.strictEqual(o.total.over, '-105');
});
t('alias: Köln, Chivas, Inter', () => {
  const list = [{ id: '122', name: 'FC Cologne', short: 'Cologne', abbr: 'KOE' }, { id: '132', name: 'Bayern Munich', short: 'Bayern', abbr: 'MUN' }, { id: '268', name: 'Borussia Mönchengladbach', short: 'Gladbach', abbr: 'BMG' }, { id: '219', name: 'Guadalajara', short: 'Guadalajara', abbr: 'GDL' }, { id: '110', name: 'Internazionale', short: 'Internazionale', abbr: 'INT' }];
  assert.strictEqual(D.findTeam(list, 'Köln').id, '122');
  assert.strictEqual(D.findTeam(list, 'koln').id, '122');
  assert.strictEqual(D.findTeam(list, 'Bayern München').id, '132');
  assert.strictEqual(D.findTeam(list, 'Mönchengladbach').id, '268');
  assert.strictEqual(D.findTeam(list, 'chivas').id, '219');
  assert.strictEqual(D.findTeam(list, 'Inter').id, '110');
});
t('fuerza ajustada: anotar a un rival fuerte vale más', () => {
  const opp = id => id === 'fuerte' ? { att: 1.3, def: 0.7 } : { att: 0.8, def: 1.3 };
  const ms = r => Array.from({ length: 8 }, (_, i) => ({ date: `2026-10-${10 + i}`, homeId: 'A', awayId: r, hs: 2, as: 1 }));
  const vsFuerte = M.adjustedStrength(ms('fuerte'), 'A', opp, 1.4), vsDebil = M.adjustedStrength(ms('debil'), 'A', opp, 1.4);
  assert(vsFuerte.att > vsDebil.att && vsFuerte.def < vsDebil.def);
});
t('lo reciente pesa más', () => {
  const opp = () => ({ att: 1, def: 1 });
  const old = Array.from({ length: 10 }, (_, i) => ({ date: `2026-08-${10 + i}`, homeId: 'A', awayId: 'B', hs: 0, as: 0 }));
  const recent = Array.from({ length: 4 }, (_, i) => ({ date: `2026-11-${10 + i}`, homeId: 'A', awayId: 'B', hs: 3, as: 0 }));
  const a = M.adjustedStrength([...old, ...recent], 'A', opp, 1.4);
  const flat = (4 * 3) / (14 * 1.4 * 1.1);
  assert(a.att > flat, `${a.att} ${flat}`);
});
t('remates a puerta del calendario de ESPN', () => {
  const ev = { id: '1', date: '2026-11-08T14:30Z', competitions: [{ status: { type: { completed: true } }, competitors: [
    { id: '122', homeAway: 'home', score: '1', team: { id: '122', displayName: 'FC Cologne' }, statistics: [{ name: 'shotsOnTarget', displayValue: '6' }, { name: 'totalShots', displayValue: '12' }] },
    { id: '131', homeAway: 'away', score: '2', team: { id: '131', displayName: 'Bayer Leverkusen' }, statistics: [{ name: 'shotsOnTarget', displayValue: '8' }] }] }] };
  const e = D.parseEvent(ev);
  assert.strictEqual(e.homeSot, 6); assert.strictEqual(e.awaySot, 8); assert.strictEqual(e.hs, 1);
  assert.strictEqual(D.espnDay('2026-11-01T02:00Z'), '20261031');
});
t('combinar goles y remates', () => {
  const c = M.combineAdj({ att: 1, def: 1, n: 10 }, { att: 1.5, def: 0.5, n: 10 });
  assert(Math.abs(c.att - (0.2 + 0.8 * 1.5)) < 1e-9);
  assert.strictEqual(M.combineAdj({ att: 1, def: 1, n: 10 }, { att: 2, def: 2, n: 2 }).att, 1);
});

// ---- Pronóstico del día ----
global.RadarModel = M; global.RadarData = D;
const Y = require('../day.js');
t('ticket: una pata por partido, momio ≥1.30, máx 10', () => {
  const st = new Map([['1', { gp: 15, gf: 32, ga: 10, pts: 35 }], ['2', { gp: 15, gf: 12, ga: 28, pts: 12 }], ['3', { gp: 15, gf: 21, ga: 21, pts: 21 }], ['4', { gp: 15, gf: 20, ga: 22, pts: 20 }]]);
  const ev = (id, h, a, odds) => ({ id, date: '2026-11-21T20:00Z', homeId: h, awayId: a, homeName: 'Equipo ' + h, awayName: 'Equipo ' + a, homeForm: 'WWWDW', awayForm: 'LLDLL', odds });
  const ms = [];
  for (let i = 0; i < 14; i++) ms.push(Y.soccerMatch(ev(String(i), i % 2 ? '1' : '3', i % 2 ? '2' : '4', null), st, 1.4));
  const tk = Y.buildTicket(ms);
  assert(tk.legs.length <= 10);
  assert(tk.legs.every(x => (x.leg.odd || x.leg.minNeeded) >= 1.30 && x.leg.tag !== 'volado' && x.leg.p >= 0.62));
  assert.strictEqual(new Set(tk.legs.map(x => x.match.ev.id)).size, tk.legs.length);
  const strong = ms[1];
  assert.strictEqual(strong.winner.id, '1');
});
t('NBA: probabilidad sin margen', () => {
  const r = Y.usMatch({ id: 'x', homeName: 'Lakers', awayName: 'Jazz', odds: { ml: { home: -300, away: 240 }, total: {} } });
  assert(r.winner.id === '1' && r.winner.p > 0.7 && r.winner.p < 0.76);
});
t('día de sorpresas: estrategia defensiva', () => {
  const st = new Map([['1', { gp: 15, gf: 32, ga: 10, pts: 35 }], ['2', { gp: 15, gf: 12, ga: 28, pts: 12 }]]);
  const played = [];
  for (let i = 0; i < 5; i++) {
    const m = Y.soccerMatch({ id: 'p' + i, date: '2026-11-20T15:00Z', homeId: '1', awayId: '2', homeName: 'Fuerte', awayName: 'Débil', homeForm: 'WWWWW', awayForm: 'LLLLL', odds: null, completed: true, hs: 0, as: 2 }, st, 1.4);
    played.push(m);
  }
  const rv = Y.reviewPlayed(played);
  assert(rv.n === 5 && rv.surprises.length === 5, JSON.stringify([rv.n, rv.hits, rv.surprises.length]));
  const r = Y.strategy(rv);
  assert.strictEqual(r.mode, 'defensivo'); assert(r.MAX_LEGS <= 4 && r.MIN_P >= 0.72);
  assert.strictEqual(Y.strategy({ n: 1 }).mode, 'normal');
});
t('nombres de casas vs ESPN', () => {
  const ok = [['1. FC Köln', 'FC Cologne'], ['Bayern Munich', 'Bayern Munich'], ['Borussia Monchengladbach', 'Borussia Mönchengladbach'], ['Club America', 'América'], ['Club Leon', 'León'], ['Atletico San Luis', 'Atlético de San Luis'], ['Inter Milan', 'Internazionale'], ['Manchester United', 'Manchester United'], ['Paris Saint Germain', 'Paris Saint-Germain'], ['Tigres UANL', 'Tigres UANL'], ['FC Juarez', 'FC Juárez'], ['Pumas UNAM', 'Pumas UNAM']];
  for (const [a, b] of ok) assert(D.sameTeam(a, b), a + ' ~ ' + b);
  const no = [['Manchester United', 'Newcastle United'], ['Manchester City', 'Manchester United'], ['Real Madrid', 'Real Sociedad'], ['Atletico Madrid', 'Athletic Club'], ['Inter', 'AC Milan']];
  for (const [a, b] of no) assert(!D.sameTeam(a, b), a + ' !~ ' + b);
});
const P = require('../props.js');
t('córners/remates/tarjetas: binomial negativa y mercados', () => {
  assert(Math.abs(P.overProb(2, 1, 1.5) - (1 - Math.exp(-2) * 3)) < 1e-9); // Poisson: P(X>=2)
  assert(P.overProb(10, 1.8, 9.5) < P.overProb(10, 1, 9.5) + 0.05);
  const evs = [];
  for (let i = 0; i < 12; i++) evs.push({ homeId: i % 2 ? 'A' : 'C', awayId: i % 2 ? 'B' : 'D', stats: { home: { wonCorners: 7, totalShots: 15, shotsOnTarget: 5, foulsCommitted: 11 }, away: { wonCorners: 3, totalShots: 9, shotsOnTarget: 3, foulsCommitted: 12 } } });
  const avgs = P.teamAverages(evs);
  const mk = P.markets({ homeId: 'A', awayId: 'B' }, avgs, 'eng.1', 'A', 'B');
  const over = mk.find(x => x.id === 'C>8.5'), under = mk.find(x => x.id === 'C<8.5');
  assert(over && under && Math.abs(over.p + under.p - 1) < 1e-9);
  assert(mk.expected.corners > 8 && mk.expected.corners < 12, mk.expected.corners);
  assert(mk.find(x => x.group === 'Tarjetas'));
});
const C = require('../context.js');
t('contexto de tabla Liga MX última jornada', () => {
  const pts = [38, 33, 30, 28, 27, 26, 25, 24, 22, 21, 20, 19, 17, 15, 14, 12, 10, 8];
  const tab = pts.map((p, i) => ({ teamId: 't' + (i + 1), gp: 16, pts: p }));
  const c = C.classify(tab, 'mex.1');
  assert.strictEqual(c.get('t1').tag, 'asegurado');
  assert.strictEqual(c.get('t6').tag, 'asegurado');  // 26 pts: el 9º ya no lo alcanza
  assert.strictEqual(c.get('t8').tag, 'presion');    // defiende el 8º lugar
  assert.strictEqual(c.get('t10').tag, 'presion');   // a 3 pts del 8º con 1 partido
  assert.strictEqual(c.get('t12').tag, 'sin-nada');  // ya no alcanza
  assert.strictEqual(c.get('t18').tag, 'sin-nada');
  const early = C.classify(tab.map(x => ({ ...x, gp: 5 })), 'mex.1');
  assert.strictEqual(early.get('t1').tag, 'normal');
  assert.strictEqual(C.factor(c.get('t10')), 1.08);
});
t('últimos 5 enfrentamientos: resumen y peso 10%', () => {
  const g = [{ id: '1', homeId: 'A', awayId: 'B', hs: 3, as: 1, stats: { home: { wonCorners: 6 }, away: { wonCorners: 4 } } }, { id: '2', homeId: 'B', awayId: 'A', hs: 0, as: 2 }, { id: '3', homeId: 'A', awayId: 'B', hs: 1, as: 1 }];
  const H = M.h2hSummary(g, 'A');
  assert.strictEqual(H.n, 3); assert.strictEqual(H.w, 2); assert.strictEqual(H.d, 1);
  assert(Math.abs(H.gH - 2) < 1e-9 && Math.abs(H.gA - 2 / 3) < 1e-9);
  assert.strictEqual(H.corners.avg, 10); assert.strictEqual(H.corners.n, 1);
  const team = { gp: 10, gf: 15, ga: 12, pts: 15 };
  const base = { avg: 1.4, home: { team }, away: { team } };
  const a = M.expectedGoals(JSON.parse(JSON.stringify(base)));
  const b = M.expectedGoals({ ...JSON.parse(JSON.stringify(base)), h2h: { n: 5, gH: 3, gA: 0 } });
  assert(Math.abs(b.lh - (0.9 * a.lh + 0.1 * 3)) < 1e-9 && b.la < a.la);
  const c = M.expectedGoals({ ...JSON.parse(JSON.stringify(base)), h2h: { n: 2, gH: 3, gA: 0 } });
  assert.strictEqual(c.lh, a.lh);
});
t('más selecciones seguras: escalera baja la prob y sube el momio', () => {
  const mk = (p, est, tag = 'x') => ({ id: 'a', label: 'L', p, worst: p, est, odd: null, tag });
  const ms = [{ legs: [mk(0.75, 1.30), mk(0.85, 1.12)] }, { legs: [mk(0.70, 1.35)] }, { legs: [mk(0.50, 1.90, 'volado')] }];
  const r = Y.safeLadder(ms, 1.30);
  assert.strictEqual(r.length, 2);
  assert(Math.abs(r[1].p - 0.75 * 0.70) < 1e-9 && r[1].odd > r[0].odd);
  assert.strictEqual(Y.safeLadder(ms, 1.10)[0].legs[0].leg.p, 0.85);
});
t('mejor momio para tu riesgo: respeta la prob. mínima y maximiza el momio', () => {
  const mk = (id, p, est) => ({ id, label: id, p, worst: p, est, odd: null, tag: 'x' });
  const ms = [{ legs: [mk('a1', 0.80, 1.18), mk('a2', 0.65, 1.45)] }, { legs: [mk('b1', 0.75, 1.26), mk('b2', 0.60, 1.57)] }, { legs: [mk('c1', 0.70, 1.35)] }];
  const r = Y.bestCombos(ms, 0.40, 1.15, 3);
  for (const x of r) assert(x.p >= 0.40 - 1e-9, x.p);
  const two = r.find(x => x.n === 2);
  assert(two && Math.abs(two.odd - 1.57 * 1.35) < 1e-9, JSON.stringify(two && two.odd)); // a2+b2 = 39% no entra; la que más paga con ≥40% es b2+c1 (42%)
});
t('parlay soñador: muchas selecciones con probabilidad individual alta, sin sorpresas', () => {
  const mk = (id, p, est, group) => ({ id, label: id, p, worst: p, est, odd: null, tag: 'x', group });
  const ms = Array.from({ length: 12 }, () => ({ legs: [mk('1X', 0.80, 1.20, 'Doble oportunidad'), mk('dog', 0.25, 3.8), mk('C>8.5', 0.70, 1.33, 'Córners'), mk('K>3.5', 0.66, 1.40, 'Tarjetas')] }));
  const r = Y.dreamParlay(ms, 100, { minP: 0.65, perMatch: 2 });
  assert(r && r.reached && r.odd >= 100 * 0.97, r && r.odd);
  assert(r.legs.every(x => x.leg.p >= 0.65), 'sin sorpresas');
  assert(!r.legs.some(x => x.leg.id === 'dog'));
  assert(r.legs.length >= 10 && r.legs.length <= 20, r.legs.length);
  const by = {}; for (const x of r.legs) by[ms.indexOf(x.match)] = (by[ms.indexOf(x.match)] || 0) + 1;
  assert(Object.values(by).every(n => n <= 2));
  // si no llega con 20 selecciones, devuelve el máximo posible y lo dice
  const far = Y.dreamParlay(ms.slice(0, 2), 1e6, { minP: 0.65 });
  assert(far && far.reached === false);
});
t('lectura del partido: favorito claro, parejo y acierto', () => {
  const RR = require('../reading.js');
  const a = RR.text({ h: 'Tigres', a: 'Atlas', p1: 0.62, px: 0.22, p2: 0.16, lh: 1.9, la: 0.8, formH: ['W', 'W', 'W', 'D', 'L'], formA: ['L', 'L', 'D', 'L', 'W'], h2h: { n: 4, w: 3, d: 1, l: 0 } });
  assert(a.winner === 'h' && a.tag === 'ok' && /Tigres/.test(a.lines[0]) && /respalda/.test(a.lines[1]), JSON.stringify(a));
  const b = RR.text({ h: 'A', a: 'B', p1: 0.36, px: 0.30, p2: 0.34, lh: 1.2, la: 1.1 });
  assert(b.winner === 'x' && /parejo/.test(b.lines[0]), JSON.stringify(b));
  assert(RR.hit(a, 2, 0) === true && RR.hit(a, 1, 1) === false && RR.hit(b, 1, 0) === true && RR.hit(b, 3, 1) === false);
});
t('marcador en vivo: asegurada, en riesgo, calificación', () => {
  global.RadarModel = M;
  const LV = require('../live.js');
  const over25 = (h, a) => h + a >= 3, under35 = (h, a) => h + a <= 3;
  assert(LV.lockState(over25, 2, 1) === 'lock-ok' && LV.lockState(over25, 1, 0) === 'risk');
  assert(LV.lockState(under35, 1, 1) === 'ok' && LV.lockState(under35, 3, 1) === 'lock-bad');
  const leg = { key: 'mex.1:1:2:O2.5', matchKey: 'mex.1:1:2' };
  assert(LV.fnFor(leg)); {
    assert(LV.legState(leg, { state: 'in', hs: 2, as: 1 }).st === 'lock-ok');
    assert(LV.legState(leg, { state: 'post', completed: true, hs: 1, as: 0 }).st === 'lost');
  }
  assert(LV.grade([{ st: 'won' }, { st: 'won' }]) === 'ganado' && LV.grade([{ st: 'won' }, { st: 'lost' }]) === 'perdido' && LV.grade([{ st: 'won' }, { st: 'ok' }]) === null);
});
t('córners y tarjetas entran al ticket solo como selección estimada de ligas validadas', () => {
  global.RadarProps = require('../props.js');
  const Yd = require('../day.js');
  const ev = { homeId: 'h', awayId: 'a', homeName: 'Home FC', awayName: 'Away FC' };
  const evs = [];
  for (let i = 0; i < 30; i++) evs.push({ id: String(i), homeId: i % 2 ? 'h' : 'x' + i, awayId: i % 2 ? 'y' + i : 'a', stats: { home: { wonCorners: 6, totalShots: 14, shotsOnTarget: 5, foulsCommitted: 11 }, away: { wonCorners: 4, totalShots: 10, shotsOnTarget: 3, foulsCommitted: 12 } } });
  const avgs = global.RadarProps.teamAverages(evs);
  const L = Yd.propLegs(ev, avgs, 'eng.1');
  assert(L.length && L.every(l => l.prop && l.odd === null && /Córners|Tarjetas/.test(l.group) && l.worst < l.p));
  assert(Yd.PROP_LGS.includes('eng.1') && !Yd.PROP_LGS.includes('mex.1'));
});
t('autovalidación de córners/tarjetas: tarjetas desde la lista de jugadas y veredicto por grupo', () => {
  const Dd = require('../data.js');
  const ev = Dd.parseEvent({ id: '1', date: '2026-11-01T02:00Z', competitions: [{ status: { type: { completed: true, state: 'post' } }, competitors: [{ homeAway: 'home', id: '10', team: { id: '10' }, score: '1', statistics: [] }, { homeAway: 'away', id: '20', team: { id: '20' }, score: '0', statistics: [] }], details: [{ yellowCard: true, team: { id: '10' } }, { yellowCard: true, team: { id: '20' } }, { redCard: true, team: { id: '20' } }, { scoringPlay: true, team: { id: '10' } }] }] });
  assert.deepStrictEqual(ev.cards, { home: 1, away: 2, redH: 0, redA: 1 });
  const P = require('../props.js');
  const r = P.evaluate([], 'mex.1');
  assert(r['Córners'].ok === false && r['Tarjetas'].matches === 0);
});
t('calibración por tipo y rango, y monto sugerido con topes', () => {
  global.RadarModel = M;
  const MO = require('../money.js');
  const L = (id, p, hit) => ({ key: 'mex.1:1:2:' + id, matchKey: 'mex.1:1:2', label: id, p, hit });
  const tk = [
    { kind: 'regular', status: 'ganado', legs: [L('O1.5', 0.75), L('1X', 0.82)] },
    { kind: 'regular', status: 'perdido', legs: [L('O2.5', 0.72, false), L('1', 0.65, true), L('C>8.5', 0.7)] },
    { kind: 'sonador', status: 'perdido', legs: [L('2', 0.3, false)] },
  ];
  const c = MO.calibration(tk);
  assert.strictEqual(c.total.n, 4); assert.strictEqual(c.unknown, 1);
  assert(c.rows.find(r => r.type === 'Goles' && r.bucket === '70–80%').n === 2);
  assert.strictEqual(MO.typeOf(L('K>4.5', 0.7)), 'Tarjetas');
  assert.strictEqual(MO.suggestStake({ bank: 1000, p: 0.5, odd: 1.8 }).amount, 0); // valor esperado negativo
  const s1 = MO.suggestStake({ bank: 1000, p: 0.6, odd: 2.0 }); // kelly 0.2 → ¼ = 5% → $50
  assert.strictEqual(s1.amount, 50);
  assert.strictEqual(MO.suggestStake({ bank: 1000, p: 0.68, odd: 2.0 }).amount, 50); // tope 5% (no safe)
  assert.strictEqual(MO.suggestStake({ bank: 1000, p: 0.6, odd: 2.0, overlap: true }).amount, 25);
  assert.strictEqual(MO.suggestStake({ bank: 915.26, p: 0.001, odd: 6000, kind: 'sonador' }).amount, 5);
});
t('en vivo: minuto, lo que falta del partido y selecciones seguras', () => {
  const IP = require('../inplay.js');
  assert.strictEqual(IP.minuteOf("67'"), 67); assert.strictEqual(IP.minuteOf("45'+2'"), 45); assert.strictEqual(IP.minuteOf('HT'), 45); assert.strictEqual(IP.minuteOf('FT'), null);
  assert(IP.remaining(0) > 0.99 && Math.abs(IP.remaining(45) - 0.55) < 1e-9 && IP.remaining(80) < 0.2);
  const pr = IP.project({ lh: 1.6, la: 1.0, hs: 2, as: 0, minute: 75, names: { home: 'A', away: 'B' } });
  const by = id => pr.markets.find(x => x.id === id).p;
  assert(by('1X') > 0.97 && by('O1.5') > 0.999 && by('U4.5') > 0.85);
  const picks = IP.safePicks(pr);
  assert(picks.length && picks.every(x => x.p >= 0.8 && x.p <= 0.985 && x.need >= 1.03));
  const red = IP.project({ lh: 1.6, la: 1.0, hs: 0, as: 0, minute: 30, redH: 1 });
  const nored = IP.project({ lh: 1.6, la: 1.0, hs: 0, as: 0, minute: 30 });
  assert(red.rh < nored.rh && red.ra > nored.ra);
});
t('safe: 70%+ del modelo, tope 10% y récord propio', () => {
  const MO = require('../money.js');
  assert(MO.isSafe(0.72) && !MO.isSafe(0.6));
  const a = MO.suggestStake({ bank: 1000, p: 0.9, odd: 1.4 }), b = MO.suggestStake({ bank: 1000, p: 0.5, odd: 2.6 });
  assert(a.amount <= 100 && a.amount > 50 && b.amount <= 50);
  const tk = [{ kind: 'safe', status: 'ganado', legs: [{ p: 0.9, key: 'x:1', matchKey: 'x' }] }, { kind: 'regular', status: 'perdido', legs: [{ p: 0.6, key: 'y:1', matchKey: 'y', hit: false }] }];
  assert.strictEqual(MO.calibration(tk, ['regular', 'safe']).total.n, 2);
  assert.strictEqual(MO.calibration(tk).total.n, 1);
});
t('ticket de N selecciones para boosts: exacto, más probable y con boost', () => {
  const Y = require('../day.js');
  const res = { lh: 1.6, la: 1.0 };
  const mk = (i, ps) => ({ lg: 'x', ev: { homeId: 'h' + i, awayId: 'a' + i, date: '2026-11-22T18:00Z' }, res, legs: ps.map(([id, p, odd]) => ({ id, label: id, p, odd, est: odd, tag: 'mercado' })) });
  const ms = Array.from({ length: 12 }, (_, i) => mk(i, [['1X', 0.80 + i * 0.01, 1.22], ['U3.5', 0.75, 1.25], ['X', 0.25, 3.4]]));
  const t = Y.pickN(ms, 10, { perMatch: 1 });
  assert(t.reached && t.legs.length === 10 && t.matches === 10 && t.legs.every(x => x.leg.p >= 0.65 && x.leg.odd >= 1.2));
  assert(t.legs.every(x => x.leg.id === '1X') && t.minLeg >= 0.82 - 1e-9); // las 10 más probables
  const few = Y.pickN(ms.slice(0, 3), 6, { perMatch: 3 });
  assert(few && few.matches <= 3 && few.legs.length <= 6);
  assert.strictEqual(+Y.boosted(3, 80).toFixed(2), 4.6);
});
t('sin líneas que Draftea no ofrece (tarjetas 5.5)', () => {
  const Y = require('../day.js');
  assert(Y.NOT_IN_DRAFTEA.has('K<5.5'));
});
const OP = require('../opinion.js');
t('opinión: se califica y se compara con lo que esperaba el modelo', () => {
  OP._useMemory({});
  OP.set('a', { pick: '1X', pModel: 0.7 }); OP.set('b', { pick: '2', pModel: 0.3 }); OP.set('c', { pick: 'X', pModel: 0.28 });
  assert.strictEqual(OP.resolve('a', 1, 1).hit, true);
  assert.strictEqual(OP.resolve('b', 0, 2).hit, true);
  assert.strictEqual(OP.resolve('c', 2, 0).hit, false);
  assert.strictEqual(OP.resolve('a', 0, 3).hit, true); // ya calificada, no cambia
  const s = OP.stats();
  assert.strictEqual(s.n, 3); assert.strictEqual(s.hits, 2); assert(Math.abs(s.expected - 1.28) < 1e-9);
  assert.deepStrictEqual(s.disagree, { n: 2, hits: 1 });
  assert.strictEqual(OP.agreement(0.72).tag, 'ok');
});
const O = require('../optimize.js');
t('optimizar ticket: cambia, quita y respeta reglas', () => {
  const pool = new Map([
    ['A', { match: 'A1 vs A2', items: [
      { key: 'A:1', label: 'A1 gana', p: 0.62, prov: 1.50, provSrc: 'ESPN' },      // valor 0.93
      { key: 'A:1X', label: 'A1 o empate', p: 0.82, prov: 1.32, provSrc: 'ESPN' }, // valor 1.08
      { key: 'A:X', label: 'Empate', p: 0.50, prov: 2.10, provSrc: 'ESPN' }] }], // volado
    ['B', { match: 'B1 vs B2', items: [{ key: 'B:O1.5', label: 'O1.5', p: 0.80, prov: 1.15, provSrc: 'ESPN' }] }],
    ['C', { match: 'C1 vs C2', items: [{ key: 'C:1', label: 'C1 gana', p: 0.70, prov: 1.60, provSrc: 'consenso' }] }],
  ]);
  const legs = [
    { key: 'A:1', matchKey: 'A', match: 'A1 vs A2', label: 'A1 gana', p: 0.62, prov: 1.50, provSrc: 'ESPN', dft: null },
    { key: 'B:O1.5', matchKey: 'B', match: 'B1 vs B2', label: 'O1.5', p: 0.80, prov: 1.15, provSrc: 'ESPN', dft: null },
  ];
  const r = O.optimize(legs, pool);
  assert.deepStrictEqual(r.after.map(l => l.key), ['A:1X']);
  assert.deepStrictEqual(r.changes.map(c => c.type), ['swap', 'remove']);
  const r2 = O.optimize(legs, pool, { allowAdd: true });
  assert(r2.after.some(l => l.key === 'C:1') && !r2.after.some(l => l.key === 'A:X'));
  assert(O.summary(r2.after, 10).ev > O.summary(legs, 10).ev);
  // mismo número: la que resta se cambia por otro partido; excluye partidos de tickets abiertos
  const rk = O.optimize(legs, pool, { mode: 'keep' });
  assert.strictEqual(rk.after.length, legs.length, JSON.stringify(rk.after.map(l => l.key)));
  assert(!rk.after.some(l => l.key === 'C:1') && rk.changes.some(c => c.type === 'note')); // C (70%) es menos segura que B (80%)
  const pool2 = new Map([...pool, ['C', { match: 'C1 vs C2', items: [{ key: 'C:1', label: 'C1 gana', p: 0.80, prov: 1.40, provSrc: 'consenso' }] }]]);
  const rk2 = O.optimize(legs, pool2, { mode: 'keep' });
  assert(rk2.after.length === legs.length && rk2.after.some(l => l.key === 'C:1'));
  const rx = O.optimize(legs, pool2, { mode: 'keep', exclude: new Set(['C']) });
  assert(rx.after.length === legs.length && !rx.after.some(l => l.key === 'C:1') && rx.changes.some(c => c.type === 'note'));
  // alargar: reemplaza/quita y luego suma; nunca queda más corto si hay candidatos
  const rg = O.optimize(legs, pool, { mode: 'grow' });
  assert(rg.after.length >= legs.length && rg.after.some(l => l.key === 'C:1'), JSON.stringify(rg.after.map(l => l.key)));
  const rge = O.optimize(legs, pool, { mode: 'grow', exclude: new Set(['C']) });
  assert(rge.info.excluded === 1 && rge.info.cands === 0);
  // estimados: solo cambia a una más segura que siga pagando >= 1.30
  const est = [{ key: 'E:1', matchKey: 'E', match: 'E', label: 'E1', p: 0.64, prov: 1.47, provSrc: 'estimado' }];
  const pe = new Map([['E', { match: 'E', items: [{ key: 'E:1X', label: 'E1X', p: 0.75, prov: 1.31, provSrc: 'estimado' }, { key: 'E:O0.5', label: 'O0.5', p: 0.93, prov: 1.05, provSrc: 'estimado' }] }]]);
  assert.strictEqual(O.optimize(est, pe).after[0].key, 'E:1X');
  // máximo 10
  const many = Array.from({ length: 12 }, (_, i) => ({ key: 'M' + i, matchKey: 'M' + i, match: 'M', label: 'x', p: 0.7 + i / 100, prov: 1.5, provSrc: 'ESPN' }));
  assert.strictEqual(O.optimize(many, new Map()).after.length, 10);
});

t('NBA: racha, puntos y proyección; mezcla con la casa; sin hándicap -10+', () => {
  const NB = require('../nba.js'), Y = require('../day.js');
  const g = (id, opp, pf, pa, home, d) => ({ completed: true, date: `2026-11-${String(d).padStart(2, '0')}T00:00Z`, homeId: home ? id : opp, awayId: home ? opp : id, hs: home ? pf : pa, as: home ? pa : pf });
  const evH = Array.from({ length: 12 }, (_, i) => g('1', '9', 120, 105, i % 2 === 0, i + 1));
  const evA = Array.from({ length: 12 }, (_, i) => g('2', '9', 105, 118, i % 2 === 0, i + 1));
  const h = NB.teamStats(evH, '1'), a = NB.teamStats(evA, '2');
  assert.strictEqual(h.streak, 'G12'); assert.strictEqual(a.streak, 'P12'); assert.strictEqual(h.w10, 10);
  const pr = NB.project(h, a, {});
  assert(pr.margin > 10 && pr.pHome > 0.8, JSON.stringify(pr));
  const pm = NB.project(h, a, { spread: -4, total: 220 });
  assert(Math.abs(pm.margin - 4) < 1e-9 && Math.abs(pm.total - 220) < 1e-9, 'con línea manda la casa');
  assert(Math.abs(pm.mModel - pr.margin) < 1e-9, 'los promedios quedan como contexto');
  assert(Math.abs(NB.phi(0) - 0.5) < 1e-6 && Math.abs(NB.phi(1) - 0.8413) < 1e-3);
  const ev = { homeName: 'Boston Celtics', awayName: 'Washington Wizards', homeAbbr: 'BOS', awayAbbr: 'WSH',
    odds: { ml: { home: -450, away: 350 }, total: { line: 217.5 }, spread: { home: null }, details: 'BOS -22.5' } };
  assert.strictEqual(Y.homeSpread(ev), -22.5);
  assert.strictEqual(Y.homeSpread({ ...ev, odds: { ...ev.odds, details: 'WSH -3' } }), 3);
  const r = Y.usMatch(ev, { home: h, away: a });
  const s = r.legs.find(l => l.id === 'S1');
  assert(s && parseFloat(s.label.split('-')[1]) <= 9.5, 'hándicap acotado');
  assert(r.legs.some(l => l.label === 'Más de 211 puntos') && r.legs.some(l => l.label === 'Menos de 228 puntos'));
  assert(r.legs.find(l => l.id === '1').odd && r.legs.every(l => typeof l.fn === 'function'));
  // sin modelo NBA: igual que antes (solo la casa)
  const r0 = Y.usMatch(ev, null);
  assert.strictEqual(r0.legs.length, 2);
});
t('fútbol: doble oportunidad con momio derivado del 1X2 de la casa', () => {
  const Y = require('../day.js'), M = require('../model.js');
  const st = new Map([['1', { gp: 10, gf: 20, ga: 8, pts: 22 }], ['2', { gp: 10, gf: 10, ga: 16, pts: 10 }]]);
  const ev = { homeId: '1', awayId: '2', homeName: 'A', awayName: 'B', odds: { ml: { home: -150, draw: 280, away: 400 }, total: { line: 2.5, over: -120, under: 100 } } };
  const r = Y.soccerMatch(ev, st, 1.4, null, null, []);
  const q = 1 / M.americanToDecimal(-150) + 1 / M.americanToDecimal(280);
  assert(Math.abs(r.odds['1X'] - 1 / q) < 1e-9);
  assert(r.legs.find(l => l.id === '1X').odd);
});

t('NBA jugadores: box score, promedios, bajas y líneas alcanzables', () => {
  const NB = require('../nba.js');
  const keys = ['minutes', 'fieldGoalsMade-fieldGoalsAttempted', 'threePointFieldGoalsMade-threePointFieldGoalsAttempted', 'rebounds', 'assists', 'points'];
  const box = (pts, out) => NB.parseBox({ boxscore: { players: [{ team: { id: '2' }, statistics: [{ keys, athletes: [
    { athlete: { id: '10', displayName: 'Estrella' }, stats: ['36', '10-20', '3-8', '8', '5', String(pts)] },
    { athlete: { id: '11', displayName: 'Banca' }, stats: ['12', '2-4', '0-1', '2', '1', '4'] },
    { athlete: { id: '12', displayName: 'Lesionado' }, stats: out ? [] : ['30', '5-10', '1-3', '4', '2', '14'], didNotPlay: !!out },
  ] }] }] } });
  const b = box(28);
  assert.strictEqual(b[0].tpm, 3); assert.strictEqual(b[0].pts, 28); assert.strictEqual(b[2].dnp, false);
  const games = [box(26), box(30), box(24), box(28), box(27), box(29, true)];
  const inj = NB.parseInjuries({ injuries: [{ injuries: [{ athlete: { id: '12', displayName: 'Lesionado' }, status: 'Out' }] }] });
  const pl = NB.playerLines(games, '2', inj);
  const st = pl.find(x => x.name === 'Estrella');
  assert(st && Math.abs(st.min - 36) < 1e-9 && st.legs.length);
  assert(st.legs.every(l => l.p >= 0.6 && l.p <= 0.85));
  assert(!pl.some(x => x.name === 'Banca'), 'menos de 20 min fuera');
  const les = pl.find(x => x.name === 'Lesionado');
  assert(les && les.out && !les.legs.length && les.missedLast);
  assert(NB.pAtLeast(27, 20, 2.2) > 0.8 && NB.pAtLeast(27, 35, 2.2) < 0.2);
});

t('Jugadores: lo reciente pesa más, minutos mandan y colas calibradas', () => {
  const NB = require('../nba.js'), NF = require('../nfl.js');
  const rows = Array.from({ length: 12 }, () => ({ min: 30, pts: 15 }));
  assert(Math.abs(NB.expStat(rows, 'pts') - 15) < 1e-9);
  const menos = [...rows, ...Array.from({ length: 3 }, () => ({ min: 20, pts: 10 }))];
  const e = NB.expStat(menos, 'pts'); assert(e < 15 && e > 10, 'menos minutos bajan el esperado ' + e);
  assert.strictEqual(NB.expStat([], 'pts'), 0);
  // yardas: más línea = menos probabilidad; con 50 de promedio, 50+ queda abajo de la mitad (distribución asimétrica)
  const ps = [20, 30, 40, 50, 60, 90].map(L => NF.pYds('recYds', 50, L));
  assert(ps.every((p, i) => p > 0 && p < 1 && (!i || p < ps[i - 1])), ps.join());
  assert(ps[3] < 0.5);
  assert(NF.expStat([{ td: 1 }, { td: 1 }, { td: 1 }], 'td') < 0.7);
});

t('Fútbol: la casa pesa 90%, cuenta su línea de goles y sin momios no exagera', () => {
  const M = require('../model.js');
  const tm = (gf, ga) => ({ gp: 15, gf, ga });
  const inp = () => ({ avg: 1.4, home: { team: tm(32, 10) }, away: { team: tm(12, 28) } });
  const n = { home: 'A', away: 'B' }, by = (r, id) => r.markets.find(m => m.id === id).p;
  const solo = M.analyze(inp(), null, n), b = solo.base;
  assert(solo.lh < b.lh && solo.la > b.la, 'sin momios se acerca al promedio');
  const mk = { odds1: 2.6, oddsX: 3.3, odds2: 2.8 };
  const r = M.analyze(inp(), { ...mk, line: 3.5, over: 1.8, under: 2.0 }, n);
  assert(Math.abs(by(r, '1') - r.market.target.p1) < 0.03 && Math.abs(r.market.target.p1 - r.market.probs[0]) < 0.06, 'cerca de la casa');
  const bajo = M.analyze(inp(), { ...mk, line: 1.5, over: 2.0, under: 1.8 }, n);
  assert(by(r, 'O2.5') > by(bajo, 'O2.5') + 0.2, 'la línea de goles mueve los totales');
});

t('Tarjetas: promedio por equipo cuando ESPN lo da', () => {
  const P = require('../props.js');
  const st = { wonCorners: 5, totalShots: 12, shotsOnTarget: 4, foulsCommitted: 12 };
  const evs = [];
  for (let i = 0; i < 12; i++) { evs.push({ homeId: '1', awayId: '2', stats: { home: st, away: st }, cards: { home: 4, away: 4 } }); evs.push({ homeId: '3', awayId: '4', stats: { home: st, away: st }, cards: { home: 1, away: 1 } }); }
  const A = P.teamAverages(evs), k = (h, a) => P.markets({ homeId: h, awayId: a }, A, 'xx', 'L', 'V').expected.cards;
  assert(k('1', '2') > 5.5 && k('3', '4') < 4.5, k('1', '2') + ' ' + k('3', '4'));
});

t('SGP: el momio de selecciones del mismo partido baja con la correlación', () => {
  const Y = require('../day.js');
  const legs = [{ p: 0.7, odd: 1.35 }, { p: 0.75, odd: 1.3 }];
  assert(Math.abs(Y.sgpOdd(legs, 0.7 * 0.75) - 1.35 * 1.3 * 0.95) < 1e-9);
  const corr = Y.sgpOdd(legs, 0.66);
  assert(corr < 1.35 * 1.3 * 0.8 && corr > 1.01);
  assert.strictEqual(Y.sgpOdd([legs[0]], 0.7), 1.35);
});

t('NFL: junta casas, ganador desde el hándicap, alternos y puntos por equipo', () => {
  const NF = require('../nfl.js'), Y = require('../day.js'), D = require('../data.js');
  // ESPN scoreboard: solo "details" y total (sin moneyline) → antes la NFL salía sin momios.
  const sb = D.parseOdds({ provider: { name: 'ESPN BET' }, details: 'KC -7.5', overUnder: 44.5 });
  const pc = D.parseOdds({ provider: { name: 'DraftKings' }, homeTeamOdds: { moneyLine: -380, spreadOdds: -110 }, awayTeamOdds: { moneyLine: 300, spreadOdds: -110 }, spread: -7.5, overUnder: 45.5, overOdds: -105, underOdds: -115 });
  const ev = { id: '1', date: '2026-11-29T18:00Z', homeName: 'Kansas City Chiefs', awayName: 'Las Vegas Raiders', homeAbbr: 'KC', awayAbbr: 'LV', homeId: '12', awayId: '13', odds: sb };
  const only = Y.nflMatch(ev, []);
  assert(only.legs.length > 6, 'sin moneyline igual hay mercados');
  const w = only.legs.find(l => l.id === '1');
  assert(!w.odd && w.p > 0.65 && w.p < 0.75, 'ganador sacado del hándicap ' + w.p);
  const r = Y.nflMatch(ev, [pc]);
  const ml = r.legs.find(l => l.id === '1');
  assert(Math.abs(ml.odd - (1 + 100 / 380)) < 1e-9, 'moneyline de la otra casa');
  assert(r.nfl.books.length === 2 && r.total === 44.5);
  const ids = r.legs.map(l => l.id);
  for (const id of ['SPH', 'SPA', 'S1', 'D2', 'OT', 'UT', 'O37.5', 'U54.5']) assert(ids.includes(id), 'falta ' + id + ' en ' + ids);
  assert(r.legs.find(l => l.id === 'S1').label === 'Kansas City Chiefs -3.5');
  assert(r.legs.find(l => l.id === 'D2').label === 'Las Vegas Raiders +14.5');
  assert(r.legs.find(l => l.id === 'SPH').tag === 'volado');
  const tt = r.legs.filter(l => l.group === 'Puntos por equipo');
  assert(tt.length === 2 && tt.every(l => l.p > 0.7 && l.p < 0.8), JSON.stringify(tt.map(l => [l.label, l.p])));
  assert(r.legs.every(l => typeof l.fn === 'function' && l.p > 0 && l.p < 1));
  assert(r.legs.find(l => l.id === 'D2').fn(20, 10) && !r.legs.find(l => l.id === 'D2').fn(30, 10));
  // ganador real del ticket sugerido: nunca un volado
  assert(Y.bestLeg(r) && Y.bestLeg(r).tag !== 'volado');
  // sin nada de momios: sin mercados (no se inventa)
  assert.strictEqual(Y.nflMatch({ ...ev, odds: null }, []).legs.length, 0);
  assert(Math.abs(NF.invPhi(NF.phi(0.7)) - 0.7) < 1e-6);
});

t('NFL jugadores: box score, líneas X+ de 60–85%, lesionados y momios reales de props', () => {
  const NF = require('../nfl.js');
  const box = (py, ry, rec, recYds, td) => NF.parseBox({ boxscore: { players: [{ team: { id: '12' }, statistics: [
    { name: 'passing', keys: ['completions/passingAttempts', 'passingYards', 'yardsPerPassAttempt', 'passingTouchdowns', 'interceptions'], athletes: [{ athlete: { id: '3139477', displayName: 'Mariscal' }, stats: ['24/35', String(py), '7.4', '2', '0'] }] },
    { name: 'rushing', keys: ['rushingAttempts', 'rushingYards', 'yardsPerRushAttempt', 'rushingTouchdowns', 'longRushing'], athletes: [{ athlete: { id: '20', displayName: 'Corredor' }, stats: ['18', String(ry), '4.5', String(td), '20'] }] },
    { name: 'receiving', keys: ['receptions', 'receivingYards', 'yardsPerReception', 'receivingTouchdowns', 'longReception', 'receivingTargets'], athletes: [
      { athlete: { id: '30', displayName: 'Receptor' }, stats: [String(rec), String(recYds), '12', '0', '30', '9'] },
      { athlete: { id: '31', displayName: 'Lesionado' }, stats: ['5', '60', '12', '0', '20', '7'] }] },
  ] }] } });
  const b = box(260, 80, 7, 85, 1);
  const q = b.find(x => x.name === 'Mariscal');
  assert(q.cmp === 24 && q.att === 35 && q.passYds === 260 && q.passTd === 2);
  const games = [box(250, 70, 6, 80, 0), box(270, 90, 7, 90, 1), box(240, 75, 6, 70, 1), box(280, 85, 8, 95, 0), box(255, 80, 7, 88, 1), box(265, 78, 7, 84, 1)];
  const inj = NF.parseInjuries({ injuries: [{ injuries: [{ athlete: { id: '31', displayName: 'Lesionado' }, status: 'Out' }] }] });
  const real = NF.parsePropBets({ items: [
    { type: { name: 'Total Passing Yards' }, athlete: { $ref: 'http://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/2026/athletes/3139477?lang=en' }, odds: { american: { value: '-115' }, total: { value: 224.5 } } },
    { type: { name: 'Total Passing Yards' }, athlete: { $ref: '.../athletes/3139477' }, odds: { american: { value: '-105' }, total: { value: 224.5 }, side: 'under' } },
    { type: { name: 'Raro' }, athlete: { $ref: '.../athletes/1' }, odds: { american: { value: '+100' } } },
  ] });
  assert(real.size === 1 && Math.abs(real.get('3139477|passYds|225') - (1 + 100 / 115)) < 1e-9);
  const pl = NF.playerLines(games, '12', inj, real);
  const qb = pl.find(x => x.name === 'Mariscal');
  assert(qb && qb.legs.length && qb.legs.every(l => l.p >= 0.6 && l.p <= 0.85), JSON.stringify(qb && qb.legs));
  assert(qb.legs.some(l => l.stat === 'passYds') && qb.legs.some(l => l.stat === 'cmp'));
  const p225 = qb.legs.find(l => l.stat === 'passYds' && l.line === 225);
  assert(p225 && p225.odd, 'momio real enganchado a la línea 225+');
  const rb = pl.find(x => x.name === 'Corredor');
  assert(rb && rb.legs.some(l => l.stat === 'rushYds'));
  const wr = pl.find(x => x.name === 'Receptor');
  assert(wr && wr.legs.some(l => l.stat === 'rec') && wr.legs.some(l => l.stat === 'recYds'));
  const les = pl.find(x => x.name === 'Lesionado');
  assert(les && les.out && !les.legs.length);
  assert(NF.pYds('passYds', 260, 200) > 0.7 && NF.pYds('passYds', 260, 300) < 0.35);
  assert.strictEqual(NF.parsePropBets(null).size, 0);
});
console.log(`\n${n} pruebas OK`);
