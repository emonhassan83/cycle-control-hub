import type { MotorcycleCategory } from "@/types";

/**
 * Stylised side-profile motorcycle illustration (placeholder for product photography).
 * One chassis, with category-specific bodywork so cards stay visually distinct.
 */
const INK = "#16181c";
const FRAME = "#2b2e34";
const STEEL = "#9aa1ab";
const RUBBER = "#0f1012";

interface Geometry {
  rear: [number, number, number];
  front: [number, number, number];
  head: [number, number];
}

const geometry: Record<MotorcycleCategory, Geometry> = {
  adventure: { rear: [96, 174, 44], front: [304, 170, 48], head: [262, 78] },
  "dual-sport": { rear: [98, 172, 44], front: [304, 168, 50], head: [262, 70] },
  touring: { rear: [96, 178, 42], front: [306, 178, 42], head: [262, 92] },
  cruiser: { rear: [92, 180, 42], front: [318, 182, 40], head: [266, 98] },
  sport: { rear: [100, 178, 42], front: [300, 178, 42], head: [258, 96] },
  naked: { rear: [100, 178, 42], front: [300, 178, 42], head: [258, 92] },
  scrambler: { rear: [98, 176, 43], front: [302, 174, 45], head: [260, 86] },
  electric: { rear: [100, 178, 42], front: [300, 178, 42], head: [258, 94] },
};

function Wheel({ cx, cy, r, spoked }: { cx: number; cy: number; r: number; spoked: boolean }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={RUBBER} strokeWidth={12} />
      <circle cx={cx} cy={cy} r={r - 7} fill="none" stroke={STEEL} strokeWidth={2.5} />
      {spoked
        ? Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <line key={i} x1={cx} y1={cy} x2={cx + Math.cos(a) * (r - 8)} y2={cy + Math.sin(a) * (r - 8)} stroke={STEEL} strokeWidth={0.9} opacity={0.8} />
            );
          })
        : Array.from({ length: 5 }).map((_, i) => {
            const a = (i / 5) * Math.PI * 2;
            return (
              <line key={i} x1={cx} y1={cy} x2={cx + Math.cos(a) * (r - 8)} y2={cy + Math.sin(a) * (r - 8)} stroke={FRAME} strokeWidth={4} strokeLinecap="round" />
            );
          })}
      <circle cx={cx} cy={cy} r={r * 0.42} fill="none" stroke={FRAME} strokeWidth={2} opacity={0.6} />
      <circle cx={cx} cy={cy} r={6} fill={STEEL} />
    </g>
  );
}

export function BikeArt({ category, paint, className }: { category: MotorcycleCategory; paint: string; className?: string }) {
  const g = geometry[category];
  const [rx, ry, rr] = g.rear;
  const [fx, fy, fr] = g.front;
  const [hx, hy] = g.head;
  const pivot: [number, number] = [176, 150];
  const spoked = category === "adventure" || category === "dual-sport" || category === "scrambler";
  const gradId = `paint-${category}-${paint.replace("#", "")}`;

  return (
    <svg viewBox="0 0 400 240" className={className} role="img" aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={paint} />
          <stop offset="1" stopColor={paint} stopOpacity="0.78" />
        </linearGradient>
      </defs>

      <ellipse cx="200" cy={Math.max(ry, fy) + rr - 2} rx="170" ry="7" fill="#000" opacity="0.18" />

      {/* swingarm + frame + fork */}
      <line x1={rx} y1={ry} x2={pivot[0]} y2={pivot[1]} stroke={FRAME} strokeWidth={9} strokeLinecap="round" />
      <line x1={pivot[0]} y1={pivot[1]} x2={hx} y2={hy + 6} stroke={FRAME} strokeWidth={7} strokeLinecap="round" />
      <line x1={pivot[0] - 6} y1={pivot[1] - 40} x2={hx - 4} y2={hy + 4} stroke={FRAME} strokeWidth={6} strokeLinecap="round" />
      <line x1={fx} y1={fy} x2={hx} y2={hy} stroke={STEEL} strokeWidth={7} strokeLinecap="round" />

      {/* rear shock */}
      <line x1={rx + 34} y1={ry - 14} x2={pivot[0] - 22} y2={pivot[1] - 46} stroke={category === "electric" ? paint : "#c9a24a"} strokeWidth={4} strokeLinecap="round" />

      <Wheel cx={rx} cy={ry} r={rr} spoked={spoked} />
      <Wheel cx={fx} cy={fy} r={fr} spoked={spoked} />

      {/* drivetrain */}
      {category === "electric" ? (
        <g>
          <rect x="160" y="112" width="84" height="54" rx="6" fill={FRAME} />
          <rect x="168" y="120" width="68" height="8" rx="2" fill={paint} opacity="0.9" />
          <circle cx="182" cy="156" r="12" fill={INK} stroke={STEEL} strokeWidth="2" />
        </g>
      ) : category === "cruiser" || category === "touring" ? (
        <g>
          <path d="M168,164 L178,112 L198,112 L196,164 Z" fill={FRAME} />
          <path d="M200,164 L214,108 L234,112 L226,164 Z" fill={FRAME} />
          <rect x="164" y="150" width="70" height="24" rx="6" fill={INK} />
          {[0, 1, 2, 3].map((i) => (
            <line key={i} x1={174 + i * 3} y1={124 + i * 9} x2={192 + i * 3} y2={124 + i * 9} stroke={STEEL} strokeWidth={2} />
          ))}
        </g>
      ) : (
        <g>
          <rect x="164" y="118" width="70" height="50" rx="8" fill={FRAME} />
          {[0, 1, 2, 3].map((i) => (
            <line key={i} x1={172} y1={126 + i * 9} x2={224} y2={126 + i * 9} stroke={INK} strokeWidth={2} opacity={0.7} />
          ))}
        </g>
      )}

      {/* exhaust */}
      {category === "scrambler" ? (
        <path d="M222,150 C200,120 160,110 120,110 L84,112" fill="none" stroke={STEEL} strokeWidth={9} strokeLinecap="round" />
      ) : category === "electric" ? null : category === "sport" ? (
        <path d="M210,170 L150,176 L126,164" fill="none" stroke={STEEL} strokeWidth={9} strokeLinecap="round" />
      ) : (
        <path d="M214,172 L150,178 L66,170" fill="none" stroke={STEEL} strokeWidth={category === "cruiser" ? 8 : 10} strokeLinecap="round" />
      )}

      {/* bodywork by category */}
      {category === "adventure" && (
        <g>
          <path d="M70,98 L120,90 L134,104 L84,112 Z" fill={`url(#${gradId})`} />
          <path d="M120,94 L196,86 L204,98 L132,108 Z" fill={INK} />
          <path d="M188,78 C210,66 246,66 266,80 L258,122 L204,124 C196,108 190,94 188,78 Z" fill={`url(#${gradId})`} />
          <path d="M262,62 L294,82 L286,108 L258,104 Z" fill={`url(#${gradId})`} />
          <path d="M252,40 L268,38 L280,74 L262,76 Z" fill="#cfe0ea" opacity="0.55" />
          <path d="M284,140 L330,132 L326,140 L290,148 Z" fill={`url(#${gradId})`} />
          <line x1="238" y1="60" x2="272" y2="54" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        </g>
      )}

      {category === "dual-sport" && (
        <g>
          <path d="M62,88 L130,92 L140,104 L74,104 Z" fill={`url(#${gradId})`} />
          <path d="M124,92 L210,82 L216,94 L134,104 Z" fill={INK} />
          <path d="M196,76 C220,66 248,64 266,74 L256,112 L210,114 Z" fill={`url(#${gradId})`} />
          <path d="M266,62 L290,72 L282,98 L262,94 Z" fill={`url(#${gradId})`} />
          <path d="M276,112 L338,104 L336,112 L282,122 Z" fill={`url(#${gradId})`} />
          <line x1="236" y1="54" x2="276" y2="50" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        </g>
      )}

      {category === "touring" && (
        <g>
          <rect x="58" y="114" width="70" height="44" rx="10" fill={`url(#${gradId})`} />
          <path d="M70,100 L136,98 L140,112 L70,114 Z" fill={`url(#${gradId})`} />
          <path d="M118,98 C140,86 176,86 196,96 L200,108 L126,112 Z" fill={INK} />
          <path d="M190,90 C212,78 244,80 260,92 L252,124 L204,126 Z" fill={`url(#${gradId})`} />
          <path d="M248,70 C276,70 300,84 306,112 L290,132 L248,128 Z" fill={`url(#${gradId})`} />
          <path d="M252,50 L274,52 L286,80 L258,78 Z" fill="#cfe0ea" opacity="0.5" />
          <circle cx="298" cy="112" r="6" fill="#f2eee6" />
          <path d="M280,152 C296,140 322,140 340,150 L336,156 L284,160 Z" fill={`url(#${gradId})`} />
        </g>
      )}

      {category === "cruiser" && (
        <g>
          <path d="M48,150 C56,124 84,114 118,120 L122,132 C96,132 74,140 62,156 Z" fill={`url(#${gradId})`} />
          <path d="M112,118 C134,108 168,108 186,118 L188,128 L118,132 Z" fill={INK} />
          <path d="M182,106 C206,90 246,92 264,108 L256,124 L192,126 Z" fill={`url(#${gradId})`} />
          <circle cx="282" cy="110" r="11" fill={STEEL} />
          <circle cx="282" cy="110" r="7" fill="#f2eee6" />
          <line x1="248" y1="86" x2="286" y2="78" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M296,156 C310,144 334,144 350,156 L344,162 L300,162 Z" fill={`url(#${gradId})`} />
        </g>
      )}

      {category === "sport" && (
        <g>
          <path d="M66,104 L128,96 L140,108 L84,116 Z" fill={`url(#${gradId})`} />
          <path d="M124,98 L176,92 L182,102 L134,108 Z" fill={INK} />
          <path d="M176,88 C206,78 236,80 252,92 L248,112 L190,116 Z" fill={`url(#${gradId})`} />
          <path d="M160,124 L236,116 L296,92 L312,112 L292,140 L220,170 L170,166 Z" fill={`url(#${gradId})`} />
          <path d="M270,80 L298,86 L300,94 L276,96 Z" fill="#cfe0ea" opacity="0.55" />
          <path d="M290,108 L310,110 L304,118 L288,116 Z" fill="#f2eee6" />
          <path d="M280,146 L326,140 L322,148 L288,152 Z" fill={`url(#${gradId})`} />
        </g>
      )}

      {category === "naked" && (
        <g>
          <path d="M70,100 L130,92 L140,104 L84,112 Z" fill={`url(#${gradId})`} />
          <path d="M124,94 L184,88 L190,100 L134,106 Z" fill={INK} />
          <path d="M180,86 C206,72 240,74 258,90 L250,116 L196,118 Z" fill={`url(#${gradId})`} />
          <rect x="268" y="96" width="18" height="22" rx="6" fill={INK} />
          <rect x="272" y="100" width="12" height="14" rx="4" fill="#f2eee6" />
          <line x1="236" y1="74" x2="272" y2="70" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M284,148 L324,142 L320,150 L290,154 Z" fill={`url(#${gradId})`} />
        </g>
      )}

      {category === "scrambler" && (
        <g>
          <path d="M80,104 L120,100 L124,108 L84,112 Z" fill={`url(#${gradId})`} />
          <path d="M112,96 L196,92 L200,102 L116,106 Z" fill={INK} />
          <path d="M188,90 C210,74 242,76 258,92 L250,118 L198,118 Z" fill={`url(#${gradId})`} />
          <circle cx="276" cy="102" r="11" fill={INK} />
          <circle cx="276" cy="102" r="7" fill="#f2eee6" />
          <line x1="234" y1="70" x2="272" y2="66" stroke={INK} strokeWidth="5" strokeLinecap="round" />
          <path d="M280,130 L330,122 L328,130 L284,138 Z" fill={`url(#${gradId})`} />
        </g>
      )}

      {category === "electric" && (
        <g>
          <path d="M70,104 L130,96 L140,108 L84,116 Z" fill={`url(#${gradId})`} />
          <path d="M124,98 L180,92 L186,104 L134,110 Z" fill={INK} />
          <path d="M176,90 C204,78 236,80 254,94 L248,114 L190,116 Z" fill={`url(#${gradId})`} />
          <path d="M248,78 L290,90 L296,116 L260,118 Z" fill={`url(#${gradId})`} />
          <path d="M262,64 L282,70 L290,90 L266,84 Z" fill="#cfe0ea" opacity="0.55" />
          <path d="M282,150 L322,144 L318,152 L288,156 Z" fill={`url(#${gradId})`} />
        </g>
      )}
    </svg>
  );
}
