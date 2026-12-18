# Examenopdracht Front-end Web Development & Web Services

> Schrap hierboven eventueel wat niet past

- Student: Oguzcan Celikoz
- Studentennummer: 202301626
- E-mailadres: <Oguz.celikoz@student.hogent.be>

- Student: Said-Salih Gaytarov
- Studentennummer: 202408541
- E-mailadres: <saidsalih.Gaytarov@student.hogent.be>

## Vereisten

Voor de Docker-opstart heb je [Docker Desktop](https://www.docker.com/products/docker-desktop/) met Docker Compose nodig. Voor ontwikkeling buiten Docker heb je ook [Node.js](https://nodejs.org) en [pnpm](https://pnpm.io) nodig.

## Back-end lokaal ontwikkelen

Maak `webservices-budget/.env` aan op basis van `webservices-budget/.env.example`, vul de database- en Better Auth-waarden in en voer vanuit `webservices-budget` uit:

```powershell
pnpm install
pnpm run start:dev
```

Dit start MySQL in Docker, voert de migraties en seed uit en start de NestJS API lokaal.

## Testen

Voer vanuit `webservices-budget` uit:

```powershell
pnpm test
pnpm run test:e2e
```

## Docker

Maak `webservices-budget/.env` aan vanuit `.env.example`. Gebruik sterke, lokale waarden voor `BETTER_AUTH_SECRET` en `DB_ROOT_PASSWORD` en stel `DB_NAME`, `DB_USER` en `DB_PASSWORD` in. Start daarna vanuit de repository-root:

```powershell
docker compose --env-file webservices-budget/.env up --build -d
```

Compose start MySQL, wacht tot de database gezond is, voert de Drizzle-migraties uit en start daarna de API-container. `DB_HOST` wordt binnen Docker automatisch `db`; de waarde `localhost` uit `.env` blijft bruikbaar voor lokaal ontwikkelen.

De API is bereikbaar op `http://localhost:3000/api`; Swagger UI staat op `http://localhost:3000/api/docs`. Volg de logs met `docker compose logs -f api`. Stop de containers met `docker compose down`; dit behoudt de database in het Docker-volume. `docker compose down -v` verwijdert ook dat volume en alle databasegegevens.

De meegeleverde configuratie is bedoeld voor lokale ontwikkeling. Stel voor een echte productieomgeving onder meer `BETTER_AUTH_URL`, `BETTER_AUTH_TRUSTED_ORIGINS` en een echte e-mailprovider in.

## Deployen met de gepubliceerde Docker-image

Voor een remote host zonder repository is het zelfstandige pakket in `docker_image_files/` bedoeld. Kopieer die volledige map vanaf je lokale computer naar de home directory van de host, bijvoorbeeld vanuit PowerShell:

```powershell
scp -r .\docker_image_files gebruiker@server:~
```

Maak vervolgens op de remote host het env-bestand aan en vul de waarden in:

```bash
cd ~/docker_image_files
cp .env.example .env
nano .env
```

Gebruik een unieke `BETTER_AUTH_SECRET` van minstens 32 tekens, stel `BETTER_AUTH_URL` en `BETTER_AUTH_TRUSTED_ORIGINS` in op de echte adressen en vervang de databasevoorbeeldwaarden door sterke, eigen waarden. Houd `.env` privé en commit of deel het niet.

Haal de images op en start daarna de services:

```bash
sudo docker compose pull
sudo docker compose up -d
sudo docker compose logs -f api
```

Compose haalt `s4ye/pcbuilder-api:latest`, `s4ye/pcbuilder-migrate:latest` en `mysql:8.0` op. Het leest `.env` automatisch uit dezelfde map; de API en migratieservice krijgen de waarden via `env_file`. Binnen het Docker-netwerk wordt `DB_HOST` ingesteld op `db`. MySQL is niet rechtstreeks naar het publieke netwerk gepubliceerd. De databasegegevens blijven in een Docker-volume bewaard.

Na `docker compose pull` voert `docker compose up -d` de migratie-image uit nadat MySQL gezond is. De API start pas als de migratie succesvol is afgerond. De migratiecontainer stopt daarna; alleen de API en MySQL blijven draaien. `docker compose down -v` verwijdert het databasevolume en alle opgeslagen databasegegevens.