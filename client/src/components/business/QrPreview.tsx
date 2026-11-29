/** Decorative QR-style tag generated from a seed. Not a scannable code; Phase 3 renders a real one. */
export function QrPreview({ seed, size = 21 }: { seed: string; size?: number }) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619) >>> 0;
  const next = () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h;
  };
  const finder = (x: number, y: number) => {
    const inBox = (ox: number, oy: number) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7;
    for (const [ox, oy] of [[0, 0], [size - 7, 0], [0, size - 7]]) {
      if (inBox(ox, oy)) {
        const dx = x - ox, dy = y - oy;
        const edge = dx === 0 || dy === 0 || dx === 6 || dy === 6;
        const core = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
        return edge || core;
      }
    }
    return null;
  };
  const cells: boolean[] = [];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) cells.push(finder(x, y) ?? (next() >>> 16) % 2 === 0);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="h-40 w-40 rounded-sm border border-line bg-white p-2" role="img" aria-label="QR tag preview" shapeRendering="crispEdges">
      {cells.map((on, i) => (on ? <rect key={i} x={i % size} y={Math.floor(i / size)} width="1" height="1" fill="#16181c" /> : null))}
    </svg>
  );
}
