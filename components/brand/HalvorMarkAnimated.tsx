// Halvor exact court-pillars H, animated build-in.
export default function HalvorMarkAnimated({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1000 1000" aria-hidden="true" style={{ flexShrink: 0, overflow: "visible" }}>
      <style>{`
        .hv-p { transform-origin: 50% 100%; animation: hvRise 1.1s cubic-bezier(.22,1,.36,1) both; }
        .hv-pr { animation-delay: .18s; }
        .hv-b { transform-origin: 0% 50%; animation: hvBar .7s cubic-bezier(.22,1,.36,1) .75s both; }
        @keyframes hvRise { from { transform: scaleY(0); opacity: 0; } to { transform: scaleY(1); opacity: 1; } }
        @keyframes hvBar { from { transform: scaleX(0); opacity: 0; } to { transform: scaleX(1); opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .hv-p,.hv-b { animation: none; } }
      `}</style>
      <g fill="currentColor">
        <g className="hv-p">
    <g>
      <path d="M125 55 H415 V105 H395 Q375 105 375 130 H165 Q165 105 145 105 H125 Z"/>
      <rect x="152" y="140" width="236" height="14"/>
      <rect x="160" y="162" width="220" height="10"/>
      <rect x="170" y="182" width="200" height="636"/>
      <rect x="160" y="828" width="220" height="10"/>
      <rect x="152" y="846" width="236" height="14"/>
      <path d="M165 870 Q165 895 145 895 H125 V945 H415 V895 H395 Q375 895 375 870 Z"/>
    </g></g>
        <g className="hv-p hv-pr">
    <g>
      <path d="M585 55 H875 V105 H855 Q835 105 835 130 H625 Q625 105 605 105 H585 Z"/>
      <rect x="612" y="140" width="236" height="14"/>
      <rect x="620" y="162" width="220" height="10"/>
      <rect x="630" y="182" width="200" height="636"/>
      <rect x="620" y="828" width="220" height="10"/>
      <rect x="612" y="846" width="236" height="14"/>
      <path d="M625 870 Q625 895 605 895 H585 V945 H875 V895 H855 Q835 895 835 870 Z"/>
    </g></g>
        <rect className="hv-b" x="370" y="455" width="260" height="90" />
      </g>
    </svg>
  );
}
