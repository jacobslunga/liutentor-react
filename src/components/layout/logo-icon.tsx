import { useId } from "react";
import { cn } from "@/lib/utils";

interface LogoIconProps {
  className?: string;
  festive?: boolean;
  isBlackAndWhite?: boolean;
}

export function LogoIcon({
  className,
  festive = false,
  isBlackAndWhite = false,
}: LogoIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 846 846"
      role="img"
      aria-label="LiU Tentor"
      className={cn(
        "shrink-0",
        festive && "overflow-visible",
        isBlackAndWhite ? "text-foreground" : "text-brand",
        className,
      )}
    >
      {festive && <MirrorBall />}
      <g
        transform="translate(0.000000,846.000000) scale(0.100000,-0.100000)"
        fill="currentColor"
        stroke="none"
      >
        {!festive && (
          <path
            d="M4035 7720 c-1196 -66 -2260 -732 -2856 -1786 -406 -717 -541 -1584
-374 -2405 202 -993 825 -1843 1721 -2350 717 -406 1584 -541 2405 -374 993
202 1843 825 2350 1721 483 854 577 1900 255 2840 -340 993 -1125 1791 -2112
2149 -335 122 -646 185 -1011 205 -192 10 -185 10 -378 0z m605 -744 c601 -95
1118 -355 1541 -776 203 -202 324 -359 459 -595 163 -283 283 -630 336 -970
15 -96 19 -176 19 -400 0 -312 -11 -412 -71 -655 -96 -391 -252 -715 -503
-1045 -90 -119 -332 -364 -451 -459 -390 -308 -842 -506 -1335 -582 -172 -27
-628 -27 -800 0 -604 94 -1121 353 -1546 776 -203 202 -324 359 -459 595 -163
283 -283 630 -336 970 -27 172 -27 628 0 800 94 604 353 1121 776 1546 202
203 359 324 595 459 287 166 652 291 970 334 66 9 134 18 150 20 78 11 555 -3
655 -18z"
          />
        )}
        <g
          fill={festive ? "white" : "currentColor"}
          stroke={festive ? "#252443" : "none"}
          strokeWidth={festive ? 190 : 0}
          paintOrder="stroke"
        >
          <path
            d="M2837 5879 c-94 -23 -169 -88 -203 -175 -18 -47 -19 -100 -19 -1469
0 -1373 1 -1422 19 -1469 91 -237 431 -237 522 0 18 47 19 96 19 1469 0 1373
-1 1422 -19 1469 -48 125 -195 206 -319 175z"
          />
          <path
            d="M3987 5879 c-94 -23 -169 -88 -203 -175 -18 -47 -19 -100 -19 -1469
0 -1373 1 -1422 19 -1469 91 -237 431 -237 522 0 18 47 19 96 19 1469 0 1373
-1 1422 -19 1469 -48 125 -195 206 -319 175z"
          />
          <path
            d="M5171 5859 c-104 -30 -187 -132 -198 -243 -4 -43 46 -277 307 -1421
172 -753 320 -1386 330 -1405 25 -48 86 -105 140 -129 61 -28 159 -28 220 0
97 44 170 151 170 251 0 22 -140 656 -311 1407 -233 1023 -317 1376 -335 1408
-64 111 -201 167 -323 132z"
          />
        </g>
      </g>
      {festive && (
        <g fill="white">
          <Glint x={211} y={223} size={96} />
          <Glint x={646} y={555} size={76} />
          <Glint x={353} y={118} size={42} />
          <Glint x={174} y={511} size={34} />
        </g>
      )}
    </svg>
  );
}

function Glint({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 100})`}>
      <path d="M0 -120 Q5 -8 90 0 Q5 8 0 120 Q-5 8 -90 0 Q-5 -8 0 -120" />
      <path
        d="M-46 -46 L46 46 M46 -46 L-46 46"
        stroke="white"
        strokeWidth="4"
      />
    </g>
  );
}

// Narrow the rows toward the poles to keep the mirrors roughly square.
// Batch facets by shade so each logo needs only a handful of SVG paths.
const silver = [
  "#191931",
  "#393956",
  "#626583",
  "#878aa9",
  "#adb4ce",
  "#cdd4eb",
  "#e4e9fc",
  "#fff",
];
const facets = silver.map(() => "");
const rows = 20;
const step = Math.PI / rows;
function point(angle: number, latitude: number) {
  const x = Math.sin(angle) * Math.cos(latitude);
  const z = Math.cos(angle) * Math.cos(latitude);
  const y = Math.sin(latitude) * Math.cos(0.17) + z * Math.sin(0.17);
  return [Math.round(423 + 355 * x), Math.round(423 + 355 * y)].join(",");
}
for (let row = 0; row < rows; row++) {
  const lat = (row - rows / 2) * step;
  const count = Math.round(rows * Math.cos(lat + step / 2));
  for (let col = 0; col < count; col++) {
    const a = (col / count - 0.5) * Math.PI;
    const b = ((col + 1) / count - 0.5) * Math.PI;
    const noise = Math.sin(row * 71 + col * 137) * 43758.5453;
    const reflection = Math.cos(a * 4 + lat * 3) + Math.sin(lat * 8 - a * 2);
    const shade = Math.round(
      3.6 + reflection * 1.1 + (noise - Math.floor(noise) - 0.5) * 6,
    );
    const index = Math.max(0, Math.min(silver.length - 1, shade));
    facets[index] +=
      `M${point(a, lat)}L${point(b, lat)} ${point(b, lat + step)} ${point(a, lat + step)}Z`;
  }
}

function MirrorBall() {
  const id = useId();
  return (
    <>
      <defs>
        <radialGradient id={id} cx="35%" cy="28%" r="74%">
          <stop stopColor="white" stopOpacity=".84" />
          <stop offset=".29" stopColor="#bcdfff" stopOpacity=".18" />
          <stop offset=".56" stopColor="#6761bf" stopOpacity=".12" />
          <stop offset=".85" stopColor="#100e33" stopOpacity=".65" />
          <stop offset="1" stopColor="#d7ccff" stopOpacity=".45" />
        </radialGradient>
      </defs>
      <path d="M423 -12V41" stroke="#8b8ba4" strokeWidth="10" />
      <rect x="374" y="34" width="98" height="52" rx="14" fill="#696a80" />
      <path d="M388 44H458" stroke="#dadff3" strokeWidth="9" />
      <circle cx="423" cy="423" r="356" fill="#777892" />
      <g
        transform="rotate(-13 423 423)"
        stroke="#27283e"
        strokeWidth="3"
        strokeLinejoin="round"
      >
        {facets.map((d, i) => (
          <path key={silver[i]} d={d} fill={silver[i]} />
        ))}
      </g>
      <circle cx="423" cy="423" r="355" fill={`url(#${id})`} />
    </>
  );
}
