# Deploying CS2Guessr

The game runs on the team server (`ssh 54uy`) at <https://cs2guessr.54uy.futbol>:

```
browser --https--> nginx on the host (certbot) --> 127.0.0.1:5090 --> app container --> db container (PostgreSQL 16)
                     |                                                  ^
                     |                                                  | /metrics, every 5 seconds
                     +-- /grafana/ --> 127.0.0.1:5091 --> grafana --> prometheus
```

- **app**: one image built by the [Dockerfile](../Dockerfile). The API serves the built frontend, the location images and the
  SignalR hub from one address, so the browser needs no CORS.
- **db**: the game's own PostgreSQL, separate from the team's development databases. Its data lives in the Docker volume
  `cs2guessr_postgres_data`.
- **prometheus** and **grafana**: the dashboard and alerts from `monitoring/`, see [Monitoring](#monitoring).
- Every start applies new migrations and adds what `seed.json` has that the database doesn't (new maps, new locations,
  changed coordinates). Players, accounts and matches are never touched.

Everything lives in `~/stacks/cs2guessr`, a clone of the repository. Steps marked **sudo** ask for your password.

## First time

1. **DNS**: an `A` record for `cs2guessr.54uy.futbol` pointing to the server's public address (the one `fin.54uy.futbol`
   has). Check it with `getent hosts cs2guessr.54uy.futbol` on the server.

2. **Get the code and the settings** (on the server):

   ```bash
   git clone https://github.com/ErikasAtko/CS2-GeoGuessr.git ~/stacks/cs2guessr
   cd ~/stacks/cs2guessr/deploy
   cp .env.example .env
   sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 24)/" .env
   sed -i "s/^GRAFANA_PASSWORD=.*/GRAFANA_PASSWORD=$(openssl rand -hex 24)/" .env
   chmod 600 .env
   ```

3. **Build and start**: `./deploy.sh`. The first build takes a few minutes. It ends with "The game is up". Check that the
   seed went in: `docker compose logs app | grep "Seed file applied"` shows 10 maps and 196 locations added.

   Two lines in that first log look worse than they are:
   - `fail: ... Failed executing DbCommand ... FROM "__EFMigrationsHistory"`: on an empty database EF looks for its
     migrations table before creating it. Only on the very first start.
   - `warn: ... DataProtection ... may not be persisted outside of the container`: nothing in the game encrypts data with
     those keys (sessions are random tokens stored in the database), so losing them changes nothing.

   Then check that the app sees each player's own address behind nginx. Eleven failed logins "from" one address should
   end with a 429, and another address should still get a 401:

   ```bash
   for i in $(seq 11); do curl -s -o /dev/null -w "%{http_code} " -X POST http://127.0.0.1:5090/api/accounts/login \
     -H "Content-Type: application/json" -H "X-Forwarded-For: 203.0.113.7" -d '{"email":"a@b.lt","password":"x"}'; done; echo
   curl -s -o /dev/null -w "%{http_code}\n" -X POST http://127.0.0.1:5090/api/accounts/login \
     -H "Content-Type: application/json" -H "X-Forwarded-For: 203.0.113.8" -d '{"email":"a@b.lt","password":"x"}'
   ```

   Expected: ten `401`, then `429`, then `401`. If the last one is `429` too, everyone shares one login limit: the
   subnet in `compose.yaml` (`TrustedProxy__Networks__0`) doesn't match where Docker connects from.

4. **nginx and the certificate** (**sudo**). The first config only answers Let's Encrypt's check; the second one is the
   real site:

   ```bash
   cd ~/stacks/cs2guessr/deploy
   sudo mkdir -p /var/lib/cs2guessr-acme
   sudo cp nginx/cs2guessr.54uy.futbol.http-only.conf /etc/nginx/sites-available/cs2guessr.54uy.futbol.conf
   sudo ln -s /etc/nginx/sites-available/cs2guessr.54uy.futbol.conf /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx

   sudo certbot certonly --webroot -w /var/lib/cs2guessr-acme -d cs2guessr.54uy.futbol --deploy-hook "systemctl reload nginx"

   sudo cp nginx/cs2guessr.54uy.futbol.conf /etc/nginx/sites-available/cs2guessr.54uy.futbol.conf
   sudo nginx -t && sudo systemctl reload nginx
   ```

   certbot's timer renews the certificate on its own, and the deploy hook makes nginx load the new one.

5. **Nightly backups**: `mkdir -p ~/backups/cs2guessr`, then `crontab -e` and add:

   ```
   30 4 * * * $HOME/stacks/cs2guessr/deploy/backup.sh >> $HOME/backups/cs2guessr/backup.log 2>&1
   ```

6. **Check it**: open <https://cs2guessr.54uy.futbol>, play a singleplayer game, and start a multiplayer match from two
   browsers (or one normal and one private window).

## Updating

After a pull request is merged into `main`:

```bash
~/stacks/cs2guessr/deploy/deploy.sh
```

It pulls `main`, rebuilds, restarts the app (players in a match see a short reconnect) and waits until it answers. The
database and its players stay. New maps and locations in `seed.json` are added on that start.

Not deployable as it is:

- **A change to `PUBLIC_URL`** is built into the frontend: run `deploy.sh` after changing it.
- **A migration that deletes data** (a dropped column or table) runs on start like any other: take a backup first
  (`./backup.sh`).

## Day to day

Run these from `~/stacks/cs2guessr/deploy`:

| What | Command |
|---|---|
| Is it running? | `docker compose ps` |
| The app's log | `docker compose logs -f app` |
| Restart | `docker compose restart app` |
| Stop (keeps the data) | `docker compose down` |
| A backup now | `./backup.sh` |
| A SQL prompt | `docker compose exec db psql -U cs2guessr` |

Never run `docker compose down -v`: `-v` deletes the database volume, and with it every player.

## Monitoring

The dashboard is on <https://cs2guessr.54uy.futbol/grafana/>. The user is `admin`; the password is in `.env`:

```bash
grep GRAFANA_PASSWORD ~/stacks/cs2guessr/deploy/.env
```

What the panels and alerts mean is in the [main README](../README.md#observability).

- Prometheus has no public address. To ask it directly which alerts are pending or firing, run
  `docker compose exec prometheus promtool query instant http://localhost:9090 ALERTS`.
- Alerts only show on the dashboard; nothing sends a message.
- Metrics are kept for 30 days or 1 GB, whichever comes first, in the volume `cs2guessr_prometheus_data`. They aren't
  in the backups.
- To change the password, edit `.env` and run `docker compose up -d grafana`.
- Changes made in Grafana are lost with its container: export the dashboard and replace the file in `monitoring/`.

## Restoring a backup

```bash
cd ~/stacks/cs2guessr/deploy
docker compose stop app
docker compose exec -T db pg_restore --clean --if-exists -U cs2guessr -d cs2guessr < ~/backups/cs2guessr/cs2guessr-<date>.dump
docker compose start app
```
