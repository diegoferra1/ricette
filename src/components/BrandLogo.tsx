interface BrandLogoProps {
  className?: string;
}

export default function BrandLogo({ className = 'h-9 w-9' }: BrandLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      role="img"
      aria-label="Ricette logo"
      className={className}
    >
      <rect width="512" height="512" rx="112" fill="#C25934" />
      <rect
        x="32"
        y="32"
        width="448"
        height="448"
        rx="88"
        stroke="#FAF7F2"
        strokeOpacity="0.22"
        strokeWidth="6"
      />
      <path
        d="M116 164C116 146.327 130.327 132 148 132H224C241.673 132 256 146.327 256 164V368C256 352.536 243.464 340 228 340H148C130.327 340 116 325.673 116 308V164Z"
        fill="#FAF7F2"
      />
      <path
        d="M396 164C396 146.327 381.673 132 364 132H288C270.327 132 256 146.327 256 164V368C256 352.536 268.536 340 284 340H364C381.673 340 396 325.673 396 308V164Z"
        fill="#F3ECE1"
      />
      <path
        d="M256 154V372"
        stroke="#C25934"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M312 132H346V214L329 199L312 214V132Z"
        fill="#4A6B4E"
      />
      <path
        d="M150 186H220"
        stroke="#C25934"
        strokeOpacity="0.7"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M150 222H212"
        stroke="#6B5D52"
        strokeOpacity="0.45"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M150 258H220"
        stroke="#6B5D52"
        strokeOpacity="0.45"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M150 294H196"
        stroke="#6B5D52"
        strokeOpacity="0.45"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M292 258H362"
        stroke="#6B5D52"
        strokeOpacity="0.45"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M292 294H344"
        stroke="#6B5D52"
        strokeOpacity="0.45"
        strokeWidth="10"
        strokeLinecap="round"
      />
    </svg>
  );
}
