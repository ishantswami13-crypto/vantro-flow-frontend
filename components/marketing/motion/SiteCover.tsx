import { WORDMARK_PATH, WORDMARK_VIEWBOX } from "@/components/brand/wordmark";

// The logo cover: the first page load of a visit opens on the site's own
// paper with the Fortheon wordmark, whose letters rise in one after another
// (30ms apart) before the cover slides up to reveal the page.
//
// Rendered on the server so it is there on first paint. A tiny inline script
// shows it only on the first load of the session, and never under reduced
// motion or when the homepage's own logo intro (Intro.tsx) is about to play.
// Client navigations never show it: the class it needs is never set again.
// It ignores the pointer, so nothing on the page is blocked while it plays.

const SEEN = "ft_cover_v1";
const INTRO_SEEN = "ft_intro_v1"; // Intro.tsx's key
// Also turns on the entrance reveals (PageTransitions.tsx) before first paint,
// so revealed elements never flash in and out; if the page's script never runs,
// they are shown again after 4 seconds.
const GATE = `try{var d=document.documentElement,s=sessionStorage;if(!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('ft-reveal');setTimeout(function(){if(!window.__ftReveal)d.classList.remove('ft-reveal')},4000)}if(!s.getItem('${SEEN}')){s.setItem('${SEEN}','1');if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!(location.pathname==='/'&&!s.getItem('${INTRO_SEEN}'))){d.classList.add('ft-cover-on');setTimeout(function(){d.classList.add('ft-cover-done')},matchMedia('(max-width: 640px)').matches?1600:2000)}}}catch(e){}`;

// The wordmark's outline holds 12 shapes; these are the 8 letters of
// "Fortheon" (F has 3 shapes, each o has 2). If the wordmark is ever redrawn
// with a different number of shapes, the cover shows it whole instead.
const LETTER_SHAPES = [3, 2, 1, 1, 1, 1, 2, 1];

function letters(): string[] {
  const shapes = WORDMARK_PATH.split(/(?=M)/);
  if (shapes.length !== LETTER_SHAPES.reduce((a, b) => a + b, 0)) return [WORDMARK_PATH];
  const out: string[] = [];
  let i = 0;
  for (const n of LETTER_SHAPES) { out.push(shapes.slice(i, i + n).join("")); i += n; }
  return out;
}

export function SiteCover({ bg, ink }: { bg: string; ink: string }) {
  const { width, height } = WORDMARK_VIEWBOX;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: GATE }} />
      <div className="ft-cover" aria-hidden="true" style={{ "--ft-cover-bg": bg, "--ft-cover-ink": ink } as React.CSSProperties}>
        <svg viewBox={`0 0 ${width} ${height}`}>
          {letters().map((d, i) => <path key={i} className="ft-cover-l" style={{ "--i": i } as React.CSSProperties} d={d} fill="currentColor" />)}
        </svg>
      </div>
    </>
  );
}
