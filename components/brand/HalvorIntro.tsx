"use client";
import { useEffect, useState } from "react";
export default function HalvorIntro() {
  const [gone, setGone] = useState(false);
  const [fade, setFade] = useState(false);
  useEffect(() => {
    if (sessionStorage.getItem("halvor-intro4")) { setGone(true); return; }
    sessionStorage.setItem("halvor-intro4", "1");
    const a = setTimeout(() => setFade(true), 5600);
    const b = setTimeout(() => setGone(true), 6500);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  if (gone) return null;
  return (
    <div aria-hidden onClick={() => setGone(true)} style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#000", display: "grid", placeItems: "center", opacity: fade ? 0 : 1, transition: "opacity .9s ease", cursor: "pointer" }}>
      <video src="/film/halvor-logo-animation.mp4" autoPlay muted playsInline style={{ width: "100%", height: "100%", objectFit: "contain" }} />
    </div>
  );
}
