/** Decorative QR-like pattern (not scannable). Cells derive deterministically from the reference. */
export function QrPass({ reference, size = 176 }: { reference: string; size?: number }) {
  const n = 21;
  let seed = 0;
  for (const ch of reference) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const finder = (x: number, y: number) =>
    (x < 8 && y < 8) || (x >= n - 8 && y < 8) || (x < 8 && y >= n - 8);
  const cells: React.ReactNode[] = [];
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) if (!finder(x, y) && rand() > 0.52) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);

  const eye = (x: number, y: number) => (
    <g key={`e${x}${y}`} transform={`translate(${x} ${y})`}>
      <rect width="7" height="7" />
      <rect x="1" y="1" width="5" height="5" fill="#fff" />
      <rect x="2" y="2" width="3" height="3" />
    </g>
  );

  return (
    <figure className="inline-flex flex-col items-center gap-2">
      <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} width={size} height={size} role="img" aria-label="Sample pickup pass code, not scannable" fill="#16181c" className="rounded-sm border border-line bg-white">
        {cells}
        {eye(0, 0)}
        {eye(n - 7, 0)}
        {eye(0, n - 7)}
      </svg>
      <figcaption className="text-xs text-muted">
        <span className="font-semibold text-ink">{reference}</span> · Sample
      </figcaption>
    </figure>
  );
}
