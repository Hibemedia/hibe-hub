# Roadmap

## Wachtwoordlink herstellen
- [x] E-maillink bevestigen vóór het wachtwoordformulier; herstel- en uitnodigingslinks op de juiste pagina openen en verlopen links duidelijk afhandelen. 6 tests en 8 browserproeven geslaagd (nagebootste Auth-antwoorden, inclusief opslaan en verversen); build OK. Login, Team-reset/uitnodiging, mailtemplates, auth-eventfallback, Instellingen en losse uitnodigingslink gelezen; geen klantwachtwoorden of verzonden mails gewijzigd. Echte ontvangst en het openen van de mail door de klant niet getest.

## Afleveringen vooruit verdelen
- [x] Extra afleveringen verdelen over volgende weken in week-, maand- en dashboardweergave; GLU 7/3 wordt 3/3, 3/3 en 1/3. 30 tests geslaagd, build OK; echte GLU-verdeling en weeklinks na verversen ingelogd gecontroleerd. Handmatige vooruit-aflevering wijzigen en herverdelen via gesimuleerde opslag getest, echte planning ongemoeid gelaten.

## Afleveren actueel houden
- [x] Verversing gedeeld met Media, Edits en alle Socials-weergaven; 24 tests slagen, build OK. Echte GLU-maandtelling ingelogd gecontroleerd; handmatige aflevering via gesimuleerde opslag getest in week/maand en na herladen, zonder echte planning te wijzigen.

## Sortering Ter controle bij klant
- [x] Nieuwste toevoeging aan deze stap bovenaan; 9 sorteertests geslaagd, vier echte video's ingelogd in juiste datumvolgorde gecontroleerd, build OK.

## Persoonlijke uitnodigingsmail
- [x] Logo, persoonlijke aanhef, klantnaam en korte uitleg toegevoegd; vier klant-/teamvarianten op computer en telefoon gecontroleerd, mailfuncties uitgerold, build OK.
- [ ] Logo beschikbaar maken op hibespace.com: wacht op opnieuw publiceren door gebruiker; echte uitnodiging en ontvangst nog niet getest.

## Socials-checklist: edits vooraf plannen
- [x] Nog niet ingeleverde edits kiezen per publicatiedag; na inlevering volgt dezelfde koppeling de video.
- [x] 17 tests slagen; ingelogd een echte open edit ingepland, na verversen teruggelezen en proefplanning verwijderd. Desktop en mobiel gecontroleerd; build OK. Automatische overdracht bij inleveren getest als statusregel, geen echte klantedit ingeleverd.

## Automatische SLA-koppeling
- [x] SLA blijft gekoppeld aan Media: Ingepland en het maanddoel bij Klanten; ververst elke minuut zolang het bord zichtbaar is en bij terugkeer naar het scherm, inclusief automatische maandwisseling.
- [x] 11 productieboard/SLA-tests slagen; ingelogd opgeslagen telling gecontroleerd en doelwijziging vanuit een tweede scherm automatisch ontvangen zonder herladen; oorspronkelijk doel hersteld.

## Platform opschonen en stroomlijnen
- [x] Prullenbak: zichtbare definitieve verwijdering, legen, resterende dagen; testdata/dubbelen blijven op verzoek staan tot de maandtermijn verstreken is.
- [x] Feer- en Jebroer-kanalen visueel groeperen zonder gegevens of toegangsrechten samen te voegen; tabtitel HIBE Hub.
- [x] Centrale fasebenamingen en kleurchips voor Media, productieboard en Socials-legenda.
- [x] Klantwachttijd met 3/5-daggrenzen, bulkherinnering en invulbare klant-SLA.
- [x] Contentmomenten als gefilterde Agenda; ontbrekende crew met Plan in; Bevestigd correct.
- [x] Klanten zoeken/sorteren/statusfilter/kanaal koppelen; Team Accountmanager en laatst actief.
- [x] Lege lijsten met actie, instellingen zonder dubbele acties, notificaties en 2FA.
- [x] Edits bulk toewijzen/deadlines en inklapbare klantgroepen.
- [x] Ingelogde controle, tests en wijzigingen opslaan; lokale Chrome Apple Events-instelling is buiten deze omgeving.

- 151 tests slagen; bulkdeadline, geen-editor bulktoewijzing, SLA 12 opslaan/teruglezen, tijdelijke video definitief verwijderen, prullenbak-legen annuleren, WhatsApp-bulkbericht en crew openen ingelogd gecontroleerd. Desktop/telefoon zonder pagina-overflow. 2FA-knop gecontroleerd; activeren met persoonlijke authenticator blijft aan de gebruiker. Accountmanager verandert geen rechten.
- Lokale Chrome Apple Events-instelling niet bereikbaar vanuit deze omgeving; gebruiker zet die zelf uit.

## Dashboard Vandaag en Prestaties
- [x] Vandaag-tab met begroeting, weerchip, vijf acties en één Mijn dag-lijst.
- [x] Contentmomenten rechts (één groot, maximaal drie compact) en alleen open checklistklanten.
- [x] Prestaties-tab met één periodefilter voor cijfers, grafiek, topvideo's en ranglijst; vandaag als onvolledige dag weggelaten. Andere overzichtspagina's behouden hun bestaande periodegedrag.
- [x] Ingelogd als Bram gecontroleerd: beoordeling en video openen, contentmomentdetails, geen-editorfilter, 7-dagenfilter voor cijfers/ranglijst/topvideo's, gepubliceerde post en klantprestaties openen. Desktop/mobiel zonder overflow of runtimefouten; 65 tests slagen, build OK. Bram heeft geen eigen open edits of feedback voor een live doorklik in die twee groepen.

## Media-overzicht
- [x] Titel Media, Overzicht/Board-tabs en duidelijke productieboardknop.
- [x] Zes brede fasekaarten, klikbare klantbadges en bestandslijst met zoek-, klant-, fase- en uploaderfilters.
- [x] Compacte acties, concrete wachttijden en klikbare activiteit zonder onderstreepte namen.
- [x] Ingelogd fase + uploader (8 video's van Bram), klantbadge, zoeken, bestand openen, lopend totaal (Nancy: 3 zonder ingepland), activiteit en tabs gecontroleerd. Mobiel zonder overflow; 45 tests slagen, build OK.

## CapCut-stijlen bij Branding & Archief
- [x] Bestaande klantstijl direct tonen en aanpassen bij Branding & Archief; bij Nancy Faas opgeslagen, na verversen teruggelezen en oorspronkelijke stijl hersteld. Desktop en mobiel gecontroleerd, geen horizontale overflow; build OK.

## Feedbackeditor
- [x] Bij feedback editor met foto tonen en kiezen; opslaan, teruglezen en verwijderen getest met echte video, oorspronkelijke keuze hersteld; desktop/mobiel zonder overflow, 27 bestaande tests slagen.
- [x] Editor met foto en wisselkiezer in elke staplijst en beoordelingsheader; terugstuuracties noemen de ontvanger en wachten op een opgeslagen editor. Ingelogd opgeslagen/teruggelezen en naar Feedback verwerken verplaatst met tijdelijke video (verwijderd); desktop/mobiel zonder overflow of runtimefouten, 26 videotests slagen en build OK.

## Ruimte rond pagina’s
- [x] Gelijke buitenruimte in HIBE- en klantomgeving zonder dubbele paginamarges; tien HIBE-pagina’s en Bekijk als klant gecontroleerd op desktop/mobiel, geen horizontale overflow en build OK.

## Taak doorgeven
- [x] Taakrechten hersteld; als Editor een taak van een andere maker doorgegeven en teruggelezen in de UI, oude toegewezene kan niet meer wijzigen; tijdelijke taak opgeruimd, regressietest en vier helpertests slagen.

## Centraal label- en filtersysteem
- [x] Gemelde parsefout in Socials-checklist en Agenda herstellen en preview opnieuw controleren.
- [x] Centrale lichte componenten en tokens toevoegen.
- [x] HIBE-pagina’s en klantpagina’s migreren zonder datawijzigingen.
- [x] Filters, labels en teamkeuze met bestaande data gecontroleerd op desktop/mobiel; 65 tests slagen. Klantpagina’s gecontroleerd via Bekijk als klant. Medaillekunst, kalender-vandaag en vertrouwde speler-/grafiekmarkeringen behouden hun ronde vorm.

## HIBE-contentmomenten
- [x] Titels voldoende ruimte gegeven; rijen/bovenbalk gecontroleerd op 360/390/815/1235/1600px; filters, details, zoeken en toevoegen werken, 17 tests en build OK.
- [x] Gepland als Bevestigd behandelen en In optie tonen; formulieren/filters getest, wijziging opgeslagen en teruggelezen/hersteld; 17 tests en build OK.
- [x] Maandlijst met klantlogo, optioneel referentiebeeld en maximaal drie crewavatars; huidige contentmomenten hebben geen opgeslagen referentiebeelden.
- [x] Wie/Klant/Status-filters toegevoegd en bestaande handelingen behouden.
- [x] Echte lijst, profielfoto’s, naamtooltip, filters en details gecontroleerd op desktop, tablet en mobiel; geen overflow, 21 tests geslaagd en build OK.

## HIBE-agenda
- [x] Lichte filters en gedempte typekleuren; maanditems met kleurstreep, twee titelregels en naamtooltip.
- [x] Lichtere Agenda met echte items, titeltooltip, filters en zijpaneel gecontroleerd op desktop, tablet en mobiel; 15 tests geslaagd, geen pagina-overflow en build OK.
- [x] Filters voor persoon, type en klant delen tussen maand, week en lijst; onthouden per gebruiker en in URL.
- [x] Dagpopover en zijpaneel met bestaande itemdetails toevoegen.
- [x] Filters en echte itemdetails getest op desktop, tablet en mobiel; 15 tests geslaagd, inclusief +2-meer-regel. De huidige maand bevat geen dag met drie items voor een live popovercontrole; klantmenu ongemoeid gelaten.

## Agenda syncen naar je telefoon
- [x] Eigen agenda-adres (.ics) per beheerder in de Agenda, met keuze "alleen van jou" of "het hele team", kopieerknop en iPhone-stappen; adres werkt alleen zolang die persoon beheerder is en een verkeerd adres wordt geweigerd; 12 calendaritesten en 131 projecttesten slagen, build OK, feed live opgehaald (11 eigen / 32 team items).

## E-mailmeldingen bij toewijzing
- [x] Feedback-editor, edit-editor en taakdoelgeefder lopen langs eigen functies die de persoon zelf een mail sturen; taak, edit en feedback echte toewijzing getest (opgeslagen, teruggelezen, hersteld), mail wacht op domeinverificatie.

## Socials-checklist: video kiezen
- [x] Videokeuze is een zijpaneel rechts dat bij een vakje opent: status, titel/link en de volledige videelijst met zoekvak en filter op eigen klant, altijd in beeld; koppelen, loskoppelen, status en titel gecontroleerd in de preview en weer hersteld, 123 tests slagen, build OK.
- [x] Lange klantnamen passen nu: naam mag over twee regels lopen, een toevoeging als "(niet inplannen)" staat klein en grijs, en de tabel loopt niet meer buiten beeld op een breed scherm (0px overflow, namen volledig leesbaar gecontroleerd op 1440/768/390px).

## Beoordelingscherm (video's)
- [x] Typvak voor opmerkingen staat direct onder de laatste feedback; de rest van de kolom blijft eronder leeg. De kolom is eigen hoog gemaakt zodat de pagina zelf niet meer scrollt en het typvak altijd in beeld blijft. Video zonder zwarte balken, lijst scrolt intern, typvak wijkt voor de zwevende Hibby-knop. Opmerking plaatsen getest (4 → 5, teruggelezen, testopmerking weer verwijderd), build OK.

## CapCut-stap
- [x] Klikken op een video in de CapCut-stap opent de video zelf (zoals in de andere stappen) in plaats van meteen te downloaden.
- [x] Downloaden kan alleen nog via de knop Download; die knop staat nu in elke stap en het ···-menu heeft geen Download meer. Rij-klik en ···-menu gecontroleerd in de preview (geen download, downloadknop start wél).
- [x] Een video uit de CapCut-stap opent zonder beoordelingsknoppen en zonder opmerkingenkolom (intern al goedgekeurd): alleen de speler, versie, Download, Nieuwe versie en de CapCut-stijl van de klant. Video in een andere stap toont die knoppen en kolom nog wél (gecontroleerd bij interne controle).
- [x] De CapCut-stijlkaart staat bij een video uit de CapCut-stap in de rechterkolom naast de video; in de andere stappen blijft de kaart onder de video (gecontroleerd: CapCut x=1070 rechts van de speler, interne controle onder de speler).
- [x] Het opmerkingen-balletje met aantal valt in de CapCut-stap weg uit de lijst (intern al goedgekeurd); in feedback-verwerken (4 balletjes bij 5 rijen) en interne controle (1 bij 2 rijen) blijft het staan.

## Klaar
- [x] Contentmomenten: een moment waarvan de datum voorbij is, leest als "Afgerond" in HIBE en bij de klant; opgeslagen status blijft onaangeroerd (6 tests geslaagd, build OK, HIBE- en klantpagina gecontroleerd).
- [x] Klantvideoarchief zichtbaar bij Video's en Branding & Archief, met zoeken en downloads van bestaande R2-video's.
- [x] HIBE-dashboard als 12-kolomsraster + statusfilter op /hibe/videos (build OK, screenshots 1440px/390px, teller-link getest)
- [x] Socials-checklist als weektabel (één tabel, "Deze week"-kolom, statuskleuren, 1-klik cyclus, rechtsklikmenu, weeknavigatie, filter, videokoppeling in eigen tabel); social_posts voor/na: 622/622

## Media herindelen (1 dec)
- [x] Media-menu in werkvolgorde: Overzicht, Productie & Edits (Edits / CapCut edits), Interne controle, Feedback verwerken (Edits / CapCut), Ter controle bij klant, Goedgekeurd / Ingepland, Archief, Prullenbak; tabbladen op de pagina's; label Edit / CapCut edit in Interne controle.
- [x] CapCut-versie gaat na uploaden eerst naar Interne controle (label CapCut edit); goedkeuren stuurt hem naar Ter controle bij klant, afkeuren naar Feedback: CapCut.

## AI-check (1 dec)
- [x] Proef: knop "AI-check starten" op het tabblad AI bij een video; suggesties staan los van interne en klantopmerkingen, alleen voor HIBE; getest op echte video's van 23, 42 en 51 MB.
- [ ] Video's boven 52 MB (ongeveer 7 van de 10 uploads): eerst automatisch een lichte kopie maken, zodat de AI die ook kan bekijken. Wacht op akkoord van de gebruiker.
- [ ] AI-check vanzelf bij elke upload. Wacht op het oordeel van de gebruiker over de proef.
- [x] Feedbackroute: opmerking in Interne controle zet video direct bij Feedback verwerken; verwerkte edit → CapCut → Interne controle (route getest met proefvideo, opmerking-stap niet aangeklikt om geen mail te sturen).

## Captionsuggestie bij Goedgekeurd
- [x] Tab Caption bij goedgekeurde/ingeplande video's: drie captions plus online opgezochte hashtags; ingelogd getest met een echte goedgekeurde video (starten, resultaat, kopiëren), build OK. Grote video (lichtere kopie) niet via dit tabblad getest.

## Betere AI-suggesties en uploader als editor (8 dec)
- [x] Uploader van een edit wordt automatisch editor (ook bij inleveren via Edits); bestaande video's zonder editor bijgewerkt.
- [x] AI-check: meer context, fout/tip, bewijs, tweede controle (eigen aanroep), knop Niet nuttig, scherpere kopie boven 32 MB; op echte video's vergeleken, huidig model gehouden. Niet getest: video boven 32 MB via de lichtere kopie.
- [x] Caption: stijl uit eerdere posts, eigen hashtags uit cijfers (videos.hashtags, gevuld door de sync), eerlijke trendlabels, melding bij ontbrekende klantinformatie; getest op echte video's.

## Wrapped downloaden (8 dec)
- [x] Downloadknop bij Wrapped: elke dia als afbeelding 1080x1920, los of als zip (getest met De Hollandse Tulp).

## Draaidagen bij Edits open houden
- [x] Edits toevoegen aan eerdere draaidagen (ook zonder agendamoment); ingelogd proefedit toegevoegd aan 3 nov van De Hollandse Tulp en weer verwijderd.
- [x] Knop Sluiten per draaidag, pas zichtbaar als alle edits zijn ingeleverd; sluiten en heropenen ingelogd getest bij VIP Fashion 2 dec (teruggezet). 12 tests slagen, build OK.

## Checklist instellen (9 dec)
- [x] Tandwieltje bij de Socials-checklist: klanten toevoegen, hernoemen, volgorde, inplannen/afleveren, weekdoel, verbergen, verwijderen (alleen zonder planning); ingelogd getest met een proefklant die weer is verwijderd.

## Account met tijdelijk wachtwoord (10 dec)
- [x] Bij Klanten → Uitnodigen een tabblad Account aanmaken: beheerder maakt zelf een klantaccount met tijdelijk wachtwoord om door te sturen; klant kiest bij eerste login een eigen wachtwoord. Ingelogd getest met proefaccounts bij Hibe Media (daarna verwijderd).
