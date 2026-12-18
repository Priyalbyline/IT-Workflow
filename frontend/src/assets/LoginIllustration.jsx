/**
 * LoginIllustration
 * ─────────────────
 * Inline SVG recreation of the provided login-page illustration image.
 * Scene: woman sitting cross-legged with laptop, large login screen
 * (profile avatar + two input bars) floating behind her, light-bulb
 * top-left, three interlocking gear cogs bottom-centre, light-blue
 * blob background.
 *
 * Colour palette matches the reference image:
 *   Blue blob   #cce8f8 (light sky-blue)
 *   Brand blue  #2563EB / #1D4ED8
 *   Outline     #111827 (near-black strokes)
 *   Skin        #FDDCB5
 *   Hair        #111827
 *   Clothing    #2563EB (blue)
 *   Screen bg   #FFFFFF with blue header
 *
 * Props:
 *   className — applied to the <svg> element
 */
export default function LoginIllustration({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 520 520"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Login illustration"
      role="img"
    >
      {/* ════════════════════════════════════════
          BACKGROUND BLOB
          ════════════════════════════════════════ */}
      <ellipse cx="275" cy="275" rx="210" ry="195" fill="#cce8f8" />
      {/* soften the blob with a slight path */}
      <path
        d="M120 180 Q90 100 180 70 Q260 40 340 60 Q430 80 460 160
           Q500 250 470 340 Q440 420 360 450 Q270 480 190 450
           Q110 420 90 340 Q70 260 120 180Z"
        fill="#d6eef9"
        opacity="0.6"
      />

      {/* ════════════════════════════════════════
          LIGHTBULB  (top-left)
          ════════════════════════════════════════ */}
      {/* Rays */}
      {[[-28,-10],[-32,10],[-20,24],[-8,30],[8,26],[20,14],[22,-4],[10,-22]].map(([dx,dy],i)=>(
        <line key={i}
          x1={152+dx*0.55} y1={108+dy*0.55}
          x2={152+dx*0.9}  y2={108+dy*0.9}
          stroke="#111827" strokeWidth="2.5" strokeLinecap="round"
        />
      ))}
      {/* Bulb glass */}
      <path
        d="M152 76 C132 76 118 90 118 108 C118 122 126 133 138 138
           L138 148 Q138 152 142 152 L162 152 Q166 152 166 148
           L166 138 C178 133 186 122 186 108 C186 90 172 76 152 76Z"
        fill="#f9fafb" stroke="#111827" strokeWidth="2.5"
      />
      {/* Bulb filament */}
      <path
        d="M144 128 Q148 118 152 124 Q156 130 160 120"
        stroke="#2563EB" strokeWidth="2" fill="none" strokeLinecap="round"
      />
      {/* Bulb base bands */}
      <rect x="140" y="152" width="24" height="5" rx="2" fill="#2563EB" />
      <rect x="142" y="158" width="20" height="5" rx="2" fill="#2563EB" />
      <rect x="144" y="164" width="16" height="4" rx="2" fill="#2563EB" />

      {/* ════════════════════════════════════════
          LARGE LOGIN SCREEN  (floating card)
          ════════════════════════════════════════ */}
      {/* Drop-shadow effect */}
      <rect x="204" y="118" width="260" height="208" rx="20"
            fill="#111827" opacity="0.18" transform="translate(6,8)" />
      {/* Screen body */}
      <rect x="204" y="118" width="260" height="208" rx="20"
            fill="white" stroke="#111827" strokeWidth="2.5" />

      {/* Title-bar / header */}
      <rect x="204" y="118" width="260" height="52" rx="20"
            fill="#2563EB" />
      <rect x="204" y="148" width="260" height="22" fill="#2563EB" />
      {/* Traffic-light dots */}
      <circle cx="224" cy="143" r="5" fill="white" opacity="0.55" />
      <circle cx="238" cy="143" r="5" fill="white" opacity="0.4" />
      <circle cx="252" cy="143" r="5" fill="white" opacity="0.4" />
      {/* Diagonal gloss stripes on header */}
      <rect x="260" y="118" width="30" height="52" rx="4"
            fill="white" opacity="0.08" transform="skewX(-10)" />
      <rect x="310" y="118" width="20" height="52" rx="4"
            fill="white" opacity="0.06" transform="skewX(-10)" />

      {/* Profile avatar circle */}
      <circle cx="334" cy="204" r="32" fill="#EFF6FF" stroke="#2563EB" strokeWidth="2.5" />
      {/* Avatar icon — head */}
      <circle cx="334" cy="197" r="10" fill="#2563EB" />
      {/* Avatar icon — body arc */}
      <path d="M314 224 Q314 212 334 212 Q354 212 354 224"
            fill="#2563EB" />

      {/* Input bar 1 — username (blue left cap + light bar) */}
      <rect x="224" y="250" width="220" height="22" rx="11"
            fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.5" />
      <rect x="224" y="250" width="52" height="22" rx="11"
            fill="#2563EB" />

      {/* Input bar 2 — password (blue left cap + asterisks) */}
      <rect x="224" y="284" width="220" height="22" rx="11"
            fill="#EFF6FF" stroke="#93C5FD" strokeWidth="1.5" />
      <rect x="224" y="284" width="52" height="22" rx="11"
            fill="#1D4ED8" />
      {/* Asterisks */}
      {Array.from({length:14},(_,i)=>(
        <circle key={i} cx={286+i*9} cy="295" r="2.8"
                fill="#374151" opacity="0.75" />
      ))}

      {/* ════════════════════════════════════════
          WOMAN SITTING WITH LAPTOP
          ════════════════════════════════════════ */}

      {/* ── Legs (crossed, white trousers) ── */}
      {/* Left leg going right */}
      <path
        d="M220 370 Q230 390 260 395 Q285 398 310 385"
        stroke="#f1f5f9" strokeWidth="22" strokeLinecap="round" fill="none"
      />
      {/* Right leg going left */}
      <path
        d="M310 370 Q300 395 270 400 Q245 403 220 390"
        stroke="#e2e8f0" strokeWidth="20" strokeLinecap="round" fill="none"
      />
      {/* Trouser outlines */}
      <path
        d="M218 374 Q229 394 260 399 Q287 403 312 388"
        stroke="#111827" strokeWidth="2" fill="none" strokeLinecap="round"
      />
      <path
        d="M312 374 Q300 400 268 404 Q243 407 218 393"
        stroke="#111827" strokeWidth="2" fill="none" strokeLinecap="round"
      />
      {/* Feet / shoes */}
      <ellipse cx="310" cy="386" rx="14" ry="9"
               fill="#111827" transform="rotate(-15,310,386)" />
      <ellipse cx="220" cy="392" rx="13" ry="8"
               fill="#111827" transform="rotate(10,220,392)" />

      {/* ── Body / torso (blue top) ── */}
      <path
        d="M228 310 Q220 340 218 370 Q235 380 265 380
           Q295 380 312 370 Q310 340 302 310 Q285 300 265 298
           Q245 298 228 310Z"
        fill="#2563EB" stroke="#111827" strokeWidth="2"
      />
      {/* Shirt highlight */}
      <path
        d="M238 315 Q232 338 230 362"
        stroke="rgba(255,255,255,0.25)" strokeWidth="6"
        strokeLinecap="round" fill="none"
      />

      {/* ── Left arm (reaching to laptop) ── */}
      <path
        d="M228 318 Q210 338 198 358 Q194 368 200 374"
        stroke="#2563EB" strokeWidth="18" strokeLinecap="round" fill="none"
      />
      <path
        d="M228 318 Q210 338 198 358 Q194 368 200 374"
        stroke="#111827" strokeWidth="2" fill="none" strokeLinecap="round"
      />
      {/* Left hand */}
      <ellipse cx="200" cy="376" rx="10" ry="8"
               fill="#FDDCB5" stroke="#111827" strokeWidth="2" />

      {/* ── Right arm (resting on laptop) ── */}
      <path
        d="M302 318 Q318 340 320 360 Q322 370 316 376"
        stroke="#2563EB" strokeWidth="18" strokeLinecap="round" fill="none"
      />
      <path
        d="M302 318 Q318 340 320 360 Q322 370 316 376"
        stroke="#111827" strokeWidth="2" fill="none" strokeLinecap="round"
      />
      {/* Right hand */}
      <ellipse cx="316" cy="378" rx="10" ry="8"
               fill="#FDDCB5" stroke="#111827" strokeWidth="2" />

      {/* ── Laptop ── */}
      {/* Base */}
      <rect x="192" y="362" width="148" height="22" rx="8"
            fill="#d1d5db" stroke="#111827" strokeWidth="2" />
      <rect x="196" y="364" width="140" height="16" rx="6"
            fill="#e5e7eb" />
      {/* Trackpad */}
      <rect x="253" y="366" width="30" height="11" rx="4"
            fill="#9ca3af" />
      {/* Screen panel */}
      <rect x="208" y="310" width="118" height="82" rx="8"
            fill="#1e3a5f" stroke="#111827" strokeWidth="2" />
      {/* Screen face */}
      <rect x="212" y="314" width="110" height="72" rx="6"
            fill="#0f2744" />
      {/* Laptop screen mini-UI */}
      <rect x="212" y="314" width="110" height="12" rx="6"
            fill="#2563EB" opacity="0.9" />
      <rect x="216" y="332" width="40" height="4" rx="2"
            fill="white" opacity="0.25" />
      <rect x="216" y="340" width="30" height="4" rx="2"
            fill="white" opacity="0.18" />
      <rect x="216" y="348" width="50" height="4" rx="2"
            fill="white" opacity="0.18" />
      <rect x="216" y="356" width="36" height="4" rx="2"
            fill="white" opacity="0.15" />
      {/* Laptop hinge line */}
      <line x1="208" y1="390" x2="326" y2="390"
            stroke="#9ca3af" strokeWidth="1.5" />

      {/* ── Neck ── */}
      <rect x="257" y="286" width="18" height="20" rx="6"
            fill="#FDDCB5" stroke="#111827" strokeWidth="1.8" />

      {/* ── Head ── */}
      <circle cx="266" cy="272" r="30" fill="#FDDCB5" stroke="#111827" strokeWidth="2.5" />

      {/* ── Hair ── */}
      {/* Top/back mass */}
      <path
        d="M237 272 Q238 248 266 244 Q294 248 295 272
           Q290 258 266 258 Q242 258 237 272Z"
        fill="#111827"
      />
      {/* Ponytail */}
      <path
        d="M237 272 Q230 278 228 294 Q226 308 234 310
           Q240 312 240 302 Q238 288 244 280"
        fill="#111827"
      />

      {/* ── Face features ── */}
      {/* Eyes */}
      <ellipse cx="257" cy="274" rx="4" ry="4.5" fill="#111827" />
      <ellipse cx="275" cy="274" rx="4" ry="4.5" fill="#111827" />
      {/* Eye shine */}
      <circle cx="258.5" cy="272.5" r="1.5" fill="white" />
      <circle cx="276.5" cy="272.5" r="1.5" fill="white" />
      {/* Eyebrows */}
      <path d="M252 267 Q257 264 262 267"
            stroke="#111827" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M270 267 Q275 264 280 267"
            stroke="#111827" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      {/* Nose */}
      <path d="M265 278 Q263 283 266 284 Q269 283 267 278"
            stroke="#c4885a" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      {/* Smile */}
      <path d="M257 290 Q266 296 275 290"
            stroke="#c4885a" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* Ear */}
      <ellipse cx="236" cy="274" rx="5" ry="7"
               fill="#FDDCB5" stroke="#111827" strokeWidth="2" />

      {/* ════════════════════════════════════════
          GEAR COGS  (bottom-centre)
          ════════════════════════════════════════ */}
      {/* Helper: draw a gear at (cx,cy) with outer radius R, inner r, N teeth */}

      {/* Large gear — centre */}
      <GearShape cx={300} cy={434} R={36} r={26} teeth={10}
                 fill="#1D4ED8" stroke="#111827" strokeWidth="2" />

      {/* Medium gear — left, interlocking */}
      <GearShape cx={252} cy={446} R={26} r={19} teeth={8}
                 fill="#2563EB" stroke="#111827" strokeWidth="2"
                 rotOffset={18} />

      {/* Small gear — right */}
      <GearShape cx={342} cy={450} R={20} r={14} teeth={7}
                 fill="#3B82F6" stroke="#111827" strokeWidth="2"
                 rotOffset={25} />

      {/* Centre circles */}
      <circle cx={300} cy={434} r={10} fill="#EFF6FF" stroke="#111827" strokeWidth="2" />
      <circle cx={252} cy={446} r={7}  fill="#EFF6FF" stroke="#111827" strokeWidth="2" />
      <circle cx={342} cy={450} r={6}  fill="#EFF6FF" stroke="#111827" strokeWidth="2" />
    </svg>
  );
}

/* ─────────────────────────────────────────────────────────────────
   GearShape helper — draws a cog polygon inline
───────────────────────────────────────────────────────────────── */
function GearShape({ cx, cy, R, r, teeth, fill, stroke, strokeWidth, rotOffset = 0 }) {
  const pts = [];
  const step = (2 * Math.PI) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step + (rotOffset * Math.PI) / 180;
    const a1 = a0 + step * 0.35;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.85;
    // valley → tooth-rise → tooth-top → tooth-fall → valley
    pts.push(`${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)}`);
    pts.push(`${cx + R * Math.cos(a1)},${cy + R * Math.sin(a1)}`);
    pts.push(`${cx + R * Math.cos(a2)},${cy + R * Math.sin(a2)}`);
    pts.push(`${cx + r * Math.cos(a3)},${cy + r * Math.sin(a3)}`);
  }
  return (
    <polygon
      points={pts.join(' ')}
      fill={fill}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
  );
}
