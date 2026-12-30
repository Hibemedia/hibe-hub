# Open werk

## Aanvragen van HIBE-site
- [x] Admin-only proxy uitgerold met HIBE_SPACE_KEY; 24 echte aanvragen opgehaald, anonieme toegang geweigerd.
- [x] Kaarten en mobiele weergave gecontroleerd; Meer laden met broncursor, overlap, verversen en ontbrekende samenvatting getest met nagebootste antwoorden; 11 tests geslaagd.

## Eerder open werk
- [ ] Uitnodigingslogo op hibespace.com beschikbaar maken: wacht op publiceren; echte mailontvangst nog niet getest.
- [ ] Automatische AI-check bij iedere upload: wacht op het oordeel van de gebruiker over de proef.

## Mobiele app (App Store en Android)
- [x] Project overgezet naar TanStack Start; 22 achtergronddiensten blijven op hun vaste adres.
- [x] Mobiele app aangemaakt in expo/ met HIBE-huisstijl, naam, pictogram en openingsscherm; koppelingspakketten geïnstalleerd.
- [x] Inloggen in de mobiele app met dezelfde accounts; welkomscherm toont naam, rol en klant via de gedeelde gegevensbron (getMe). Getest in het voorbeeld.
- [x] Mobiele app stap 1: klant ziet video's (te beoordelen, feedback wordt verwerkt, goedgekeurd), speelt af, keurt goed of vraagt wijzigingen per edit/ondertiteling. Echte lijst, detail en afspeellink getest; beoordelen zelf alleen met voorbeeldgegevens doorlopen.
- [x] Meldingen op iPhone voor klanten bij een video die klaarstaat: toestelregistratie, meldingsdienst via database-trigger en kaart in de app gebouwd; registratie en dienst getest, echte bezorging nog niet.
- [ ] Meldingen afmaken: Apple-sleutel is opgeslagen en door Apple geaccepteerd; wacht op publiceren en op een nieuwe iPhone-build om echte bezorging te testen; Android volgt met het Google Play-account.
- [x] Mobiele app: tabbladen Video's, Chat en Resultaten voor klanten. Resultaten met echte cijfers getest; slotje voor video-only klanten met voorbeeldgegevens.
- [x] Klantchat: één gesprek per klant met het HIBE-team; klant schrijft in de app, HIBE antwoordt op /hibe/klantchat (bel-melding bij klantbericht, pushmelding naar de klant bij antwoord). Antwoorden op de website echt getest; versturen vanuit de app alleen met voorbeeldgegevens.
- [ ] Klantchat nog niet in het klantportaal op de website (alleen in de app); wacht op wens van de gebruiker.
- [x] Mobiele app gelijk aan klantportaal: Home, Planning, Medailles, Wrapped, Contentmomenten (aanvragen, opmerkingen), Scripts, Branding & Archief en Mijn account; slotjes bij alleen-video's. Lege schermen echt nagelopen als Testklant HIBE; gevulde schermen en opslaan/versturen alleen met voorbeeldgegevens.
- [ ] Mobiele app, nog alleen op de site: bestanden downloaden, planning als pdf, Wrapped als beeld/video, medaille delen, profielfoto, tweestapsverificatie, rondleiding. Wacht op wens van de gebruiker.
- [ ] Gevulde app-schermen met echte klantgegevens nalopen: Testklant HIBE heeft geen video's, cijfers, momenten, scripts of bestanden; wacht op testgegevens of toestemming van de gebruiker.
- [x] App Store-voorbereiding: winkeltekst onder nl-NL plus Engelse versie onder en-US; conceptpagina /privacy; link naar privacybeleid in de app; controle op afkeurpunten gedaan.
- [ ] Privacybeleid afmaken: wacht op bedrijfsgegevens, contactadres, bewaartermijnen, opslaglocaties en datum van de gebruiker; daarna 'concept' en noindex weghalen en na publiceren privacyPolicyUrl in store.config.json zetten.
- [ ] Vóór indienen: demo-account met voorbeeldvideo's voor Apple (Testklant HIBE heeft nu geen video's), account verwijderen in de app, schermafbeeldingen, ondersteuningsadres; wacht op keuzes van de gebruiker.
- [ ] Indienen bij App Store (gebruiker heeft account) en Google Play (account nog niet bevestigd); eerst publiceren.
- [ ] Mobiele app: video opslaan in Foto's en samen goedkeuren nalopen op een echte iPhone en Android (vraagt een nieuwe opbouw van de app). Wacht op een toestel.

## Instellingen in de app
- [x] Meldingen per soort, thema, account verwijderen (aanvraag), hulp en contact (chat, mail, bellen), over de app, app-vergrendeling, alleen via wifi downloaden. Scherm nagelopen met voorbeeldgegevens; nieuwe meldingen (moment, post), vergrendeling en wifi-controle niet op een toestel getest.
- [ ] Verwijderaanvragen: HIBE krijgt een melding in het belletje en verwijdert het account met de hand bij Team; Google Play vraagt daarnaast een openbare webpagina voor verwijderen.
- [ ] Taal Nederlands/Engels met taalkeuze in Instellingen: gebruiker wil ook Engels; alle app-teksten en de teksten die de server aanlevert.
- [x] Maandelijkse samenvatting als melding: op de 1e van de maand om 08:00 UTC de resultaten van de vorige maand, met eigen schakelaar. Tekst en maandkeuze getest; echte verzending niet (er is nog geen iPhone geregistreerd).
- [x] App: klantlogo bovenin Home, kaart "Weergaven in <maand>" op Home (in plaats van een iPhone-widget, die Lovable nog niet ondersteunt), animatie en trilling bij goedkeuren. Trilling en logo met echte klantgegevens niet getest.
- [x] App: mijlpalen (melding + feestelijk scherm + kaart op Home) en deelbare kaart (mijlpaal en best bekeken video). Niet getest: een echte mijlpaal uit de sync, de melding zelf, het deelvenster op een echte telefoon. iOS-app moet opnieuw worden opgebouwd voor delen.

## HIBE-team in de app
- [x] Inloggen als HIBE met eigen tabbladen; Mijn dag met taken afvinken en toevoegen; Klantchat lezen en beantwoorden. Lezen met echte gegevens getest; afvinken en versturen alleen met voorbeeldgegevens.
- [x] Video's controleren in de app: per stap bekijken, interne opmerking plaatsen, goedkeuren naar de volgende stap. Lijst en detail echt gelezen; plaatsen en goedkeuren alleen met voorbeeldgegevens.
- [x] HIBE-agenda per week (alleen lezen) en teamchat (lezen en schrijven) in de app.
- [x] Foto maken, foto of bestand sturen in Klantchat en teamchat (app). Alleen met voorbeeldgegevens getest; geen echte upload gedaan.
- [ ] HIBE-app: meldingen op de telefoon voor het team (klantbericht, teamchat, taak), agenda bewerken, uploaden en inplannen; wacht op wens van de gebruiker.
- [ ] Overige HIBE-onderdelen van de website (klanten, edits, productieboard, socials, aanvragen, team): wacht op wens van de gebruiker.

## Teammeldingen in de app
- [x] Belletje met teller op Mijn dag (zelfde meldingen en gelezen-status als de website), meldingenscherm, instellingen per soort en stille uren. Nagelopen met voorbeeldgegevens in licht en donker.
- [x] Pushmeldingen voor het team via database-signalen en een uurlijkse controle (aanvragen, draaidagherinnering). Verzendroute doorlopen met bestaande gegevens tot aan "geen toestel"; echte bezorging niet getest.
- [ ] Teammeldingen echt laten aankomen: wacht op publiceren en een nieuwe iPhone-versie van de app.
- [ ] Push op Android: wacht op een Firebase-project van de gebruiker (koppeling Firebase Cloud Messaging) en het bestand google-services.json voor com.hibemedia.hibe.

## HIBE-kant van de app om in te werken
- [x] Mijn dag: tellers (Te beoordelen, Wacht op klant, Feedback te verwerken, Edits zonder editor) die de lijst openen, en "Vandaag nog te posten" uit de Socials-checklist. Echte cijfers gelezen; scherm nagelopen met voorbeeldgegevens.
- [x] Plusknop: video uploaden, nieuwe edit, taak, agenda-item, contentmoment. Formulieren nagelopen met voorbeeldgegevens; niets echt opgeslagen.
- [x] Edits met filters, editor toewijzen en status wijzigen; Video's opent de eerste stap met inhoud; Meer-menu met Klanten, Edits, Contentmomenten, Scripts, Aanvragen, Account en instellingen; zoeken op klanten en video's. Alle lijsten met echte gegevens gelezen.
- [ ] Video uploaden vanaf een echte telefoon testen (grote bestanden, verbinding weg): wacht op een toestel en publiceren.

## Invoerveld in de chats (app)
- [x] Eén gedeeld invoerveld voor Klantchat, teamchat en de chat aan de klantkant: balk van 48 px, plus en versturen in de balk, groeit tot 5 regels, meerdere foto's als voorbeeld in de balk. Nagelopen met voorbeeldgegevens in licht en donker.
- [ ] Invoerveld met het toetsenbord op een echte telefoon bekijken: wacht op een toestel en een nieuwe versie van de app.
- [x] Taak voor een collega vanuit de app verstuurt nu dezelfde mail als de website (uit de codecontrole). Niet met een echte taak getest.

## Home en Socials-checklist (HIBE-app)
- [x] Mijn dag is Home met Vandaag / Prestaties: tellers, Socials vandaag met weekvoortgang, mijn taken en edits, eerstvolgend contentmoment; lege blokken verborgen. Echte cijfers gelezen; scherm nagelopen met voorbeeldgegevens.
- [x] Prestaties: weergaven van alle klanten met verschil, best bekeken video's, stijgers en dalers (alleen beheerders, zoals op de website).
- [x] Socials-checklist in de app: weekstrook, per klant post en status, filter Alleen open, post wijzigen of video koppelen, kopje Afleveren; te openen vanaf Home en bovenaan Meer. Lezen met echte gegevens getest; wijzigen alleen met voorbeeldgegevens, niets in de echte checklist aangepast.
- Geschrapt door de gebruiker: melding om 10:00 op werkdagen.

## Account en instellingen (HIBE-kant van de app)
- [x] Profielregel bovenaan Meer (foto, naam, functie) en het scherm Account en instellingen: Profiel, Meldingen, Weergave, Beveiliging, Hulp, Uitloggen met bevestiging. Echte gegevens gelezen; scherm nagelopen met voorbeeldgegevens in licht en donker.
- [x] Profielfoto maken, kiezen of verwijderen met rond bijsnijden en verkleinen, ook voor klanten; alleen het eigen profiel is te wijzigen (database). Database-slot geprobeerd en teruggedraaid; uploaden alleen met voorbeeldgegevens.
- [x] Uit de codecontrole: video koppelen in de Socials-checklist weigert geen vrije video's meer buiten de eerste honderd; zoeken gaat nu ook via de server.
- [ ] Foto kiezen en bijsnijden op een echte telefoon bekijken: wacht op een nieuwe versie van de app (nieuw onderdeel voor bijsnijden).
- Tweestapsverificatie: bewust een link naar de website; de app vraagt bij het inloggen nog geen code.
- [x] Scherm Meldingen met belletje op Home voor HIBE en klanten: groepen, bundelen, snelle knoppen, filters, alles gelezen, lege staat. Nagelopen met voorbeeldgegevens in licht en donker; rechten van klanten in de database geprobeerd en teruggedraaid.
- [ ] Klantmeldingen op de website tonen: bestaat daar nog niet; wacht op een keuze van HIBE.
- [x] Cijfers van alle klanten aan de HIBE-kant: overzicht op Home > Prestaties, resultaten per klant met interne notitie, kaart delen of in de chat sturen. Nagelopen met voorbeeldgegevens; scheiding tussen klanten in de database getest met twee klantaccounts.
