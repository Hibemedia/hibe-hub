# Persoonlijkere uitnodigingsmail

## Wat de klant straks ontvangt

Onderwerp: "Je bent uitgenodigd voor HIBE Hub"

```text
[HIBE-logo]

Welkom bij HIBE Hub, Jan

Je bent uitgenodigd voor de omgeving van <Klantnaam>.
Hier werk je samen met HIBE aan je content.

In HIBE Hub kun je:
  - Video's bekijken, goedkeuren of een wijziging vragen
  - Je contentmomenten en draaidagen zien
  - Scripts voor de volgende opnames lezen
  - Je branding en eerdere video's terugvinden

[ Account aanmaken ]

Met deze knop kies je je eigen wachtwoord. Daarna ben je direct ingelogd.

Verwachtte je deze uitnodiging niet? Dan kun je deze e-mail negeren.
```

- De aanhef gebruikt de voornaam uit het veld Naam in het uitnodigingsvenster. Is die leeg, dan staat er "Welkom bij HIBE Hub".
- De klantnaam is de klant die je in het uitnodigingsvenster kiest.
- De uitleg noemt alleen onderdelen die elke klant heeft, dus ook klanten met alleen video's. Planning, Resultaten en Medailles staan er niet in.
- Nodig je een HIBE-medewerker uit, dan krijgt die een korte variant zonder klantnaam en zonder klantuitleg: "Je bent toegevoegd aan het HIBE-team in HIBE Hub."
- Stijl gelijk aan de andere HIBE-mails: witte achtergrond, lichtgrijs kaartje, zwarte knop, limegroen accent.

## Stappen

1. Logo: het bestaande HIBE-logo als vast bestand op de site zetten, zodat mailprogramma's het kunnen laden. Controleren dat het goed leest op een lichte achtergrond; zo niet, de donkere variant gebruiken.
2. Uitnodigen: bij het versturen de naam van de gekozen klant en de rol meegeven met de uitnodiging.
3. Mail: de uitnodigingsmail herschrijven met logo, aanhef, klantnaam, uitleg en knop, met nette terugval als naam of klant ontbreekt.
4. Uitrollen en controleren: de voorbeeldweergave van de mail bekijken in beide varianten (klant en medewerker, met en zonder naam).

## Na goedkeuring nog nodig

- De site opnieuw publiceren, anders is het logo in de mail niet zichtbaar.
- Een echte uitnodiging versturen kan ik niet zelf; dat test jij met een nieuw e-mailadres via Team.

## Technische details

- `public/email/hibe-logo.png` (kopie van `src/assets/hibe-logo.png`), in de mail geladen vanaf `https://hibespace.com/email/hibe-logo.png` met vaste breedte en alt-tekst "HIBE".
- `supabase/functions/inviteUser/index.ts`: `clients`-query uitbreiden met `name`; `inviteUserByEmail` krijgt `data: { full_name, client_name, invite_role }`. Deze waarden dienen alleen voor de mailtekst, nooit voor rechten (rollen blijven in `user_roles`).
- `supabase/functions/auth-email-hook/index.ts`: de `invite`-entry geeft `firstName`, `clientName` en `isTeam` door aan `InviteEmail`, onderwerp aangepast. Eerste stap bij het bouwen: nagaan of de handler de gebruikersgegevens van de uitnodiging aanlevert; zo niet, dan zoekt `render` (async) ze op via het e-mailadres. Altijd `?? fallback`, nooit een fout gooien. `SAMPLE_DATA.invite` krijgt voorbeeldnaam en -klant. `apiKey`, `senderDomain`, `sendUrl` en de andere vijf mailtypes blijven ongewijzigd.
- `supabase/functions/_shared/email-templates/invite.tsx`: nieuwe opmaak met `Img`, inline styles, `Body` wit, geen externe CSS.
- Deploy: `auth-email-hook` en `inviteUser`.
