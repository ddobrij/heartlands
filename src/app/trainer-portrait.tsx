"use client";

// A dark, close-up painted portrait of a trainer: a moody sky and backdrop,
// the head and shoulders with shading, headwear, what they hold, glowing
// eyes, a rim of magic light, a vignette and a little film grain.

import { FEATURES, type Features, type Look, type TrainerKey } from "@/content/trainer-lore";

const W = 160;
const H = 200;

/** The face outline; also the clip for its shading. */
const FACE = "M61 82 Q60 58 80 55 Q100 58 99 82 Q99 100 92 110 Q86 117 80 117 Q74 117 68 110 Q61 100 61 82 Z";

/** A fixed pseudo-random sequence so a trainer always looks the same. */
function seq(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Silhouettes on the horizon, behind the figure. */
function Scene({ look }: { look: Look }) {
  const f = "rgba(0,0,0,0.55)";
  switch (look.scene) {
    case "tower":
      return (
        <g fill={f}>
          <rect x={124} y={50} width={16} height={100} />
          <polygon points="120,52 132,24 144,52" />
          <rect x={129} y={70} width={5} height={8} fill={look.glow} opacity={0.9} />
          <rect x={4} y={110} width={26} height={40} />
          <polygon points="2,112 17,96 32,112" />
        </g>
      );
    case "forest":
      return (
        <g fill={f}>
          {[6, 22, 38, 122, 138, 154].map((x, i) => (
            <polygon key={x} points={`${x - 13},150 ${x},${58 + (i % 3) * 14} ${x + 13},150`} />
          ))}
        </g>
      );
    case "mountains":
      return <polygon fill={f} points="0,150 0,100 22,64 44,96 64,74 96,110 122,58 146,84 160,76 160,150" />;
    case "ruins":
      return (
        <g fill={f}>
          <rect x={8} y={70} width={10} height={80} />
          <rect x={28} y={96} width={9} height={54} />
          <rect x={4} y={66} width={38} height={6} />
          <rect x={128} y={80} width={10} height={70} />
          <rect x={146} y={104} width={10} height={46} />
        </g>
      );
    case "graves":
      return (
        <g fill={f}>
          {[10, 32, 128, 150].map((x, i) => (
            <path key={x} d={`M${x - 7} 150 V${126 - (i % 2) * 8} a7 7 0 0 1 14 0 V150 Z`} />
          ))}
          <path d="M126 112 v-14 M120 104 h12" stroke={f} strokeWidth={3} />
        </g>
      );
    case "arena":
      return (
        <g fill={f}>
          <path d="M0 150 V92 Q80 66 160 92 V150 Z" />
          {[12, 30, 130, 148].map((x) => (
            <g key={x}>
              <rect x={x - 2} y={70} width={4} height={18} />
              <circle className="tp-pulse" cx={x} cy={68} r={3} fill={look.glow} />
            </g>
          ))}
        </g>
      );
    case "temple":
      return (
        <g fill={f}>
          {[6, 22, 138, 154].map((x) => (
            <rect key={x} x={x - 3} y={50} width={6} height={100} />
          ))}
          <rect x={0} y={44} width={34} height={8} />
          <rect x={126} y={44} width={34} height={8} />
        </g>
      );
    case "sea":
      return <rect x={0} y={120} width={W} height={30} fill="rgba(56,189,248,0.2)" />;
    case "camp":
      return (
        <g>
          <polygon fill={f} points="0,150 22,100 44,150" />
          <polygon fill={f} points="118,150 140,104 162,150" />
          <path className="tp-pulse" d="M128 150 q4 -16 8 -4 q3 -12 6 4 Z" fill={look.glow} />
        </g>
      );
    case "moon":
      return (
        <g>
          <circle cx={128} cy={36} r={17} fill="#f8fafc" opacity={0.8} />
          <circle cx={135} cy={31} r={16} fill={look.sky[0]} />
          <path d="M0 150 V120 Q40 106 80 118 T160 112 V150 Z" fill={f} />
        </g>
      );
  }
  return null;
}

function Sparks({ look, seed }: { look: Look; seed: string }) {
  if (look.sparks === "none") return null;
  const r = seq(seed);
  const items = Array.from({ length: 18 }, (_, i) => ({ i, x: 6 + r() * (W - 12), y: 6 + r() * 150, s: 0.6 + r() * 1.1, d: (r() * 4).toFixed(2) }));
  return (
    <g>
      {items.map(({ i, x, y, s, d }) => {
        const style = { animationDelay: `${d}s` };
        switch (look.sparks) {
          case "stars":
            return <path key={i} className="tp-twinkle" style={style} d={`M${x} ${y - 3 * s} L${x + s} ${y} L${x} ${y + 3 * s} L${x - s} ${y} Z`} fill="#fef9c3" />;
          case "leaves":
            return <ellipse key={i} className="tp-drift" style={style} cx={x} cy={y} rx={2.4 * s} ry={1.1 * s} fill={look.glow} opacity={0.75} transform={`rotate(${(x * 7) % 180} ${x} ${y})`} />;
          case "embers":
            return <circle key={i} className="tp-rise" style={style} cx={x} cy={y + 30} r={0.9 * s} fill={look.glow} />;
          case "snow":
            return <circle key={i} className="tp-drift" style={style} cx={x} cy={y} r={1.1 * s} fill="#f8fafc" />;
          case "souls":
            return <path key={i} className="tp-rise" style={style} d={`M${x} ${y + 20} q3 -6 0 -10 q-3 4 0 10`} fill={look.glow} opacity={0.55} />;
          case "bolts":
            return i % 5 === 0 ? (
              <path key={i} className="tp-flash" style={style} d={`M${x} ${y - 20} l-5 10 h5 l-4 12`} stroke="#e0f2fe" strokeWidth={1.4} fill="none" />
            ) : null;
          default:
            return <circle key={i} className="tp-twinkle" style={style} cx={x} cy={y} r={0.9 * s} fill={look.glow} />;
        }
      })}
    </g>
  );
}

/** Things held behind the shoulders (drawn before the cloak). */
function HeldBehind({ look, id }: { look: Look; id: string }) {
  const metal = `url(#${id}-metal)`;
  switch (look.held) {
    case "staff":
      return (
        <g>
          <rect x={134} y={44} width={5} height={160} fill="#3b2412" />
          <rect x={134} y={44} width={2} height={160} fill="#6b4423" />
          <rect x={131} y={50} width={11} height={3} fill={look.trim} />
          <rect x={131} y={58} width={11} height={2} fill={look.trim} />
          <circle cx={136.5} cy={30} r={16} fill={look.glow} opacity={0.35} filter={`url(#${id}-blur)`} className="tp-pulse" />
          <path d="M136.5 14 L143 30 L136.5 46 L130 30 Z" fill={look.glow} />
          <path d="M136.5 14 L139 30 L136.5 46 Z" fill="#ffffff" opacity={0.35} />
        </g>
      );
    case "sword":
      return (
        <g>
          <rect x={134} y={62} width={8} height={140} fill={metal} />
          <rect x={137.3} y={62} width={1.4} height={140} fill="rgba(0,0,0,0.35)" />
          <rect x={124} y={56} width={28} height={6} rx={2} fill={look.trim} />
          <rect x={135} y={30} width={6} height={26} fill="#3f2a1d" />
          <circle cx={138} cy={27} r={4.5} fill={look.trim} />
          <circle cx={138} cy={27} r={1.8} fill={look.glow} />
        </g>
      );
    case "scythe":
      return (
        <g>
          <path d="M150 204 L126 22" stroke="#27272a" strokeWidth={5} />
          <path d="M126 24 Q96 6 58 26 Q98 18 124 36 Z" fill={metal} />
          <path d="M58 26 Q98 16 124 30" stroke={look.glow} strokeWidth={1} fill="none" opacity={0.8} />
        </g>
      );
    case "axe":
      return (
        <g>
          <rect x={137} y={20} width={6} height={180} fill="#3b2412" />
          <path d="M143 24 Q164 18 160 58 Q152 46 143 46 Z" fill={metal} />
          <path d="M137 24 Q116 18 120 58 Q128 46 137 46 Z" fill={metal} />
          <path d="M160 58 Q152 46 143 46" stroke="#e7e5e4" strokeWidth={0.8} fill="none" />
        </g>
      );
    case "bow":
      return (
        <g fill="none">
          <path d="M26 8 Q-8 100 26 196" stroke="#5b3a1e" strokeWidth={4.5} />
          <path d="M26 8 Q-8 100 26 196" stroke={look.trim} strokeWidth={1} strokeDasharray="2 14" />
          <path d="M26 8 V196" stroke="#e7e5e4" strokeWidth={0.7} opacity={0.8} />
          <path d="M142 30 L130 160 M142 30 l-4 8 M142 30 l4 8" stroke="#d6d3d1" strokeWidth={1.4} />
        </g>
      );
    default:
      return null;
  }
}

/** Things held in front of the chest (drawn after the cloak). */
function HeldFront({ look, id }: { look: Look; id: string }) {
  const metal = `url(#${id}-metal)`;
  const halo = (x: number, y: number, r: number) => (
    <circle className="tp-pulse" cx={x} cy={y} r={r} fill={look.glow} opacity={0.45} filter={`url(#${id}-blur)`} />
  );
  switch (look.held) {
    case "shield":
      return (
        <g>
          <path d="M4 148 H58 V168 Q58 192 31 204 Q4 192 4 168 Z" fill={look.robe} stroke={look.trim} strokeWidth={3} />
          <path d="M4 148 H58 V168 Q58 192 31 204 Q4 192 4 168 Z" fill={`url(#${id}-shade)`} />
          <path d="M31 154 V194 M14 166 H48" stroke={look.trim} strokeWidth={3.5} />
          <circle cx={31} cy={166} r={3} fill={look.glow} />
        </g>
      );
    case "orb":
      return (
        <g>
          {halo(34, 170, 22)}
          <circle cx={34} cy={170} r={13} fill={`url(#${id}-orb)`} />
          <ellipse cx={30} cy={165} rx={4} ry={2.5} fill="#ffffff" opacity={0.6} />
          <path d="M22 186 Q34 180 46 186" stroke={look.skin} strokeWidth={5} strokeLinecap="round" fill="none" />
        </g>
      );
    case "drum":
      return (
        <g>
          <ellipse cx={128} cy={176} rx={24} ry={20} fill="#7c4a1e" stroke={look.trim} strokeWidth={2.5} />
          <ellipse cx={128} cy={176} rx={20} ry={16} fill="#d6b88a" />
          <circle cx={128} cy={176} r={6} fill="none" stroke="#7f1d1d" strokeWidth={2} />
          <path d="M128 160 V192 M112 176 H144" stroke="#7f1d1d" strokeWidth={1.4} />
          <path d="M108 190 l-4 12 M112 193 l-2 10" stroke={look.trim} strokeWidth={1.5} />
        </g>
      );
    case "chain":
      return (
        <g fill="none" stroke={look.trim} strokeWidth={2.2}>
          {Array.from({ length: 9 }, (_, i) => (
            <ellipse key={i} cx={36 + i * 10} cy={150 + i * 4} rx={i % 2 ? 4.5 : 2} ry={i % 2 ? 2.5 : 4} />
          ))}
          <g stroke="none">
            {halo(128, 186, 14)}
            <circle cx={128} cy={186} r={6} fill={look.glow} />
          </g>
        </g>
      );
    case "lantern":
      return (
        <g>
          <path d="M132 146 V156" stroke="#57534e" strokeWidth={2} />
          <circle cx={132} cy={144} r={3} fill="none" stroke="#57534e" strokeWidth={1.5} />
          {halo(132, 172, 22)}
          <path d="M120 158 H144 L142 188 H122 Z" fill="#1c1917" stroke={look.trim} strokeWidth={1.5} />
          <path d="M124 162 H140 L139 184 H125 Z" fill={look.glow} opacity={0.9} />
          <path d="M132 166 q4 6 0 12 q-4 -6 0 -12" fill="#ffffff" opacity={0.8} />
        </g>
      );
    case "book":
      return (
        <g>
          {halo(40, 168, 20)}
          <path d="M10 160 L40 166 L70 160 V188 L40 194 L10 188 Z" fill="#3f1d0b" stroke={look.trim} strokeWidth={1.5} />
          <path d="M13 162 L40 168 L67 162 V185 L40 191 L13 185 Z" fill="#e7dcc4" />
          <path d="M40 168 V191" stroke="#a8a29e" />
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M17 ${168 + i * 5} h18 M45 ${168 + i * 5} h18`} stroke={look.glow} strokeWidth={1} opacity={0.9} />
          ))}
        </g>
      );
    case "daggers":
      return (
        <g>
          <path d="M44 204 L112 144 L116 148 L50 206 Z" fill={metal} />
          <path d="M116 204 L48 144 L44 148 L110 206 Z" fill={metal} />
          <rect x={38} y={186} width={16} height={4} transform="rotate(-42 46 188)" fill={look.trim} />
          <rect x={106} y={186} width={16} height={4} transform="rotate(42 114 188)" fill={look.trim} />
          <path d="M112 144 L116 148" stroke={look.glow} strokeWidth={2} />
          <path d="M48 144 L44 148" stroke={look.glow} strokeWidth={2} />
        </g>
      );
    case "fist":
      return (
        <g>
          {[22, 118].map((x) => (
            <g key={x}>
              <rect x={x} y={158} width={22} height={20} rx={6} fill={look.skin} />
              <rect x={x} y={158} width={22} height={20} rx={6} fill="rgba(0,0,0,0.25)" />
              <path d={`M${x} 166 h22 M${x} 172 h22`} stroke="#e7e5e4" strokeWidth={2} opacity={0.8} />
              <path d={`M${x + 2} 160 h18`} stroke={look.trim} strokeWidth={1.5} />
            </g>
          ))}
        </g>
      );
    default:
      return null;
  }
}

/** Hair that falls behind the shoulders. */
function LongHair({ f }: { f: Features }) {
  if (!f.long) return null;
  return (
    <g>
      <path d="M58 72 Q48 112 42 164 Q58 156 66 122 L94 122 Q102 156 118 164 Q112 112 102 72 Z" fill={f.hair} />
      <path d="M54 100 Q50 130 46 158 M106 100 Q110 130 114 158 M60 96 Q58 126 56 150 M100 96 Q102 126 104 150" stroke="rgba(0,0,0,0.3)" strokeWidth={1} fill="none" />
    </g>
  );
}

/** The cloak or armour on the shoulders. */
function Shoulders({ look, id }: { look: Look; id: string }) {
  const armour = look.head === "helm";
  const fur = look.head === "horns";
  return (
    <g>
      <path d="M0 200 V172 Q8 146 40 136 Q60 130 70 128 L80 142 L90 128 Q100 130 120 136 Q152 146 160 172 V200 Z" fill={`url(#${id}-robe)`} />
      <path d="M30 150 Q36 176 32 200 M50 142 Q54 172 52 200 M110 142 Q106 172 108 200 M130 150 Q124 176 128 200" stroke="rgba(0,0,0,0.35)" strokeWidth={2} fill="none" />
      <path d="M70 128 L80 152 L90 128 Z" fill="rgba(0,0,0,0.45)" />
      <path d="M40 136 Q60 130 70 128 L80 142 L90 128 Q100 130 120 136" stroke={look.trim} strokeWidth={2.5} fill="none" />
      {armour && (
        <g>
          <path d="M4 174 Q8 142 44 134 Q62 138 60 158 Q36 152 4 174 Z" fill={`url(#${id}-metal)`} stroke={look.trim} strokeWidth={1.2} />
          <path d="M156 174 Q152 142 116 134 Q98 138 100 158 Q124 152 156 174 Z" fill={`url(#${id}-metal)`} stroke={look.trim} strokeWidth={1.2} />
          <path d="M12 166 Q30 150 54 150 M148 166 Q130 150 106 150" stroke="rgba(0,0,0,0.35)" strokeWidth={1.4} fill="none" />
        </g>
      )}
      {fur && (
        <path
          d="M14 158 l6 -10 l4 8 l6 -12 l4 10 l6 -12 l5 10 l6 -10 l5 9 l8 -6 l6 6 l8 -6 l5 9 l6 -10 l5 10 l6 -12 l4 10 l6 -12 l4 8 l6 -10 V172 H14 Z"
          fill="#57534e"
        />
      )}
      <circle cx={80} cy={150} r={5.5} fill={look.trim} />
      <circle className="tp-pulse" cx={80} cy={150} r={2.8} fill={look.glow} />
    </g>
  );
}

/** Hood, veil and the like: the part behind the head. */
function HeadBack({ look }: { look: Look }) {
  const hooded = look.head === "hood" || look.head === "antlers" || look.head === "mask";
  if (hooded)
    return (
      <g>
        <path d="M42 142 Q34 96 46 70 Q58 40 80 38 Q102 40 114 70 Q126 96 118 142 Z" fill={look.robe} />
        <path d="M42 142 Q34 96 46 70 Q58 40 80 38 Q102 40 114 70 Q126 96 118 142 Z" fill="rgba(0,0,0,0.25)" />
        <ellipse cx={80} cy={88} rx={27} ry={36} fill="rgba(0,0,0,0.6)" />
      </g>
    );
  if (look.head === "veil")
    return <path d="M44 152 Q38 100 50 66 Q62 42 80 40 Q98 42 110 66 Q122 100 116 152 Z" fill={look.trim} opacity={0.3} />;
  return null;
}

/** The face: skin, shading, eyes, brows, nose, mouth, age lines, scar and beard. */
function Face({ look, f, id }: { look: Look; f: Features; id: string }) {
  const eyeGlow = look.head !== "helm";
  return (
    <g>
      <path d="M71 106 L71 132 Q80 138 89 132 L89 106 Z" fill={look.skin} />
      <path d="M71 106 L71 132 Q80 138 89 132 L89 106 Z" fill="rgba(0,0,0,0.45)" />
      <path d={FACE} fill={look.skin} />
      <g clipPath={`url(#${id}-face)`}>
        <rect x={60} y={50} width={40} height={70} fill={`url(#${id}-side)`} />
        <path d="M64 92 Q68 101 73 103 M96 92 Q92 101 87 103" stroke="rgba(0,0,0,0.25)" strokeWidth={3} fill="none" filter={`url(#${id}-soft)`} />
        <ellipse cx={71} cy={84} rx={8} ry={5} fill="rgba(0,0,0,0.3)" />
        <ellipse cx={89} cy={84} rx={8} ry={5} fill="rgba(0,0,0,0.3)" />
        {f.old && <path d="M70 70 Q80 68 90 70 M72 74 Q80 72 88 74 M62 86 l-3 2 M98 86 l3 2" stroke="rgba(0,0,0,0.22)" strokeWidth={0.8} fill="none" />}
        {(look.head === "hood" || look.head === "antlers" || look.head === "mask" || look.head === "hat") && (
          <rect x={55} y={50} width={50} height={50} fill={`url(#${id}-top)`} />
        )}
      </g>
      <path d="M66 84 Q71 80.5 76 84 Q71 86.5 66 84 Z" fill="#e7e5e4" opacity={0.9} />
      <path d="M84 84 Q89 80.5 94 84 Q89 86.5 84 84 Z" fill="#e7e5e4" opacity={0.9} />
      {eyeGlow && (
        <g>
          <circle cx={71} cy={83.8} r={3.2} fill={look.glow} opacity={0.5} filter={`url(#${id}-soft)`} />
          <circle cx={89} cy={83.8} r={3.2} fill={look.glow} opacity={0.5} filter={`url(#${id}-soft)`} />
        </g>
      )}
      <circle cx={71} cy={83.8} r={1.7} fill={look.glow} />
      <circle cx={89} cy={83.8} r={1.7} fill={look.glow} />
      <circle cx={71} cy={83.8} r={0.7} fill="#0a0a0a" />
      <circle cx={89} cy={83.8} r={0.7} fill="#0a0a0a" />
      <path d="M63 77 Q70 75.5 77 80 M97 77 Q90 75.5 83 80" stroke={f.hair} strokeWidth={2.4} strokeLinecap="round" fill="none" />
      <path d="M80 84 Q79.5 93 76.5 98.5 Q79 100.5 82.5 99.5" stroke="rgba(0,0,0,0.4)" strokeWidth={1.2} fill="none" />
      <path d="M81 86 Q82 94 83 98" stroke="rgba(255,255,255,0.15)" strokeWidth={1} fill="none" />
      <path d="M73 107 Q80 105 87 107" stroke="rgba(70,20,20,0.75)" strokeWidth={1.5} strokeLinecap="round" fill="none" />
      <path d="M75 109.5 Q80 111 85 109.5" stroke="rgba(0,0,0,0.2)" strokeWidth={1} fill="none" />
      {f.scar && <path d="M88 72 L93 97 M87 78 l4 -1 M89 85 l4 -1 M90 91 l4 -1" stroke="#7f1d1d" strokeWidth={1.2} opacity={0.8} />}
      {f.beard === "long" && (
        <g>
          <path d="M62 96 Q61 120 70 138 Q77 156 80 166 Q83 156 90 138 Q99 120 98 96 Q92 112 80 113 Q68 112 62 96 Z" fill={f.hair} />
          <path d="M70 116 Q73 136 78 156 M80 116 V160 M90 116 Q87 136 82 156" stroke="rgba(0,0,0,0.25)" strokeWidth={0.9} fill="none" />
        </g>
      )}
      {f.beard === "short" && <path d="M62 96 Q64 116 80 122 Q96 116 98 96 Q92 112 80 113 Q68 112 62 96 Z" fill={f.hair} />}
      {f.beard && <path d="M69 105 Q80 98 91 105 Q85 103 80 106.5 Q75 103 69 105 Z" fill={f.hair} />}
    </g>
  );
}

/** Headwear in front of the face. */
function HeadFront({ look, f, id }: { look: Look; f: Features; id: string }) {
  const metal = `url(#${id}-metal)`;
  const hoodRim = (
    <g>
      <path d="M54 98 Q50 58 80 50 Q110 58 106 98 Q102 70 80 63 Q58 70 54 98 Z" fill={look.robe} />
      <path d="M54 98 Q58 70 80 63 Q102 70 106 98" stroke={look.trim} strokeWidth={1.2} fill="none" opacity={0.85} />
      <path d="M58 60 Q80 46 102 60" stroke="rgba(255,255,255,0.08)" strokeWidth={3} fill="none" />
    </g>
  );
  switch (look.head) {
    case "hood":
      return hoodRim;
    case "antlers":
      return (
        <g>
          <g stroke="#d6d3d1" strokeWidth={3.2} strokeLinecap="round" fill="none">
            <path d="M68 56 Q58 38 46 22 M56 40 Q44 38 36 30 M50 30 Q52 18 46 8 M62 48 Q52 48 46 42" />
            <path d="M92 56 Q102 38 114 22 M104 40 Q116 38 124 30 M110 30 Q108 18 114 8 M98 48 Q108 48 114 42" />
          </g>
          <g stroke="rgba(0,0,0,0.3)" strokeWidth={1} fill="none">
            <path d="M68 56 Q58 38 46 22 M92 56 Q102 38 114 22" />
          </g>
          {[
            [44, 34],
            [52, 24],
            [116, 34],
            [108, 24],
            [40, 26],
            [120, 26],
          ].map(([x, y]) => (
            <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={3.2} ry={1.5} fill={look.glow} transform={`rotate(${x < 80 ? -30 : 30} ${x} ${y})`} />
          ))}
          {hoodRim}
          {[60, 70, 80, 90, 100].map((x) => (
            <ellipse key={x} cx={x} cy={x === 80 ? 63 : x === 70 || x === 90 ? 65.5 : 70} rx={3.4} ry={1.6} fill={look.trim} opacity={0.9} />
          ))}
        </g>
      );
    case "mask":
      return (
        <g>
          <path d="M61 91 Q80 87 99 91 Q99 104 92 112 Q86 119 80 119 Q74 119 68 112 Q61 104 61 91 Z" fill="#0b0f19" />
          <path d="M64 96 H96 M66 102 H94 M70 108 H90" stroke="rgba(255,255,255,0.08)" strokeWidth={0.8} />
          {hoodRim}
        </g>
      );
    case "helm":
      return (
        <g>
          <path d="M57 114 Q54 70 61 57 Q70 44 80 44 Q90 44 99 57 Q106 70 103 114 Q90 122 80 122 Q70 122 57 114 Z" fill={metal} />
          <path d="M80 44 V122" stroke="rgba(0,0,0,0.35)" strokeWidth={1.4} />
          <path d="M62 82 H98 V88.5 H62 Z" fill="#050505" />
          <ellipse cx={72} cy={85.3} rx={3.4} ry={1.6} fill={look.glow} filter={`url(#${id}-soft)`} />
          <ellipse cx={88} cy={85.3} rx={3.4} ry={1.6} fill={look.glow} filter={`url(#${id}-soft)`} />
          <circle cx={72} cy={85.3} r={1} fill="#ffffff" />
          <circle cx={88} cy={85.3} r={1} fill="#ffffff" />
          {[96, 101, 106].map((y) => (
            <g key={y}>
              <circle cx={70} cy={y} r={0.9} fill="#050505" />
              <circle cx={90} cy={y} r={0.9} fill="#050505" />
            </g>
          ))}
          <path d="M57 114 Q80 126 103 114" stroke={look.trim} strokeWidth={1.6} fill="none" />
          <path d="M80 44 Q84 22 106 14 Q94 28 87 46 Z" fill={look.trim} />
          <path d="M82 40 Q88 26 102 18" stroke="rgba(0,0,0,0.25)" strokeWidth={0.8} fill="none" />
        </g>
      );
    case "horns":
      return (
        <g>
          <path d="M62 66 Q38 62 30 32 Q44 52 64 56 Z" fill="#e7e5e4" />
          <path d="M98 66 Q122 62 130 32 Q116 52 96 56 Z" fill="#e7e5e4" />
          <path d="M40 46 l4 -3 M46 52 l4 -3 M120 46 l-4 -3 M114 52 l-4 -3" stroke="rgba(0,0,0,0.3)" strokeWidth={1} />
          <path d="M59 82 Q58 54 80 51 Q102 54 101 82 L96 82 Q94 66 80 63 Q66 66 64 82 Z" fill={metal} />
          <path d="M78 63 H82 V97 H78 Z" fill={metal} />
          <path d="M59 82 Q58 54 80 51 Q102 54 101 82" stroke={look.trim} strokeWidth={1.2} fill="none" />
        </g>
      );
    case "crown":
      return (
        <g>
          <path d="M60 84 Q57 54 80 51 Q103 54 100 84 Q96 64 80 62 Q64 64 60 84 Z" fill={f.hair} />
          <path d="M61 64 L63 42 L70 55 L75 35 L80 52 L85 35 L90 55 L97 42 L99 64 Q80 57 61 64 Z" fill={`url(#${id}-gold)`} />
          <path d="M61 64 Q80 57 99 64" stroke="rgba(0,0,0,0.35)" strokeWidth={1} fill="none" />
          <circle cx={80} cy={57.5} r={2.8} fill={look.glow} />
          <circle cx={70} cy={59.5} r={1.4} fill="#7f1d1d" />
          <circle cx={90} cy={59.5} r={1.4} fill="#7f1d1d" />
        </g>
      );
    case "hat":
      return (
        <g>
          <path d="M57 64 Q66 40 76 22 Q86 4 106 8 Q92 14 89 30 Q95 46 103 64 Z" fill={look.robe} />
          <path d="M57 64 Q66 40 76 22 Q86 4 106 8 Q92 14 89 30 Q95 46 103 64 Z" fill="rgba(0,0,0,0.2)" />
          <ellipse cx={80} cy={64} rx={46} ry={9} fill={look.robe} />
          <ellipse cx={80} cy={66} rx={46} ry={7} fill="rgba(0,0,0,0.35)" />
          <path d="M58 61 Q80 67 102 61 L101 56 Q80 62 59 56 Z" fill={look.trim} />
          <circle cx={74} cy={40} r={1.3} fill={look.trim} />
          <circle cx={86} cy={30} r={1} fill={look.trim} />
          <circle cx={80} cy={50} r={1.1} fill={look.trim} />
        </g>
      );
    case "veil":
      return (
        <g>
          <path d="M58 86 Q57 52 80 47 Q103 52 102 86 Q96 64 80 59 Q64 64 58 86 Z" fill={look.trim} opacity={0.55} />
          <path d="M60 66 Q80 58 100 66" stroke={look.trim} strokeWidth={2} fill="none" />
          <circle cx={80} cy={61} r={2.6} fill={look.glow} />
        </g>
      );
    case "hair":
    default:
      return (
        <g>
          <path d="M59 86 Q55 52 80 49 Q105 52 101 86 Q98 66 88 61 Q80 69 66 63 Q62 70 59 86 Z" fill={f.hair} />
          <path d="M66 63 Q72 58 80 58 M88 61 Q94 64 97 72" stroke="rgba(255,255,255,0.12)" strokeWidth={1} fill="none" />
        </g>
      );
  }
}

/** The trainer's picture: 160×200, scales with its box. */
/** Painting styles: plain colour, deep shadow, a backlit silhouette, a black-and-white engraving, or blood red. */
export type PortraitStyle = "classic" | "shadow" | "silhouette" | "etching" | "blood";

/** Where the eyes glow, drawn again on top so they shine through dark styles. */
function Eyes({ look, id }: { look: Look; id: string }) {
  const helm = look.head === "helm";
  const pts = helm ? [72, 88].map((x) => [x, 85.3]) : [71, 89].map((x) => [x, 83.8]);
  return (
    <g>
      {pts.map(([x, y]) => (
        <g key={x}>
          <circle className="tp-pulse" cx={x} cy={y} r={5} fill={look.glow} opacity={0.55} filter={`url(#${id}-soft)`} />
          <ellipse cx={x} cy={y} rx={helm ? 3 : 2.2} ry={helm ? 1.3 : 1.5} fill={look.glow} />
          <circle cx={x} cy={y} r={0.8} fill="#ffffff" />
        </g>
      ))}
    </g>
  );
}

export function TrainerPortrait({
  k,
  look,
  className = "",
  glowing = false,
  style = "classic",
}: {
  k: TrainerKey;
  look: Look;
  className?: string;
  glowing?: boolean;
  style?: PortraitStyle;
}) {
  const id = `tp-${k}-${style}`;
  const f = FEATURES[k];
  const figure = (
    <>
      <HeldBehind look={look} id={id} />
      <HeadBack look={look} />
      <LongHair f={f} />
      <Shoulders look={look} id={id} />
      <Face look={look} f={f} id={id} />
      <HeadFront look={look} f={f} id={id} />
      <HeldFront look={look} id={id} />
    </>
  );
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000000" />
          <stop offset="0.25" stopColor={look.sky[0]} />
          <stop offset="0.8" stopColor={look.sky[1]} />
        </linearGradient>
        <radialGradient id={`${id}-aura`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={look.glow} stopOpacity={glowing ? 0.7 : 0.38} />
          <stop offset="1" stopColor={look.glow} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${id}-robe`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={look.robe} />
          <stop offset="1" stopColor="#000000" stopOpacity={0.9} />
        </linearGradient>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e5e7eb" />
          <stop offset="0.45" stopColor="#9ca3af" />
          <stop offset="1" stopColor="#1f2937" />
        </linearGradient>
        <linearGradient id={`${id}-gold`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fef3c7" />
          <stop offset="0.5" stopColor={look.trim} />
          <stop offset="1" stopColor="#78350f" />
        </linearGradient>
        <radialGradient id={`${id}-orb`} cx="0.4" cy="0.35" r="0.65">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor={look.glow} />
          <stop offset="1" stopColor="#000000" />
        </radialGradient>
        <linearGradient id={`${id}-side`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.08} />
          <stop offset="0.5" stopColor="#000000" stopOpacity={0} />
          <stop offset="1" stopColor="#000000" stopOpacity={0.5} />
        </linearGradient>
        <linearGradient id={`${id}-top`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000000" stopOpacity={0.75} />
          <stop offset="0.45" stopColor="#000000" stopOpacity={0.35} />
          <stop offset="1" stopColor="#000000" stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.12} />
          <stop offset="1" stopColor="#000000" stopOpacity={0.45} />
        </linearGradient>
        <radialGradient id={`${id}-vignette`} cx="0.5" cy="0.45" r="0.75">
          <stop offset="0.55" stopColor="#000000" stopOpacity={0} />
          <stop offset="1" stopColor="#000000" stopOpacity={0.85} />
        </radialGradient>
        <radialGradient id={`${id}-rim`} cx="0.85" cy="0.35" r="0.6">
          <stop offset="0" stopColor={look.glow} stopOpacity={0.35} />
          <stop offset="1" stopColor={look.glow} stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${id}-mist`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={look.sky[1]} stopOpacity={0} />
          <stop offset="1" stopColor={look.ground} stopOpacity={0.9} />
        </linearGradient>
        <clipPath id={`${id}-face`}>
          <path d={FACE} />
        </clipPath>
        <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <filter id={`${id}-soft`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
        <filter id={`${id}-grain`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncA type="table" tableValues="0 0.14" />
          </feComponentTransfer>
        </filter>
        {/* Deep shadow: darker and duller. */}
        <filter id={`${id}-dim`}>
          <feColorMatrix type="saturate" values="0.55" />
          <feComponentTransfer>
            <feFuncR type="linear" slope="0.5" />
            <feFuncG type="linear" slope="0.5" />
            <feFuncB type="linear" slope="0.55" />
          </feComponentTransfer>
        </filter>
        {/* Silhouette: the figure turns black; its outline glows. */}
        <filter id={`${id}-black`}>
          <feColorMatrix type="matrix" values="0 0 0 0 0.02  0 0 0 0 0.02  0 0 0 0 0.03  0 0 0 1 0" />
        </filter>
        <filter id={`${id}-outline`} x="-20%" y="-20%" width="140%" height="140%">
          <feMorphology in="SourceAlpha" operator="dilate" radius="1.3" result="fat" />
          <feFlood floodColor={look.glow} />
          <feComposite in2="fat" operator="in" />
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
        {/* Engraving: black and white, hard contrast. */}
        <filter id={`${id}-etch`}>
          <feColorMatrix type="matrix" values="0.3 0.55 0.15 0 0  0.3 0.55 0.15 0 0  0.3 0.55 0.15 0 0  0 0 0 1 0" />
          <feComponentTransfer>
            <feFuncR type="linear" slope="1.5" intercept="-0.2" />
            <feFuncG type="linear" slope="1.5" intercept="-0.2" />
            <feFuncB type="linear" slope="1.45" intercept="-0.18" />
          </feComponentTransfer>
        </filter>
        {/* Blood: everything in shades of dark red. */}
        <filter id={`${id}-blood`}>
          <feColorMatrix type="matrix" values="0.45 0.75 0.2 0 0.02  0.06 0.1 0.03 0 0  0.06 0.1 0.03 0 0  0 0 0 1 0" />
          <feComponentTransfer>
            <feFuncR type="linear" slope="1.3" intercept="-0.08" />
          </feComponentTransfer>
        </filter>
      </defs>

      <g filter={style === "classic" || style === "silhouette" ? undefined : `url(#${id}-${style === "shadow" ? "dim" : style === "etching" ? "etch" : "blood"})`}>
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />
      <Scene look={look} />
      <rect y={110} width={W} height={90} fill={`url(#${id}-mist)`} />
      <ellipse className="tp-pulse" cx={80} cy={86} rx={glowing ? 78 : 64} ry={glowing ? 86 : 72} fill={`url(#${id}-aura)`} />

      {style === "silhouette" && (
        <ellipse cx={80} cy={96} rx={86} ry={96} fill={`url(#${id}-aura)`} />
      )}
      </g>

      {style === "silhouette" && <g filter={`url(#${id}-outline)`}>{figure}</g>}
      <g
        filter={
          style === "classic"
            ? undefined
            : style === "silhouette"
              ? `url(#${id}-black)`
              : `url(#${id}-${style === "shadow" ? "dim" : style === "etching" ? "etch" : "blood"})`
        }
      >
        {figure}
      </g>
      {style === "shadow" && <rect width={W} height={H} fill={`url(#${id}-top)`} opacity={0.6} />}

      <rect width={W} height={H} fill={`url(#${id}-rim)`} style={{ mixBlendMode: "screen" }} />
      {style !== "classic" && <Eyes look={look} id={id} />}
      <Sparks look={look} seed={k} />
      <rect width={W} height={H} fill={`url(#${id}-vignette)`} />
      {style !== "classic" && <rect width={W} height={H} fill={`url(#${id}-vignette)`} />}
      <rect width={W} height={H} filter={`url(#${id}-grain)`} />

      <rect x={1.5} y={1.5} width={W - 3} height={H - 3} fill="none" stroke={look.trim} strokeOpacity={0.75} strokeWidth={2} />
      <rect x={5} y={5} width={W - 10} height={H - 10} fill="none" stroke={look.trim} strokeOpacity={0.3} strokeWidth={0.8} />
      {[
        [5, 5],
        [W - 5, 5],
        [5, H - 5],
        [W - 5, H - 5],
      ].map(([x, y]) => (
        <path key={`${x}-${y}`} d={`M${x} ${y - 4} L${x + 4} ${y} L${x} ${y + 4} L${x - 4} ${y} Z`} fill={look.trim} />
      ))}
    </svg>
  );
}
