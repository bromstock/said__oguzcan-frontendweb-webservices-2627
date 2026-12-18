# Better Auth in de NestJS-API

Better Auth is rechtstreeks in de NestJS-API geïntegreerd als
authenticatiesysteem. De API-integratie gebruikt de Node-handler van Better
Auth in plaats van een community-wrapper voor NestJS.

## Wat is geïmplementeerd

- De Better Auth-handler is gekoppeld aan `/api/auth/*`; de routes omvatten
  registratie en aanmelden met e-mailadres en wachtwoord.
- Registratie met e-mailadres en wachtwoord vereist e-mailverificatie. Links
  voor wachtwoordherstel en verificatie worden momenteel voor ontwikkeling in
  de serverconsole getoond.
- Aanmelden via Google, Apple en Microsoft wordt per provider ingeschakeld
  zodra beide vereiste inloggegevens zijn ingesteld.
- De plugins voor tweestapsverificatie, passkeys en API-sleutels zijn
  geconfigureerd. API-sleutels kunnen worden meegestuurd als
  `Authorization: Bearer <key>` of `X-API-Key`. Standaard verlopen sleutels na
  90 dagen en geldt er een ingestelde snelheidslimiet.
- Better Auth gebruikt de MySQL-database via de Drizzle-adapter. De tabellen
  staan in `src/drizzle/auth-schema.ts` en zijn opgenomen in
  `src/drizzle/schema.ts`.
- Gebruikers-ID's zijn strings. Builds verwijzen voor eigenaarschap nu naar
  het Better Auth-gebruikers-ID. Het oude endpoint `POST /api/users`, dat een
  wachtwoordhash accepteerde, is verwijderd.
- CORS staat de ingestelde vertrouwde origins en cookies met credentials toe.

## Configuratie

Stel de variabelen uit `.env.example` in het `.env`-bestand van de API in:

- `BETTER_AUTH_SECRET`: een geheime, willekeurige waarde van minstens 32
  tekens.
- `BETTER_AUTH_URL`: de publieke basis-URL van de API.
- `BETTER_AUTH_TRUSTED_ORIGINS`: de origins van de frontend, gescheiden door
  komma's en zonder paden.
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`,
  `APPLE_CLIENT_ID` / `APPLE_CLIENT_SECRET` en
  `MICROSOFT_CLIENT_ID` / `MICROSOFT_CLIENT_SECRET`: optionele OAuth-inloggegevens.
  Stel beide waarden in voor elke provider die je wilt inschakelen.

De huidige e-mailcallbacks zijn alleen bedoeld voor ontwikkeling. De API
start bewust niet met `NODE_ENV=production` zolang er geen echte e-mailprovider
is ingesteld. Vervang de consolecallbacks voordat je de API naar productie
brengt.

## Databasemigratie en reikwijdte van autorisatie

De Better Auth-migratie staat in
`migrations/20261218041327_better-auth/migration.sql`. Ze voegt de auth-tabellen
toe en past bestaande kolommen voor gebruikers en build-eigenaarschap aan. De
migratie `migrations/20261218044634_lively_venus/migration.sql` voegt de
optionele kolom `components.created_by` toe; bestaande componenten krijgen
geen eigenaar. De migratie `migrations/20261218045746_supreme_doorman/migration.sql`
voegt de rolkolom voor admins toe. Geen van deze migraties is toegepast op de
geconfigureerde database.
Controleer en maak een back-up van de doeldatabase voordat je
`pnpm run db:migrate` uitvoert: de Better Auth-migratie wijzigt bestaande
kolommen en verwijdert de oude kolom `password_hash`.

Het inschakelen van de API-sleutelplugin beveiligt de bestaande routes voor
componenten en categorieën niet automatisch. Componenten en categorieën blijven openbaar opvraagbaar, maar aanmaken
vereist nu een adminrol in de Better Auth-sessie. Componenten bewaren de
aanmakende admin in `created_by`; bestaande componenten hebben geen eigenaar
(`created_by` blijft `NULL`). Er zijn momenteel geen update- of verwijderroutes
voor componenten of categorieën.
Alle build-routes vereisen nu een geldige Better Auth-sessie. Gebruikers kunnen
alleen hun eigen builds opvragen of wijzigen; admins kunnen alle builds
beheren. Bij het aanmaken wordt de eigenaar uit de sessie gehaald, niet uit de
request-body. Verwante builds van andere gebruikers worden niet getoond aan
gewone gebruikers. API-sleutels beveiligen deze routes niet; ze gebruiken
sessiecookies.

Nieuwe accounts krijgen standaard de rol `user`, die niet door de gebruiker
zelf kan worden ingesteld. Om een admin aan te wijzen, maak je eerst diens
account aan en verifieer je het e-mailadres. Een vertrouwde databasebeheerder
kan daarna de rol rechtstreeks wijzigen, bijvoorbeeld met
`UPDATE users SET role = 'admin' WHERE email = 'admin@example.com';`.

## Validatie

De projectbuild en lintcontroles zijn geslaagd. Ook is de e2e-testsuite
geslaagd met de migraties toegepast op een tijdelijke MySQL-database. De
geconfigureerde database is ongemoeid gelaten.

## Waarom programmeurs nog steeds nodig zijn

Het kan voelen alsof AI programmeurs overbodig maakt, maar AI automatiseert
vooral bepaalde taken. Mensen blijven nodig om problemen goed te begrijpen,
keuzes te maken over veiligheid en ontwerp, resultaten te controleren en
software onderhoudbaar te houden. Het werk verandert; de menselijke kennis en
verantwoordelijkheid verdwijnen niet.

Ik voel mij zo een beetje als linus.
Nee, linus torvalds.