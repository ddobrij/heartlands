// Drawings for three houses of the city: Wanderer's Rest on a rainy night, the Guild Hall with
// its board of notices, the Engraver's bench. Fixed colours, like real wood, cloth and steel.

import type { ReactNode } from "react";

const RAIN = [[24, 14], [33, 30], [41, 10], [50, 36], [58, 20], [66, 42], [74, 12], [29, 46], [46, 50], [70, 28]];

/** A common room at night: rain on the window, a fire in the hearth, a bench with a blanket, the shared chest. */
export function RestScene() {
  return (
    <svg viewBox="0 0 360 104" aria-hidden className="block w-full" style={{ background: "#1b120e" }}>
      <defs>
        <radialGradient id="rest-fire" cx="0.5" cy="0.72" r="0.62">
          <stop offset="0" stopColor="#ffb257" stopOpacity="0.8" />
          <stop offset="0.4" stopColor="#d9722b" stopOpacity="0.32" />
          <stop offset="1" stopColor="#d9722b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="rest-night" x2="0" y2="1">
          <stop offset="0" stopColor="#13243f" />
          <stop offset="1" stopColor="#35557a" />
        </linearGradient>
        <clipPath id="rest-pane">
          <rect x="20" y="12" width="60" height="46" />
        </clipPath>
      </defs>
      {/* Log walls */}
      <path d="M0 20H360M0 40H360M0 60H360" stroke="#2f1f15" strokeWidth="2" />
      <rect className="tp-pulse" width="360" height="104" fill="url(#rest-fire)" />
      <path d="M0 80H360V104H0Z" fill="#4b2e1a" />
      <path d="M0 80H360V82.5H0Z" fill="#7a4d2a" />
      <path d="M0 92H360M60 82V92M150 92V104M232 82V92M310 92V104" stroke="#331e10" strokeWidth="1.2" />
      {/* The window */}
      <rect x="20" y="12" width="60" height="46" fill="url(#rest-night)" />
      <g clipPath="url(#rest-pane)">
        <circle cx="64" cy="24" r="6" fill="#dfe9f5" opacity="0.75" />
        <path d="M20 58V48L30 40L38 48L50 36L62 50L72 44L80 52V58Z" fill="#101c2e" />
        <g stroke="#a9c8e8" strokeWidth="1" strokeLinecap="round">
          {RAIN.map(([x, y], i) => (
            <path key={x} className="tp-twinkle" style={{ animationDelay: `${(i % 5) * 0.5}s` }} d={`M${x} ${y}l-3 8`} />
          ))}
        </g>
      </g>
      <path d="M50 12V58M20 35H80" stroke="#6d4526" strokeWidth="3" />
      <rect x="18" y="10" width="64" height="50" fill="none" stroke="#8a5a34" strokeWidth="4" />
      <path d="M14 61H86V65H14Z" fill="#8a5a34" />
      {/* The bench: a pillow and a patched blanket */}
      <path d="M22 84V97M104 84V97" stroke="#6d4526" strokeWidth="5" />
      <path d="M14 78H112V85H14Z" fill="#a06b3c" />
      <path d="M14 78H112V80H14Z" fill="#c78f58" />
      <path d="M18 78Q17 70 26 69Q38 68 38 78Z" fill="#e9dcc0" />
      <path d="M36 78Q42 68 60 70T100 71Q108 72 107 90L98 87L90 91L82 86L72 90L62 86L52 90L44 85Z" fill="#2f6f74" />
      <path d="M52 71L54 88M70 71L71 89M88 71L89 90M38 79H107" stroke="#7fc3bd" strokeWidth="1.3" opacity="0.7" fill="none" />
      <path d="M72 79H88V87L80 86L72 89Z" fill="#c4673b" />
      {/* The hearth */}
      <path d="M140 80V34H222V80H206V52Q181 40 156 52V80Z" fill="#6b625b" />
      <path d="M140 46H156M206 46H222M140 58H156M206 58H222M140 70H156M206 70H222M162 34V44M181 34V43M200 34V44" stroke="#453e39" strokeWidth="1.4" />
      <path d="M156 80V52Q181 40 206 52V80Z" fill="#160b06" />
      <path d="M132 28H230V35H132Z" fill="#8a5a34" />
      <path d="M132 28H230V30H132Z" fill="#b57e4c" />
      <path d="M150 0L154 28H208L212 0Z" fill="#544c46" />
      <path d="M163 78L199 72M163 72L199 78" stroke="#5e3a1e" strokeWidth="6" strokeLinecap="round" />
      <path className="tp-pulse" d="M181 47Q190 57 195 62Q199 74 181 76Q163 74 168 62Q171 63 173 65Q174 54 181 47Z" fill="#f0761f" />
      <path className="tp-pulse" style={{ animationDelay: "0.8s" }} d="M182 57Q190 66 187 72Q181 77 175 72Q173 65 182 57Z" fill="#ffd35c" />
      {[[174, 58], [189, 54], [183, 50]].map(([x, y], i) => (
        <circle key={x} className="tp-rise" style={{ animationDelay: `${i * 1.3}s` }} cx={x} cy={y} r="1.1" fill="#ffc24a" />
      ))}
      {/* Things on the mantel, a cloak to dry */}
      <path d="M144 28V21H152V28ZM206 28Q204 18 211 18T216 28Z" fill="#c4673b" />
      <path d="M214 21Q221 21 218 26" stroke="#c4673b" strokeWidth="1.6" fill="none" />
      <path d="M252 12V17M247 17Q252 12 257 17L264 52Q258 48 252 53Q246 48 240 52Z" fill="#7b3f35" stroke="#4b231c" />
      <path d="M252 18V50" stroke="#4b231c" />
      {/* The shared chest, always open */}
      <path d="M272 62Q274 44 290 44H332Q346 44 348 62Z" fill="#7a4a24" stroke="#3b210e" />
      <path d="M279 61Q281 50 291 50H330Q340 50 341 61Z" fill="#2a170a" />
      <path d="M281 64L288 55L298 60L306 52L318 60L328 54L340 64Z" fill="#8d9aa3" />
      <path d="M322 63L336 42" stroke="#cfd8de" strokeWidth="3" strokeLinecap="round" />
      <path d="M317 55L327 61" stroke="#c99a3f" strokeWidth="3" strokeLinecap="round" />
      <circle cx="294" cy="60" r="5" fill="#b8472f" />
      <circle cx="304" cy="61" r="4" fill="#7da04c" />
      <path d="M270 64H350V94H270Z" fill="#935c2f" stroke="#3b210e" />
      <path d="M270 74H350M270 84H350" stroke="#6c401d" />
      <path d="M280 64H286V94H280ZM334 64H340V94H334ZM270 64H350V67H270Z" fill="#c99a3f" />
      <path d="M304 64H316V76Q310 81 304 76Z" fill="#e0b557" stroke="#7a5518" strokeWidth="0.8" />
      <circle cx="310" cy="70" r="1.7" fill="#3b210e" />
    </svg>
  );
}

function Pennant({ x, color, children }: { x: number; color: string; children: ReactNode }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-20 8H20" stroke="#d3a549" strokeWidth="3" strokeLinecap="round" />
      <path d="M-15 9H15V62L0 52L-15 62Z" fill={color} />
      <path d="M-12 9V56L0 48L12 56V9" stroke="#e0b557" strokeWidth="1.3" fill="none" />
      {children}
    </g>
  );
}

/** The hall: tall windows, the guild's banners, a table with the ledger, coins and a candle. */
export function GuildScene() {
  return (
    <svg viewBox="0 0 360 104" aria-hidden className="block w-full" style={{ background: "#1a2233" }}>
      <defs>
        <linearGradient id="hall-sky" x2="0" y2="1">
          <stop offset="0" stopColor="#f7d98f" />
          <stop offset="1" stopColor="#d98a4a" />
        </linearGradient>
        <linearGradient id="hall-ray" x2="0.4" y2="1">
          <stop offset="0" stopColor="#ffdf9a" stopOpacity="0.42" />
          <stop offset="1" stopColor="#ffdf9a" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Stones of the wall */}
      <path d="M0 18H360M0 36H360M0 54H360M0 72H360M30 0V18M150 0V18M212 0V18M330 0V18M12 18V36M172 18V36M348 18V36M30 36V54M190 36V54M330 36V54M12 54V72M172 54V72M348 54V72" stroke="#263149" strokeWidth="1.5" />
      {/* Windows and the light through them */}
      {[92, 268].map((x) => (
        <g key={x} transform={`translate(${x} 0)`}>
          <path d="M-17 68V28Q-17 8 0 4Q17 8 17 28V68Z" fill="url(#hall-sky)" stroke="#465372" strokeWidth="4" />
          <path d="M0 5V68M-17 30H17M-17 49H17M-15 20Q0 28 15 20" stroke="#465372" strokeWidth="2" fill="none" />
          <path className="tp-pulse" d="M-17 14H17L62 104H4Z" fill="url(#hall-ray)" />
        </g>
      ))}
      <Pennant x={42} color="#23427c">
        <path d="M0 18L3 25L10 25L5 30L7 37L0 33L-7 37L-5 30L-10 25L-3 25Z" fill="#f0c869" />
      </Pennant>
      <Pennant x={318} color="#23427c">
        <path d="M0 18L3 25L10 25L5 30L7 37L0 33L-7 37L-5 30L-10 25L-3 25Z" fill="#f0c869" />
      </Pennant>
      {/* The guild's arms over the table */}
      <g strokeLinecap="round">
        <path d="M148 12L206 62M212 12L154 62" stroke="#c4ced6" strokeWidth="4" />
        <path d="M197 62L208 53M163 62L152 53" stroke="#d3a549" strokeWidth="4" />
        <path d="M205 61L210 66M155 61L150 66" stroke="#6b4526" strokeWidth="4.5" />
      </g>
      <path d="M158 14Q170 16 180 10Q190 16 202 14Q205 46 180 60Q155 46 158 14Z" fill="#8c2f2a" stroke="#e0b557" strokeWidth="3" />
      <path d="M180 11V59M158 32H202" stroke="#e0b557" strokeWidth="2" />
      <path d="M180 11Q190 16 202 14L201 31H181ZM159 33H179V58Q161 47 159 33Z" fill="#23427c" />
      {/* The long table */}
      <path d="M0 78H360V104H0Z" fill="#56341b" />
      <path d="M0 78H360V82H0Z" fill="#93602f" />
      <path d="M0 92Q90 89 180 93T360 91" stroke="#3f2411" fill="none" />
      {/* The ledger with a quill */}
      <path d="M150 78L156 68Q169 64 180 70Q191 64 204 68L210 78Q194 73 180 79Q166 73 150 78Z" fill="#f0dfb6" stroke="#8a6234" />
      <path d="M180 70V79M160 71Q168 68 175 72M159 74Q168 71 175 75M186 72Q193 68 200 71M186 75Q193 71 202 74" stroke="#8a6234" fill="none" />
      <path d="M206 76Q212 58 230 50Q230 64 206 76Z" fill="#f4ead2" stroke="#a98f63" strokeWidth="0.8" />
      {/* Coins, a helmet, a candle */}
      <g fill="#e0b557" stroke="#8a5f1c" strokeWidth="0.9">
        {[[110, 78], [110, 75], [110, 72], [124, 78], [124, 75], [117, 81], [136, 80]].map(([x, y]) => (
          <ellipse key={`${x},${y}`} cx={x} cy={y} rx="7" ry="2.6" />
        ))}
      </g>
      <path d="M50 80V66Q50 52 66 52Q82 52 82 66V80H72V69H60V80Z" fill="#8c98a5" stroke="#39434f" />
      <path d="M66 52V69M56 66H76" stroke="#39434f" strokeWidth="2" />
      <path d="M66 52Q56 40 44 48Q54 48 58 55Z" fill="#a3362d" />
      <path d="M284 76H308L304 82H288Z" fill="#b98536" />
      <path d="M291 56H301V77H291Z" fill="#f5e6c4" />
      <path className="tp-pulse" d="M296 38Q303 47 299 53Q296 56 293 53Q289 47 296 38Z" fill="#ffb03a" />
      <path d="M326 80L334 60L352 64L346 82Z" fill="#e6cf9a" stroke="#97703c" />
      <path d="M335 66L346 69M333 71L344 74" stroke="#97703c" />
      <circle cx="342" cy="78" r="3.4" fill="#a3261b" />
    </svg>
  );
}

/** The bench under one lamp: a blade in the vice with letters still glowing, burins, curls of steel. */
export function EngraverScene() {
  return (
    <svg viewBox="0 0 360 104" aria-hidden className="block w-full" style={{ background: "#10151c" }}>
      <defs>
        <linearGradient id="grave-cone" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe2a0" stopOpacity="0.72" />
          <stop offset="1" stopColor="#ffca6a" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id="grave-steel" x2="0" y2="1">
          <stop offset="0" stopColor="#eef4f8" />
          <stop offset="0.48" stopColor="#a9b7c3" />
          <stop offset="0.52" stopColor="#7d8c9a" />
          <stop offset="1" stopColor="#b9c6d0" />
        </linearGradient>
      </defs>
      {/* Tools on the wall */}
      <path d="M18 20H112V25H18Z" fill="#4b331f" />
      {[28, 44, 60, 76, 92].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 34V${50 + (i % 3) * 5}`} stroke="#a9b7c3" strokeWidth={i % 2 ? 2 : 3} strokeLinecap="round" />
          <path d={`M${x - 3.5} 22H${x + 3.5}L${x + 2.5} 36H${x - 2.5}Z`} fill={["#a5642e", "#7b3f35", "#b98536", "#4f6b52", "#a5642e"][i]} />
        </g>
      ))}
      <path d="M284 12H344V46H284Z" fill="#d9bd84" stroke="#4b331f" strokeWidth="3" />
      <g stroke="#5b3b1a" strokeWidth="1.6" fill="none" strokeLinecap="round">
        <path d="M294 21V37M294 21L302 27L294 31M310 21V37M310 29H318M318 21V37M328 37V21L336 37V21" />
      </g>
      {/* The lamp */}
      <path d="M182 0V12" stroke="#7d8c9a" strokeWidth="2" />
      <path className="tp-pulse" d="M164 24H202L264 82H104Z" fill="url(#grave-cone)" />
      <path d="M170 12H194L206 25H158Z" fill="#39505f" stroke="#7d9aab" />
      <ellipse cx="182" cy="25" rx="12" ry="3" fill="#fff0c4" />
      {/* The bench */}
      <path d="M0 82H360V104H0Z" fill="#4a2f1a" />
      <path d="M0 82H360V85.5H0Z" fill="#8a5c33" />
      <path d="M0 94Q110 91 200 95T360 93" stroke="#352010" fill="none" />
      {/* The blade across the vice */}
      <path d="M96 60L112 53H262V67H112Z" fill="url(#grave-steel)" stroke="#495663" strokeWidth="0.9" />
      <path d="M112 60H262" stroke="#6b7a88" strokeWidth="0.8" />
      <path d="M262 44H269V76H262Z" fill="#c99a3f" stroke="#7a5518" />
      <path d="M269 56H300V64H269Z" fill="#6b3a24" />
      <path d="M276 56V64M283 56V64M290 56V64" stroke="#c99a3f" strokeWidth="1.3" />
      <circle cx="304" cy="60" r="6" fill="#c99a3f" stroke="#7a5518" />
      <path d="M200 70H234V82H194ZM204 48H230V53H204Z" fill="#4b5966" stroke="#232c35" />
      <path d="M217 38V48M208 38H226" stroke="#7d8c9a" strokeWidth="3" strokeLinecap="round" />
      {/* The name, letter by letter; the last one is still hot */}
      <g strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M184 56.5V64M184 56.5L189 60L184 62M174 64V56.5L179 64V56.5M164 56.5V64M169 56.5V64M164 60H169" stroke="#2c3742" />
        <path className="tp-pulse" d="M153 64L156 56.5L159 64M154 61.5H158" stroke="#ff9c2e" />
      </g>
      {/* The burin in the cut, sparks and curls */}
      <path d="M153 57L132 34" stroke="#dbe5ec" strokeWidth="3" strokeLinecap="round" />
      <path d="M135 37L118 19" stroke="#a5642e" strokeWidth="8" strokeLinecap="round" />
      <circle className="tp-pulse" cx="153" cy="58" r="5" fill="#ffb03a" opacity="0.5" />
      {[[147, 54], [158, 52], [162, 49]].map(([x, y], i) => (
        <circle key={x} className="tp-rise" style={{ animationDelay: `${i * 1.1}s` }} cx={x} cy={y} r="1.1" fill="#ffd35c" />
      ))}
      <path d="M126 80Q128 74 133 77T130 82M150 81Q155 75 158 80M168 80Q170 76 174 79T170 82" stroke="#b9c6d0" strokeWidth="1.4" fill="none" />
      {/* A mallet and a pot of oil */}
      <path d="M26 78L72 72" stroke="#a5642e" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M66 62L82 60L84 81L68 82Z" fill="#7a4a24" stroke="#3b210e" />
      <path d="M318 66H338L342 82H314Z" fill="#39505f" stroke="#7d9aab" />
      <path d="M322 62H334V66H322Z" fill="#7d9aab" />
      <path d="M330 62L340 40" stroke="#c99a3f" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/** A plate of steel (or brass) with a name cut into it, just as it will read on the gear. */
export function NamePlate({ name, ghost, brass = false }: { name: string; /** Shown faintly while there is no name yet. */ ghost?: string; brass?: boolean }) {
  const shown = name || ghost || "";
  const size = brass ? 1 : shown.length > 18 ? 1.1 : shown.length > 12 ? 1.35 : 1.7;
  const screw = brass ? "#6b4a14" : "#5c6874";
  return (
    <div
      className={`relative flex items-center justify-center rounded-md text-center ${brass ? "min-h-10 px-6 py-1.5" : "min-h-20 px-7 py-3"}`}
      style={{
        background: brass
          ? "linear-gradient(160deg, #f0d48a, #c99a3f 45%, #a87a28 55%, #dcb760)"
          : "repeating-linear-gradient(92deg, rgb(255 255 255 / 0.07) 0 1px, transparent 1px 4px), linear-gradient(160deg, #e6edf2, #a9b7c3 42%, #8795a2 56%, #c9d4dc)",
        boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.4), inset 0 0 0 2px rgb(0 0 0 / 0.25), 0 3px 8px rgb(0 0 0 / 0.4)",
      }}
    >
      {["left-2", "right-2"].map((side) => (
        <span key={side} aria-hidden className={`absolute top-1/2 size-2 -translate-y-1/2 rounded-full ${side}`} style={{ background: screw, boxShadow: "inset 0 1px 1px rgb(0 0 0 / 0.5), 0 1px 0 rgb(255 255 255 / 0.5)" }} />
      ))}
      <span
        className="min-w-0 leading-tight font-bold [overflow-wrap:anywhere]"
        data-notr={name ? "" : undefined}
        style={{
          fontFamily: "Georgia, 'Noto Serif', 'Times New Roman', serif",
          fontSize: `${size}rem`,
          letterSpacing: "0.04em",
          color: brass ? "#3f2a07" : "#26303a",
          opacity: name ? 1 : 0.55,
          textShadow: "0 1px 0 rgb(255 255 255 / 0.55), 0 -1px 0 rgb(0 0 0 / 0.25)",
        }}
      >
        {name ? `«${name}»` : ghost}
      </span>
    </div>
  );
}

/** A clan's banner with its tag on the cloth. */
export function ClanBanner({ tag, className = "" }: { tag: string; className?: string }) {
  return (
    <svg viewBox="0 0 72 92" aria-hidden data-notr className={`shrink-0 ${className}`}>
      <path d="M6 6H66" stroke="#8a5a34" strokeWidth="5" strokeLinecap="round" />
      <circle cx="5" cy="6" r="4" fill="#e0b557" />
      <circle cx="67" cy="6" r="4" fill="#e0b557" />
      <path d="M12 8H60V84L36 70L12 84Z" fill="#1f6b52" />
      <path d="M48 8H60V84L48 77Z" fill="#000" opacity="0.14" />
      <path d="M16 8V77L36 65.5L56 77V8" fill="none" stroke="#e0b557" strokeWidth="1.8" />
      <path d="M26 24L30 15L36 21L42 15L46 24Z" fill="#e0b557" />
      <text x="36" y="48" textAnchor="middle" fontSize={tag.length > 3 ? 14 : 17} fontWeight="700" fontFamily="Georgia, serif" fill="#fdf3d3">
        {tag || "?"}
      </text>
    </svg>
  );
}
