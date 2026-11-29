/** Decorative QR-like pattern seeded from the reference. Not scannable. */
export function PickupPass({ reference, size = 168 }: { reference: string; size?: number }) {
  const n = 25;
  let seed = 0;
  for (let i = 0; i < reference.length; i++) seed = (Math.imul(seed, 31) + reference.charCodeAt(i)) >>> 0;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const inFinder = (x: number, y: number) => (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inFinder(x, y) && rand() > 0.52) cells.push({ x, y });
  const finders = [[0, 0], [n - 7, 0], [0, n - 7]];
  return (
    <svg width={size} height={size} viewBox={`0 0 ${n} ${n}`} role="img" aria-label="Sample pickup pass pattern" shapeRendering="crispEdges">
      <rect width={n} height={n} fill="#fff" />
      {cells.map((c) => <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width="1" height="1" fill="#16181c" />)}
      {finders.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x} y={y} width="7" height="7" fill="#16181c" />
          <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
          <rect x={x + 2} y={y + 2} width="3" height="3" fill="#16181c" />
        </g>
      ))}
    </svg>
  );
}
