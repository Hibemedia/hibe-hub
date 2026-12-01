/** Steps of the one-time client tour; a video-only client gets the locked pages as one "more options" step. */
export type TourStep = { key: string; title: string; text: string; points?: string[] };

export function tourSteps(videoOnly: boolean): TourStep[] {
  const steps: TourStep[] = [
    { key: "welcome", title: "Welkom in je HIBE-omgeving", text: "Hier volg je alles wat HIBE voor je maakt. In een paar stappen laten we zien waar je wat vindt." },
    { key: "home", title: "Home", text: "Je startpagina. Hier zie je in één oogopslag wat er op je wacht.", points: ["Video's die klaarstaan om te beoordelen", "Je eerstvolgende contentmomenten"] },
    { key: "videos", title: "Video's", text: "Alle video's die HIBE voor je heeft klaargezet. Het cijfer in het menu laat zien hoeveel er nog op je beoordeling wachten.", points: ["Ter controle: wacht op jouw beoordeling", "Goedgekeurd: klaar om geplaatst te worden", "Je kunt elke video ook downloaden"] },
    { key: "review", title: "Een video beoordelen", text: "Open een video, bekijk hem en kies daarna één van de twee knoppen onder de video.", points: ["Goedkeuren: de video is goed en mag door", "Wijziging vragen: er moet nog iets anders"] },
    { key: "feedback", title: "Wijzigingen doorsturen", text: "Bij Wijziging vragen pauzeert de video op het moment waar je bent, zodat HIBE precies weet wat je bedoelt.", points: ["Typ wat er anders moet en kies Opmerking plaatsen", "Herhaal dit voor elk punt in de video", "Klik als laatste op Verstuur wijzigingen: pas dan gaat je feedback naar HIBE", "Staat de aangepaste versie klaar, dan zie je je eerdere feedback erbij terug"] },
    { key: "moments", title: "Contentmomenten", text: "De geplande draaidagen en andere contentmomenten, met datum, tijd en locatie." },
    { key: "scripts", title: "Scripts", text: "De scripts die HIBE met je deelt, zodat je vooraf weet wat er wordt opgenomen." },
    { key: "branding", title: "Branding & Archief", text: "Je logo's, huisstijl en andere bestanden op één plek, plus de video's die al geplaatst zijn." },
  ];
  steps.push(videoOnly
    ? { key: "more", title: "Meer mogelijkheden", text: "Planning, Resultaten en Medailles staan in het menu met een slotje. Die horen bij een uitgebreider pakket; klik erop om te zien wat ze bieden." }
    : { key: "socials", title: "Planning, Resultaten en Medailles", text: "Volg wat er online komt en hoe het presteert.", points: ["Planning: wat er wanneer geplaatst wordt", "Resultaten: volgers, weergaven en bereik per kanaal", "Medailles: de mijlpalen die je kanalen behalen"] });
  steps.push({ key: "done", title: "Je bent er klaar voor", text: "Onderaan het menu vind je Mijn account voor je gegevens en profielfoto. Vragen? Je contactpersoon bij HIBE helpt je graag." });
  return steps;
}

/** The tour shows once: only for a client user whose settings were read and who has not seen it yet. */
export const shouldShowTour = (s: { loaded: boolean; isAdmin: boolean; seenAt: string | null | undefined }) => s.loaded && !s.isAdmin && !s.seenAt;
