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
      {festive ? (
        <SnowRing />
      ) : (
        <g
          transform="translate(0.000000,846.000000) scale(0.100000,-0.100000)"
          fill="currentColor"
          stroke="none"
        >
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
      )}
      {festive && (
        <g
          aria-hidden="true"
          transform="rotate(-24 423 423)"
          strokeLinejoin="round"
        >
          <path
            className="fill-red-600 dark:fill-red-500"
            d="M170 166C194 8 268 -152 443 -151Q588 -150 651 -31Q569 -74 515 -36Q621 18 673 166Z"
          />
          <path
            className="fill-red-800"
            d="M515 -36Q557 -75 651 -31Q563 -47 555 -10Z"
          />
          <path
            className="fill-red-400"
            d="M230 79Q266 -62 390 -107Q291 -43 275 67Z"
          />
          <g
            className="fill-white stroke-slate-300 dark:stroke-slate-100"
            strokeWidth="9"
          >
            <path d="M171 111Q423 22 675 111C748 135 719 229 652 207Q423 127 194 207C127 229 98 135 171 111Z" />
            <circle cx="654" cy="-23" r="63" />
          </g>
        </g>
      )}
    </svg>
  );
}

function SnowRing() {
  const turns = 14;
  return (
    <g aria-hidden="true">
      <circle
        cx="423"
        cy="423"
        r="313"
        fill="none"
        strokeWidth="78"
        className="stroke-red-600 dark:stroke-red-500"
      />
      {Array.from({ length: turns }, (_, i) => (
        <g key={i} transform={`rotate(${(i * 360) / turns} 423 423)`}>
          <path
            className="fill-red-800"
            d="M365 77Q440 72 484 155L454 151Q439 103 365 77Z"
          />
          <path
            className="fill-sky-200 stroke-sky-300"
            strokeWidth="4"
            d="M355 78Q379 55 416 68Q465 89 478 150Q457 168 420 150Q406 105 355 78Z"
          />
          <path
            className="fill-white"
            d="M355 78Q377 55 416 68Q458 85 470 136Q453 146 426 135Q406 97 355 78Z"
          />
        </g>
      ))}
      {[
        "translate(290 262)",
        "translate(403 262) scale(1 1.08)",
        "translate(521 266) rotate(-13)",
      ].map((transform) => (
        <g key={transform} transform={transform}>
          <path
            className="fill-sky-200 stroke-sky-400 dark:stroke-sky-200"
            strokeWidth="6"
            strokeLinejoin="round"
            d="M-33 20Q-29 -6 0 0Q35 -3 34 25L27 107L30 124L4 314Q0 326 -4 314L-25 164L-24 136Z"
          />
          <path
            className="fill-white"
            d="M-31 22Q-27 -5 0 0Q34 -2 32 25L9 49L-5 232Z"
          />
          <path
            className="fill-sky-400"
            d="M28 52L22 108L25 124L3 277L7 142Z"
          />
        </g>
      ))}
    </g>
  );
}
