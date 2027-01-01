"use client";
import { useEffect, useState } from "react";
const blk: React.CSSProperties = { position: "absolute", background: "linear-gradient(180deg,#fff,#F2F1EC 40%,#D9D4C7 80%,#B9B2A2)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.9), inset 0 -14px 22px rgba(0,0,0,.16), 0 24px 44px rgba(0,0,0,.55)", opacity: 0 };
export default function HalvorIntro() {
  const [gone, setGone] = useState(false);
  const [fade, setFade] = useState(false);
  useEffect(() => {
    if (sessionStorage.getItem("halvor-intro2")) { setGone(true); return; }
    sessionStorage.setItem("halvor-intro2", "1");
    const a = setTimeout(() => setFade(true), 3600);
    const b = setTimeout(() => setGone(true), 4400);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  if (gone) return null;
  const fall = (d: number): React.CSSProperties => ({ animation: `hvFall 1.7s cubic-bezier(.16,1,.3,1) ${d}s both` });
  return (
    <div aria-hidden onClick={() => setGone(true)} style={{ position: "fixed", inset: 0, zIndex: 9999, background: "radial-gradient(120% 90% at 50% 0%,#171713,#0B0B0A 55%,#060606)", display: "grid", placeItems: "center", opacity: fade ? 0 : 1, transition: "opacity .8s ease", cursor: "pointer", overflow: "hidden" }}>
      <style>{`@keyframes hvFall{0%{opacity:0;transform:translateY(-150px);filter:blur(12px)}52%{opacity:1;filter:blur(0)}76%{transform:translateY(5px)}88%{transform:translateY(-2px)}100%{opacity:1;transform:none;filter:blur(0)}}@keyframes hvGrow{0%{opacity:0;transform:scaleX(0);filter:blur(8px)}100%{opacity:1;transform:scaleX(1);filter:blur(0)}}@keyframes hvSweep{to{left:125%}}@keyframes hvGlow{0%,100%{opacity:.35}50%{opacity:1}}`}</style>
      <div style={{ position: "relative", width: 340, height: 340, maxWidth: "86vw", aspectRatio: "1" }}>
        <div style={{ position: "absolute", inset: "-38%", background: "radial-gradient(circle,rgba(201,168,106,.17),transparent 62%)", animation: "hvGlow 6s ease-in-out 1s infinite" }} />
        <div style={{ ...blk, ...fall(.10), left: 18, top: 16, width: 104, height: 22 }} />
        <div style={{ ...blk, ...fall(.30), left: 25, top: 44, width: 90, height: 5 }} />
        <div style={{ ...blk, ...fall(.50), left: 34, top: 56, width: 72, height: 188 }} />
        <div style={{ ...blk, ...fall(.82), left: 25, top: 252, width: 90, height: 5 }} />
        <div style={{ ...blk, ...fall(1.0), left: 18, top: 264, width: 104, height: 22 }} />
        <div style={{ ...blk, ...fall(.24), right: 18, top: 16, width: 104, height: 22 }} />
        <div style={{ ...blk, ...fall(.44), right: 25, top: 44, width: 90, height: 5 }} />
        <div style={{ ...blk, ...fall(.64), right: 34, top: 56, width: 72, height: 188 }} />
        <div style={{ ...blk, ...fall(.96), right: 25, top: 252, width: 90, height: 5 }} />
        <div style={{ ...blk, ...fall(1.14), right: 18, top: 264, width: 104, height: 22 }} />
        <div style={{ ...blk, left: 112, top: 132, width: 116, height: 38, transformOrigin: "left", animation: "hvGrow 1.25s cubic-bezier(.16,1,.3,1) 1.55s both" }} />
        <div style={{ position: "absolute", top: "-25%", bottom: "-25%", width: 84, background: "linear-gradient(90deg,transparent,rgba(255,242,208,.24),transparent)", transform: "skewX(-18deg)", left: "-35%", animation: "hvSweep 2.4s cubic-bezier(.22,1,.36,1) 2.4s both", pointerEvents: "none" }} />
      </div>
    </div>
  );
}
