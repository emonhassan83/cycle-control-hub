import type { SceneVariant } from "@/lib/media";

/**
 * Generated landscape artwork used until licensed photography is available.
 * Pure SVG: scales to any container, no network requests.
 */
interface Palette {
  skyTop: string;
  skyBottom: string;
  sun: string;
  far: string;
  mid: string;
  near: string;
  ground: string;
  water?: string;
}

const palettes: Record<SceneVariant, Palette> = {
  dusk: { skyTop: "#0b0d12", skyBottom: "#6b3a22", sun: "#e0a24a", far: "#2a2630", mid: "#1b1a20", near: "#111215", ground: "#0b0c0e" },
  mountains: { skyTop: "#121a2b", skyBottom: "#c0703f", sun: "#f0b45c", far: "#3a4058", mid: "#252a3c", near: "#161925", ground: "#0e1018" },
  desert: { skyTop: "#1d130f", skyBottom: "#dd8443", sun: "#f6c063", far: "#8c4a2b", mid: "#6a3420", near: "#3f1f14", ground: "#24130d" },
  coast: { skyTop: "#0d2433", skyBottom: "#e3a36f", sun: "#f8cf86", far: "#4c5a63", mid: "#2b3a42", near: "#182329", ground: "#11191d", water: "#1d4b5e" },
  forest: { skyTop: "#152420", skyBottom: "#c99555", sun: "#efc06e", far: "#4d6b66", mid: "#2f4a45", near: "#1b2e2a", ground: "#0f1b18" },
  keys: { skyTop: "#0a3346", skyBottom: "#f1bc75", sun: "#fbd38b", far: "#2f6f78", mid: "#1c5560", near: "#123a42", ground: "#0b262c", water: "#1f8a8f" },
  workshop: { skyTop: "#121316", skyBottom: "#2a2b30", sun: "#c9a24a", far: "#24262b", mid: "#1b1d21", near: "#141518", ground: "#0d0e10" },
};

const ridge = (points: [number, number][], h = 900) =>
  `M0,${h} ` + points.map(([x, y]) => `L${x},${y}`).join(" ") + ` L1600,${h} Z`;

export function SceneArt({ variant, className }: { variant: SceneVariant; className?: string }) {
  const p = palettes[variant];
  const id = `scene-${variant}`;
  const hasWater = Boolean(p.water);

  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.skyTop} />
          <stop offset="0.75" stopColor={p.skyBottom} />
        </linearGradient>
        <radialGradient id={`${id}-sun`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={p.sun} stopOpacity="1" />
          <stop offset="0.35" stopColor={p.sun} stopOpacity="0.55" />
          <stop offset="1" stopColor={p.sun} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-haze`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.skyBottom} stopOpacity="0" />
          <stop offset="1" stopColor={p.skyBottom} stopOpacity="0.45" />
        </linearGradient>
        <linearGradient id={`${id}-road`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c2d31" />
          <stop offset="1" stopColor="#0d0e10" />
        </linearGradient>
      </defs>

      <rect width="1600" height="900" fill={`url(#${id}-sky)`} />
      <circle cx="1060" cy="520" r="420" fill={`url(#${id}-sun)`} />
      <circle cx="1060" cy="520" r="62" fill={p.sun} opacity="0.95" />

      {variant === "workshop" ? (
        <g opacity="0.5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <rect key={i} x={120 + i * 240} y="120" width="160" height="360" fill="#1f2125" stroke="#2e3036" />
          ))}
          <rect x="0" y="600" width="1600" height="300" fill={p.ground} />
        </g>
      ) : (
        <>
          <path
            d={ridge(variant === "desert"
              ? [[0, 560], [180, 560], [200, 470], [420, 470], [440, 560], [900, 560], [930, 430], [1180, 430], [1210, 560], [1600, 560]]
              : [[0, 520], [160, 430], [330, 500], [520, 380], [700, 470], [880, 360], [1080, 470], [1260, 400], [1440, 480], [1600, 420]])}
            fill={p.far}
          />
          <rect x="0" y="380" width="1600" height="300" fill={`url(#${id}-haze)`} />
          {hasWater ? (
            <>
              <rect x="0" y="600" width="1600" height="300" fill={p.water} />
              <rect x="0" y="600" width="1600" height="300" fill={`url(#${id}-haze)`} opacity="0.6" />
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <rect key={i} x={980 + (i % 3) * 40 - i * 8} y={620 + i * 22} width={160 - i * 12} height="3" fill={p.sun} opacity={0.5 - i * 0.05} />
              ))}
            </>
          ) : (
            <path d={ridge([[0, 640], [220, 560], [460, 620], [700, 540], [980, 610], [1240, 545], [1600, 600]])} fill={p.mid} />
          )}
          {variant === "keys" ? (
            <g>
              <rect x="0" y="640" width="1600" height="10" fill="#0d1d22" />
              {Array.from({ length: 22 }).map((_, i) => (
                <rect key={i} x={i * 76} y="650" width="8" height="70" fill="#0d1d22" />
              ))}
            </g>
          ) : (
            <path
              d={ridge(variant === "coast"
                ? [[0, 560], [140, 600], [320, 660], [520, 700], [760, 760], [1600, 790]]
                : [[0, 760], [260, 680], [520, 730], [800, 660], [1100, 720], [1380, 650], [1600, 700]])}
              fill={p.near}
            />
          )}
          {/* road */}
          <path d="M640,900 L780,640 L820,640 L1080,900 Z" fill={`url(#${id}-road)`} opacity={variant === "keys" ? 0 : 1} />
          {variant !== "keys" &&
            [0, 1, 2, 3, 4].map((i) => {
              const t = i / 5;
              const y = 650 + t * t * 250;
              const w = 2 + t * 10;
              return <rect key={i} x={800 - w / 2 + t * 20} y={y} width={w} height={8 + t * 26} fill="#e9d9a6" opacity={0.75} />;
            })}
        </>
      )}
      <rect x="0" y="780" width="1600" height="120" fill={p.ground} opacity="0.35" />
    </svg>
  );
}
