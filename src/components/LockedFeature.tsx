import { Lock, Check } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";

/** Pages a video-only client sees with a lock: what they would get in a larger package. */
export const LOCKED_FEATURES = {
  planning: { title: "Planning", intro: "Zie precies wat er wanneer online komt.", points: ["Alle ingeplande posts in één kalender", "Per kanaal: Instagram, TikTok, Facebook en YouTube", "Het overzicht downloaden als pdf"] },
  performance: { title: "Resultaten", intro: "Volg hoe je content presteert.", points: ["Volgers, weergaven en bereik per kanaal", "Grafieken per dag en per periode", "Welke video's het best scoren"] },
  medals: { title: "Medailles", intro: "Vier de mijlpalen van je kanalen.", points: ["Medailles voor volgers en weergaven", "Voortgang naar het volgende niveau", "Prestaties delen als afbeelding"] },
  wrapped: { title: "Wrapped", intro: "Elk jaar in december: jouw jaar in video.", points: ["Je meest bekeken, meest gelikete en meest gedeelde video", "Je sterkste kanaal en je beste maand", "Hoeveel volgers je er dit jaar bij kreeg"] },
} as const;
export type LockedKey = keyof typeof LOCKED_FEATURES;
export const LOCKED_URLS = ["/planning", "/performance", "/medals", "/wrapped"];

export function LockedFeature({ feature }: { feature: LockedKey }) {
  const f = LOCKED_FEATURES[feature];
  return (
    <>
      <PageHeader title={f.title} />
      <section className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-lg border border-border bg-card px-6 py-12 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-control bg-muted"><Lock className="h-6 w-6 text-muted-foreground" aria-hidden /></span>
        <div className="space-y-1">
          <h2 className="text-lg font-semibold">{f.title} zit niet in je pakket</h2>
          <p className="text-sm text-muted-foreground">{f.intro}</p>
        </div>
        <ul className="space-y-2 text-left text-sm">
          {f.points.map((p) => <li key={p} className="flex items-start gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-lime-strong" aria-hidden />{p}</li>)}
        </ul>
        <p className="max-w-sm text-sm text-muted-foreground">Dit hoort bij een uitgebreider pakket, waarbij HIBE ook je socials beheert. Interesse? Vraag je contactpersoon bij HIBE naar de mogelijkheden.</p>
      </section>
    </>
  );
}
