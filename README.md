# Family Docker Homepage

**A homepage for your Docker server that the rest of the house will want to use too.**

Most server dashboards open on processor graphs and container names. This one opens on the weather, the family calendar, the lights and tonight's films. The server details are all still there, on their own page.

It's a layer on top of the excellent [Homepage](https://gethomepage.dev). It reuses the Homepage image, so there's nothing extra to build and no database to look after.

![Overview page with weather, calendar, app shortcuts, lights and energy](docs/images/overview.png)

*Pictures use example names and figures, with calendar entries and posters blurred.*

## What you get

- **Overview**: weather, what's coming up, big app shortcuts with plain names, lights, energy and new films.
- **Family**: every calendar in one place, colour-coded, plus a card for each child.
- **Entertainment**: posters that open straight in Plex, with Family and Children filters based on real age ratings.
- **Smart home**: light switches by room, through Home Assistant.
- **Server**: your Docker server and NAS side by side, and an honest status on every app.
- **TV mode**: a big, dark screen for the living room that dims at night and shifts slightly to protect OLED TVs.

| Family | Entertainment |
|---|---|
| ![Family calendar](docs/images/family.png) | ![Film posters with filters](docs/images/entertainment.png) |
| **Server** | **TV mode** |
| ![Server and NAS cards](docs/images/server.png) | ![TV mode](docs/images/tv.png) |

<img src="docs/images/phone-overview.png" alt="The overview on a phone" width="260">

## Statuses you can trust

A green dot often only means "the container is switched on". Here, each word means something specific:

| Status | Meaning |
|---|---|
| **Healthy** | It answered, or passed its own health check |
| **Running** | It's switched on, but couldn't be checked any further |
| **Needs a look** | It's on but not answering, restarting, failing its health check, or low on space |
| **Offline** | It's stopped or can't be reached |
| **Unknown** | The check itself didn't work, so it doesn't guess |

## Try it

You need Docker with Compose 2.24 or newer.

```bash
git clone https://github.com/jonnyiwilson/family-docker-homepage.git
cd family-docker-homepage
./setup.sh
```

Then edit three files:

1. `.env`: your server's address, and your rough location for the weather.
2. `config/services.yaml`: your apps, in Homepage's normal format.
3. `site/site.json`: your home's name, shortcuts, and which pages to show.

```bash
docker compose up -d
```

Open `http://your-server/`. You'll start with weather, app shortcuts and server health. Switch the rest on when you're ready: see [Setting it up](docs/setup.md).

## What works with what

| Feature | Needs |
|---|---|
| Weather, app shortcuts, server health | Nothing extra |
| Calendars | Any private iCal link (iCloud, Google, Outlook) |
| Films and TV | Plex. Radarr and Sonarr add upcoming releases |
| Lights, Show on TV | Home Assistant |
| Energy costs | Home Assistant with the Octopus Energy integration (UK) |
| NAS figures | Netdata running on the NAS |
| Network page | BT Smart Hub (UK) |

The energy and network pages were built for one house's setup, so expect to adapt them for yours.

## Before you rely on it

- **There's no login.** Anyone who can open the page can see the calendar and use the lights. Keep it on your home network or a private VPN such as Tailscale, and never open it to the internet.
- The page can see which containers are running, but can't start, stop or change them.
- Your keys and calendar links stay on the server and aren't sent to the browser.
- The age filters help you choose. They aren't parental controls.
- It's a home project, tested on one setup. Bug reports are welcome.

## Licence

[MIT](LICENSE). Homepage is a separate project with its own licence. Not affiliated with Homepage, Plex or any other app named here.
