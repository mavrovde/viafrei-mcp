<div align="center">

# ViaFrei

[![Smithery](https://img.shields.io/badge/Smithery-viafrei-ff5a1f)](https://smithery.ai/servers/viafrei/viafrei)
[![npm](https://img.shields.io/npm/v/viafrei)](https://www.npmjs.com/package/viafrei)
[![Glama](https://glama.ai/mcp/servers/mavrovde/viafrei-mcp/badges/score.svg)](https://glama.ai/mcp/servers/mavrovde/viafrei-mcp)
[![ViaFrei MCP connector](https://glama.ai/mcp/connectors/de.viafrei.mcp/via-frei/badges/score.svg)](https://glama.ai/mcp/connectors/de.viafrei.mcp/via-frei)
[![Listed on mcpservers.org](https://mcpservers.org/badge.svg)](https://mcpservers.org/servers/mavrovde/viafrei-mcp)

### The German Real-Time Mobility Context Platform for AI

**ViaFrei gives AI assistants real-time awareness of Germany.** Trains and buses,
traffic and roadworks, fuel, charging, parking and weather. One MCP. No API key. No sign-up.

**Ask in plain words. Get the live answer, with its source.**

[![website](https://img.shields.io/badge/viafrei.de-live-0b5fff?logo=googlechrome&logoColor=white)](https://viafrei.de/en)
[![node](https://img.shields.io/node/v/viafrei?logo=node.js&logoColor=white)](https://nodejs.org)
[![licence](https://img.shields.io/npm/l/viafrei?color=blue)](LICENSE)
[![no API key](https://img.shields.io/badge/API%20key-none-brightgreen)](#-connect-in-one-minute)
[![MCP](https://img.shields.io/badge/MCP-Streamable%20HTTP-6f42c1)](https://modelcontextprotocol.io)

**[viafrei.de](https://viafrei.de/en)** · [Connect your assistant](https://viafrei.de/en/connect) · [For developers](https://viafrei.de/en/developers) · [For businesses](https://viafrei.de/en/business) · [All tools](#-everything-it-can-do) · [API reference](API.md) · [REST API](https://github.com/mavrovde/viafrei-api)

</div>

---

```
claude mcp add --transport http viafrei https://mcp.viafrei.de/mcp
```

**Free. No account, no API key, no sign-up.** With this one line your assistant can say
whether the A8 is jammed, whether your train, bus or tram is late, where the nearest fast
charger is (and whether it is free, where the operator publishes that), whether the lift at
your station works and whether the road ahead is forecast to freeze: from German open data,
with the source named in every answer.

> **Beta.** ViaFrei is being stabilised: sources are still being added, and
> answers and coverage can change. The answers are written by an AI assistant
> from our data, and AI can make mistakes, so check anything important (a
> closure, a departure, a price) against the source each answer names.

What changed in each release is in the [CHANGELOG](CHANGELOG.md) and on the
[releases page](https://github.com/mavrovde/viafrei-mcp/releases).

## The ViaFrei projects

| project | what it does |
|---|---|
| **viafrei-mcp** (this one) | the MCP server for AI assistants, and the stdio bridge to it (npm `viafrei`) |
| [viafrei-api](https://github.com/mavrovde/viafrei-api) | the REST API every answer is read from |
| [viafrei-web](https://github.com/mavrovde/viafrei-web) | the website [viafrei.de](https://viafrei.de/en), which reads the same API |
| [viafrei-database](https://github.com/mavrovde/viafrei-database) | the database schema and its migrator |
| [viafrei-translator](https://github.com/mavrovde/viafrei-translator) | the translation of German messages, asked by the API |
| [viafrei-status](https://github.com/mavrovde/viafrei-status) | the page of status.viafrei.de |

## 🧳 What you can ask

You don't need to know any tool names. Ask the way you'd ask a friend who
happens to have every German traffic feed open. German, English, Russian,
Bulgarian, Ukrainian, Romanian or Turkish (`language`: `de`, `en`, `ru`, `bg`,
`uk`, `ro`, `tr`); the answer comes back in the language you asked in. Place,
station and road names stay as they are signed, and the legal texts (the
attribution line, purpose and condition notes, a provider's own words) stay in
the provider's German or English.

| when you're… | ask |
|---|---|
| 🌅 **about to commute** | *Wann fährt die nächste Bahn ab Köln Neumarkt?* · *What leaves from the stops near Köln-Ehrenfeld?* · *Does an ICE leave Tübingen Hbf in the next hour?* · *Fahren Busse und Bahnen in Bayern gerade pünktlich?* · *Is the RB33 around Duisburg on time?* · *When does the next train leave Hamburg Hbf?* · *Which U-Bahn and trams leave Berlin Alexanderplatz in the next minutes?* · *Wann fährt die nächste Stadtbahn ab Hannover Kröpcke?* · *Tell me about Leipzig Hbf* |
| 🚗 **about to drive** | *Is the A7 clear right now?* · *Stau in Bayern?* · *How are the motorways in Hessen right now?* · *Gibt es Stau auf der A8?* · *Are there roadworks on the A7 next week?* · *Is the A1 closed anywhere?* · *Welche Vollsperrungen sind auf der A7 in den nächsten sieben Tagen geplant?* · *Welche Baustellen gibt es in München?* · *How is the traffic on the A3 around Köln?* · *Ist die Fehmarnsundbrücke wegen Wind gesperrt?* · *Which detours are signed near Hamburg Hbf?* |
| 🗺️ **planning a trip** | *Ich plane eine Fahrt nach Düsseldorf: Wo stehen dort feste Blitzer?* · *Which speed-camera locations does Karlsruhe publish?* · *Welche Blitzer plant Essen diese Woche?* — for planning only: the answer opens with the § 23 Abs. 1c StVO notice, and a driver may not use it while driving |
| 🚚 **driving a lorry** | *Darf der Lang-Lkw auf die A7?* · *Which height limits are there for lorries in Bremen?* · *Gibt es Lkw-Durchfahrtsverbote bei Bielefeld?* · *Wann ist der nächste Lkw-Fahrverbotstag?* · *Gilt am 31. Oktober in Niedersachsen Lkw-Fahrverbot?* · *Welche Durchfahrtshöhen gibt es am Kölner Dom?* · *Where are the lorry bans in Dresden?* |
| 🚧 **stuck in traffic** | *How much time is the jam on the A3 between Frankfurt and Würzburg costing right now?* · *Is traffic backed up on the Cologne motorway ring — A1, A3 or A4?* · *Ist der Elbtunnel auf der A7 heute Nacht gesperrt?* |
| ⚡ **driving electric or on hydrogen** | *Where can I charge with Type 2 near Leipzig?* · *Which fast chargers near Leipzig are open around the clock and take a card?* · *Wo gibt es einen Schnelllader mit 150 kW bei Nürnberg?* · *Is there an EnBW charger with 150 kW or more in Stuttgart?* · *Where can I fill up a hydrogen lorry near Hamburg?* · *Where can my electric lorry charge near Munich?* · *Gibt es in Stuttgart kostenlose Ladesäulen?* |
| 🅿️ **parking** | *Is the P+R at Fröttmaning usually full in the morning?* · *Wie viele Plätze sind in den Kasseler Parkhäusern frei?* · *Which car parks in Trier have spaces?* · *Which car parks in Konstanz still have spaces?* · *How full are the lorry parks along the A9?* · *Is there a free disabled parking bay near Dortmund's Hansastraße?* · *Find a rest area with lorry parking on the A9* · *Rastplatz mit Dusche an der A7?* · *Where can I park on the street near Hamburg Rathaus?* |
| ⛽ **filling up** | *Where is diesel cheapest near Kassel?* · *Welche Tankstellen gibt es in Weimar?* |
| ♿ **travelling step-free** | *Funktioniert der Aufzug am Bahnhof Köln Messe/Deutz?* · *Is Tübingen Hbf step-free?* · *Ist die Bushaltestelle Ludgeriplatz in Münster barrierefrei?* · *Which platforms at Leipzig Hbf are step-free?* |
| 🌦️ **watching the weather** | *Gibt es eine Unwetterwarnung für Freiburg?* · *Is the road near Garmisch going to be icy this morning?* |
| 📍 **looking for a place** | *What is the address of the Elbphilharmonie in Hamburg?* · *Welche Apotheken gibt es in Fulda?* · *Where is the nearest police station and public toilet in Fulda?* · *My satnav shows 50.1109, 8.6821 — what address is that?* |
| 🇩🇪 **new to German roads** | *Do I need an emission sticker for Stuttgart?* · *Is Marienplatz in Munich inside the low-emission zone?* · *Liegt Essen Hbf in der Umweltzone?* · *Is there a speed limit on the Autobahn?* |
| ⏳ **waiting for news** | *Tell me as soon as the closure on the A7 is lifted.* · *Tell me when a jam builds up on the A7.* · *Sag mir Bescheid, wenn in Köln ein Viertel oder mehr der Bus- und Bahnfahrten verspätet ist.* · *Warn me when a DWD severe-weather warning comes into force for Cologne.* |

**What the answers cover, and what they do not.** [SOURCES.md](SOURCES.md) lists the sources with what each
feeds and what is held back; the resource `viafrei://coverage` is the server's own statement.

- **Roads.** Motorways everywhere. Federal, Land and city roads where a Land or a city publishes its closures,
  roadworks or traffic state. A green traffic light means that every source it reads is current and reports
  nothing; it is no guarantee of a clear road.
- **Lorries.** Restrictions by place only where a town or region publishes them; elsewhere the answer says that it
  holds no data, which is never a clearance.
- **Departures.** Every German stop from the timetable. A live delay appears where a realtime feed carries that
  trip; otherwise the answer says that the time is the plan.
- **Parking and charging.** Live occupancy only where the operator publishes it, and "no data" is never read as
  free. An amenity nobody stated is unknown, not absent. A charger's status that is too old is shown with its time.
- **Truck parking.** Occupancy at the motorway rest areas (Toll Collect's SID) is shown only after the user accepts
  ViaFrei's terms of use, section 2: once in the settings of their own connection ([how](#accepting-terms-once)),
  or with a yes when the assistant asks. It is given in per cent and as a status, never as a number of spaces.
- **Fuel.** The stations ViaFrei watches, not all of Germany. Hydrogen stations come without availability or price.
- **Speed cameras.** What towns publish and what OpenStreetMap maps, for planning only. A town without an entry
  does not mean that nobody checks.
- **Places.** Addresses and everyday needs come from OpenStreetMap, so what is not mapped there cannot be found.
- **Watches.** A watch lives in the conversation that opened it, at most 10 per conversation and 24 hours each.
  Your client shows its news when you ask, or at once if it supports MCP notifications; nothing is sent by e-mail.
- **Not covered.** No journey from A to B, no tickets or fares, no e-scooters. ViaFrei is made for Germany: abroad it
  knows only some stops and departures that stand in the German timetable data or that long-distance coaches serve. A
  place is taken only when your text names it: for one of a similar name you are asked which you mean.

## 💬 A real answer

*"Is there a severe weather warning for Freiburg?"* calls `check_weather_warnings` with
`place: "Freiburg im Breisgau"` and `language: "en"`. Server 2.22.3 answered on 2026-12-29 at 04:36
Berlin time, unedited except one address, shortened to "…". The answer itself carries that address whole: show
the source lines as you receive them, not as they are printed here.

```text
The road-weather station data are unverified point measurements and do not reflect conditions on a road section; there is no entitlement to regular and complete deliveries. Binding original: „Die Daten der Glättemeldeanlagen stellen ungeprüfte Punktmessungen dar und spiegeln nicht die Verhältnisse auf einem Straßenabschnitt wider. Es besteht kein Anspruch auf regelmäßige und vollständige Datenlieferungen.“
No official DWD weather warning is currently in force for Freiburg (checked for now and the next 24 hours). That is not an all-clear for the rest of the route: warnings are issued per area and can be published at short notice.

DWD road-surface forecast for the nearest road-weather stations (SWSMOS/METRo model forecast, run 03:00 — not a measurement and not an official warning):
- Station T&R Breisgau (open road, 10.2 km) — forecast 05:00: dry, road surface 7.3 °C; no slippery class forecast until 2026-12-30 04:36.
- Station Teningen (open road, 13.5 km) — forecast 05:00: dry, road surface 7.4 °C; no slippery class forecast until 2026-12-30 04:36.
- Station Grissheim (open road, 24.7 km) — forecast 05:00: dry, road surface 6.8 °C; no slippery class forecast until 2026-12-30 04:36.
Each line is for the station's own location, not for the whole road.

Quelle: Deutscher Wetterdienst. Datenquelle: BMVBS und Straßenbauverwaltungen der Länder (https://www.dwd.de/copyright; Lizenz: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/) · Quelle: Deutscher Wetterdienst. Datenquelle: BMVBS und Straßenbauverwaltungen der Länder (…; Lizenz: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/) · Ortsdaten: © GeoNames (CC BY 4.0), bearbeitet (https://download.geonames.org/export/dump/; Lizenz: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/) · Datenbasis: Deutscher Wetterdienst, zusammengefasst (https://www.dwd.de/copyright; Lizenz: CC BY 4.0, https://creativecommons.org/licenses/by/4.0/) · As of 04:35
```

Many more, with the question and the arguments of each, are in
[ANSWERS.md](https://github.com/mavrovde/viafrei-mcp/blob/main/ANSWERS.md), recorded from servers 2.0 to 2.6.

## 🌐 The website

[viafrei.de](https://viafrei.de/en) shows the same data as pages: every
[motorway](https://viafrei.de/en/autobahn), [railway station](https://viafrei.de/en/station),
[Land](https://viafrei.de/en/states) and town. It is a project of its own,
[viafrei-web](https://github.com/mavrovde/viafrei-web).

## 🔌 Connect in one minute

The product is a **hosted MCP server**. Point your client at it and the tools
appear. There is nothing to install, no key to request and no quota to
negotiate. Step-by-step guides for each assistant:
**[viafrei.de/en/connect](https://viafrei.de/en/connect)**.

**Claude Code**
```bash
claude mcp add --transport http viafrei https://mcp.viafrei.de/mcp
```

**claude.ai and the Claude desktop app** — Customize → Connectors → "+ Add" → *Add
custom connector*, name it ViaFrei and paste this address as the server URL. The
connector lives in your Claude account, so the desktop app has it too:
```
https://mcp.viafrei.de/mcp
```

**ChatGPT** — Plugins → "+" → *Add custom MCP server*, name it ViaFrei, paste the
address under "Connection", authentication none, then *Create as a plugin*; in a new
chat type @ and pick ViaFrei. Custom MCP servers work in ChatGPT on the web, for Pro
users and in Business and Enterprise/Edu workspaces, not in the mobile apps and not
on Free or Plus.

**On a phone** (Android, iPhone) — most assistant apps cannot add a connector inside
the app. Set it up once in a browser (the phone's browser works too): for Claude,
claude.ai → Customize → Connectors → "+ Add" → *Add custom connector*, the address
above, *Continue*. Then sign in to the Claude app with the same account and switch
ViaFrei on under "+" → Connectors in a chat. The
[connect page](https://viafrei.de/en/connect) has these steps with pictures, and
says for the other assistants what their official guides allow on a phone.

**Cursor, and any client with an `mcpServers` file that takes a `url`**, over HTTP:
```json
{ "mcpServers": { "viafrei": { "url": "https://mcp.viafrei.de/mcp" } } }
```

**VS Code** (`.vscode/mcp.json`, or *MCP: Add Server* from the command palette):
```json
{ "servers": { "viafrei": { "type": "http", "url": "https://mcp.viafrei.de/mcp" } } }
```
For **GitHub Copilot** in VS Code, *MCP: Add Server* → HTTP → the address → server
ID `viafrei` → *Global* → *Copilot Global* writes the same entry to Copilot's own
configuration.

**Gemini CLI**, **OpenAI Codex**, **Windsurf** and **Mistral Le Chat**:
```bash
gemini mcp add --scope user --transport http viafrei https://mcp.viafrei.de/mcp
codex mcp add viafrei --url https://mcp.viafrei.de/mcp
```
Windsurf takes `{ "mcpServers": { "viafrei": { "serverUrl": "https://mcp.viafrei.de/mcp" } } }`
in its `mcp_config.json`, and Le Chat a *Custom MCP Connector* with the address and
no authentication. The [connect page](https://viafrei.de/en/connect) has the steps
for each, a link to each client's official guide and how each was checked: on
2026-10-28 claude.ai, Claude Code, Gemini CLI, the MCP Inspector and this bridge were
connected for real, and the others were checked against their official guides.

**Clients that speak only stdio** — for example Claude Desktop's config file
(`claude_desktop_config.json`, opened from Settings → Developer → *Edit Config*).
That is what this package is for:
```json
{ "mcpServers": { "viafrei": { "command": "npx", "args": ["-y", "viafrei@latest"] } } }
```
Node 22 or newer. `npx` fetches the bridge when your client starts it. Keep the
`@latest`: without it `npx` goes on running the copy it stored the first time, however
old, and a newer setting is then ignored without a word. If the
file already has an `mcpServers` block, add the `"viafrei"` entry inside it
rather than pasting a second block.

**An older client on HTTP+SSE** is answered too, at `https://mcp.viafrei.de/sse`.
The transport is deprecated in the specification, so prefer the address above
when you can:
```bash
claude mcp add --transport sse viafrei https://mcp.viafrei.de/sse
```
A client that speaks Streamable HTTP but was given the `/sse` address works
there too: its POST opens a Streamable HTTP session, as on `/mcp`.

**Answers by stream, or JSON on request.** `/mcp` answers every POST as an
event stream (`text/event-stream`), as the specification's clients expect, and
the truck-parking question rides that stream. A client that wants one JSON
document per answer instead sends `Accept: application/json` (without
`text/event-stream`) on its `initialize`; that session then answers each POST
as `application/json`. A JSON session cannot carry a question during a call,
so it lists lorry parks without their occupancy.

Restart the client and ask one of the questions above.

### Where to find ViaFrei

- **npm — [`viafrei`](https://www.npmjs.com/package/viafrei).** This package:
  the stdio bridge, for the config line above. Its page shows the current
  version and this README.
- **Smithery — [smithery.ai/servers/viafrei/viafrei](https://smithery.ai/servers/viafrei/viafrei).**
  Connect through Smithery's hosted connection, with no local install.
- **Glama — [glama.ai/mcp/servers/mavrovde/viafrei-mcp](https://glama.ai/mcp/servers/mavrovde/viafrei-mcp).**
  The directory listing for this repository, with the tool list.
- **Glama connector — [glama.ai/mcp/connectors/de.viafrei.mcp/via-frei](https://glama.ai/mcp/connectors/de.viafrei.mcp/via-frei).**
  The hosted endpoint as a Glama connector, ownership verified, with its health check.
- **mcpservers.org — [mcpservers.org/servers/mavrovde/viafrei-mcp](https://mcpservers.org/servers/mavrovde/viafrei-mcp).**
  The directory listing for this repository, in several languages.
- **Official MCP Registry — `de.viafrei/mcp`.** The hosted endpoint, as MCP
  clients and directories that read the [registry](https://registry.modelcontextprotocol.io)
  find it; [`server.json`](server.json) is the entry. It is republished with every
  release of this package, after the npm publish, and only when the live server
  reports the same version.
- **awesome-mcp-servers — [punkpeye/awesome-mcp-servers](https://github.com/punkpeye/awesome-mcp-servers).**
  The largest curated list of MCP servers; ViaFrei is listed under Travel & Transportation.
- **awesome-remote-mcp-servers — [punkpeye/awesome-remote-mcp-servers](https://github.com/punkpeye/awesome-remote-mcp-servers).**
  The curated list of remote MCP servers; ViaFrei is listed with its hosted endpoint.
- **TensorBlock MCP Index — [tensorblock.co/mcp/servers/…](https://tensorblock.co/mcp/servers/github-mavrovde-viafrei-mcp-e9117452).**
  TensorBlock's searchable index of MCP servers, with a profile page for this repository.
- **TensorBlock awesome-mcp-servers — [TensorBlock/awesome-mcp-servers](https://github.com/TensorBlock/awesome-mcp-servers).**
  TensorBlock's curated list on GitHub; ViaFrei is listed under Travel & Transportation.
- **For AI tools — [viafrei.de/llms.txt](https://viafrei.de/llms.txt)** and
  [llms-full.txt](https://viafrei.de/llms-full.txt): what ViaFrei is, how to
  connect, every tool in one line each, the example questions with the tool that
  answers each, and the live pages (the motorway index, an example motorway page,
  the place pages); llms-full.txt also lists every motorway page in English and
  German.

## 🧰 Everything it can do

<!-- catalogue:begin — generated by scripts/gen-readme-catalogue.mjs from catalogue.json; do not edit by hand -->

**24 tools, 9 prompts, 10 resources and 2 resource templates** — server 2.29.0, snapshot of 2026-12-29. Each line is the server's own words; the full parameters are in [API.md](API.md).

#### 🚗 On the road

| tool | what it answers |
|---|---|
| [`check_autobahn_traffic`](API.md#check_autobahn_traffic--autobahn-traffic) — Autobahn traffic | Per motorway (≤ 5), or one Bundesland's motorways with land: the jams first (count, place, delay), then an Ampel, closures, roadworks in force, with place/speed/map. |
| [`check_road_status`](API.md#check_road_status--road-status-and-closures) — Road status and closures | If a motorway/B/Land road (NI, NW, HE, BW, MV, SN, TH; B also SH, BY, BE; Land/town as place) is open/closed/restricted now/soon; by place, jams, city/Land messages, measured city traffic and counts where published, detours, cameras, one-way streets; lorry limits, Lang-Lkw (vehicle). |
| [`find_roadworks_ahead`](API.md#find_roadworks_ahead--planned-roadworks) — Planned roadworks | Returns roadworks PLANNED on one motorway, one Bundes-/Landesstraße in NI, NW, HE, BW, MV, SN or TH (BY: B only), or city streets by place, in a date window: where, impact, dates, map links. |
| [`find_parking`](API.md#find_parking--parking-nearby) — Parking nearby | Parking near a place/coordinate or along one motorway: lorry, coach, motorhome, bicycle and car parks, P+R, disabled-badge and loading bays, residents'/ticket zones, with who may park, spaces, published free spaces and forecast, hours, fee, stay and height limit where stated. |
| [`find_speed_cameras`](API.md#find_speed_cameras--speed-enforcement-locations-planning) — Speed enforcement locations (planning) | A town's published speed-enforcement locations (fixed, red-light, section control, announced mobile checks, measuring sites) by kind and street plus OpenStreetMap's fixed cameras. |

#### 🚆 Public transport

| tool | what it answers |
|---|---|
| [`get_train_departures`](API.md#get_train_departures--train-departures) — Train departures | Next trains at a German railway station: platform, delay, cancellations. |
| [`get_departures`](API.md#get_departures--scheduled-departures-bus-tram-train) — Scheduled departures (bus, tram, train) | Scheduled departures from any German stop — bus, tram, U-/S-Bahn, train, ferry — or the nearest stops around a place, Fernbus too ("Abfahrten in der Nähe"). |
| [`check_transit_disruption`](API.md#check_transit_disruption--public-transport-disruption-in-a-region) — Public-transport disruption in a region | Public-transport punctuality now in a German region: share of trips >5 min late, skipped stops, cancellations, trend, alerts in force. |
| [`check_station_facilities`](API.md#check_station_facilities--station-lifts-and-escalators) — Station lifts and escalators | Whether the lifts and escalators of a railway station or Köln Stadtbahn stop work now: each with place, state, reason. |
| [`describe_station`](API.md#describe_station--describe-a-railway-station) — Describe a railway station | One German railway station as its viafrei.de page shows it: address, step-free platforms now, lifts and escalators (out of service first), platforms, the next departures with live delays, service alerts, parking and charging, facilities, service desks. |

#### ⚡ Charging and fuel

| tool | what it answers |
|---|---|
| [`find_charging_station`](API.md#find_charging_station--ev-charging-nearby) — EV charging nearby | Returns EV charging sites near a place or coordinate: operator, plugs, max power, opening hours, payment, price per kWh and points free now where published. |
| [`find_cheapest_fuel`](API.md#find_cheapest_fuel--cheapest-fuel-nearby) — Cheapest fuel nearby | Returns the cheapest stations for one fuel grade near a place or coordinate: price per litre, brand, address, distance, open state. |
| [`find_fuel_station`](API.md#find_fuel_station--find-a-filling-station) — Find a filling station | Finds filling stations around a place or coordinate under any combination of filters — grade, brand, name, open now, open at a time you name, open 24 h — sorted by distance, price or name. |
| [`find_hydrogen_station`](API.md#find_hydrogen_station--hydrogen-stations-nearby) — Hydrogen stations nearby | Returns hydrogen (H2) filling stations near a place or coordinate, nearest first, with operator, address, pumps (700 bar car, 350 bar truck/bus), opening hours where published and the age of the record. |

#### 📍 Places and addresses

| tool | what it answers |
|---|---|
| [`find_place`](API.md#find_place--look-up-a-place) — Look up a place | Looks up a place name and returns every match, each with its kind, population, English name and coordinate; the official key (AGS/RS) only in the structured result. |
| [`find_poi`](API.md#find_poi--find-a-named-place) — Find a named place | Finds a business or landmark by name or kind (company, shop, clinic, hotel) with address, coordinate and what is stated: hours, phone, website, payment, wheelchair access. |
| [`find_address`](API.md#find_address--look-up-a-street-address) — Look up a street address | Looks up a street address: its coordinate, and the OpenStreetMap objects at it (shop, office) with hours and phone, or that none are; one without a name shows kind and operator: invent no name. |
| [`describe_location`](API.md#describe_location--describe-a-coordinate) — Describe a coordinate | Turns a coordinate into words: the nearest address, settlement and motorway junction with their distances, and the Gemeinde, Kreis and Land the point lies in; also any low-emission zone or one-way street. |
| [`find_nearby`](API.md#find_nearby--what-is-nearby) — What is nearby | What is around a place or coordinate: fuel, charging, parking, railway station, motorway junction; everyday places (shop, pharmacy, cash, food, hotel, workshop, police, taxi rank, bike parking/repair, mobility station) only when named in categories. |

#### 🚲 Sharing

| tool | what it answers |
|---|---|
| [`find_sharing`](API.md#find_sharing--shared-bikes-nearby) — Shared bikes nearby | Returns rentable shared bikes near a place or coordinate: bike-sharing stations with bikes and free docks now, and free-floating bikes around, with distance and data age; each station names its system; also cities' mobility stations (hvv switch). |

#### 🌦️ Weather and rules

| tool | what it answers |
|---|---|
| [`check_weather_warnings`](API.md#check_weather_warnings--weather-warnings-and-road-surface-forecast) — Weather warnings and road-surface forecast | Returns the official DWD weather warnings in force for a place — storm, snow, ice, heavy rain, thunderstorm, heat — with Warnstufe 1–4, area, validity and the official text unaltered. |
| [`get_driving_rules`](API.md#get_driving_rules--german-driving-rules) — German driving rules | Returns the German road rules a visitor needs: low-emission zones (Umweltzone) and the Feinstaubplakette, speed limits (advisory 130), winter tyres, alcohol, the Sunday and holiday lorry ban with the next ban day, tolls, Rettungsgasse, what must be in the car, electric cars. |

#### 🔔 Watches

| tool | what it answers |
|---|---|
| [`watch_situation`](API.md#watch_situation--watch-for-a-change) — Watch for a change | Opens a watch so THIS conversation is told when something changes: a road closed or restricted, a motorway jam, a stop running late, a weather warning, a charger freeing up. |
| [`stop_watch`](API.md#stop_watch--stop-a-watch) — Stop a watch | Ends a watch this conversation opened with watch_situation, so no further notifications arrive for it. |

#### 🧭 Prompts — ready-made briefings

Pick one in your client's prompt menu and fill in the blanks; it calls the right tools in the right order.

| prompt | what it does |
|---|---|
| `plan_departure` — Trip briefing before departure — Reise-Briefing vor der Abfahrt | Briefs a drive that is about to start: the official weather warnings at both ends, whether each motorway is open, and the jams in force this minute, ending in one go/no-go sentence. |
| `compare_travel_options` — Drive or take the train? — Auto oder Bahn? | Weighs one trip by car against the same trip by rail: closures and live jams on the motorway side, the next departures and the region's punctuality on the rail side, as two paragraphs the traveller can compare. |
| `prepare_car_trip` — What you need before driving in Germany — Vorbereitung der Autofahrt | Collects what a driver must carry and know before driving in Germany and into one particular city: the low-emission-zone badge, speed limits, winter tyres, the alcohol limit, tolls, mandatory equipment and the rules for an electric car. |
| `plan_fuel_stop` — Refuel or charge on the way — Tank- oder Ladestopp unterwegs | Finds where this traveller fills up or charges on the way: the cheapest stations for one fuel grade around one place, or the charging points with the right connector and power, and the rest area beside them if they also need a break. |
| `plan_commute` — Plan today's commute by train — Pendelfahrt für heute planen | Plans one public-transport leg on the day itself: the next departures from the station with delays, platforms and cancellations, and whether the region's buses and trains are running normally at this hour. |
| `plan_arrival_parking` — Where to leave the car on arrival — Parken am Ziel | Finds where to leave the car at the end of the drive: the car park in town, the park-and-ride at the edge with the onward departures, or the rest area if the traveller is early. |
| `find_a_place` — Find out what a name refers to — Herausfinden, was ein Name meint | Resolves a bare name of unknown kind into a place, a named thing, or an address, trying each table in turn and stopping at the first that answers. |
| `plan_local_errand` — What is around this place? — Was ist hier in der Nähe? | Answers "what is around here" for one place: the nearest fuel, EV charging, parking, railway station and motorway junction in one glance, then — only if the traveller wants more than the nearest one — the depth tool for that one category. |
| `explain_this_coordinate` — Say where a coordinate is — Sagen, wo eine Koordinate liegt | Turns a bare lat/lon into a sentence a traveller understands: the nearest address, settlement and motorway junction with their distances, and the Gemeinde, Kreis and Land the point lies in. |

#### 📚 Resources — reference your assistant can read

| resource | what it holds |
|---|---|
| `viafrei://attribution` — Data sources & attribution | Licence and attribution text for every data source ViaFrei uses. |
| `viafrei://coverage` — Coverage | Which feeds, places and vehicles ViaFrei can answer for right now — licence, cadence and freshness per feed, which large cities hold no fuel price yet, plus what is deliberately not covered. |
| `viafrei://rules/driving-in-germany` — Driving in Germany — the rules a visitor needs (DE/EN) | Curated, sourced and dated: low-emission zones, speed, winter tyres, alcohol, tolls, the Sunday lorry ban, equipment, emergencies and electric driving. |
| `viafrei://rules/low-emission-zones` — Low-emission zones (Umweltzonen) — city, zone, plaque, where to buy it (DE/EN) | Which German cities run a low-emission zone, which Feinstaubplakette they require, who is exempt and where to buy it. |
| `viafrei://emergency` — Emergency in Germany — 112, 110, rescue lane, breakdown, crash (DE/EN) | What to dial, how to form the Rettungsgasse, what to do in a breakdown or after a crash, and what the law requires you to carry. |
| `viafrei://rules/electric-driving` — Electric driving in Germany — E plate, charging, payment, plugs (DE/EN) | What an electric car needs in Germany: the E-Kennzeichen and where its privileges hold, when a low-emission zone asks for no plaque, charging without a contract and how it is paid, plug standards, how prices are shown, etiquette and what to do in an emergency. |
| `viafrei://status/feeds` — Feed status | Per feed: is it still arriving? |
| `viafrei://watches` — My watches | The watches THIS conversation has open, with what each one is watching and when it expires. |
| `viafrei://gazetteer` — Gazetteer coverage | What the place index holds: rows and last load per source and kind, how many carry an English name, and the sixteen Länder it can name — the coverage behind find_place/find_poi/find_nearby's place answers. |
| `viafrei://addresses` — Address coverage | What the OSM-derived address index holds per Bundesland — the Länder and each one's extract date read from the rows, the row counts estimated from the planner's statistics and labelled so — plus the ODbL § 4.6 offer owed to anyone who receives an address-derived result. |
| `viafrei://watch/{id}` — One watch | One watch of this conversation: what is being watched, what it has reported, and the attribution of the data behind each report. |
| `viafrei://place/{query}` — A resolved place | One place, poi or address resolved the same way every tool resolves `place` — a point, a short list of candidates, or an honest no — so a name can be pinned once and reused as lat/lon. |

<!-- catalogue:end -->

**The running server is the source of truth.** This list and [API.md](API.md)
are rendered from a dated snapshot of it, and CI fails if either drifts from that
snapshot. Ask any MCP client for `tools/list` to see what is live this minute.

`viafrei://place/{query}` holds a JSON list of the places the text names, or, where it names none, an object:
`{"found": 0, "query": …, "candidates": […]}`, with up to three places to choose between.

### Worked use cases

Walkthroughs that chain several tools, each naming what comes back:

- 🛣️ [Driving Munich to Berlin](https://github.com/mavrovde/viafrei-mcp/wiki/Use-case-Driving-Munich-to-Berlin): several motorways in one call, roadworks ahead, a fuel or charging stop, and parking at the far end.
- 🚉 [The commute that broke](https://github.com/mavrovde/viafrei-mcp/wiki/Use-case-The-commute-that-broke): departures, regional disruption, and a station lift that is out.
- 🔋 [An EV on a long weekend](https://github.com/mavrovde/viafrei-mcp/wiki/Use-case-An-EV-on-a-long-weekend): charging by connector and power, low-emission-zone rules, and what is around a stop.
- 🚚 [Fleet and logistics briefings](https://github.com/mavrovde/viafrei-mcp/wiki/Use-case-Fleet-and-logistics-briefings): a dispatcher's morning brief, and watches that report a change instead of being polled.
- 🗺️ [Building a local guide agent](https://github.com/mavrovde/viafrei-mcp/wiki/Use-case-Building-a-local-guide-agent): a vague place to coordinates and back, and what OpenStreetMap's licence asks of you.

## 🛠️ For developers

> **Not building for an AI assistant?** [viafrei-api](https://github.com/mavrovde/viafrei-api) is the REST API
> behind this server. It runs as a private preview: no key is issued to other applications yet.

**It's plain MCP over HTTP.** You can call it without an SDK:

```bash
# 1. open a session
curl -si https://mcp.viafrei.de/mcp \
  -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"me","version":"0"}}}' \
  | grep -i mcp-session-id

# 1b. tell the server you are ready — the MCP lifecycle requires it before any request
curl -s https://mcp.viafrei.de/mcp \
  -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -H 'mcp-session-id: <from step 1>' -H 'mcp-protocol-version: 2025-06-18' \
  -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'

# 2. ask a question (put the session id from step 1 in the header)
curl -s https://mcp.viafrei.de/mcp \
  -H 'content-type: application/json' -H 'accept: application/json, text/event-stream' \
  -H 'mcp-session-id: <from step 1>' -H 'mcp-protocol-version: 2025-06-18' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"check_weather_warnings","arguments":{"place":"Freiburg im Breisgau","language":"en"}}}'
```

- **One endpoint instead of many integrations.** [SOURCES.md](SOURCES.md) lists the sources, each with its own
  format, release rhythm and licence.
- **Results are written to be read aloud.** A tool answers in sentences an
  assistant can pass on, says what it does not know ("no status data means
  unknown, not free"), and ends with the source line.
- **Annotated honestly.** Twenty-two of the twenty-four tools are read-only and
  idempotent (`readOnlyHint`, `idempotentHint`), so a client can call them
  without a confirmation prompt. The two watch tools are not, because opening
  or stopping a watch changes what the server will tell you later, and their
  annotations say so.
- **Prompts and resources, not only tools.** Nine ready-made briefings, and a
  reference shelf (driving rules, emission zones, emergency numbers,
  attribution) your assistant can read directly.
- **Watches.** `watch_situation` turns polling into a notification for as long
  as the session lives: a road closure appearing or clearing, a stop's departures
  running late, a region's late share reaching a threshold (a quarter by
  default), a DWD warning coming into force, a charge point turning free. Three
  hours by default, 24 at most, and at most 10 per session. What a watch has
  reported is readable at `viafrei://watches` and `viafrei://watch/{id}`, and a
  client that subscribes to that resource is told when it reports something new.
  It reaches no inbox and no phone.
- **Machine-readable failures**, in the bridge too: one line on stderr and a
  distinct exit code per cause (see below). On the server, a refusal carries
  `isError` and `_meta.errorCode` (`invalid_input`, `not_found`, `out_of_coverage`
  and the rest of a closed list), and an input it cannot use is answered with an
  example call that would work.
- **Discoverable.** The server card is served at
  `https://mcp.viafrei.de/.well-known/mcp/server-card.json` and, the same document,
  at `https://viafrei.de/.well-known/mcp.json`; `https://viafrei.de/.well-known/security.txt`
  names the contact for security reports. The
  [developers page](https://viafrei.de/en/developers) has a quickstart per client and
  every tool with an example question.

### Bridge configuration

| option | what it does |
|---|---|
| `--url <url>` | endpoint to relay to. Default `https://mcp.viafrei.de/mcp`. See the note below |
| `--header "Name: value"` | extra HTTP header on every request, repeatable. For an API key, when there is one |
| `--timeout <ms>` | per-request timeout, default 30000. The event stream is never timed out |
| `--version`, `--help` | print and exit |

Many MCP clients can only pass an `env` block, not arguments, so every option
has an environment variable too:

| variable | same as |
|---|---|
| `VIAFREI_MCP_URL` | `--url` |
| `VIAFREI_MCP_HEADER` | `--header`. Separate several headers with a **newline**, which can never appear in a header name or value. That way nothing you might need to send is unrepresentable: a comma, a semicolon and a space all occur inside real header values |
| `VIAFREI_MCP_TIMEOUT_MS` | `--timeout` |
| `VIAFREI_ACCEPT_TERMS` | no flag: terms you have accepted, see [Accepting terms once](#accepting-terms-once) |

A flag wins over the variable, and the variable wins over the built-in default.
A `--header` of the same name replaces one from the variable; a `--header` of a
different name is added alongside it.

#### Accepting terms once

One source asks everyone who receives its figures to accept terms first: the
truck-parking occupancy of Toll Collect's Stellplatz-Informationsdienst (SID). State
your acceptance once in the settings of your own connection, and no question about it
comes up:

| connection | setting |
|---|---|
| the bridge (`npx -y viafrei@latest`; an older stored copy ignores the setting) | environment variable `VIAFREI_ACCEPT_TERMS=sid-terms-1` |
| a remote connection to `https://mcp.viafrei.de/mcp` | header `X-ViaFrei-Accept-Terms: sid-terms-1` |

**By setting it you accept [ViaFrei's terms of use, section
2](https://viafrei.de/en/terms#sid)** (the [German text](https://viafrei.de/terms#sid)
is the binding one), including the Toll Collect terms named there. In short: the figures
may be inaccurate, incomplete or out of date, and there is no warranty; use them only as
an aid to recognising occupied parking space; do not use them to identify a vehicle or a
person; name the source on every use; and if you pass them on, bind the recipients to
the same terms. Read the terms before you set it. Set it yourself: an assistant must not
set it for you.

- It speaks for your connection alone. ViaFrei stores nothing: every request states it.
  Take it back by removing the setting.
- `sid-terms-1` names the terms and their version. When the terms change, so does the
  name, and the old value no longer accepts anything.
- The bridge sends `VIAFREI_ACCEPT_TERMS` to `https://mcp.viafrei.de` only. With another
  `--url` it is not sent, and the bridge says so; a proxy of your own takes the header
  through `--header`. A redirect to another host is refused, as for every header.
- Set it only for yourself. If you connect other people to ViaFrei, let each of them
  answer the question.

In Claude Code: `claude mcp add viafrei -e VIAFREI_ACCEPT_TERMS=sid-terms-1 -- npx -y viafrei@latest`,
or `claude mcp add --transport http viafrei https://mcp.viafrei.de/mcp --header "X-ViaFrei-Accept-Terms: sid-terms-1"`.

**`--url` is for a proxy, not for a data source.** It exists for a proxy or
gateway in front of the hosted service, and for the stub server this
repository's test suite starts. The server program itself is open (see
[The server itself](#the-server-itself)), but every answer it gives is read from
the ViaFrei API, so running your own copy needs an API key; the hosted endpoint
needs none.

### When something is wrong

The bridge prints one line to stderr and exits with a code that says what
happened. No stack traces:

```
viafrei: cannot reach https://example.invalid/mcp: host not found (DNS) (ENOTFOUND) - check your network connection; --url only if you relay through a proxy
```

The same text also goes back to the client as a JSON-RPC error, so an assistant
can say what went wrong instead of going quiet.

| exit | meaning |
|---|---|
| `0` | clean shutdown (the client closed stdin, or sent SIGINT/SIGTERM) |
| `1` | something else went wrong; the line says what |
| `2` | bad usage: a flag or a value the bridge does not accept |
| `3` | the endpoint could not be reached, stopped answering, or never answered in time |
| `4` | the endpoint answered and the bridge cannot continue: it refused (the line names the HTTP status), forgot the session, answered with something that is not MCP, or redirected to another origin |
| `5` | protocol version mismatch; the line names the version the server speaks |

**A slow call may be a retried call.** A `429`, `502`, `503` or `504` is tried
again **once**, after the delay the server asked for in `Retry-After`, or 250 ms
when it asked for none. A connection that fails outright (reset, broken pipe,
socket or connect timeout) is tried once more after 250 ms. Two cases are not
retried, because waiting would be worse than answering: a `429` with no usable
`Retry-After`, and any requested delay longer than your timeout. An event stream
is never retried.

**Your timeout bounds each request, not the whole call.** Two attempts plus a
delay can add up to about **three times** the timeout, and more if the endpoint
redirects. If you need a hard ceiling, enforce it on your side.

An established session may wobble: a dropped event stream is a warning, and the
bridge reconnects. It may not stay dead in silence. Several failures in a row
with nothing succeeding in between end the process with the code above, so the
client that started it finds out.

### What the bridge does not do

- **No tracking.** No telemetry, no analytics, no usage counter, no update check.
- **No stored files or credentials.** It writes no file outside the OS temp
  directory. `--header` is passed through to the endpoint and is never persisted
  or logged.
- **No cross-origin redirects.** A redirect off the origin you pointed it at is
  refused with one line naming both ends, so a server cannot forward your API
  key somewhere you did not choose. Same-origin redirects are followed normally.

## 💼 For businesses

- **The licence work is done, and it travels with the answer.** Each result
  carries the attribution its sources require. Where a source attaches a
  condition, the result states it: share-alike is flagged, and the MTS-K purpose
  limit arrives as a sentence you are meant to show.
- **Built for answering people.** Live figures, sourced and dated, in the
  language of the question. Good for travel and mobility assistants,
  dispatchers' briefings, customer service and step-free station checks.
- **Read the business page:** [viafrei.de/en/business](https://viafrei.de/en/business).
  It covers six use cases and how to work with us.
- **For systems that do not speak MCP** there is a REST API,
  [viafrei-api](https://github.com/mavrovde/viafrei-api), today a private preview.

## ⚖️ Using the data you get back

Every result carries an attribution line. **Show it to the person reading the
answer.** The full register is at the resource `viafrei://attribution`, and
**[SOURCES.md](SOURCES.md)** is the readable version: every publisher, what it
covers, its licence, and the exact line to reproduce.

Two constraints matter more than the rest, because getting them wrong is a
licence breach rather than a style problem:

- **MTS-K fuel prices are consumer information only.** Any other use is
  unlawful in any form, raw, reformatted or aggregated, and never for the fuel
  industry or its IT providers. On top of that we ask for no redistribution at
  all: answer the person who asked; do not build a product out of it. (This is
  also why this page shows no fuel price.)
- **DELFI's realtime and disruption feeds are Creative Commons
  Attribution-ShareAlike** (its static timetable and stop directory are CC BY 4.0,
  and so is VBB's Berlin-Brandenburg feed). Share-alike travels with anything you
  *derive* from it: recompute it, reshape it, rearrange it or build a delay table
  out of it, and that is Adapted Material you must license under BY-SA (art. 1(a)
  names material "translated, altered, arranged, transformed, or otherwise
  modified"). Merely **showing** it beside another source's data is an
  aggregation and puts no obligation on the other source. The realtime feeds'
  catalogue records name no licence version, so do not rely on one for a
  derivative; [SOURCES.md](SOURCES.md) has the detail, and also covers the
  share-alike databases under the ODbL (OpenStreetMap's and the others).

A third condition applies to one source only. **Truck-parking occupancy from Toll
Collect's Stellplatz-Informationsdienst (SID)** comes with terms that bind everyone
who receives the figures: they may be inaccurate, incomplete or out of date, there
is no warranty, and nobody may use them to identify a vehicle or a person. ViaFrei
passes them on only to a user who has accepted
[its terms of use, section 2](https://viafrei.de/en/terms#sid), which carry those
conditions. If you build on ViaFrei, let the user answer that question, never answer
it for them and never set `X-ViaFrei-Accept-Terms` for them, and show the condition sentence the result carries with every figure.

See also [NOTICE](NOTICE) and [LICENSE](LICENSE).

## 🗣️ Tell us when an answer is wrong

ViaFrei is live, free, and still growing. Some sources are thinner than they will
be, and a tool can be slow or wrong. **A tool that fails is something the server
sees. A tool that answers confidently with the wrong thing is not.** Use the
[*A tool answered badly, or not at all*](https://github.com/mavrovde/viafrei-mcp/issues/new?template=answer.yml)
issue template, saying what you asked and what came back. That report is the
one thing we cannot get any other way.

## The server itself

The MCP server lives in [`server/`](server/): Streamable HTTP on `/mcp`, the
legacy HTTP+SSE pair on `/sse` + `/messages`, and stdio. Every answer it gives
comes from the ViaFrei API; it holds no data of its own. Each release is also a
container image, `ghcr.io/mavrovde/viafrei-mcp:<version>`, for linux/amd64,
signed keyless with cosign and carrying SLSA provenance and an SPDX SBOM. It runs as uid 10001 with a read-only root file system.

Both ways below need `VIAFREI_API_KEY`, a key for the ViaFrei API. No key is
issued while the API is in its private preview, so a self-hosted copy cannot
answer a tool call until keys are offered; until then, use the hosted server.

From source (Node 22 or newer):

```sh
cd server
npm ci --ignore-scripts && npm run build
VIAFREI_API_KEY=<your key> npm run start:http   # or npm run start:stdio
```

From the image:

```sh
cosign verify ghcr.io/mavrovde/viafrei-mcp:<version> \
  --certificate-identity https://github.com/mavrovde/viafrei-mcp/.github/workflows/image.yml@refs/tags/v<version> \
  --certificate-oidc-issuer https://token.actions.githubusercontent.com
docker run --read-only --tmpfs /tmp -p 127.0.0.1:8787:8787 \
  -e MCP_HOST=0.0.0.0 -e MCP_ALLOW_PUBLIC=1 -e VIAFREI_API_KEY=<your key> \
  ghcr.io/mavrovde/viafrei-mcp:<version>
```

The server binds 127.0.0.1 unless told otherwise, and binding any other address
needs `MCP_ALLOW_PUBLIC=1`, because `/mcp` has no auth of its own. Put a proxy in
front and list its public origin in `MCP_ALLOWED_ORIGINS` and `MCP_PUBLIC_URL`.

| key | default | what it bounds |
|-|-|-|
| `VIAFREI_API_URL` | `https://api.viafrei.de` | the ViaFrei API every answer is read from |
| `VIAFREI_API_KEY` | none | the API key (none is issued during the API's private preview); without it a tool call is refused and no request is made |
| `VIAFREI_API_TIMEOUT_MS` | `15000` | one API request |
| `VIAFREI_API_PAGED_READ_MS` | `8000` | a read of several API pages as a whole (100 ms to 60 s); past it the answer is what was read, said as not all |
| `VIAFREI_API_OPTIONAL_READ_MS` | `2500` | a read an answer can do without: the long-distance coaches beside a stop, what road authorities publish around a place (100 ms to 15 s); past it the answer is given without it |
| `VIAFREI_ROAD_REACH_KM` | `point=2,town=5,city=8,area=25` | how many kilometres around a place `check_road_status` and `find_roadworks_ahead` look: a stop, an address or a junction; a town; a city; a Kreis or a region. Each from 1 to 50; a part left out keeps its default. Every answer says the radius it read |
| `VIAFREI_TOWN_REACH_M` | `15000` | how many metres from a town's centre its main station may stand for a town asked as a station ("Berlin") to be answered there (1000 to 50000). It only keeps the station of another town of the same name out: the place resolver gives no extent of a town |
| `VIAFREI_SOURCES_REFRESH_S` | `600` | how long the API's list of sources is used before it is read again (10 to 86400 s); a read that fails leaves the last good one in use |
| `MCP_HOST`, `MCP_PORT` | `127.0.0.1`, `8787` | the bind (`HOST`, `PORT` are read when these are unset) |
| `MCP_ALLOW_PUBLIC` | `0` | `1` allows a bind beyond loopback; without it the process refuses to start |
| `MCP_LOG_LEVEL` | `info` | the log level, on stderr (`LOG_LEVEL` is read when this is unset) |
| `MCP_ALLOWED_ORIGINS` | the loopback origins | browser `Origin`s; any other is 403 |
| `MCP_PUBLIC_URL` | none | the public URL; its host is an accepted `Host` |
| `MCP_ALLOWED_HOSTS` | none | further accepted `Host`s, comma-separated, for a client that reaches the server by another name than the public one (`gateway:8080,mcp.example`): each is one exact host name with the port as the client sends it, none for port 80 or 443. A wildcard, an address or a malformed entry stops the start; any `Host` not accepted is 403 |
| `MCP_MAX_BODY_KB` | `64` | the request body; larger is 413 |
| `MCP_SESSION_TTL_S`, `MCP_SESSION_SWEEP_S` | `1800`, `60` | the idle session lifetime and its sweep |
| `MCP_MAX_SESSIONS`, `MCP_MAX_SESSIONS_PER_ADDRESS` | `500`, `0` (off) | open sessions; past the cap 503 or 429 with `Retry-After` |
| `MCP_IP_MAX_INFLIGHT`, `MCP_IP_RATE_PER_MIN`, `MCP_IP_RATE_BURST` | `8`, `240`, `60` | per client address; past it 429 with `Retry-After` |
| `MCP_TRUSTED_PROXY_CIDR` | none | the proxies whose `X-Forwarded-For` is read |

`/healthz` is liveness, `/readyz` readiness (the API's own). On SIGTERM the server
stops listening, writes its last usage counts and exits 143.

The tests run offline, against a mock of the API's OpenAPI contract; how to run
them is in [CONTRIBUTING.md](https://github.com/mavrovde/viafrei-mcp/blob/main/CONTRIBUTING.md#the-server-running-and-testing-it).

## Contributing · Security · Licence

- **Contributing:** yes, please. See [CONTRIBUTING.md](https://github.com/mavrovde/viafrei-mcp/blob/main/CONTRIBUTING.md)
  and [CODE_OF_CONDUCT.md](https://github.com/mavrovde/viafrei-mcp/blob/main/CODE_OF_CONDUCT.md).
  The bridge is small and self-contained, which makes it a good place for a first patch.
- **Architecture:** how the bridge, the server and the API fit together, in
  [ARCHITECTURE.md](https://github.com/mavrovde/viafrei-mcp/blob/main/ARCHITECTURE.md).
- **Releases:** one version for the bridge and the server; how one is made is in
  [CONTRIBUTING.md](https://github.com/mavrovde/viafrei-mcp/blob/main/CONTRIBUTING.md#how-a-release-happens).
- **Security:** never open a public issue for a key, a token or anything that
  looks like one. [SECURITY.md](https://github.com/mavrovde/viafrei-mcp/blob/main/SECURITY.md)
  has the private reporting path.
- **Licence:** [Apache-2.0](LICENSE) for this code. Data obtained through the
  server keeps its provider's licence; see [NOTICE](NOTICE).

<div align="center">

**[viafrei.de](https://viafrei.de/en)** — Deutsch · English · Русский · Български · Українська · Română · Türkçe

</div>
