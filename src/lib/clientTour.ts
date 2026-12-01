/** Steps of the one-time client tour: one part at a time, each pointing at its menu item (target = menu url). */
export type TourArt = "approve" | "ask" | "send";
export type TourStep = { key: string; title: string; text: string; target?: string; art?: TourArt; locked?: boolean };

export const TOUR_LOCKED_NOTE = "Dit onderdeel is nog niet aan je account toegevoegd, omdat je niet het volledige pakket hebt.";

export function tourSteps(videoOnly: boolean): TourStep[] {
  // Video-only clients still get these explained, marked as not part of their package; their menu lists them last.
  const socials: TourStep[] = [
    { key: "planning", target: "/planning", title: "Planning", text: "Hier zie je in een kalender wat er wanneer online komt, per kanaal." },
    { key: "performance", target: "/performance", title: "Resultaten", text: "Hier volg je hoe je content presteert: volgers, weergaven en bereik per kanaal." },
    { key: "medals", target: "/medals", title: "Medailles", text: "Hier vier je de mijlpalen van je kanalen, zoals een nieuw aantal volgers of weergaven." },
  ].map((s) => ({ ...s, locked: videoOnly }));
  const own: TourStep[] = [
    { key: "moments", target: "/content-moments", title: "Contentmomenten", text: "Hier staan de geplande draaidagen, met datum, tijd en locatie." },
    { key: "scripts", target: "/scripts", title: "Scripts", text: "Hier lees je de scripts die HIBE met je deelt, zodat je weet wat er wordt opgenomen." },
    { key: "branding", target: "/branding", title: "Branding & Archief", text: "Hier vind je je logo's, huisstijl en de video's die al geplaatst zijn." },
  ];
  return [
    { key: "welcome", title: "Welkom in je HIBE-omgeving", text: "We lopen kort langs elk onderdeel van het menu, zodat je weet waar je wat doet." },
    { key: "home", target: "/", title: "Home", text: "Je startpagina. Hier zie je meteen wat er op je wacht." },
    { key: "videos", target: "/videos", title: "Video's", text: "Hier staan alle video's die HIBE voor je maakt. Het cijfer laat zien hoeveel er op je beoordeling wachten." },
    { key: "approve", target: "/videos", art: "approve", title: "Goedkeuren", text: "Open een video en bekijk hem. Is hij goed? Klik dan op Goedkeuren." },
    { key: "ask", target: "/videos", art: "ask", title: "Wijziging vragen", text: "Moet er iets anders? Klik op Wijziging vragen, typ wat je anders wilt en kies Opmerking plaatsen." },
    { key: "send", target: "/videos", art: "send", title: "Wijzigingen versturen", text: "Klaar met je opmerkingen? Klik op Verstuur wijzigingen. Pas dan gaat je feedback naar HIBE." },
    ...(videoOnly ? [...own, ...socials] : [...socials, ...own]),
    { key: "account", target: "/settings", title: "Mijn account", text: "Hier pas je je gegevens en profielfoto aan." },
    { key: "done", title: "Je bent er klaar voor", text: "Vragen? Je contactpersoon bij HIBE helpt je graag." },
  ];
}

/** The tour shows once: only for a client user whose settings were read and who has not seen it yet. */
export const shouldShowTour = (s: { loaded: boolean; isAdmin: boolean; seenAt: string | null | undefined }) => s.loaded && !s.isAdmin && !s.seenAt;
