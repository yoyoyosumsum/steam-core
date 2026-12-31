// 問題づくりの道具。登録済みの全問を検算し、難しさの目安を表にする。
//   npm run puzzle:check
//   npm run puzzle:check -- --deck=1,2 --rows=".BBBB./.BRRB./.BRRB./.BRRB."   （思いついたお題を試す）
import { createServer } from 'vite';

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const vite = await createServer({ server: { middlewareMode: true, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const load = (p) => vite.ssrLoadModule(p);
let bad = 0;
try {
  const { parseRows, dropPiece, createBoard, isExactMatch, boardToRows } = await load('/src/core/board.ts');
  const { solve } = await load('/src/core/solver.ts');
  const fmt = (sol) => sol.map(([c, r, x]) => `['${c}', ${r}, ${x}]`).join(', ');

  if (arg('rows')) {
    const deck = (arg('deck') ?? '1').split(',').map((n) => `CORE_${n.trim()}`);
    const r = solve(parseRows(arg('rows').split('/')), deck);
    console.log(r.solvable ? `解けます: ${r.pieces}手 / 組み方${r.tilings}通り / 手順${r.orders}通り / 行き止まり${r.deadEnds}` : `解けません: ${r.reason}`);
    if (r.solvable) {
      console.log(`使うモジュール: ${r.usedCores.join(', ')}`);
      console.log(`solution: [${fmt(r.solution)}]`);
    } else bad++;
  } else {
    const { NPCS, NPC_IDS } = await load('/src/data/npcs.ts');
    const { BOSSES } = await load('/src/data/bosses.ts');
    const all = [
      ...NPC_IDS.flatMap((id) => NPCS[id].questions.map((q, i) => [`${NPCS[id].name} Q${i + 1}`, q])),
      ...Object.values(BOSSES).flatMap((b) => b.blueprints.map((q, i) => [`${b.name} ${'ABCDEFG'[i]}`, q])),
    ];
    console.log('判定  手数  組み方   手順  行止り  未使用      問題');
    for (const [label, q] of all) {
      const target = parseRows(q.rows);
      const built = q.solution.reduce((b, [c, r, x]) => b && dropPiece(b, c, r, x), createBoard());
      const ok = !!built && isExactMatch(built, target) && q.solution.every(([c]) => q.deck.includes(c));
      const r = solve(target, q.deck);
      if (!ok || !r.solvable) bad++;
      const idle = q.deck.filter((c) => !r.usedCores.includes(c)).map((c) => c.slice(5)).join(',') || '-';
      const n = (v, w) => String(v).padStart(w);
      console.log(`${ok && r.solvable ? ' OK ' : ' NG '} ${n(r.pieces, 4)} ${n(r.tilings, 6)} ${n(r.orders, 7)} ${n(r.deadEnds, 6)}   ${idle.padEnd(9)} ${label}${r.reason ? `  ← ${r.reason}` : ''}`);
      if (!ok && built) console.log(boardToRows(built).map((row, y) => `   ${row}  ${target[y].join('')}`).join('\n'));
    }
  }
} finally { await vite.close(); }
process.exit(bad ? 1 : 0);
