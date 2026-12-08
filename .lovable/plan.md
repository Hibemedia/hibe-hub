# Betere AI-suggesties bij video's en uploader wordt automatisch editor

## Wat ik heb gevonden

**AI-check (verbeterpunten bij een video)**
- De AI krijgt nu alleen de titel, de klantnaam en de CapCut-stijl mee. Hij weet niet welke datum het is, heeft geen script en weet niet wat jullie zelf belangrijk vinden.
- Daardoor ontstaan onzinpunten. Voorbeeld uit jullie eigen checks: "het screenshot toont een toekomstig jaartal, 2026".
- Hij geeft ook smaakpunten als fout: "zwakke opening", "er ontbreekt een naambalk", "shot is vrij donker".
- Twee checks op dezelfde video gaven verschillende punten. Er is geen tweede controle of een punt echt klopt.
- Grote video's worden eerst verkleind tot 854 pixels, soms met erg lage kwaliteit. Kleine ondertiteling is dan slecht leesbaar, wat leesfouten kan geven.
- Jullie eigen interne opmerkingen (43 stuks, zoals "1 = een", "uh moet hier weg", "muziek mag wat zachter") laten zien wat jullie wél nuttig vinden. De AI ziet die nu niet.

**Caption en hashtags**
- De AI die de caption schrijft ziet de video niet zelf, alleen een korte samenvatting van een ander model.
- Bij 7 van de 16 klanten is de klantinformatie leeg. De AI krijgt dan letterlijk de opdracht om zelf te raden wat het bedrijf doet.
- Hashtags staan onder "Nu populair" terwijl de toelichting zegt dat de trend niet bevestigd is.
- Er staan honderden eerdere posts met echte captions en cijfers per klant klaar (bijvoorbeeld VIP Fashion 539, Jebroer 503, De Hollandse Tulp 466, Eric Franzel 302). Die worden niet gebruikt.

**Editor bij uploads**
- Bij het uploaden van een edit wordt wel vastgelegd wie uploadde, maar die persoon wordt niet als editor ingevuld. 26 video's hebben daardoor een uploader maar geen editor.

## Wat ik ga doen

### 1. AI-check: minder onzin, meer bruikbare punten
- **Meer context meegeven:** de datum van vandaag, de klantinformatie, de CapCut-stijl en het script als de edit aan een script is gekoppeld. Namen en vaktermen uit het script gebruikt hij om ondertiteling te controleren.
- **Leren van jullie:** de AI krijgt de laatste interne opmerkingen van het team als voorbeeld van het soort punten dat telt.
- **Knop "Niet nuttig" per suggestie**, naast "Overnemen". Wat jullie afwijzen en overnemen wordt bewaard en bij volgende checks meegegeven als "dit wil het team niet" en "dit wil het team wel".
- **Fouten en tips splitsen:** elk punt is een *Fout* (aantoonbaar: spelfout, ondertiteling wijkt af van wat gezegd wordt, zwart beeld, geluid valt weg, abrupt einde) of een *Tip* (smaak). Fouten staan bovenaan, tips ingeklapt eronder.
- **Bewijs verplicht:** bij ondertiteling moet de AI letterlijk noemen wat er staat en wat er gezegd wordt. Zonder dat valt het punt af.
- **Tweede controle:** na de eerste ronde kijkt de AI elk punt nog een keer na op dat tijdstip en schrapt wat hij niet kan bevestigen.
- **Scherper beeld bij grote video's:** de verkleinde kopie wordt groter en scherper (lange zijde 1280 in plaats van 854, hogere kwaliteit), binnen de bestaande grens van 52 MB.
- **Model kiezen op resultaat:** ik draai de nieuwe check met het huidige en een zwaarder model op drie video's waar al een check van is, en houd het model dat de minste onzin geeft.

### 2. Caption: schrijven in de stijl van de klant
- **De AI die de video ziet schrijft de captions zelf**, in plaats van een collega-model op basis van een samenvatting.
- **Stijlvoorbeelden uit eigen posts:** de best bekeken eerdere captions van die klant gaan mee als voorbeeld voor toon, lengte, taal en emoji-gebruik.
- **Niet meer raden:** is de klantinformatie leeg en zijn er geen eerdere posts, dan staat er een melding "Vul eerst de klantinformatie in" met een link, in plaats van een verzonnen bedrijfsverhaal.
- **Opmerking onderaan** bevat alleen nog wat relevant is voor plaatsen, geen algemene adviezen.

### 3. Hashtags: eerlijk gelabeld en uit eigen cijfers
- Nieuwe groep **"Werkt bij deze klant"**: hashtags die de klant eerder gebruikte, met hoe vaak en het gemiddeld aantal weergaven. Dit komt uit jullie eigen cijfers, niet van internet.
- **"Nu populair"** verschijnt alleen als de zoekopdracht het echt bevestigt. Anders heet de groep **"Onderwerp"**.
- **"Branche"** en **"Merk en plaats"** blijven.

### 4. Uploader wordt automatisch editor
- Wie een edit uploadt, wordt automatisch de editor van die video, als er nog geen editor is ingevuld. Dat geldt voor losse uploads, bulkupload en afleveren vanaf de pagina Edits.
- Heeft de gekoppelde edit op de pagina Edits nog geen editor, dan wordt de uploader daar ook ingevuld.
- Een editor die al is gekozen blijft staan, ook als een collega het bestand uploadt.
- CapCut-uploads vallen hier buiten; daar blijft de CapCut-persoon apart.
- De 26 bestaande video's zonder editor krijgen de uploader van hun edit als editor.
- Er gaat geen mail uit: je wijst jezelf aan.

## Wat ik niet aanraak
- De ideeëngenerator bij Scripts, het verdelen van script-PDF's en Hibby. Die horen niet bij een video.
- De werkstroom, taken en mails rond feedback.

## Goed om te weten
- De tweede controle bij de AI-check kost ongeveer het dubbele aan AI-tegoed per check.
- Eerder gemaakte checks en captions blijven staan zoals ze zijn; de verbetering geldt voor nieuwe.

## Technische details
- `supabase/functions/video-ai-check`: context uitbreiden (datum, `clients.brief`, script via `edits.script_id → scripts.body`, laatste interne `video_comments`, afgewezen/overgenomen suggesties); schema krijgt `severity` (fout/tip) en `evidence`; tweede model-aanroep die de punten verifieert tegen dezelfde video. Oude rijen zonder `severity` tonen als voorheen.
- Nieuwe tabel `video_ai_suggestion_feedback` (review_id, item_id, client_id, category, text, verdict 'used'|'useless', user_id) met RLS alleen voor admins via `has_role`, plus GRANTs. `AiSuggestions.tsx` schrijft hierin bij Overnemen en Niet nuttig.
- `src/lib/lightVideo.ts`: `LONG_SIDE` 1280, `TARGET_BYTES` hoger, minimum-bitrate omhoog; bestaande test voor `lightPlan` bijwerken.
- `supabase/functions/video-caption`: videomodel schrijft captions met stijlvoorbeelden uit `videos` (title = caption, top op views, per klant ontdubbeld over netwerken); hashtags van de klant worden server-side uit `videos.title` geteld (pure helper met test); het zoekmodel levert alleen nog branche- en trendhashtags met een verplicht veld `confirmed`. `KINDS` wordt eigen/trend/onderwerp/niche/merk; `CaptionSuggestions.tsx` toont de nieuwe groepen en blijft oude rijen lezen.
- `supabase/functions/r2-video`: bij 'complete' van een niet-CapCut-versie `video_items.editor_id` vullen met `uploaded_by` als die leeg is, en `edits.editor_id` van de gekoppelde edit idem; regel als pure functie naast `target.ts` met test. Eenmalige backfill van `video_items.editor_id` uit de eerste niet-CapCut-versie.
- AGENTS.md-regels bijwerken voor video-ai-check, video-caption en de editor-regel.

## Controle
- Tests voor de editor-regel, de hashtag-telling en `lightPlan`.
- Nieuwe AI-check draaien op drie video's met een bestaande check en de uitkomsten naast elkaar leggen.
- Nieuwe caption draaien voor een klant met veel eerdere posts en een klant zonder klantinformatie.
- Een proefvideo uploaden bij Edits en nakijken dat de uploader als editor staat; daarna verwijderen.
