import { FilmPlayer } from "./FilmPlayer";

// The Command Center film (38 seconds, a cut of the collage film in
// scripts/film/introducing.html) in the launch-video player.
// Sample data on a fictional multinational group.
export function CommandCenterVideo() {
  return (
    <FilmPlayer
      src="/film/command-center"
      duration={38}
      label="Halvor Command Center, a 38 second film with music, made as a moving paper collage: the Halvor home for a fourteen-entity group, the agent reading six ledgers and four bank feeds, the words ledgers, invoices and bank lines resolving into Evidence, what it found for Meridian GmbH, and the CFO approving one dunning letter that is sent once and recorded."
      caption="Sample data on a fictional business"
    />
  );
}

// The homepage film (47 seconds): model risk at an NBFC. The piano recordings
// are CC BY 3.0, so the credit in the caption has to stay.
export function ModelRiskFilm() {
  return (
    <FilmPlayer
      src="/film/model-risk"
      duration={47}
      label="Halvor, model risk for NBFCs, a 47 second film with music: one red domino, a model nobody listed, starts a line of stone dominoes falling. Scattered blocks stand up in rows as Halvor lists every model. A person changes a risk tier and says why, the RBI gaps are tracked by paragraph, and a report goes to the Board. A stone H stops the fall."
      caption="Launching soon. Sample data from an example lender. Piano: Salamander Grand Piano by Alexander Holm, CC BY 3.0"
    />
  );
}

// The earlier launch film (62 seconds, rendered from
// scripts/film/introducing.html), a moving paper collage: the home, the agents,
// giving an agent the close, its sources, what it found and produced, and the CFO approval.
export function IntroducingFilm() {
  return (
    <FilmPlayer
      src="/film/introducing"
      duration={62}
      label="Introducing Halvor Agents, a 62 second film with music, made as a moving paper collage: terms, ledgers and charcoal marks gather into the Halvor home for a fourteen-entity group, four agents appear around the Halvor mark, group finance asks for the October close across EMEA, the agent reads six ledgers and four bank feeds, the words ledgers, invoices and bank lines resolve into Evidence, the findings and the review, letters and CFO memo it produced appear, and the CFO approves one letter that is sent once and recorded."
    />
  );
}
