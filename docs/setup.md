# Setting it up

After changing anything here, run:

```bash
docker compose up -d --force-recreate builder home today
```

Your settings live in `.env`, `site/site.json` and `config/services.yaml`. Git ignores all three, so they won't be published by accident.

## Name and shortcuts

In `site/site.json`:

- `name` is the title at the top.
- `quick` is the row of big buttons: `["App name in services.yaml", "Plain name"]`.
- `features` switches pages on and off.
- `addresses` is optional. If your links use a VPN address (`away`), people at home get the `home` address instead.

## Calendars

1. Get the private iCal link for each calendar. Treat it like a password.
2. Put the links in `.env` as `CALENDAR_ICS_URLS`, separated by spaces.
3. Set `"calendar": true`.

`personCalendars` gives anyone whose calendar name starts with that word their own card. `hideEvents` keeps entries containing those words off the page. They are still in the data the page downloads, so don't rely on it for secrets.

## Films and TV

Fill in `PLEX_URL` and `PLEX_TOKEN`, and optionally `RADARR_KEY` and `SONARR_KEY`, then set `"media": true`. Radarr and Sonarr are expected on `SERVER_IP` at their usual ports, 7878 and 8989.

**Children** shows anything in a library whose name matches `kidsLibraries`, plus titles rated U or equivalent. **Family** adds PG. Titles without a rating are left out of both.

## Your NAS

Install [Netdata](https://www.netdata.cloud) on the NAS, then add this to `servers` in `site/site.json`:

```json
"nas": {
  "name": "NAS",
  "about": "Stores your films, photos and files",
  "host": "192.168.1.20",
  "netdata": "http://192.168.1.20:19999",
  "disks": { "Storage": "disk_space./srv/your-disk" },
  "temperature": "sensors.your_temperature_chart"
}
```

You can find the names for `disks` and `temperature` at `http://your-nas:19999/api/v1/charts`. Without Netdata, leave out the last three lines and you'll still see whether the NAS is reachable.

## Storage chart

Set `STORAGE_PATH` in `.env` to a folder or mounted NAS, and `storageCheck` to a folder that's always inside it. Then set `"storage": true`. It's measured once a day, read-only.

## Lights and energy

See [Home Assistant](home-assistant.md).
