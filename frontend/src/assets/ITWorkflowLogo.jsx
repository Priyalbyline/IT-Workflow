/**
 * IT Workflow — Master Logo
 *
 * Inline SVG, transparent background.
 * Works on light (#eef4fb) and white backgrounds.
 *
 * Props
 *   height     — rendered height px (width auto-scales). Default 44.
 *   monoWhite  — render everything white (for dark backgrounds). Default false.
 */
export default function ITWorkflowLogo({ height = 44, monoWhite = false }) {
  const teal  = monoWhite ? '#fff' : '#08718A';
  const navy  = monoWhite ? '#fff' : '#172B4D';
  const white = '#ffffff';

  /* viewBox: 200 wide × 44 tall */
  const vw = 200, vh = 44;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${vw} ${vh}`}
      height={height}
      width={Math.round((height / vh) * vw)}
      fill="none"
      aria-label="IT Workflow"
      role="img"
    >
      {/* ── Icon tile 44×44 ───────────────────────────────────── */}
      {/* Navy rounded-square background */}
      <rect x="0" y="0" width="44" height="44" rx="11" fill={navy} />

      {/* Workflow nodes — triangle arrangement */}
      {/* Node A — top-left */}
      <circle cx="13" cy="15" r="5"   fill={teal} />
      {/* Node B — top-right */}
      <circle cx="31" cy="15" r="4.5" fill={teal} opacity="0.75" />
      {/* Node C — bottom-centre hub */}
      <circle cx="22" cy="31" r="6"   fill={teal} />

      {/* Connectors */}
      <line x1="18" y1="15" x2="26" y2="15" stroke={teal} strokeWidth="2" strokeLinecap="round" />
      <line x1="15" y1="20" x2="19" y2="26" stroke={teal} strokeWidth="2" strokeLinecap="round" />
      <line x1="29" y1="20" x2="25" y2="26" stroke={teal} strokeWidth="2" strokeLinecap="round" />

      {/* Upward arrow — top-right corner of tile */}
      <line x1="34" y1="10" x2="34" y2="21"  stroke={white} strokeWidth="2.2" strokeLinecap="round" />
      <polyline points="30.5,14 34,9.5 37.5,14" stroke={white} strokeWidth="2.2"
                strokeLinecap="round" strokeLinejoin="round" fill="none" />

      {/* ── Wordmark right of icon ──────────────────────────── */}
      {/* "IT" large bold */}
      <text x="53" y="21"
            fontFamily="Inter,'Segoe UI',system-ui,sans-serif"
            fontWeight="800" fontSize="17"
            fill={monoWhite ? white : navy}
            letterSpacing="-0.5">IT</text>

      {/* "WORKFLOW" teal, wide tracking */}
      <text x="53" y="37"
            fontFamily="Inter,'Segoe UI',system-ui,sans-serif"
            fontWeight="700" fontSize="13"
            fill={teal}
            letterSpacing="2.2">WORKFLOW</text>
    </svg>
  );
}
