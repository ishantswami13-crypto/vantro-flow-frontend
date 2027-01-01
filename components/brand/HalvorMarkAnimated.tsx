// Halvor court-pillars H with a quiet build-in animation: pillars rise,
// crossbar draws across, then a soft light passes. Respects reduced motion.
export default function HalvorMarkAnimated({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 1000 1000" aria-hidden="true" style={{ flexShrink: 0, overflow: "visible" }}>
      <style>{`
        .hv-pillar { transform-origin: 50% 100%; animation: hvRise 1.1s cubic-bezier(.22,1,.36,1) both; }
        .hv-pillar-r { animation-delay: .18s; }
        .hv-bar { transform-origin: 0% 50%; animation: hvBar .7s cubic-bezier(.22,1,.36,1) .75s both; }
        .hv-glow { animation: hvGlow 3.2s ease-in-out 1.6s infinite; }
        @keyframes hvRise { from { transform: scaleY(0); opacity: 0; } to { transform: scaleY(1); opacity: 1; } }
        @keyframes hvBar { from { transform: scaleX(0); opacity: 0; } to { transform: scaleX(1); opacity: 1; } }
        @keyframes hvGlow { 0%,100% { opacity: .55; } 50% { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { .hv-pillar,.hv-bar,.hv-glow { animation: none; } }
      `}</style>
      <g fill="currentColor" className="hv-glow">
        <path className="hv-pillar" d="M120 60 H380 V150 H350 V850 H380 V940 H120 V850 H150 V150 H120 Z" />
        <path className="hv-pillar hv-pillar-r" d="M620 60 H880 V150 H850 V850 H880 V940 H620 V850 H650 V150 H620 Z" />
        <path className="hv-bar" d="M350 455 H650 V545 H350 Z" />
      </g>
    </svg>
  );
}
