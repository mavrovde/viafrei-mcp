# Recorded answers

What the production server returned to real questions, from server 2.0 to 2.6, kept as
examples of the shape of an answer. The figures belong to the moment of each capture, and
later servers word some answers differently. For an answer of today, ask the server
([connect](README.md#-connect-in-one-minute)).

These came back from the production server at `https://mcp.viafrei.de/mcp`. They
are not mock-ups. The first two were asked of **server 2.6.14 on 2026-11-13 at 20:27
and 20:25 Berlin time**, the evening it went live. The next two were asked of server
2.5.20 on 2026-11-08 at 11:34 and 11:35 Berlin time, and the two after them of
server 2.5.8 on 2026-11-04 at 01:13 Berlin time, in the night after it went live. The next five were asked of server
2.5.5 on 2026-11-03 at 03:20 Berlin time, a few hours after that release reached
production. The next three were asked of server 2.5.2 on 2026-11-02 between 03:56
and 04:10 Berlin time, in the night before 2.5.3 went live. The next was asked of
server 2.5.0 on 2026-10-29 at 17:48 Berlin time, the day it went live. The next was
asked of server 2.4.9 that
morning at 06:55. The next five were asked of server
2.4.3 on 2026-10-27 between 16:00 and 16:02 Berlin time, the day it went live, and
were asked again of server 2.4.9 on 2026-10-29 at 06:54: they answer in the same
shape, and their figures belong to the moment they were first captured. An "As of"
time earlier than a capture is the time the source was last read. The next four were asked of server
2.3.23 on 2026-10-25 between 15:04 and 15:06 Berlin time, the day it went live.
The next three were asked of server
2.3.18 on 2026-10-24 at 00:20 Berlin time. The next five were asked of server 2.3.12 on 2026-10-22
between 08:50 and 09:20 Berlin time; an "As of" time earlier than that is the
time the source was last read. The next nine were asked of server 2.2.14 on
2026-10-20 between 06:00 and 06:16 Berlin time. The next seven were asked of server 2.2.6 on
2026-10-19 between 07:34 and 07:45 Berlin time, the day it went live. The next two were asked of
server 2.1.25 on 2026-10-17 at 18:38 Berlin time, an hour after it went live. The next three were asked of
server 2.1.17 on 2026-10-14, around 22:40 Berlin time, minutes after it went live. The next three were asked
of server 2.1.8 on 2026-10-13 around 22:40, three more of server 2.1.5 that
afternoon, between about 14:50 and 16:20, and the others of server 2.0.10 that morning around
06:41. Those were asked again of server 2.1.17 on 2026-10-14 around 22:43 and
answer in the same shape; their figures, and the frost warning, belong to the
moment they were captured.
Each one shows the first lines of what the tool returned, and the source line as
it was sent, shortened where marked.

<details open>
<summary><b>🗺️ "Where are the speed cameras in Bottrop? I'm planning the trip."</b> — <code>find_speed_cameras</code> with <code>place: "Bottrop"</code>, <code>limit: 3</code>, <code>language: "en"</code></summary>

```text
Note on use (§ 23 Abs. 1c StVO): a person driving a vehicle may not, while driving, operate or use any technical device or app function that shows or disrupts traffic enforcement. This also applies to a passenger's smartphone if the driver benefits from it (OLG Karlsruhe). A violation costs €75 and one point in Flensburg. This information is meant only for planning before setting off or during a stop. The locations come from official and open sources and may be incomplete or out of date; mobile checks are possible at any time and anywhere. Always keep to the speed limit in force. Not legal advice.
The notice in its original wording (German):
Hinweis zur Nutzung (§ 23 Abs. …

Speed enforcement — published locations for Bottrop (radius 5 km), by kind and street:
Measuring sites from the city's site table:
- Aegidistraße, Bottrop — speed · 30 km/h · direction Gladbecker Straße
- Aegidistraße, Bottrop — speed · 30 km/h · direction Horster Straße
- Aegidistraße, Bottrop — speed · 40 km/h · direction Gladbecker Straße
… and 7 more locations in this area.
Fixed cameras (OpenStreetMap):
- 51.52070, 6.93117 — speed · 50 km/h
- 51.52073, 6.93140 — speed · 50 km/h
- 51.52752, 6.99025 — speed · 70 km/h · direction 190
… and 6 more cameras mapped in OpenStreetMap in this area.
Stand Blitzerstandorte Bottrop: read 2026-11-13
Stand Blitzer (OpenStreetMap): read 2026-11-13, data as of 2026-10-27

Source: Blitzerstandorte Bottrop: Stadt Bottrop, Datenlizenz Deutschland – Zero – Version 2.0 (…) · Blitzer (OpenStreetMap): © OpenStreetMap-Mitwirkende, ODbL 1.0 (…) · Ortsdaten: © GeoNames (CC BY 4.0), bearbeitet (…) · As of 13:32
```
New in 2.6.14: Bottrop's current speed-check sites, and the fixed cameras mapped in
OpenStreetMap as a block of their own. Bottrop lists its sites for mobile checks, so
they are measuring sites, never called cameras; because no official source we hold
publishes fixed cameras for Bottrop, OpenStreetMap's follow, with their own count and
their own credit, and `limit` applies to each block. The notice comes first, as in
every answer of this tool.
*Edited: the German notice cut after its first sentence, and the URIs omitted.*
</details>

<details>
<summary><b>🚆 "Is the RB33 around Duisburg on time?"</b> — <code>check_transit_disruption</code> with <code>line: "RB33"</code>, <code>region: "Duisburg"</code>, <code>language: "en"</code></summary>

```text
Line RB33 (8 districts and cities combined): 15% of observed trips more than 5 minutes late (187 of 1,212 trips in the last 60 minutes, from 16,396 delay reports on these trips; reports in the window from 4,831 stops in all); in addition, 3 trips skip at least one stop (a detour, a closed stop or a trip ending early); 6 trips are cancelled here (none of the stops reported in the region served).
Line RB33 stops, per the timetable, in: Duisburg, Essen, Krefeld, Mönchengladbach, Mülheim an der Ruhr, Viersen, Städteregion Aachen, Heinsberg. The figures cover every trip in these districts; the service alerts are only those naming the line.
Trips are counted, not reports: a trip counts as late if it was reported more than 5 minutes late at least once during the window, even if it caught up afterwards.
Trend: better than the 60 minutes before (25%).
The source reports changes only: these figures cover the trips whose delay moved during the window, not every trip. Few reports therefore does not by itself mean "everything on time".
Trips the source cancels as a whole are reported without a stop, cannot be placed in a region and are not in this figure. Counted as cancelled are only trips all of whose reported stops here are skipped.
Individual lines, trips or stops cannot be judged from these delay figures — the realtime data arrives with no line reference, and its licence permits region-wide totals only.

Service alerts for Line RB33 (8 districts and cities combined): none of the alert sources I read has published an alert for this area in the last 14 days — none for this area has reached me since I began reading these sources, so "none in force" means nothing here — diversions or closures may still exist.

Source: Echtzeitdaten: DELFI e.V. via Mobilithek, CC BY-SA, bearbeitet (…) · Fahrplandaten: DELFI e.V., CC BY 4.0, bearbeitet (…) · Verwaltungseinheiten: © BKG (2026) dl-de/by-2-0, Datenquellen: https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_gn250.pdf (Daten verändert) (…) · As of 20:25
These figures are licensed CC BY-SA (share-alike) by their source; we release our adaptation under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/): anyone who passes them on, or builds something on them, must release the result under the same licence and with this attribution.
```
New in 2.6.13: `line`. The figures cover the districts and cities the line stops in,
per the timetable; the realtime data carries no line reference, so they stay
region-wide, and only the service alerts are the line's own. Asked without a region,
the same question listed the seven regions where a line called RB33 runs and asked
which one was meant.
*Not edited, except the URIs.*
</details>

<details>
<summary><b>🚛 "Where can my electric lorry charge near Munich?"</b> — <code>find_charging_station</code> with <code>place: "München"</code>, <code>connector: "mcs"</code>, <code>radius_km: 25</code>, <code>limit: 3</code>, <code>language: "en"</code></summary>

```text
Charging around München (within 25 km, MCS), nearest first, sites wholly out of order last:
1. MAN, Dr.-Ernst-Zimmermann-Allee 5, 85757 München/Karlsfeld, 85757 Karlsfeld (München) — 11.5 km, MCS, up to 500 kW, 0.79 €/kWh, out of order (as of 11:21)
Every listed site reports all its matching points out of order.
Site id for watch_situation (kind "charger"): 1 = 2720

Source: Ladepunkte: Ampeco Ltd. (EDRI) via Mobilithek, CC0 1.0 (…) · Ladepunkt-Verfügbarkeit: Ampeco Ltd. (EDRI) via Mobilithek, Open Data (freie Nutzung) (…) · Verwaltungseinheiten: © BKG (2026) dl-de/by-2-0, Datenquellen: https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_gn250.pdf (Daten verändert) (…) · As of 11:21
```
New in 2.5.13: `connector: "mcs"`, the Megawatt Charging System. Within 25 km of
Munich one site had an MCS point, and its operator's live feed reported it out of
order at that moment, which the answer says rather than hiding the site; the site id
lets `watch_situation` report when it turns free. Asked the same of Hamburg and Kassel,
the server answered that none of the 2838 and 643 sites within 25 km has one, and
suggested widening the radius or dropping the filter.
*Not edited, except the URIs.*
</details>

<details>
<summary><b>❓ "Find me a fast charger."</b> (no place named) — <code>find_charging_station</code> with <code>min_power_kw: 150</code>, <code>language: "en"</code></summary>

```text
No place given. Ask the person where: a town, a postcode or their position. Then pass the town (or postcode and town, "36037 Fulda") as place, or their position as lat+lon — for example {"place": "Fulda"} or {"lat": 50.55, "lon": 9.68}.
```
New in 2.5.13: a refusal ends with a call that would work. The result is marked
`isError`, and `_meta` says `"errorCode": "invalid_input"` and
`"errorReason": "place_missing"`, so a client can tell a question it must ask the
person from a fault of the server.
*Not edited.*
</details>

<details>
<summary><b>🚉 "Tell me about Leipzig Hbf."</b> — <code>describe_station</code> with <code>station: "Leipzig Hbf"</code>, <code>departures: 3</code>, <code>language: "en"</code></summary>

```text
Leipzig Hbf — Station page: https://viafrei.de/en/station/leipzig-hbf
Willy-Brandt-Platz 5, 04109 Leipzig · Saxony · station category 1 (Bahnhofskategorie) · EVA 8010205

Step-free now (As of 01:03):
- step-free: Platform 1/2, Platform 6/7, Platform 8/8a/9, Platform 10/11, Platform 12/13, Platform 14/15, Platform 16/17, Platform 18/18a/19, Platform 20/21, Platform 22/23

Lifts and escalators (As of 01:03):
- Lift: state unknown
- Escalator (Platform 1/2): state unknown
…
- Lift (Platform 1/2): working

Platforms (As of 2026-11-03 03:39):
- Platform 1/2: step-free, platform height 55 cm
- Platform 6/7: step-free, platform height 76 cm
…

Departures (As of 01:13):
- 01:14 96 → Beispielplatz: on time
- 01:15 S9 → Beispielstadt Hbf, Platform 2B-C: on time
- 01:43 91 → Musterbrücke: on time

Parking and charging:
- per DB: car park, bicycle parking, car rental, taxi rank
- Car parks and charging points nearby: find_parking or find_charging_station with lat 51.34547, lon 12.38206.

Source: Bahnhofsdaten: Deutsche Bahn AG, DB API Marketplace, CC BY 4.0, bearbeitet (…) · Aufzüge, Fahrtreppen und Bahnsteige (Bestand): Deutsche Bahn AG / DB InfraGO AG (OpenStation) via Mobilithek, CC0 1.0 (…) · Aufzüge und Fahrtreppen (Status): Deutsche Bahn AG / DB InfraGO AG (OpenStation) via Mobilithek, CC0 1.0 (…) · Aufzüge und Fahrtreppen: Deutsche Bahn AG, DB API Marketplace, CC BY 4.0, bearbeitet (…) · Fahrplandaten: DELFI e.V., CC BY 4.0, bearbeitet (…) · Echtzeitdaten: DELFI e.V. via Mobilithek, CC BY-SA, bearbeitet (…) · Echtzeitdaten: DELFI e.V. via Mobilithek, Datensätze „DELFI-Realtime SIRI ET“ (Bahndaten und 14 Regionen), CC BY-SA, bearbeitet (…) · As of 01:13
The DELFI SIRI ET and DELFI GTFS-RT realtime entries are licensed CC BY-SA (share-alike) by their source; we release our adaptation under CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/): anyone who passes them on, or builds something on them, must release the result under the same licence and with this attribution.
```
New in 2.5.8. One call answers what the station page shows, each block with its own
"As of" time, and links the page. A lift whose state no source vouches for is said to
be "state unknown", never "working". At 01:13 the next departures were the night's
trams and one S-Bahn, because the board lists every mode the station serves. The
parking and charging block names the two tools and the coordinates to ask with,
rather than guessing a list.
*Edited: six of the ten lifts and escalators and eight of the ten platforms omitted,
and the URIs omitted.*
</details>

<details>
<summary><b>🛣️ "How are the motorways in Hessen right now?"</b> — <code>check_autobahn_traffic</code> with <code>land: "hessen"</code>, <code>language: "en"</code></summary>

```text
Hesse, motorways now: 10 closures, 3 warnings, 150 roadworks sites — on A3, A4, A5, A7, A44, A45, A49, A60, A66, A67, A480, A485, A659, A661, A671.
- A49 Brückenarbeiten (AS Beispiel-Nord (aus Richtung Beispiel-West) nach A49) — closure, 0.4 km, since 2026-10-19 00:00
- A49 Brückenarbeiten (Beispielstadt -> Musterstadt) — closure, 0.1 km, since 2026-10-19 00:00
- A66 | Beispiel-Nord - Beispiel-Mitte (Beispielstadt -> Musterstadt) — closure, 3.6 km, since 2026-11-03 22:00
- A66 | Beispiel-Mitte - Beispiel-Süd (Musterstadt -> Beispielstadt) — closure, 3.6 km, since 2026-11-03 22:00
- A661 Sperrung Richtungsfahrbahn (AS Beispiel-Ost (aus Richtung Beispiel-Dreieck)) — closure, 0.4 km, since 2025-09-01 00:00
…
153 more (next page: cursor).
How an item is placed: in the Land of the nearest Gemeinde centre (BKG, within 20 km); near a Land border that can be the neighbouring Land.
Page: https://viafrei.de/en/state/hessen

Source: Verkehrsdaten: Autobahn GmbH des Bundes (https://verkehr.autobahn.de) · Verwaltungseinheiten: © BKG (2026) dl-de/by-2-0, Datenquellen: https://sgx.geodatenzentrum.de/web_public/gdz/datenquellen/datenquellen_gn250.pdf (Daten verändert) (…) · As of 01:09
```
New in 2.5.8: `land` instead of `roads`. The answer is the Land's motorways as its
page on viafrei.de shows them: the counts first, then what is in force, the rest one
`cursor` away. It says how an event is placed in a Land, because near a border the
nearest town can lie in the neighbouring one.
*Edited: five of the ten closures shown, and the URIs after the BKG line omitted.*
</details>

<details>
<summary><b>🗺️ "I'm planning a drive to Düsseldorf: where are the fixed speed cameras?"</b> — <code>find_speed_cameras</code> with <code>place: "Düsseldorf"</code>, <code>limit: 6</code>, <code>language: "en"</code></summary>

```text
Note on use (§ 23 Abs. 1c StVO): a person driving a vehicle may not, while driving, operate or use any technical device or app function that shows or disrupts traffic enforcement. This also applies to a passenger's smartphone if the driver benefits from it (OLG Karlsruhe). A violation costs €75 and one point in Flensburg. This information is meant only for planning before setting off or during a stop. The locations come from official and open sources and may be incomplete or out of date; mobile checks are possible at any time and anywhere. Always keep to the speed limit in force. Not legal advice.
The notice in its original wording (German):
Hinweis zur Nutzung (§ 23 Abs. 1c StVO): Wer ein Fahrzeug führt, darf während der Fahrt kein technisches Gerät und keine App-Funktion betreiben oder nutzen, die Verkehrsüberwachungsmaßnahmen anzeigt oder stört. …

Speed enforcement — published locations for Düsseldorf (radius 5 km), by kind and street:
Fixed cameras:
- Auf´m Hennekamp, Düsseldorf — speed · 50 km/h
- Brehmplatz, Düsseldorf — red light
- Dreherstraße 225, Düsseldorf — speed · 50 km/h
- Kö-Bogen Tunnel, Düsseldorf — speed · 50 km/h
- Mörsenbroicher Ei, Düsseldorf — speed and red light · 50 km/h
- Rheinufertunnel Nord, Düsseldorf — speed · 60 km/h
… and 6 more locations in this area.
Stand Stationäre Verkehrsüberwachung Düsseldorf: read 2026-11-02, data as of 2024-03-13

Source: Stationäre Verkehrsüberwachung Düsseldorf: Landeshauptstadt Düsseldorf – Ordnungsamt, Datenlizenz Deutschland – Zero – Version 2.0 (…) · Verwaltungseinheiten: © BKG (2026) dl-de/by-2-0 (…) · As of 2026-11-02 18:45
```
New in 2.5.4. The notice comes first, in the answer's language with the German
original beside it, and again as `_meta.conditionNote`, which an assistant is asked to
show verbatim; the structured result says `"planningOnly": true`. The list is in the
order of kind and street, never of distance, and says when the source was last read
and the date the publisher gives its data. Düsseldorf's file is the city's own list of
its stationary speed and red-light enforcement; Köln's tables are measuring sites and
are said as such, and Aachen's is a log of this year's mobile checks for the town as a
whole.
*Edited: the German notice cut after its first sentence, and the URIs omitted.*
</details>

<details>
<summary><b>⚡ "Which fast chargers near Leipzig are open around the clock and take a card?"</b> — <code>find_charging_station</code> with <code>place: "Leipzig"</code>, <code>min_power_kw: 150</code>, <code>conditions: ["open247", "card"]</code>, <code>limit: 3</code>, <code>language: "en"</code></summary>

```text
Charging around Leipzig (within 10 km, ≥ 150 kW, open 24/7, card at the charger), nearest first, sites wholly out of order last:
1. Friedrich-Ebert-Str. 51, 04109 Leipzig (Stadtwerke Leipzig GmbH) — 1.1 km, CCS2, up to 170 kW, no status data, per charging point register
2. Hauptmannstr. 6, 04109 Leipzig (Stadtwerke Leipzig GmbH) — 1.3 km, CCS2, up to 150 kW, no status data, per charging point register
3. Am Sportforum 2, 04105 Leipzig (Stadtwerke Leipzig GmbH) — 1.8 km, CCS2, up to 180 kW, no status data, per charging point register
Only a few operators publish live occupancy; "no status data" means unknown, not free.
Price per kWh: not published for any of these sites (in the data we hold).
Charging point register as of 2026-09-01 — chargers as reported by their operators to the Bundesnetzagentur, with no live occupancy and no warranty of accuracy or completeness.
Only the Bundesnetzagentur charging register states these terms; sites that state nothing are left out, not ruled out.

Source: Ladesäulenregister: Bundesnetzagentur.de, CC BY 4.0, bearbeitet (…) · Verwaltungseinheiten: © BKG (2026) dl-de/by-2-0 (…) · As of 03:20
```
New in 2.5.4: the `conditions` argument. Of 657 sites within 10 km, 14 met both terms
and the power (`"sitesMatching": 14`), and the three nearest are listed. Every one of
them comes from the Bundesnetzagentur's register, because no other source states
these terms; a site that states nothing is not offered as matching.
*Not edited, except the URIs.*
</details>

<details>
<summary><b>🚓 "Where is the nearest police station and public toilet in Fulda?"</b> — <code>find_nearby</code> with <code>place: "Fulda"</code>, <code>categories: ["police", "toilets"]</code>, <code>language: "en"</code></summary>

```text
Near Fulda (within 5 km):
- police (within 2.0 km): Stadtwache Fulda - Polizei, police (0.2 km); Stadtwache Fulda - Ordnungspolizei, police (0.2 km); Bundespolizeirevier Fulda, police (0.6 km); Polizeistation Fulda, police (1.8 km); Polizeipräsidium Osthessen, police (1.8 km)
- public toilets (within 2.0 km): öffentliches BWC, toilets (0.1 km); öffentliches BWC, toilets (0.2 km); Rail & Fresh, toilets (0.6 km); Öffentliche Toilette, toilets (0.7 km)

Source: OSM-Standortdaten: © OpenStreetMap-Mitwirkende, ODbL 1.0 (…) · Verwaltungseinheiten: © BKG (2026) dl-de/by-2-0 (…)
```
New in 2.5.4, split in 2.5.5: police and public toilets are two needs, each in its own
radius (2 km here, wider in a village, and the answer says so), up to five each. The
structured result carries them as `needs.police` and `needs.toilets`. The call asked
for a third need, `health`, whose doctors' practices are left out here.
*Edited: the `health` line omitted, the URIs omitted.*
</details>

<details>
<summary><b>🚉 "What leaves from the stops near Köln-Ehrenfeld?"</b> — <code>get_departures</code> with <code>place: "Köln-Ehrenfeld"</code>, <code>language: "en"</code></summary>

```text
The nearest stops around Köln-Ehrenfeld (within 5 km) with their next departures until 04:20:
Köln Ehrenfeld Bf Ehrenfeld (11 m) — stop_id de:05315:14201:2:21:
  03:34 S99 → Beispielstadt Bf, platform 1, +5 min (expected 03:39)
  03:46 S99 → Musterstadt, Bf, platform 2, on time
  03:54 S99 → Beispielburg Bf, platform 1, no forecast
Köln Ehrenfeld Venloer Str./Gürtel (0.1 km) — stop_id de:05315:14211:1:11:
  no departure until 04:20
…
Köln Müngersdorf Technologiepark S-Bahn (2.1 km) — stop_id de:05315:13501:7:71:
  03:18 S99 → Musterdorf Bf, platform 2, +4 min (expected 03:22)
  03:31 S99 → Beispielstadt Bf, platform 1, +5 min (expected 03:36)
…
More departures of one stop: get_departures with its stop_id.

Source: Fahrplandaten: DELFI e.V., CC BY 4.0, bearbeitet (…) · Echtzeitdaten: DELFI e.V. via Mobilithek, Datensätze „DELFI-Realtime SIRI ET“ (Bahndaten und 14 Regionen), CC BY-SA, bearbeitet (…) · …
The realtime figures from DELFI GTFS-RT and DELFI SIRI ET are licensed CC BY-SA (share-alike) by their source; we release our adaptation under CC BY-SA 4.0 (…): anyone who passes them on, or builds something on them, must release the result under the same licence and with this attribution.
```
New in 2.5.4: a `place` (or `lat`/`lon`) instead of a stop. The answer is the place
page's card in words: the nearest stops of each kind, three departures for the nearest
stop that has any and two for each other, in the next hour, each with the `stop_id`
to ask about one stop in full. It was asked at 03:20 Berlin time, so most of the city's
stops had nothing before 04:20. Asked this way, `limit`, which applies to one named
stop, is refused with a sentence saying so.
*Edited: three of the eight stops shown, the line naming what "timetable" means and
the URIs omitted.*
</details>

<details>
<summary><b>🅿️ "Which car parks in Trier have spaces?"</b> — <code>find_parking</code> with <code>place: "Trier"</code>, <code>limit: 4</code>, <code>language: "en"</code></summary>

```text
Parking around Trier (within 10 km), nearest first:
1. DE - SWT TR PlazaCarree (8471) — Car park (Parkhaus), 0.2 km, 205 spaces, last reported 112 free, 45.37 % occupied, operator's status: spaces available (as of 2026-11-02 12:58, 14 h 22 min ago), Facilities: not reported
   Nearby per OpenStreetMap (straight line): restaurant 10 m · snack bar 100 m · café 110 m · shop 120 m
   Nearby (straight line): EV charger 22.1 kW, 140 m (Ladenetz)
…
3. DE - SWT TR Hauptmarkt (1257) — Car park (Parkhaus), 0.2 km, 328 spaces, last reported 109 free, 66.77 % occupied, operator's status: spaces available (as of 2026-11-02 12:58, 14 h 22 min ago), Facilities: not reported
…
Source: Parkhäuser und Parkplätze Trier: SWT Anstalt des öffentlichen Rechts der Stadt Trier via Mobilithek, Datensatz „Parkdatenerfassung Stadt Trier statisch (SWT)“, Datenlizenz Deutschland – Namensnennung – Version 2.0 (www.govdata.de/dl-de/by-2-0), Daten verändert (…) · Parkhaus-Belegung Trier: SWT Anstalt des öffentlichen Rechts der Stadt Trier … · …
Where no "free" count is shown the operator publishes no occupancy — it does not mean the site is full.
```
New in 2.5.4: the Stadtwerke Trier's car parks, Trier's first parking source. At 03:20
the newest reading was from the afternoon before, so every count says "last reported"
with its age instead of passing as current. The charger named beside each site is
credited to ladenetz.de, one of smartlab's four charging publications that ended on
2026-10-19: at server 2.5.5 a site no other feed carried still answered with its
place, plugs and power, dated, and never with a status; since server 2.5.6 such a site
no longer answers ([SOURCES.md](SOURCES.md)).
*Edited: two of the four sites shown, OpenStreetMap's own car-park list and its
notice omitted, the source line shortened.*
</details>

<details>
<summary><b>🚦 "Is the A07 clear right now?"</b> — <code>check_autobahn_traffic</code> with <code>roads: ["A07"]</code>, <code>limit: 3</code>, <code>language: "en"</code></summary>

```text
"roads": ["A7"]
"counts": {"jams":0,"warnings":0,"closures":12,"roadworks":88,"announcedClosures":18,"announcedRoadworks":115,"announcedWarnings":0,"announcedFrom":"2026-11-02T05:00:00.000Z"}
"ampel": {"lamp":"red","scope":"road","reasonsTotal":122} — full closure · full closure · police/Land message: animals on the road · 10 × a junction ramp closed · 20 × DWD warning Level 1 of 4 — Wetterwarnung (the DWD's own name; our translation: weather warning) (FROST), placement on the road by ViaFrei · slippery road forecast (road-weather station Hittistetten Bruecke) · …
{"kind":"closure","title":"A7, AS Bispingen bis AS Garlstorf, km 44,5-37,0, Grundinstandsetzung","gist":"Closure on the A7; since 2026-10-13, until 19:00, whole measure until 2028-10-29.","entry":{"where":{"kind":"at","junction":{"name":"Egestorf","number":"41","type":"AS"},"land":{"name":"Lower Saxony"}},"impact":[{"code":"ramp_closed"}]}}
…
Source: Verkehrsdaten: Autobahn GmbH des Bundes (https://verkehr.autobahn.de) · Datenbasis: Deutscher Wetterdienst, zusammengefasst (…) · … · Verkehrsmeldungen Schleswig-Holstein: Landesmeldestelle Polizei Schleswig-Holstein via Mobilithek, Open Data (freie Nutzung) (…) · Arbeitsstellen kürzerer Dauer auf Autobahnen (geplant): Die Autobahn GmbH des Bundes | MIA via Mobilithek, eingeschränkte Nutzung, kostenfrei (…) · …
The road-weather station data are unverified point measurements and do not reflect conditions on a road section; … Planned short-duration roadworks are planned at short notice and often changed; …
```
New in 2.5.2: `"A07"` is read as the A7 (`"roads": ["A7"]`), by the same rule the
site search uses for "A 7", "BAB 7" or "Autobahn 7". The schema of this tool takes
`A` and a number, with or without a space; the site search also takes the longer
spellings. At four in the morning the A7 had no jam, but its light was red for two
full closures and an animal on the road, and 18 closures were announced from 06:00
Berlin time (`announcedFrom` is UTC). Times in the structured result are UTC unless
they carry their own offset, as `gist` and `entry` do.
*Edited: the three events cut to the first one, its `entry` shortened to where and
impact, the reason list, the police/Land messages and the planned short-duration
works shortened, the event identifiers and most of the source line omitted.*
</details>

<details>
<summary><b>⚡ "Where can I charge at 150 kW or more near Weinsberg?"</b> — <code>find_charging_station</code> with <code>place: "Weinsberg"</code>, <code>min_power_kw: 150</code>, <code>limit: 3</code>, <code>language: "en"</code></summary>

```text
{"name":"VOLLERT STATION HYC","operator":"ChargePoint","address":"Stadtseestraße 12, 74189 Weinsberg","distanceKm":0.7,"connectors":["CCS2"],"maxPowerKw":150,"powerClass":"hpc","pricePerKwh":0.595,"availability":{"unknown":2,"total":2}}
{"operator":"ENBW","address":"Am Autobahnkreuz 9-13, 74189 Weinsberg","distanceKm":1.7,"connectors":["CCS2"],"maxPowerKw":300,"powerClass":"hpc","pricePerKwh":0.79,"availability":{"unknown":4,"total":4}}
{"operator":"ENBW","address":"Am Autobahnkreuz 2, 74248 Ellhofen","distanceKm":1.8,"connectors":["CCS2"],"maxPowerKw":300,"powerClass":"hpc","pricePerKwh":0.79,"availability":{"stale":24,"total":24},"staleStatusAsOf":"2026-11-01T07:39:10Z"}
…
Source: Ladepunkte: Eco-Movement via Mobilithek, CC BY 4.0, bearbeitet (…) · Ladepunkte: EnBW AG via Mobilithek, CC BY 4.0, bearbeitet (…) · Ladepunkt-Verfügbarkeit: EnBW AG via Mobilithek, CC BY 4.0, bearbeitet (…) · Verwaltungseinheiten: © BKG (2026) dl-de/by-2-0 (…)
```
The two EnBW sites stand on the street named after the Weinsberger Kreuz, beside
the interchange. `powerClass` is the class the charging card prints beside each site
since 2.5.2: `ac` up to 22 kW, `dc` above that, `hpc` from 150 kW. No operator here published a live status that
night: the first two sites say `unknown`, which is never free, and the third
reports 24 points whose last status, from the morning before (08:39 Berlin time),
is older than its feed's window, so it is shown as possibly out of date.
*Edited: one line per site with the address object written as one line, the
per-point list, the site identifiers and the source feed fields omitted, and the
source line shortened.*
</details>

<details>
<summary><b>📍 "Chargers in Weinsberg" — from a phone that is in Hamburg</b> — <code>find_charging_station</code> with <code>place: "Weinsberg"</code>, <code>lat: 53.5511</code>, <code>lon: 9.9937</code>, <code>language: "en"</code></summary>

```text
"isError": true
"_meta": {"errorCode":"invalid_input","errorReason":"place_and_coords"}
The place "Weinsberg" is 492 km from lat/lon — further than the 15 km searched here. Ask the person which one they mean, and pass only the place OR lat+lon.
```
New in 2.5.2: a place and a coordinate may come together. Within the tool's search
reach of each other the coordinate answers and the place is its label; 492 km apart,
as here, the call is refused with the distance, and `_meta.errorReason` names the
rule. The same tool given `lat` without `lon` answers `"errorReason":"half_coordinate"`
and "lat and lon go together: give both, or give place instead."
*Not edited.*
</details>

<details>
<summary><b>🚆 "When does the next train leave Hamburg Hbf?"</b> — <code>get_train_departures</code> with <code>station: "Hamburg Hbf"</code>, <code>language: "en"</code></summary>

```text
{"line":"ICE 200","destination":"Hamburg-Altona","plannedAt":"…T16:22:00Z","delayMin":30,"platform":"13","place":"track"}
{"line":"S3","destination":"Hamburg-Neugraben","plannedAt":"…T16:46:00Z","delayMin":4,"platform":"3","place":"track"}
{"line":"ICE 1275","destination":"Berlin Gesundbrunnen","plannedAt":"…T16:51:00Z","delayMin":0,"platform":"8","place":"track"}
{"line":"RE1","destination":"Büchen","plannedAt":"…T16:55:00Z","delayMin":0,"platform":"7A-D","place":"track"}
"capped": {"shown":10,"more":13}, "interchange": U1, U2, U3, U4 and the buses, with their own departures
…
Source: Fahrplandaten: Deutsche Bahn AG, DB API Marketplace, CC BY 4.0, bearbeitet (…) · Bahnhofsdaten: Deutsche Bahn AG, DB API Marketplace, CC BY 4.0, bearbeitet (…) · … · Echtzeitdaten: DELFI e.V. via Mobilithek, CC BY-SA, bearbeitet (…)
The DELFI GTFS-RT realtime entries are licensed CC BY-SA (share-alike) by their source; we release our adaptation under CC BY-SA 4.0 (…): anyone who passes them on, or builds something on them, must release the result under the same licence and with this attribution.
```
New in 2.5.0: the RE1's platform "7A-D" — track 7, sections A to D, written without
a space — is read as a track (`"place": "track"`), so the English answer says "platform
7A-D" and the German one "Gleis 7A-D". Before 2.5.0 such a row fell through as
plain text. Times are UTC in the structured result: the ICE 200, planned at 17:22
Berlin, was expected at 17:52, 30 minutes late. The U-Bahn departures of the
interchange come in a list of their own, and because the realtime is DELFI's, the
answer carries the share-alike sentence.
*Edited: four of the ten departures shown, one line each, the station's other
fields and the full attribution omitted.*
</details>

<details>
<summary><b>🚊 "Wann fährt die nächste Stadtbahn ab Hannover Kröpcke?"</b> — <code>get_departures</code> with <code>stop: "Hannover Kröpcke"</code>, <code>limit: 8</code>, <code>language: "en"</code></summary>

```text
Departures from Hannover Kröpcke — timetable with realtime, 06:55 to 07:55:
06:56 metro 91 → Beispielstadt Süd, platform #3/SB, on time
06:56 metro 94 → Beispielstadt Ost, platform #5/SB, on time
06:56 metro 97 → Beispielstadt West, platform #1/SB, on time
06:57 metro 91 → Musterstadt, platform #4/SB, +3 min (expected 07:00)
06:57 bus 900 → Beispielstadt Musterplatz, stand Bus18, on time
06:57 bus 920 → Beispielstadt Nord, stand Bus17, on time
06:57 metro 94 → Musterdorf, platform SB6, on time
06:57 metro 97 → Beispielstadt Mitte, platform #2/SB, +2 min (expected 06:59)
… and 148 more in the window.
…
Source: Fahrplandaten: DELFI e.V., CC BY 4.0, bearbeitet (…) · … · Echtzeitdaten: DELFI e.V. via Mobilithek, CC BY-SA, bearbeitet (…) · Echtzeitdaten: DELFI e.V. via Mobilithek, Datensätze „DELFI-Realtime SIRI ET“ (Bahndaten und 14 Regionen), CC BY-SA, bearbeitet (…) · As of 06:55
The realtime figures from DELFI GTFS-RT and DELFI SIRI ET are licensed CC BY-SA (share-alike) by their source; we release our adaptation under CC BY-SA 4.0 (…): anyone who passes them on, or builds something on them, must release the result under the same licence and with this attribution.
```
New in 2.4.5: the Stadtbahn and the buses carry a live figure. In the structured
result seven of these eight departures have `"source": "delfi_siri_et"`, DELFI's SIRI ET,
which since 2.4.5 includes fourteen regional feeds that carry buses, trams and the
Stadtbahn as well as trains, and one has
`"source": "delfi_rt_tu"`, the GTFS-RT Trip Updates. Each departure gets one figure,
from the feed whose call agrees with where it is going; a departure no live feed
covers says "timetable". The same question about Bremen Hauptbahnhof also credits
VBN's Connect timetable and realtime, which answer for Niedersachsen and Bremen since
2.4.5. Live figures from DELFI are share-alike, and the answer says so in a sentence
of its own.
*Edited: the stop id for `watch_situation` and the stops read with it, the
administrative-units credit, the line on where the realtime comes from and how far
the timetable reaches, and the URIs omitted.*
</details>

<details>
<summary><b>🚦 "How is the A3 right now?"</b> — <code>check_autobahn_traffic</code> with <code>roads: ["A3"]</code>, <code>language: "en"</code></summary>

```text
A3 — traffic light red: full closure (and 109 more reasons).
A3, road-wide: 11 jams, 4 closures, 104 roadworks sites; plus police/Land messages: 3 jams, 6 restrictions, 8 roadworks sites, 6 reports; announced from 18:00: 49 closures, 110 roadworks sites — As of 16:01. Traffic state at 127 measuring sites (NRW, as of 15:58): 29 standstill, 5 slow, 29 heavy, 64 free-flowing; standstill or slow near Bonn/Siegburg, Duisburg-Wedau, Köln-Dellbrück; …
• Traffic jam (Stau): A3, end of the jam 2.7 km past AS Beispiel-Nord, about 10.0 km long, growing (about 8.9 km 17 min ago), since 15:39, +57 min — between junction Beispiel-Nord and junction Beispiel-Süd, towards Musterstadt — Provider text (German): "A3 | Beispiel-Nord - Beispiel-Süd · Beispielstadt -> Musterstadt — […] Angespannte Verkehrslage […] …"
• Traffic jam (Stau): A3, end of the jam 0.8 km past AS Beispiel-Ost, about 6.6 km long, since 15:25, +18 min — between junction Beispiel-Ost and junction Beispiel-West, towards Beispielburg — …
…
Source: Verkehrsdaten: Autobahn GmbH des Bundes (https://verkehr.autobahn.de) · Verkehrslage Nordrhein-Westfalen: © Die Autobahn GmbH des Bundes 2026 — GeoNutzV, Daten verändert (…) · TMC Location Code List (LCL 22.0): Bundesanstalt für Straßenwesen (BASt), CC BY 4.0 (…), bearbeitet (…) · …
```
And the first jam's `entry` in the structured result, new in 2.4.1 (the map links
shortened):

```json
"entry": {
  "where": { "kind": "pair",
    "from": { "name": "Köln-Mülheim", "number": "25", "type": "AS" },
    "to": { "name": "Leverkusen-Zentrum", "number": "24", "type": "AS" },
    "town": { "name": "Leverkusen", "ags": "05316000" },
    "land": { "ags": "05", "name": "North Rhine-Westphalia" },
    "placedBy": "ViaFrei" },
  "direction": { "kind": "toward", "toward": "Frankfurt" },
  "when": { "from": "2026-10-27T15:39+01:00", "to": null, "running": true, "moreWindows": 0 },
  "impact": [ { "code": "jam" } ],
  "what": { "kind": "Traffic jam (Stau)", "measure": null, "terms": [] },
  "at": { "lat": 51.00005, "lon": 7.01323 },
  "maps": { "osm": "https://www.openstreetmap.org/?mlat=51.00005&mlon=7.01323…", "google": "…" }
}
```
Every jam, closure and works site of the three road tools carries the same five
answers: where (the junction pair, the town and the Land), which way, when, what it
means for a driver and what the work is. `where` places the entry's own point (`at`,
here the end of the jam, 2.7 km past Leverkusen-Zentrum) between the two junctions
around it, while the publisher's title above names the whole stretch the jam covers.
An assistant can say where, which way and since when without parsing the publisher's
text, and link the map.
*Edited: the condition notes that open the answer, the rest of the first jam's
provider text, the third jam, the short-duration works listed after it, and most of
the source line omitted.*
</details>

<details>
<summary><b>⚡ "Is there an EnBW charger with 150 kW or more in Stuttgart?"</b> — <code>find_charging_station</code> with <code>place: "Stuttgart"</code>, <code>operator: "EnBW"</code>, <code>min_power_kw: 150</code>, <code>language: "en"</code></summary>

```text
Charging around Stuttgart (within 10 km, ≥ 150 kW, operator EnBW), nearest first, sites wholly out of order last:
1. Rotebühlstr. 30, 70178 Stuttgart (ENBW) — 0.7 km, CCS2, up to 300 kW, 0.79 €/kWh, status from 2026-10-24 02:22 — possibly out of date
2. Keplerstraße 7, 70174 Stuttgart (ENBW) — 0.7 km, CCS2, up to 300 kW, 0.79 €/kWh, status from 2026-10-24 04:47 — possibly out of date
3. Am Neckartor 2, 70190 Stuttgart (ENBW) — 1.5 km, CCS2, up to 300 kW, 0.79 €/kWh, no status data
…
Only a few operators publish live occupancy; "no status data" means unknown, not free.

Source: Ladepunkte: EnBW AG via Mobilithek, CC BY 4.0, bearbeitet (…) · Ladepunkt-Verfügbarkeit: EnBW AG via Mobilithek, CC BY 4.0, bearbeitet (…) · …
```
New in 2.4.3: `operator` and `max_power_kw`. Spellings of one brand match together
(the register's "ENBW" above), and the structured result says how many of the radius's
sites the filter kept (`sitesMatching` 10 of `sitesInRadius` 1,580 here). Where no
site matches, the answer says how many it looked at and suggests widening the radius
or dropping the filter. A status older than its feed's own window is shown with its
time, never as free.
*Edited: two more sites, the site ids for `watch_situation` and most of the source
line omitted.*
</details>

<details>
<summary><b>🚇 "What leaves Berlin Alexanderplatz now?"</b> — <code>get_train_departures</code> with <code>station: "Berlin Alexanderplatz"</code>, <code>language: "en"</code></summary>

```text
Departures from Berlin Alexanderplatz (next 60 minutes):
16:02 S9 → Flughafen BER (S-Bahn), platform 3, on time
16:03 S9 → Berlin-Spandau (S), platform 4, on time
16:05 S3 → Berlin Charlottenburg (S), platform 4, on time
…
U-Bahn, Stadtbahn and tram at this station (DELFI timetable; realtime where DELFI GTFS-RT reports it):
16:01 tram M4 → S Hackescher Markt (Berlin) (per timetable, platform Pos. 11)
16:01 U5 → U Hönow (Berlin) (per timetable, platform 2 (U5))
16:02 U2 → S+U Pankow (Berlin) (per timetable, platform 2 (U2))
…
Lines here: metro: U2, U5, U8 · tram: M4, M5, M6 · bus: 025, 060, 065, 070, 100, 157, 170, 200, …

Source: Fahrplandaten: Deutsche Bahn AG, DB API Marketplace, CC BY 4.0, bearbeitet (…) · Bahnhofsdaten: Deutsche Bahn AG, DB API Marketplace, CC BY 4.0, bearbeitet (…) · Fahrplandaten: DELFI e.V., CC BY 4.0, bearbeitet (…) · Haltestellendaten: DELFI e.V. (zentrales Haltestellenverzeichnis), CC BY 4.0, bearbeitet (…) · As of 16:00
```
New in 2.4.3: a railway station that is also an interchange lists its U-Bahn,
Stadtbahn and trams below the trains, from the timetable with realtime where the feed
reports it, and names every line that calls there. One question about the station
answers for all of it.
*Edited: seven more trains, seven more U-Bahn and tram departures and most of the bus
lines omitted.*
</details>

<details>
<summary><b>🅿️ "Which car parks in Konstanz still have spaces?"</b> — <code>find_parking</code> with <code>place: "Konstanz"</code>, <code>kind: "car_park"</code>, <code>language: "en"</code></summary>

```text
Parking around Konstanz (within 10 km), nearest first:
1. Fischmarkt — Car park (Parkhaus), 0.2 km, 161 spaces, 15 free, 90.68 % occupied, operator's status: almost full (as of 15:52), Facilities: not reported
   Nearby per OpenStreetMap (straight line): restaurant 30 m · shop 30 m · café 40 m · snack bar 120 m · toilet 210 m
2. Altstadt — Car park (Parkhaus), 0.3 km, 359 spaces, 15 free, 95.82 % occupied, operator's status: almost full (as of 15:52), Facilities: not reported
3. Marktstätte — Car park (Parkhaus), 0.4 km, 277 spaces, 93 free, 66.43 % occupied, operator's status: spaces available (as of 15:52), Facilities: not reported
4. Augustiner / Karstadt — Car park (Parkhaus), 0.4 km, reported closed (as of 2026-10-22 14:12, 122 h 48 min ago), Facilities: not reported
5. Benediktinerplatz — Car park (Parkhaus), 0.7 km, 40 spaces, last reported 16 free, 60 % occupied, operator's status: spaces available (as of 2026-10-22 14:12, 122 h 48 min ago), Facilities: not reported
…
Source: Parkhäuser Konstanz: Stadt Konstanz via Mobilithek, Datensatz „Parkdaten Stadt Konstanz statisch“, CC BY 4.0, bearbeitet (…) · Parkhaus-Belegung Konstanz: Stadt Konstanz via Mobilithek, Datensatz „Parkdaten Stadt Konstanz dynamisch“, CC BY 4.0, bearbeitet (…) · OSM-Standortdaten: © OpenStreetMap-Mitwirkende, ODbL 1.0 (…) · …
Where no "free" count is shown the operator publishes no occupancy — it does not mean the site is full.
```
New in 2.4.2 and 2.4.3: the city of Konstanz's own car-park feed (Wiesbaden's joined
in the same release), and every figure as the operator publishes it, with the
operator's status beside it. Rows 4 and 5 show the honest part: their last reading is
five days old, so they say "reported closed" and "last reported" with the time, and
are never presented as current. MobiData BW's bundle carries some of the same lots;
a lot both publish is listed once.
*Edited: the nearby lines of rows 2 to 5, the chargers near each site, the
OpenStreetMap notice and car-park list, and most of the source line omitted.*
</details>

<details>
<summary><b>🚚 "How full are the lorry parks along the A9?"</b> — <code>find_parking</code> with <code>road: "A9"</code>, <code>kind: "truck"</code>, <code>language: "en"</code></summary>

```text
Parking along the A9:
…
2. 24-TOTAL Autohof Leipzig Flughafen — Lorry parking (Lkw-Parkplatz), 151 spaces, 151 of them for lorries, no occupancy published, Facilities: not reported
3. Aral Autohof Bad Berneck — Lorry parking (Lkw-Parkplatz), 220 spaces, 120 of them for lorries, no occupancy published, Facilities: not reported
…
Truck-parking occupancy (Toll Collect, SID) is given only after accepting ViaFrei's terms of use, section 2 (https://viafrei.de/en/terms#sid); […]. The lorry parks above are therefore listed without it.

Source: Verkehrsdaten: Autobahn GmbH des Bundes (https://verkehr.autobahn.de) · LKW-Parken: © Lkw-Parken BAB Deutschland / Bundesministerium für Verkehr (BMV) 2026 — GeoNutzV, Daten verändert (…) · …
```
New in 2.4.3. The Toll Collect Stellplatz-Informationsdienst publishes the occupancy
of the motorway rest areas, and its terms require that everyone who receives the
figures is bound by them. So the figures follow only on an explicit yes: the answer comes
at once with the lorry parks and one short question, the assistant puts it to the user,
and after a yes it repeats the call with `accept_terms`; one yes holds for the session. Or
the user states it in the settings of their own connection
([Accepting terms once](README.md#accepting-terms-once)). This capture came from an earlier version,
which named the figures' terms without a question. An assistant must never accept for the
user.
*Edited: three more lorry parks, the nearby lines, the OpenStreetMap notice, the
line saying the list is in name order, most of the source line and the closing
sentence on missing free counts omitted.*
</details>

<details>
<summary><b>🚦 "Is the A7 clear right now?"</b> — <code>check_autobahn_traffic</code> with <code>roads: ["A7"]</code>, <code>language: "en"</code></summary>

```text
A7 — traffic light red: full closure (and 146 more reasons).
A7, road-wide: 6 jams, 12 closures, 101 roadworks sites; plus police/Land messages: 18 restrictions, 3 roadworks sites, 2 reports; announced from 2026-10-26 07:00: 28 closures, 132 roadworks sites — As of 15:04. Delay per direction: Fulda → Würzburg +23 min (1 jam); Hamburg → Hannover +32 min (2 jams); Hannover → Hamburg +21 min (2 jams); Würzburg → Fulda +7 min (1 jam). +1 more in the structured result.
• Traffic jam (Stau): A7, end of the jam 0.6 km past Beispiel-Rast, about 3.6 km long, growing (about 3.1 km 27 min ago), since 13:01, +23 min — between Beispiel-Rast and Beispiel-Süd, towards Musterstadt — Provider text (German): "A7 | Beispiel-Rast - Beispiel-Süd · Beispielstadt -> Musterstadt — […] Angespannte Verkehrslage […]"
• Traffic jam (Stau): A7, end of the jam 0.9 km past Beispiel-Kreuz, about 2.6 km long, steady (about 2.4 km 27 min ago), since 13:40, +10 min — between Beispiel-Kreuz and Beispiel-Berge, towards Beispielburg — …
…
Source: Verkehrsdaten: Autobahn GmbH des Bundes (https://verkehr.autobahn.de) · Verkehrsmeldungen der Polizei: Landesbetrieb Straßenbau NRW (VIZ.NRW) via Mobilithek, … · Arbeitsstellen kürzerer Dauer auf Autobahnen (geplant): Die Autobahn GmbH des Bundes | MIA via Mobilithek, eingeschränkte Nutzung, kostenfrei (…) · Datenbasis: Deutscher Wetterdienst, zusammengefasst (…) · As of 15:04
```
The traffic light (since 2.3.9) is one national rule: red for a closure of the
carriageway, a jam of 30 minutes or more, a safety message or a DWD warning of level 3
or above; green only when every source it reads is current and reports nothing. A jam
says where it ends, how long it is, since when and whether it is growing. The short-notice
works of the Autobahn GmbH are listed beside the live situation only while their planned
window holds, and never count towards the light.
*Edited: the condition notes that open the answer (road-weather stations, the
Baden-Württemberg traffic-warning service, the short-duration works), four more jams, the
closures and planned works, and most of the source line omitted.*
</details>

<details>
<summary><b>🚧 "Which roadworks are planned on the A3 this week?"</b> — <code>find_roadworks_ahead</code> with <code>road: "A3"</code>, <code>language: "en"</code></summary>

```text
Planned short-duration roadworks are planned at short notice and often changed; they replace neither a permit for oversize and heavy transports nor the route check before setting off (our translation of the publisher's note).
A3: 28 planned roadworks sites between 2026-10-25 and 2026-11-01. 10 of them are in this answer — raise limit to 20 for the rest. Not current and therefore not used: BASt (roadworks), Autobahn GmbH (roadworks, next 14 days).
• Construction works (Baustelle): A3 — nearest junction: Oberhausen-Lirich (placed by ViaFrei) — 2 of 3 lanes closed, hard shoulder closed — planned 2026-10-24 20:00–2026-10-25 05:00; 2026-10-25 20:00–2026-10-26 05:00; 2026-10-26 20:00–2026-10-27 05:00 (+3 more dates) — Provider text (German): "A3 Beispiel-Bauwerk Fugenabdichtung - A3 Beispiel-Bauwerk Fugenabdichtung; Bauwerksarbeiten"
• Maintenance works (Instandsetzung): A3 — nearest junction: Frankfurt am Main-Flughafen (placed by ViaFrei) — 1 of 3 lanes closed, others restricted — per the plan now 2026-10-25 08:00–18:00 — Provider text (German): "A3 von Beispiel-Nord (AS) nach Beispiel-Kreuz (AK) Fahrbahninstandsetzung - …"
…
Source: Arbeitsstellen kürzerer Dauer auf Autobahnen (geplant): Die Autobahn GmbH des Bundes | MIA via Mobilithek, eingeschränkte Nutzung, kostenfrei (…) · TMC Location Code List (LCL 22.0): Bundesanstalt für Straßenwesen (BASt), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), bearbeitet (…) · As of 14:53, unchanged since 14:37
```
New in 2.3.21: the Autobahn GmbH's short-duration works (AkD), the night and day
closures it plans at short notice. Each is listed with the windows the publisher states,
a series of nights as separate windows, "planned" until a window opens and "per the plan
now" inside it, and never as a closure that has begun. The publisher's note goes with
every answer that carries one. This answer also shows the honest gap: two other
roadworks sources were not current at that moment, so the answer names them and does
not use them.
*Edited: eight more sites and the planning-data note at the end omitted.*
</details>

<details>
<summary><b>🏗️ "Roadworks on the B49 this week?"</b> — <code>find_roadworks_ahead</code> with <code>road: "B49"</code>, <code>language: "en"</code></summary>

```text
B49: 14 roadworks sites between 2026-10-25 and 2026-11-01, 5 of them already begun. None in Niedersachsen, Sachsen, Thüringen, Baden-Württemberg, Bayern, Mecklenburg-Vorpommern or Nordrhein-Westfalen — all 14 in Hessen. 10 of them are in this answer — raise limit to 20 for the rest.
• Construction works (Baustelle) (Hessen): B49 — 1 of 2 lanes closed, phase 2026-08-24 until 2026-11-27 — 2026-08-21 until 2026-11-27 — Provider text (German): "Limburg a.d. Lahn-Linden; Bauwerksarbeiten"
• Lane management (Verkehrsführung) (Hessen): B49 — 1 of 1 lanes restricted, all open, phase 2026-10-13 until 2026-11-09 — 2026-10-12 until 2026-11-10 — Provider text (German): "Limburg-Gießen; Auf-/Abbau Verkehrsführung"
• Maintenance works (Instandsetzung) (Hessen): B49 — planned 2026-10-26 08:00–17:00 — Provider text (German): "Limburg a.d. Lahn-Leun; Arbeiten an Schutzeinrichtungen"
…
Source: Arbeitsstellen Hessen: Hessen Mobil (Daten verändert) via Mobilithek, GeoNutzV (https://mobilithek.info/) · As of 14:35
```
New in 2.3.21: Hessen Mobil's works on Bundes-, Landes- and Kreisstraßen, and the
Landesbetrieb Straßenbau NRW's works off the motorways. The credit is the source note
GeoNutzV prescribes, "Hessen Mobil (Daten verändert)", with its link.
*Edited: seven more sites and the closing note naming the covered Länder omitted.*
</details>

<details>
<summary><b>⚡ "Where can I charge in Krautheim?"</b> — <code>find_charging_station</code> with <code>place: "Krautheim, Hohenlohekreis"</code>, <code>language: "en"</code></summary>

```text
Charging around Krautheim (within 10 km), nearest first, sites wholly out of order last:
1. Krautheim - Ladesäule Krautheim, Götzstraße  47, 74238 Krautheim (Regioladen+ GmbH & Co. KG) — 0.6 km, Type 2, up to 22 kW, 0.62 €/kWh net, 2 of 2 free (as of 15:04)
2. Uferweg 12, 74238 Krautheim (Rüdinger Spedition GmbH) — 0.8 km, CCS2, up to 400 kW, no status data, per charging point register (4 charging units)
3. Krautheim — 0.8 km, CCS2/Type 2, up to 400 kW, 0.48 €/kWh, occupied, 18 without status (as of 14:39)
…
Only a few operators publish live occupancy; "no status data" means unknown, not free.
…
Source: Ladepunkte: chargecloud GmbH via Mobilithek, CC0 1.0 (…) · … · Ladepunkte: ELU Mobility via Mobilithek, Open Data (freie Nutzung) (…) · Ladepunkt-Verfügbarkeit: ELU Mobility via Mobilithek, Open Data (freie Nutzung) (…) · …
```
New in 2.3.23: ELU Mobility's charging park at Krautheim, up to 400 kW, answers with its
live status: row 3, the park's 26 points, with the status the operator publishes. Row 2
is the Bundesnetzagentur's register at the same spot, which never carries a status. eliso, TC-Backend and Chargepool joined in the same release.
A "Krautheim" alone asks which one: there are three.
*Edited: two more sites, the site ids for `watch_situation`, the price and register
notes and most of the source line omitted.*
</details>

<details>
<summary><b>🌬️ "Is there a weather warning for Kiel?"</b> — <code>check_weather_warnings</code> with <code>language: "en"</code></summary>

```text
2 official notices for Kiel, highest level 1 of 4:

1. Level 1 of 4 — Wetterwarnung (the DWD's own name; our translation: weather warning) — Wind gusts (WINDBÖEN)
   Area: Stadt Kiel (warn cell 801002000)
   Valid: from 2026-10-24 04:00 until 2026-10-24 12:00
   Official DWD wording in English (the DWD's own text), reproduced unaltered:
   „Official WARNING of WIND GUSTS“
   „There is a risk of wind gusts (level 1 of 4).
Max. gusts: < 60 km/h; Wind direction: south then south-west“
   For the drive: Gusts can push vehicles sideways; take particular care on bridges, in woodland and when overtaking lorries.
…
Quelle: Deutscher Wetterdienst (https://www.dwd.de/copyright; Lizenz: CC BY 4.0, …) · …
```
New in 2.3.17 and 2.3.18. The warning text is the DWD's own English, unaltered, so it
keeps the DWD's Quellenvermerk. The level name stays German ("Wetterwarnung") with our
gloss beside it, because a German official level has no official English name. The
driving sentence is ours. On viafrei.de, where the DWD has no English text and in the
other twenty languages, the card shows the German original as the binding text beside
our labelled translation.
*Edited: the road-weather condition note that opens the answer, two DWD lines on the
level and its CAP fields, the hazard text, the second warning, the road-surface
forecast and most of the source line omitted.*
</details>

<details>
<summary><b>🔌 "Where can I charge near Hamburg Hbf?"</b> — <code>find_charging_station</code> with <code>language: "en"</code></summary>

```text
Charging around Hamburg Hbf (within 10 km), nearest first, sites wholly out of order last:
1. Heidi-Kabel-Platz, 20099 Hamburg — 0.2 km, Type 2, up to 22 kW, 0.50 €/kWh, 3 of 4 free (as of 00:19) (2 charging units)
2. Mönckebergstr. 1, 20095 Hamburg (E.ON Drive Infrastructure) — 0.3 km, CCS2, up to 150 kW, no status data, per charging point register
3. Borgesch 1, 20099 Hamburg (Hamburger Energiewerke) — 0.3 km, Type 2, up to 22 kW, no status data, per charging point register; CCS2/Type 2, up to 50 kW, no status data, per charging point register (2 charging units)
4. Hühnerposten 14, 20097 Hamburg — 0.4 km, Type 2, up to 22 kW, 0.50 €/kWh, status from 2026-10-23 20:01 (4 h 19 min ago) — possibly out of date
…
```
New in 2.3.15: the charge points of one site that differ only in their momentary status
are one line ("3 of 4 free"), and a site that its operator names only by a code is named
by its address. A status older than its feed's own window is shown with its time and
"possibly out of date", never as free.
*Edited: two more sites, the site ids for `watch_situation` and the source line
omitted.*
</details>

<details>
<summary><b>🌿 "Do I need an emission sticker for Hannover?"</b> — <code>get_driving_rules</code> with <code>topic: "lez"</code>, <code>language: "en"</code></summary>

```text
Low-emission zone and plaque — Hannover:
Hannover: the Umweltzone Hannover was lifted on 22.02.2024 according to the Umweltbundesamt; no plaque is needed there any more — the signs on the spot still decide.
…
Source: Verkehrsregeln: ViaFrei, eigene Zusammenstellung aus amtlichen Quellen (…) · Umweltzonen in Deutschland: Umweltbundesamt, Datenlizenz Deutschland – Namensnennung – Version 2.0, bearbeitet (…)
Reviewed 2026-09-19 · Informational, not legal advice.
```
New in 2.3.14: the zone list follows the Umweltbundesamt's list of 2026-10-22, with 35
zones in force and 23 lifted. A lifted zone is said as lifted, with its date, instead of
"no zone".
*Edited: the general rules on plaques and fines and the links in the source line
omitted.*
</details>

<details>
<summary><b>🚦 "Is the A7 clear right now?"</b> — <code>check_autobahn_traffic</code> with <code>roads: ["A7"]</code>, <code>language: "en"</code></summary>

```text
A7 — traffic light red: full closure (and 156 more reasons).
A7, road-wide: 3 jams, 1 warning (accident, hazard etc.), 13 closures, 128 roadworks sites; announced from 09:00: 26 closures, 125 roadworks sites — As of 08:47. Delay per direction: Flensburg → Hamburg +72 min (2 jams); Hannover → Hamburg +11 min (1 jam). +1 more in the structured result.
• Traffic jam (Stau): A7, end of the jam 2.0 km past AS Beispiel-Nord, about 3.9 km long, steady (about 3.9 km 13 min ago), since 07:03, +47 min — between junction Beispiel-Nord and junction Beispiel-Süd, towards Musterstadt — Provider text (German): "A7 | Beispiel-Nord - Beispiel-Süd · Beispielstadt -> Musterstadt — […] Angespannte Verkehrslage […]"
…
```
New in 2.3.9 (the traffic light) and 2.3.5 (the jam's end, length, trend and the
delay per direction). The light follows one national rule: red for a closure of the
carriageway, a jam of 30 minutes or more, a safety message, a DWD warning of level 3
or above or a closed bridge; yellow for a shorter jam, roadworks, a closed ramp, a
lower warning or a source we cannot see right now; green only when every source is
current and reports nothing, and even then the answer says it is no guarantee of a
clear road. The structured result lists each reason with its source, and groups
roadworks and closed ramps ("11 × a junction ramp closed").
*Edited: the end of the provider text, the other entries and the source line
omitted.*
</details>

<details>
<summary><b>🚿 "Rastplatz mit Dusche an der A7?"</b> — <code>find_parking</code> with <code>road: "A7"</code>, <code>facilities: ["shower"]</code></summary>

```text
Parken an der A7:
1. Aalbek — Lkw-Parkplatz, 207 Plätze, davon 89 für Lkw, keine Belegungsdaten veröffentlicht, Ausstattung laut Herausgeber: WC · Dusche · Tankstelle · Picknickplatz · Spielplatz
   In der Nähe laut OpenStreetMap (Luftlinie, Erreichbarkeit nicht geprüft): Imbiss 110 m · Restaurant 120 m · Café 130 m
   In der Nähe (Luftlinie, Erreichbarkeit nicht geprüft): Ladesäule 350 kW, 50 m (IONITY)
2. Allgäuer Tor Ost — Lkw-Parkplatz, 95 Plätze, davon 28 für Lkw, keine Belegungsdaten veröffentlicht, Ausstattung laut Herausgeber: WC · Dusche · Trinkwasser · Picknickplatz
   In der Nähe laut OpenStreetMap (Luftlinie, Erreichbarkeit nicht geprüft): Restaurant 30 m · Café 40 m
…
Nur Anlagen, deren Herausgeber Dusche angibt. 194 von 447 Anlagen hier nennen überhaupt eine Ausstattung — bei den übrigen ist sie unbekannt, nicht ausgeschlossen.
```
New in 2.3.10. "Ausstattung laut Herausgeber" is what the site's own publisher
states, and only that answers the filter. The two "In der Nähe" lines are what
OpenStreetMap and the charging register show close by, in a straight line and with
access not checked: they are listed for the driver and never counted as the site's
own. The last line says how many sites state any amenity at all, so a short list is
not mistaken for "no showers on the A7". An OpenStreetMap row carries the ODbL offer
(see [SOURCES.md](SOURCES.md#and-one-that-applies-if-you-get-an-openstreetmap-derived-result-back)).
*Edited: three of five sites, the ODbL lines, a note on the order of the list and the
source line omitted.*
</details>

<details>
<summary><b>🚆 "Does an ICE leave Tübingen Hbf in the next hour?"</b> — <code>get_train_departures</code> with <code>categories: ["ICE"]</code>, <code>language: "en"</code></summary>

```text
No ICE train leaves Tübingen Hbf in the next 60 minutes.
12 other trains of another type leave in the window and are not listed.
The DELFI timetable names no product for long-distance trains, so it cannot tell whether any ICE train runs.
Station asked: Tübingen Hbf (station number 8000141).
```
New in 2.3.11 and 2.3.12. An empty board now says what it checked: how many trains
of other types leave, whether the DELFI timetable lists a train either, and here
that the timetable cannot tell an ICE from another train, so it is not asked to.
Where the timetable files a rail replacement bus near the station, the answer names
it. When DB's board cannot be read at all, the next planned train answers instead of
an error, marked as planned.
*Edited: the source line omitted.*
</details>

<details>
<summary><b>🅿️ "Park and ride near Berlin-Wannsee?"</b> — <code>find_parking</code> with <code>kind: "park_and_ride"</code>, <code>language: "en"</code></summary>

```text
Parking around Berlin-Wannsee (within 10 km), nearest first:
1. Wannsee P1 — Park and ride (P+R), 0.2 km, 33 spaces, free of charge, no occupancy published, Facilities: not reported
   Nearby per OpenStreetMap (straight line): shop 190 m · restaurant 210 m · snack bar 230 m
   Nearby (straight line): EV charger 3.7 kW, 10 m (Ubitricity)
2. Potsdam Hauptbahnhof - Parkhaus Bahnhofspassagen — Park and ride (P+R), 8.2 km, 1392 spaces, no occupancy published, Facilities: not reported
…
```
Berlin's park-and-ride register (Land Berlin, with the surrounding area from VBB)
answers now. It had had no successful read when SOURCES.md was last compared, at
server 2.2.14. "Facilities: not reported" is said as unknown.
*Edited: the remaining sites, the ODbL lines and the source line omitted.*
</details>

<details>
<summary><b>🏠 "Heisfeldr Straße 10, Leer"</b> (a typo) — <code>find_address</code>, <code>language: "en"</code></summary>

```text
I do not find "Heisfeldr Straße 10, Leer" in the OpenStreetMap address data: addresses are mapped in Leer (Ostfriesland), Lower Saxony, but none on a street of this name.
Streets there with a similar name: Heisfelder Straße (26789 Leer (Ostfriesland)) — 114 mapped addresses.
```
New in 2.3.2. A near miss says whether the town or only the street is missing from
the map, and suggests the similar streets nearby with how many addresses each holds.
*Edited: the source line omitted.*
</details>

<details>
<summary><b>🛣️ "Which detours are signed near Hamburg Hbf?"</b> — <code>check_road_status</code> with <code>place</code>, <code>limit: 3</code>, <code>horizon_days: 1</code></summary>

```text
Hamburg Hbf: 1 jam report, 176 closures, 291 restrictions, 2 planned roadworks sites, 13 current roadworks sites per BASt — window until 2026-10-21.
I do not hold federal and Land roads (Bundes-, Landes-/Staatsstraßen) for Hamburg: for those, this answer is no all-clear.
Measured traffic state (Hamburg, BVM (traffic state), as of 06:00) within 10 km: 952 segments: jammed traffic: 3, slow traffic: 35, dense traffic: 914 — nearest segment (jammed traffic or slow traffic) 1.1 km away, main road; the source does not list free-flowing segments — a segment it does not list is flowing or not measured.
Counted traffic within 1.0 km (BVM counting sites (Hamburg)): counting site 0330, cross-section 4 (0.1 km), 05:30–05:45: no cross-section total (not every direction counted); by direction: west to east 37 · counting site 0331, cross-section 3 (0.2 km), 05:30–05:45: 53 motor vehicles; by direction: northeast to southwest 34, southwest to northeast 19. Further cross-sections in reach: 2. A count is a volume per quarter hour, not a statement about congestion or free flow.
• Traffic jam (Stau) A1: Provider text (German): "A1 | Beispiel-Tunnel - Beispielbrücke · Beispielstadt -> Musterstadt" (since 05:26; +10 min; 7.6 km away)
…
Signed motorway detours nearby (signs 460/455): U 26 (nearest section: Bürgerweide; 1.3 km); U 85 (nearest section: Heidenkampsweg; 1.3 km) — signage context, not a route recommendation
Signal installations nearby (16 within 500 m): 11 at junctions, 5 at pedestrian crossings; nearest: Mönckebergstraße/Steintorwall (0.1 km)
```
New in 2.2.12 (the counts) and 2.2.13 (the detours and the signal installations).
A detour is named by its number and its nearest street, and always as the signs
you will see, never as a route we recommend. A bus registration at a signal is
counted only where the city records one, and a zero is never said.
*Edited: the first line (a note that one roadworks source is 13 days old), two of
three entries, the sources that answered and the source line omitted.*
</details>

<details>
<summary><b>🅿️ "Where can I park on the street near Hamburg Rathaus?"</b> — <code>find_parking</code></summary>

```text
Parking around Hamburg, Rathaus (within 10 km), nearest first:
1. Europa-Passage — Car park (Parkhaus), 0.2 km, 690 spaces, no occupancy published
2. Alter Wall / BUCERIUS-Passage — Car park (Parkhaus), 0.3 km, 210 spaces, 95 free (as of 06:00)
3. Große Reichenstraße — Car park (Parkhaus), 0.3 km, 850 spaces, 488 free (as of 06:06)
…
On-street parking bays nearby (the city's register) (168 bays within 300 m): Rathausstraße (for disabled badge holders; 1 bay; 0.1 km); Rathausstraße (electric vehicles charging only Mon–Sat 09:00–20:00; at most 180 min; 1 bay; 0.1 km); Rathausstraße (pay and display; 2 bays; 0.1 km) — the city publishes no occupancy — whether a bay is free is not known; the signs on site apply
```
New in 2.2.13. The bays come from the Landesbetrieb Verkehr's register of public
parking space: a street's bays under one rule set are one line, with the rule, the
hours and the maximum stay. Stopping bans and personal disabled bays are never
counted or offered. The same answer also lists the city's coach places, with the
city's own remark quoted, and the OpenStreetMap car parks in a block of their own.
*Edited: two car parks, the OpenStreetMap and coach blocks and the source line
omitted.*
</details>

<details>
<summary><b>🚛 "Which height limits are there for lorries at Köln Dom?"</b> — <code>check_road_status</code> with <code>vehicle: "lorry"</code></summary>

```text
Lorry restrictions within 5 km of Dom, Köln (NRW.Mobidrom (SEVAS)): 387 — No lorries 177, Height limit 121, Cycle street 46, Weight limit 38, No hazardous goods 2, Length limit 2, No vehicles 1. Nearest:
- No lorries — Marzellenstraße, Köln (0 km)
- Cycle street — Trankgasse, Köln (0.1 km)
- Height limit 4 m — Tunisstraße, Köln (0.2 km)
Lorry priority routes: 4 in range, the nearest 0.2 km away.
Lorry restrictions within 5 km of Dom, Köln (Stadt Köln): 26 — Height limit 21, Weight limit 3, No lorries 2. Nearest:
- Height limit 4 m — Tunisstraße, Unterführung Komödienstraße, direction “Norden” (0.2 km)
- Height limit 3.8 m — Nord-Süd-Fahrt, Unterführung Schildergasse, direction “Süden” (0.7 km)
- Height limit 4 m — Nord-Süd-Fahrt, Unterführung Cäcilienstraße, direction “Norden” (0.8 km)
Lorry route network (Stadt Köln, as of 2014-01-01), nearest section: secondary lorry connection for deliveries 0.2 km (Tunisstr., Ursulastr., Victoriastr.); primary lorry connection 1.3 km (Holzmarkt, Zu-/Abfahrt Severinsbrücke, Severinsbrücke); …
These lorry entries come from our database derived from “SEVAS (NRW.Mobidrom)” (ODbL 1.0; its geometry comes from OpenStreetMap). We send a complete machine-readable copy (CSV) under the ODbL 1.0 free of charge on request – contact details in the Impressum on viafrei.de.
```
New in 2.2.9 and 2.2.10. Each publisher gets its own nearest lines, so the city's
per-direction heights are no longer crowded out by SEVAS's. A SEVAS restriction
drawn on several road segments is counted and named once.
*Edited: the end of the network line, the closing line and the source line omitted.*
</details>

<details>
<summary><b>🚫 "Where are the lorry bans in Dresden?"</b> — <code>check_road_status</code> with <code>vehicle: "lorry"</code></summary>

```text
Lorry restrictions within 5 km of Dresden Altmarkt (Landeshauptstadt Dresden): 1 — No lorries 1. Nearest:
- No lorries over 3.5 t (sign 253) (0 km); additional sign „Dienstleister, Anlieferer und Wohnmobile frei“
Lorry route network (Landeshauptstadt Dresden), nearest section: lorry priority route 1.6 km. This is the network the city routes lorry traffic over; later rules, such as through-traffic bans, are not shown in it — not an all-clear: the signs on site apply.
Current closures and roadworks: the same question without vehicle.

As of 03:41 · Source: Lkw-Verbotszonen: Landeshauptstadt Dresden (Quelle: Geodaten Sachsen), Datenlizenz Deutschland – Namensnennung – Version 2.0 (…), bearbeitet (…) · Lkw-Vorrangroutennetz: Landeshauptstadt Dresden (Quelle: Geodaten Sachsen), … · …
Lorry bans are shown here as information, not legal advice: only the signs on site say whom and when a ban binds.
```
New in 2.2.10. The city's ban zone is one ban, stated as the city's record states
it; the additional sign is quoted in German, as it is signed. The last line is the
condition note that travels with every such answer as `_meta.conditionNote`.
*Edited: the source URIs shortened to (…).*
</details>

<details>
<summary><b>🏗️ "Can my heavy transport go through Hamburg Hbf?"</b> — <code>check_road_status</code> with <code>vehicle: "lorry"</code></summary>

```text
Lorry restrictions around Hamburg Hbf: no data. We hold them only where a publisher publishes them (so far NRW.Mobidrom for North Rhine-Westphalia, ivm for the Frankfurt RheinMain region, VMZ Bremen for Bremen and Stadt Köln and Landeshauptstadt Dresden, each for its own city area) — this is not an all-clear.
Oversize and heavy transport network (Landesbetrieb Verkehr Hamburg), nearest section 0.4 km (Kreuzweg, Steindamm, Deichtorplatz) — an aid for the application in VEMAGS, no permit.
Current closures and roadworks: the same question without vehicle.
…
The oversize and heavy transport network helps with an application in VEMAGS and is no permit: an oversize or heavy transport needs its own permit or authorisation (§ 29(3), § 46(1) StVO), and the signs on site apply. The network is the LBV's compilation of the routes most often needed; it names no permitted dimensions, weights or axle loads, and the route a transport may take is the one its permit sets.
```
New in 2.2.10. "No data" for the restrictions is said as what it is, and the
network is never presented as a permission.
*Edited: the source line omitted.*
</details>

<details>
<summary><b>♿ "Is Frankfurt Konstablerwache step-free?"</b> — <code>check_station_facilities</code></summary>

```text
2 of 14 reported facilities at Frankfurt (Main) Konstablerwache are out of service. Counted are the facilities DB reports for this station. The platform details are from DB's station data, as of 2026-10-19. …
…
Platforms at Frankfurt (Main) Konstablerwache per DB's station data: 2 of 2 step-free. The station as a whole: step-free, wheelchair accessible.
Platform 2 (Bahnsteig Gleis 2): step-free · wheelchair accessible · platform height 96 cm · tactile guidance · level boarding into the train: unknown
Platform 3 (Bahnsteig Gleis 3): step-free · wheelchair accessible · platform height 96 cm · tactile guidance · level boarding into the train: unknown

Traffic signals within 300 m: 6, 3 of them with an acoustic signal for blind pedestrians: Konstabler Wache/Kurt-Schumacher-Straße (60 m); Berliner Straße/Battonstraße/Kurt-Schumacher-Straße (240 m); Battonstr./Klingerstr./Stoltzestr. (270 m)
```
New in 2.2.9 (the platforms, from DB InfraGO's station inventory) and 2.2.10 (the
acoustic signals, from Stadt Frankfurt am Main). "Unknown" is said as unknown, never
as no. A tram or U-Bahn stop named with its city, such as "Stuttgart
Charlottenplatz", is answered as that stop, with the sentence that we hold no lift
status and no survey for it where that is so.
*Edited: the rest of the first line, the fourteen escalator lines and the source
line omitted.*
</details>

<details>
<summary><b>🌿 "Is Essen Hbf inside the low-emission zone?"</b> — <code>get_driving_rules</code> with <code>place</code></summary>

```text
Low-emission zone and plaque — Essen Hbf:
Essen Hbf lies inside the Umweltzone Essen (Umweltzone).
Required: the green plaque (emission group 4). You can buy it at vehicle registration offices, TÜV/DEKRA/GTÜ/KÜS and approved garages on presentation of the vehicle registration document (part I). (Umweltbundesamt, Umweltzonen in Deutschland; not confirmed: exactly which cities belong to the Ruhr zone today — check the source)
Zone boundary last read on 2026-10-19.
…
```
New in 2.2.10, for Essen and Bochum. The point is checked against the city's own
polygon, credited "Umweltzone: Datenquelle: Stadt Essen – opendata.essen.de,
Datenlizenz Deutschland – Namensnennung – Version 2.0, bearbeitet", with the
Umweltbundesamt's agreeing zone credited beside it.
*Edited: the general rules that follow and the source line omitted.*
</details>

<details>
<summary><b>🇬🇧 "Is the A59 closed anywhere?"</b> — <code>check_autobahn_traffic</code> with <code>language: "en"</code>, and the <code>gist</code> of each entry</summary>

```text
A59, road-wide: 0 jams, 12 closures, 22 roadworks sites; announced from 10:00: 3 closures, 17 roadworks sites — As of 06:09. Traffic state at 53 measuring sites (NRW, as of 06:08): 4 slow, 5 heavy, 44 free-flowing; standstill or slow near Düsseldorf-Garath, Monheim, Richrath.
• Closure (Sperrung): A59, since 2026-10-05 00:00, until 2026-10-23 12:00 (whole measure until 2031-12-23) — Provider text (German): "A59 Ausbau AK Beispiel - AS Beispiel-Nord · AK Beispiel (aus Richtung Beispiel-Hafen) — Zeitraum dieser Bauphase: […] Ende: 23.10.26 um 12:00 Uhr …"
…

structuredContent.events[0].gist:
Closure on the A59; since 2026-10-05, until 2026-10-23 12:00, whole measure until 2031-12-23.
```
New in 2.2.8 and 2.2.9. The gist is built only from fields we already parse (kind,
road, junctions, direction, length, limits, dates, distance), so it never
translates the publisher's words. For a works in phases it ends with the current
phase and names the whole measure's end as such. A German answer carries no gist.
*Edited: two entries and the source line omitted; the gist is quoted from the
structured result.*
</details>

<details>
<summary><b>🧯 A call that fails says why — <code>_meta.errorCode</code></b></summary>

```text
find_parking {place: "Xyzzyqwertstadt"}
→ isError: true · _meta.errorCode: "not_found"
  I do not know "Xyzzyqwertstadt". Name a town, a district or a stop — or pass lat/lon.

check_autobahn_traffic {road: "A59"}   (the argument is "roads", a list)
→ isError: true · _meta.errorCode: "invalid_input"
  MCP error -32602: Input validation error: Invalid arguments for tool check_autobahn_traffic: Invalid input: expected array, received undefined at roads
```
New in 2.2.13. Every error result carries one code from a closed list of seven
(`invalid_input`, `not_found`, `out_of_coverage`, `unavailable`, `limit_reached`,
`timeout`, `internal`), so a client can tell "ask differently" from "try later"
without reading the sentence.
*Edited: shown as the two results' fields, not as the raw JSON-RPC frames.*
</details>

<details>
<summary><b>🚚 "Darf der Lang-Lkw auf die A7?"</b> — <code>check_road_status</code> with <code>vehicle: "long_lorry"</code></summary>

```text
The A7 is listed in the long-lorry positive network:
- BASt extract, amending ordinance no. 13, network as of uebw. 2025q2: 180 sections, 965.8 km
- Hamburg's field-trial network, as of 2015: 29 sections, 39.5 km
What binds is the Annex to § 2(1) of the LKWÜberlStVAusnV, not this extract.
Current closures and roadworks: the same question without vehicle.

As of 06:43 · Source: Lang-Lkw-Netz: Bundesanstalt für Straßen- und Verkehrswesen (BASt), Positivnetz Lang-LKW (Auszug Bundesfernstraßen), CC BY 4.0 (…), bearbeitet (…) · Lang-Lkw-Netz Hamburg (Feldversuch 2015): Freie und Hansestadt Hamburg, Behörde für Verkehr und Mobilitätswende, (BVM), Datenlizenz Deutschland – Namensnennung – Version 2.0 (www.govdata.de/dl-de/by-2-0), Daten verändert (…)
The data make no claim to be complete or correct. They have no legal or official meaning either. The data are not suitable for navigation or similar purposes (our translation of the publisher's notice).
```
New in 2.2.6. The "As of" time is when the files were last read: the network is
published as a release, not live. The last line is BASt's own notice. It travels
with every such answer as `_meta.conditionNote`, and your assistant should show it.
*Edited: the source URIs shortened to (…).*
</details>

<details>
<summary><b>🌉 "Which height limits are there for lorries in Bremen?"</b> — <code>check_road_status</code> with <code>vehicle: "lorry"</code></summary>

```text
Lorry restrictions within 5 km of Bremen (VMZ Bremen): 31 — Height limit 19, Weight limit 12. Nearest:
- Height limit “Tiefer 4,0m” (0.3 km)
- Weight limit “aktuell nicht für die Nutzung schwerer Lkw empfohlen” (no value stated, the signs on site apply) (0.3 km)
- Weight limit “Wilhelm-Kaisen-Brücke: >16t” (0.4 km)
- Weight limit “Bgm.-Smidt-Brücke-Brücke: >30t” (0.7 km)
- Height limit “Gustav-Deetjen-Tunnel: 3,1m” (0.9 km)
- Height limit “Parkallee (Remberti-Tunnel): 3,5m” (0.9 km)
…
VMZ Bremen's heights and weights are shown as published (read on 2026-10-19). Only the signs on site are binding; the data is not for route guidance. A missing entry does not mean there is no restriction.
```
Every height and weight is quoted in the publisher's own words and never turned
into a number of ours. Where the words give no figure, the answer says that no
value is stated.
*Edited: the source line omitted.*
</details>

<details>
<summary><b>🚛 "Gibt es Lkw-Durchfahrtsverbote bei Bielefeld?"</b> — <code>check_road_status</code> with <code>vehicle: "lorry"</code></summary>

```text
Lkw-Beschränkungen im Umkreis von 5 km um Bielefeld (NRW.Mobidrom (SEVAS)): keine verzeichnet. Das ist keine Freigabe: es gilt die Beschilderung vor Ort.
Lkw-Vorrangrouten: 1 im Umkreis, die nächste in 0,1 km.
Diese Lkw-Einträge stammen aus unserer aus „SEVAS (NRW.Mobidrom)“ abgeleiteten Datenbank (ODbL 1.0; die Geometrie stammt aus OpenStreetMap). Eine vollständige, maschinenlesbare Kopie (CSV) unter der ODbL 1.0 senden wir auf Anfrage kostenlos – Kontakt im Impressum auf viafrei.de.
Aktuelle Sperrungen und Baustellen: dieselbe Frage ohne vehicle.

Stand 06:45 · Quelle: Lkw-Navigationsdaten NRW: NRW.Mobidrom GmbH (SEVAS), Datenlizenz Deutschland – Zero – Version 2.0; Geometrie: © OpenStreetMap-Mitwirkende, Open Database License 1.0 (opendatacommons.org/licenses/odbl/1-0/) (…) · Ortsdaten: © GeoNames (CC BY 4.0), bearbeitet (…)
```
"None listed" is said as what it is: no restriction is recorded, which does not
clear the road. The third line is the ODbL offer for the SEVAS rows (see
[SOURCES.md](SOURCES.md#and-the-share-alike-lorry-and-stop-access-databases)).
*Edited: the source URIs shortened to (…).*
</details>

<details>
<summary><b>🌿 "Is Marienplatz in Munich inside the low-emission zone?"</b> — <code>get_driving_rules</code></summary>

```text
Low-emission zone and plaque — München Marienplatz:
München Marienplatz lies inside the Umweltzone München (Umweltzone).
Required: the green plaque (emission group 4). You can buy it at vehicle registration offices, TÜV/DEKRA/GTÜ/KÜS and approved garages on presentation of the vehicle registration document (part I). (Umweltbundesamt, Umweltzonen in Deutschland; not confirmed: whether an additional diesel ban applies and to which Euro classes — check the source)
Zone boundary last read on 2026-10-19.
…
```
The point is checked against the city's own zone polygon. München's line,
"Datenquelle: dl-de/by-2-0: Landeshauptstadt München – opendata.muenchen.de
(bearbeitet)", is credited beside our rules text.
*Edited: the general rules that follow and the source line omitted.*
</details>

<details>
<summary><b>🚦 "How is the traffic around Bonn right now?"</b> — <code>check_road_status</code></summary>

```text
Note: the source "Arbeitsstellen auf deutschen Autobahnen (BASt)" has not republished since 2026-10-06 (12 days) — information from it may be out of date.
Bonn: 5 jam reports, 46 closures, 844 restrictions, 0 planned roadworks sites, 14 current roadworks sites per BASt — window: right now.
I do not hold federal and Land roads (Bundes-, Landes-/Staatsstraßen) for North Rhine-Westphalia: for those, this answer is no all-clear.
Measured traffic state (City of Bonn, Amt 66 (traffic state), as of 07:25) within 10 km: 111 segments: risk of congestion: 2, increased traffic load: 10, normal traffic volume: 68, not measured: 31 — nearest segment (risk of congestion) 1.3 km away.
• Traffic jam (Stau): Provider text (German): "A555 Bonn Richtung Köln, zwischen Rodenkirchen und Kreuz Köln-Süd, 1 km Stau" (since 06:26; 18.5 km away)
…
```
The fourth line is the city's own measurement, new in 2.2.6, in the city's own
class names. "Not measured" is never counted as free. The first line comes from
2.2.4: a source that has stopped republishing is named in the answer instead of
being passed off as current.
*Edited: the remaining entries and the source line omitted.*
</details>

<details>
<summary><b>♿ "Is there a free disabled parking bay near Dortmund's Hansastraße?"</b> — <code>find_parking</code> with <code>kind: "disabled_badge"</code></summary>

```text
Disabled-badge bays on the street around Dortmund (within 10 km), nearest first:
1. Hansastraße 9, 44137 Dortmund — 0.2 km, free (sensor, 06:45)
2. Hansastraße 20-22, 44137 Dortmund — 0.2 km, free (sensor, 06:54)
3. Gerberstraße 5, 44135 Dortmund — 0.2 km, no current sensor reading (last 2026-10-18 19:12)
…
Within the radius: 175 disabled-badge bays with a sensor, 62 reported free and 19 occupied; the rest have no current reading.
For holders of a disabled parking permit only. "No current sensor reading" means unknown, not free.

As of 06:54 · Source: Parksensoren Dortmund: Stadt Dortmund (Dortmunder Systemhaus – Smart City), Open Data Dortmund, Datenlizenz Deutschland – Zero – Version 2.0 (…) · …
```
New in 2.2.4. A sensor's state counts for three hours after the city's newest
message. After that it is unknown, and unknown is never free.
*Edited: two of five lines and most of the source line omitted.*
</details>

<details>
<summary><b>🛗 "Is Tübingen Hbf step-free?"</b> — <code>check_station_facilities</code></summary>

```text
2 of 2 reported facilities at Tübingen Hbf are out of service. Counted are the facilities DB reports for this station. Lifts at stops of the city's transport operator (tram, light rail, underground) are not included — I hold no live data on them for this station.
Lift zu Gleis 1/13: out of service — under construction
Lift zu Gleis 2/3/12: out of service — under construction

Step-free access, from the Baden-Württemberg survey (BFRK, Tübingen Hbf): 7 platforms, 1 with a tactile guidance strip; 3 lifts, narrowest door 99 cm, cabins at least 94 cm wide and 220 cm deep; 5 ramps, steepest 6.1 %; 11 staircases. Unchecked raw survey data, file dated 2026-09-18. It says nothing about whether a lift is working now.
…
```
DB's live lift states come first. The survey block is new in 2.2.5, and it says
what is built, not what works.
*Edited: the source line omitted.*
</details>

<details>
<summary><b>🚧 "Is there anything on the roads around Alsdorf?"</b> — <code>check_road_status</code></summary>

```text
Alsdorf (05334004): no jams reported, 1 closure, 12 restrictions, 0 planned roadworks sites — window until 2026-10-20.
I do not hold federal and Land roads (Bundes-, Landes-/Staatsstraßen) for North Rhine-Westphalia: for those, this answer is no all-clear.
• Roadworks (Baustelle) A4: Provider text (German): "Instandsetzung Beispiel-Grenze - AK Beispiel · AK Beispiel (aus Richtung Beispiel-Land) nach A4 — Zeitraum dieser Bauphase: Beginn: 25.08.26 um 09:00 Uhr, Ende: 01.12.26 um 15:00 Uhr, (Ende der Gesamtmaßnahme: 01.12.2…" (2026-08-25)
• Roadworks (Baustelle) A544: Provider text (German): "A544 | Beispiel-West - Beispiel-Ost · Autobahnkreuz Beispiel -> Beispielstadt (Beispielplatz) — Zeitraum dieser Bauphase: Beginn: 17.10.26 um 05:00 Uhr, Ende: 16.10.27 um 05:00 Uhr, (Ende der Gesamtmaßnahme: 16.10.2…" (2026-10-17)
…
```
The second line is new in 2.1.23: where no source covers a road class in that Land,
the answer says so instead of letting "no jams" read as an all-clear. The same line
is on the place's road card on viafrei.de.
*Edited: the remaining entries and the source line omitted.*
</details>

<details>
<summary><b>🔌 "Where can I charge around Würselen?"</b> — <code>find_charging_station</code></summary>

```text
Charging around Würselen (05334036) (within 10 km), nearest first:
1. Würselen - Lehnstraße, Lehnstraße 27, 52146 Würselen (Ladenetz) — 0.1 km, Type 2, up to 22.1 kW, 0.50 €/kWh net, status from 2026-10-15 17:37 — possibly out of date (2 charging units)
2. Würselen Rathaus, Rathausstraße 2, 52146 Würselen (Ladenetz) — 0.2 km, Type 2, up to 22.1 kW, 0.41 €/kWh net, status from 13:19 — possibly out of date (2 charging units)
…
Only a few operators publish live occupancy; "no status data" means unknown, not free.

As of 18:38 · Source: Ladepunkte: e-clearing.net (smartlab Innovationsgesellschaft mbH) via Mobilithek, CC0 1.0 (…) · Ladepunkt-Verfügbarkeit: e-clearing.net (smartlab Innovationsgesellschaft mbH) via Mobilithek, CC0 1.0 (…) · …
```
One line per place, each saying how many charging units it holds; since 2.1.23 a
publisher's many records of one car park are one place. A status too old to vouch
for is said with its time, never as free.
*Edited: three of five lines, the site ids and most of the source line omitted.*
</details>

<details>
<summary><b>🛣️ "Which full closures are planned on the A7 in the next seven days?"</b> — <code>check_road_status</code></summary>

```text
A7: 27 closures, 188 restrictions, 1 planned roadworks site, 44 current roadworks sites per BASt — window until 2026-10-21.
• Closure (Sperrung): Provider text (German): "A7 | Beispiel-Nord - Beispiel-Süd · Beispielstadt -> Musterstadt — Die Arbeitsstelle gilt in diesen Zeiträumen: 20.10.26 21:00 bis 21.10.26 05:30 Uhr., (Ende der Maßnahme:…"
• Closure (Sperrung): Provider text (German): "A7 | Beispiel-West - Beispiel-Ost · Musterstadt -> Beispielstadt — Die Arbeitsstelle gilt in diesen Zeiträumen: 14.10.26 22:00 bis 15.10.26 05:30 Uhr., 15.10.26 22:00 bis 16…" — signed detour (U 12) for AS Beispiel-West – AS Beispiel-Ost, route as published by the Verkehrsministerium BW (German): "AS Aalen/Westhausen - B 29 - B 19 - L 1084 - AS Aalen/Oberkochen" — signage context, not a route recommendation
• Closure (Sperrung): Provider text (German): "A7 Beispiel-Süd (AS) Sperrung wg. Gehölzarbeiten · Beispielstadt -> Musterstadt — Die Arbeitsstelle gilt in diesen Zeiträumen: 19.10.26 von 09:00 bis 15:00 Uhr, (Ende der Maßnahme: 21.10.26)"
…
Sources that answered: Autobahn GmbH, BASt (roadworks), BAB traffic messages, Landesmeldestelle Schleswig-Holstein (police traffic messages), Verkehrsministerium BW (signed detours).

As of 22:38 · Source: Verkehrsdaten: Autobahn GmbH des Bundes (…) · Arbeitsstellen: Bundesanstalt für Straßen- und Verkehrswesen (BASt) via Mobilithek, CC BY 4.0, bearbeitet (…) · …
```
Each closure in its publisher's words with its night-time windows, and the signed
detour where Baden-Württemberg publishes one. The planned full closures on the
[A7 page](https://viafrei.de/en/autobahn/a7) are the same question asked by the
page itself, so the two cannot disagree.
*Edited: seven of ten entries, the count of further entries, two notes and most of the source line omitted.*
</details>

<details>
<summary><b>🚚 "Wann ist der nächste Lkw-Fahrverbotstag?"</b> — <code>get_driving_rules</code></summary>

```text
Regeln in Deutschland — Sonntags- und Feiertagsfahrverbot für Lkw:
• Nächster Fahrverbotstag: Sonntag, 18. Oktober, 0–22 Uhr, bundesweit. (Kalender nach § 30 Abs. 3 und 4 StVO, Feiertage geprüft am 2026-10-08)
• Sonntags und an Feiertagen dürfen Lkw über 7,5 t sowie Lkw mit Anhänger von 0 bis 22 Uhr nicht fahren. (§ 30 Abs. 3 StVO)
• Für Pkw, Wohnmobile und Transporter unter 7,5 t gilt das Verbot nicht — der Sonntag ist für sie ein normaler Fahrtag. (§ 30 Abs. 3 StVO)
…
• Ein Feiertag nur einzelner Länder ist nur dort ein Fahrverbotstag: Am 31. Oktober gilt das Lkw-Verbot von 0 bis 22 Uhr in den neun genannten Ländern; in Baden-Württemberg, Bayern, Berlin, Hessen, Nordrhein-Westfalen, Rheinland-Pfalz und im Saarland ist der Tag kein Feiertag nach § 30 Abs. 4 — außer er fällt auf einen Sonntag. (§ 30 Abs. 3 und 4 StVO)
…
Stand 19.09.2026 · Quelle: Verkehrsregeln: ViaFrei, eigene Zusammenstellung aus amtlichen Quellen (StVO, StVZO, 35. BImSchV, StVG, EmoG, AFIR); jede Aussage mit Quelle und Prüfdatum — informativ, keine Rechtsberatung / … (…)
```
The answer now opens with the next ban day, dated, before the rule itself, and a
holiday kept only in some Länder names them. The motorway pages print the same
calendar for the Länder each motorway crosses.
*Edited: the list of holidays and four further rules omitted, and the English half of the source line cut.*
</details>

<details>
<summary><b>⚡ "Where is a charger with 150 kW or more in Kassel?"</b> — <code>find_charging_station</code></summary>

```text
Charging around Kassel (within 10 km, ≥ 150 kW), nearest first:
2. Kassel, Germany - Zentrum, Neue Fahrt 9, 34117 Kassel (Tesla, Inc.) — 0.2 km, CCS2, up to 250 kW, 0.48 €/kWh net, status from 10:01 — possibly out of date, 10 without status
4. Circle K I Kassel Leipziger Strasse 22, 34125 Kassel (Spirii) — 1.2 km, CCS2, up to 400 kW, 0.83 €/kWh, status from 09:30 — possibly out of date
…
Only a few operators publish live occupancy; "no status data" means unknown, not free.
Price per kWh: published for 3 of 5 only; for the others we hold no price.

As of 22:43 · Source: Ladesäulenregister: Bundesnetzagentur.de, CC BY 4.0, bearbeitet (…) · Ladepunkte: Tesla Germany GmbH via Mobilithek, CC0 1.0 (…) · …
```
A status is judged by its feed's own window: one read this morning is shown with
its time as possibly out of date, never as free now. The charging card and the
motorway pages use the same rule.
*Edited: a place key, three of five sites, the watch ids, the register note and most of the source line omitted.*
</details>

<details>
<summary><b>🏢 "Where are SAP's offices in Walldorf?"</b> — <code>find_poi</code></summary>

```text
"SAP" in Walldorf:
1. SAP SE — company, Hasso-Plattner-Ring 7, 69190 Walldorf, Baden-Württemberg, 49.29442, 8.63995
2. SAP WDF01 — commercial building, Dietmar-Hopp-Allee 16, 69190 Walldorf, Baden-Württemberg, 49.29368, 8.64166
3. SAP WDF02 — office building, Dietmar-Hopp-Allee 14, 69190 Walldorf, Baden-Württemberg, 49.29461, 8.64274
4. SAP WDF03 — office building, Robert-Bosch-Straße 34, 69190 Walldorf, Baden-Württemberg, 49.29296, 8.64373
5. SAP WDF04 — office building, Dietmar-Hopp-Allee 15a, 69190 Walldorf, Baden-Württemberg, 49.29421, 8.64443
…

23 matches, 1–10 shown — the next with cursor="10".

OpenStreetMap data as of 2026-10-06

As of 22:44 · Source: OSM-Standortdaten: © OpenStreetMap-Mitwirkende, ODbL 1.0 (…)
```
A company's buildings, each with its address and point, from OpenStreetMap,
which is also why the answer carries the ODbL line.
The answer says how many matched and how to fetch the next page.
*Edited: five of ten entries and the source URIs cut to `…`.*
</details>

<details>
<summary><b>📫 "What is at Hasso-Plattner-Ring 7 in Walldorf?"</b> — <code>find_address</code></summary>

```text
"Hasso-Plattner-Ring 7, Walldorf" — 2 mapped objects at this address:
1. Hasso-Plattner-Ring 7, 69190 Walldorf, Baden-Württemberg — 49.29448, 8.63670
   (2 OpenStreetMap objects of this address, up to 145 m apart, shown as one point: outline, usually the building (OSM way; point = its centre))
2. Hasso-Plattner-Ring 7, 69190 Walldorf, Baden-Württemberg — 49.29438, 8.63978 — outline, usually the building (OSM way; point = its centre) — 224 m from point 1
The 2 points lie up to 224 m apart — further than 150 m, so not one door mapped twice; probably several buildings under this house number.

Mapped at this address in OpenStreetMap:
- SAP WDF21 — office building
- SAP WDF19 — office building
- SAP SE — company

As of 22:44 · Source: OSM-Standortdaten: © OpenStreetMap-Mitwirkende, ODbL 1.0 (…)
```
The address, the buildings mapped under it (and how far apart they are, so
"two buildings" is not mistaken for "one door mapped twice"), and the companies
and buildings OpenStreetMap places there.
*Edited: the note on another Walldorf, the data date and the source URIs cut.*
</details>

<details>
<summary><b>🚦 "Is there a jam in Berlin right now?"</b> — <code>check_road_status</code></summary>

```text
Berlin (11000000): 1 jam report, 247 closures, 267 restrictions, 10 planned roadworks sites — window until 2026-10-16.
• Slow traffic (Stockender Verkehr): Provider text (German): "A100 Stadtring Berlin, Wilmersdorf Richtung Neukölln, zwischen Gradestraße und Tunnel Ortsteil Britz, 0,8 km stockender Verkehr" (since 12:35; 6.6 km away)
• Roadworks (Baustelle): Provider text (German): "Karl-Liebknecht-Straße (Mitte) — Richtung Brandenburger Tor in Höhe Spandauer Straße Baustellenfläche für eine Hochbaustelle, Fahrbahn auf einen verschwenkten…" (2026-03-26–2027-09-30)
• Roadworks (Baustelle): Provider text (German): "Gertraudenstraße (Mitte) — in beiden Richtungen zwischen Spittelmarkt und Fischerinsel Brückenprüfung, Fahrbahn auf zwei Fahrstreifen verengt, Gewichtsbeschrän…" (2023-04-27–2028-03-31)
• Closure (Sperrung): Provider text (German): "Rosenthaler Straße (Mitte) — in beiden Richtungen zwischen Hackescher Markt und Sophienstraße Gleisbauarbeiten, Vollsperrung für Kfz-Verkehr" (2026-09-18–2026-10-20)
…
Sources that answered: Autobahn GmbH, BASt (roadworks), VIZ.NRW / NMS, Senatsverwaltung Berlin (traffic messages).

As of 22:34 · Source: Verkehrsdaten: Autobahn GmbH des Bundes (…) · … · Verkehrsmeldungen Berlin: Senatsverwaltung für Mobilität, Verkehr, Klimaschutz und Umwelt Berlin via Mobilithek, Datenlizenz Deutschland – Namensnennung – Version 2.0 (www.govdata.de/dl-de/by-2-0), Daten verändert (…) · …
```
One jam, not dozens: a lane narrowed for a building site is roadworks, however
the police message is filed, and the one queue on the A100 is the jam.
*Edited: six of ten entries, the radius notes, the other sources of the source line and its URIs omitted.*
</details>

<details>
<summary><b>💧 "Where can I fill up a hydrogen lorry near Hamburg?"</b> — <code>find_hydrogen_station</code></summary>

```text
Hydrogen stations for trucks/buses near Hamburg (within 50 km), nearest first:
1. Hamburg - Schnackenburgallee — 5.5 km · Schnackenburgallee 12, 22525 Hamburg · 350 bar truck/bus, 700 bar car · opening hours: not published (unknown) · record last changed 2026-10-13 (today)
2. Hamburg - Flughafen — 7.9 km · Weg beim Jäger 193, 22335 Hamburg · 700 bar car, 350 bar truck/bus · opening hours: not published (unknown) · record last changed 2026-10-13 (today)
3. Hamburg - Großmoorbogen — 10.0 km · Großmoorbogen 1, 21079 Hamburg · 350 bar truck/bus, 700 bar car · opening hours: not published (unknown) · record last changed 2026-10-13 (today)
No live availability, price or operating status is published — check that the station is working before you drive.

As of 14:50 · Source: Wasserstofftankstellen: H2 Mobility Deutschland GmbH & Co. KG via Mobilithek, CC BY 4.0, bearbeitet (…) · Ortsdaten: © GeoNames (CC BY 4.0), bearbeitet (…)
```
Only the stations with a 350 bar pump for lorries and buses, because the question
was about a lorry. It names what the publisher does not say, opening hours
included, and never guesses that a station is working.
*Edited: the two source URIs cut to `…`.*
</details>

<details>
<summary><b>🚧 "Welche Baustellen gibt es in Bremen?"</b> — <code>check_road_status</code></summary>

```text
Bremen: 4 jam reports, 151 closures, 119 restrictions, 8 planned roadworks sites — window until 2026-10-16.
• Slow traffic (Stockender Verkehr): Provider text (German): "A1 Osnabrück Richtung Bremen, zwischen Dreieck Stuhr und Bremen-Arsten, 4 km stockender Verkehr im Baustellenbereich" (since 12:46; +16 min per Autobahn GmbH; 6.2 km away)
• Traffic restriction (Verkehrseinschränkung) (Bremen): Provider text (German): "Einengung der Fahrbahn; Einengung des Geh-/Radweges; Halteverbot;" (2026-06-01–2026-10-31)
• Closure (Sperrung) (Bremen): Provider text (German): "Vollsperrung; Einengung des Geh-/Radweges; Halteverbot;" (2026-08-17–2026-10-16)
…
Sources that answered: Autobahn GmbH, BASt (roadworks), VIZ.NRW / NMS, Bremen traffic management centre (roadworks).

As of 16:14, unchanged since 13:15 · Source: Verkehrsdaten: Autobahn GmbH des Bundes (…) · … · Baustellen Bremen: Verkehrsmanagementzentrale Bremen via Mobilithek, Datenlizenz Deutschland – Namensnennung – Version 2.0 (www.govdata.de/dl-de/by-2-0), Daten verändert (…) · …
```
The motorway jam and the city's own building sites in one answer, each in its
publisher's words and with its dates, and a line naming every source that answered.
*Edited: asked in English; a place key, seven of ten entries, the radius notes and three of five sources omitted.*
</details>

<details>
<summary><b>🅿️ "Wie viele Plätze sind in den Kasseler Parkhäusern frei?"</b> — <code>find_parking</code></summary>

```text
Parking around Kassel (within 10 km), nearest first:
1. Galeria — Car park (Parkhaus), 0.2 km, 210 spaces, 102 free (as of 16:06)
2. Friedrichsplatz — Car park (Parkhaus), 0.2 km, 980 spaces, 579 free (as of 16:06)
3. Kurfürsten Galerie — Car park (Parkhaus), 0.3 km, 560 spaces, 456 free (as of 16:06)
…
As of 16:06 · Source: Parkhäuser Kassel: Stadt Kassel, Straßenverkehrs- und Tiefbauamt via Mobilithek, Datenlizenz Deutschland – Namensnennung – Version 2.0 (www.govdata.de/dl-de/by-2-0), Daten verändert (…) · Parkhaus-Belegung Kassel: Stadt Kassel, Straßenverkehrs- und Tiefbauamt via Mobilithek, … (…) · …
Where no "free" count is shown the operator publishes no occupancy — it does not mean the site is full.
```
The city's live counts, each with the time of its reading.
*Edited: asked in English; a place key, two car parks, the separate OpenStreetMap list and two of four sources omitted.*
</details>

<details>
<summary><b>🚋 "Wann fährt die nächste Bahn ab Köln Neumarkt?"</b> — <code>get_departures</code></summary>

```text
Abfahrten ab Köln Neumarkt — Fahrplan mit Echtzeit, 06:41 bis 07:01:
06:42 Tram 93 → Beispielstadt Nord, Gleis 14, pünktlich
06:43 Tram 97 → Musterdorf West, Gleis 12, Plan
06:44 Tram 96 → Beispielburg Stadthalle, Gleis 14, +2 Min. (voraussichtlich 06:46)
06:45 Bus 946 → Musterstadt Süd, Steig 25, pünktlich
06:47 Tram 98 → Beispielstadt Ost, Gleis 16, +3 Min. (voraussichtlich 06:50)
… und 23 weitere im Fenster.

Stand 06:41 · Quelle: Fahrplandaten: DELFI e.V., CC BY 4.0, bearbeitet (…) · … · Echtzeitdaten: DELFI e.V. via Mobilithek, CC BY-SA, bearbeitet (…)
Die Echtzeitangaben aus DELFI GTFS-RT und DELFI SIRI ET stehen unter CC BY-SA (Share-alike), …
Verspätungen und Ausfälle aus den DELFI-Echtzeitdaten, wo sie vorliegen; mit „Plan“ markierte Zeiten sind Fahrplanzeiten ohne Echtzeitangabe. …
```
Trams and buses with their live delay, from the same national realtime feeds as
the trains. Where no live figure exists the row says **Plan**, never "on time".
*Edited: five of ten rows, the stop id line and two of three sources omitted.*
</details>

<details>
<summary><b>♿ "Are the lifts working at Berlin Hauptbahnhof?"</b> — <code>check_station_facilities</code></summary>

```text
7 of 62 reported facilities at Berlin Hauptbahnhof are out of service. Counted are the facilities DB reports for this station.
Escalator 1.UG - Tram Haltestelle 4: out of service
Lift Gleis 3/4 (C/D) - Gleis 11/12: out of service
Lift Gleis 5/6 (C/D) - Gleis 11/12: out of service
Lift Gleis 1/2 (C/D) - 1.UG - EG: in service
… and 54 more.

As of 06:41 · Source: Aufzüge und Fahrtreppen: Deutsche Bahn AG, DB API Marketplace, CC BY 4.0, bearbeitet (…) · …
```
Each lift and escalator, where it is and whether it works. For anyone with a
wheelchair, a pram or a heavy suitcase, this decides whether a station is usable.
*Edited: four escalator rows omitted, and one source cut to `…`.*
</details>

<details>
<summary><b>🚧 "Are there roadworks on the A7 this week?"</b> — <code>find_roadworks_ahead</code></summary>

```text
A7: 45 roadworks sites per BASt between 2026-10-13 and 2026-10-20: 44 current, 1 planned. 5 of them are in this answer — raise limit to 20 for the rest.
• Construction works (Baustelle): A7 (+15 more sections) — 1 of 2 lanes closed, hard shoulder closed, 80 km/h limit, phase 2026-06-23 until 2026-10-25 — 2023-03-23 until 2028-04-14 — Provider text (German): "A7 zw. Bad Brückenau-Volkers → Bad Brückenau/Wildflecken 1,602 km; Brückenneubau"
• Construction works (Baustelle): A7 (+3 more sections) — 1 of 3 lanes closed, 80 km/h limit — 2023-10-28 until 2026-12-31 — Provider text (German): "A7 zw. Hammelburg → Bad Kissingen/Oberthulba 1,007 km; Brückenneubau"
…
As of 06:17 · Source: Arbeitsstellen: Bundesanstalt für Straßen- und Verkehrswesen (BASt) via Mobilithek, CC BY 4.0, bearbeitet (…)
Planning data from BASt: road sections only, no coordinates and no live delay. For the situation right now, call check_autobahn_traffic.
```
Which junctions each site lies between, what is closed, and until when — and it
says plainly that this is planning data, pointing to the live tool for now.
*Edited: the first and the last two of five sites omitted, and the "unchanged since" note cut from the stand line.*
</details>

<details>
<summary><b>⛽ "Which filling stations are there in Weimar?"</b> — <code>find_fuel_station</code></summary>

```text
I know no filling station from our price data within 5 km of Weimar, … The nearest station with a diesel price is about 19.3 km away — radius_km 20 reaches it. … find_cheapest_fuel can ask the provider which ones are here — new areas one at a time and only a limited number per hour; its answer carries their prices, within about a minute.
More filling stations mapped by OpenStreetMap — we don't have a price for these stations yet:
1. Jet — 1.2 km
2. Star, Rießnerstraße 37, 99427 Weimar — 1.5 km
4. Shell, Rießnerstraße 14, 99427 Weimar — 1.5 km
…
As of 06:41 · Source: Tankstellenpreise: Tankerkönig.de — MTS-K, CC BY 4.0, bearbeitet (…) · OSM-Standortdaten: © OpenStreetMap-Mitwirkende, ODbL 1.0 (…) · …
Hinweis zu den Kraftstoffpreisdaten (MTS-K): Diese Daten dürfen ausschließlich zum Zweck der Verbraucherinformation verwendet werden; …
```
Where we hold no price, the answer says so, offers the next step, and lists the
OpenStreetMap stations nearby — never with an invented price. Where we do hold
prices, each priced station is listed with its price per litre and its open state;
this page shows none, because of the
[MTS-K condition](README.md#%EF%B8%8F-using-the-data-you-get-back).
*Edited: place keys and a second Weimar removed from the first line, two stations and one source omitted.*
</details>

<details>
<summary><b>🅿️ "Is the P+R at Fröttmaning usually full in the morning?"</b> — <code>find_parking</code></summary>

```text
Parking around Fröttmaning (within 10 km), nearest first:
1. P+R Fröttmaning — Park and ride (P+R), 0.3 km, 1259 spaces, no live occupancy — forecast for now (weekdays 06–07): usually free (more than 75 % free) – forecast from past experience, as of 12/2024
2. P+R Kieferngarten — Park and ride (P+R), 1.1 km, 235 spaces, no live occupancy — forecast for now (weekdays 06–07): usually free (more than 75 % free) – forecast from past experience, as of 12/2024
Munich's P+R sites are, per the dataset, as a rule only for public-transport passengers („grundsätzlich nur den ÖPNV-Fahrgästen“).
…
As of 06:41 · Source: Datenquelle: dl-de/by-2-0: Landeshauptstadt München – opendata.muenchen.de (bearbeitet) (…) · …
Where no "free" count is shown the operator publishes no occupancy — it does not mean the site is full.
```
No live count exists here, so it says so and gives the city's own forecast for this
weekday and hour, labelled as a forecast and dated.
*Edited: a place key, one P+R site, the separate OpenStreetMap list and four of five sources omitted.*
</details>

<details>
<summary><b>⚡ "Where can I charge with Type 2 near Leipzig?"</b> — <code>find_charging_station</code></summary>

```text
Charging around Leipzig (within 10 km, Type 2), nearest first:
1. Parkhaus Neumarkt, Neumarkt 30, 04109 Leipzig (Parkhaus Neumarkt) — 0.2 km, Type 2, up to 22 kW, no status data, per charging point register
2. Motel One Leipzig Nikolaikirche, Schuhmachergäßchen 5, 04109 Leipzig (Wirelane GmbH) — 0.3 km, Type 2, up to 11 kW, no status data, per charging point register
…
Only a few operators publish live occupancy; "no status data" means unknown, not free.
Price per kWh: not published for any of these sites (in the data we hold).
Charging point register as of 2026-09-01 — chargers as reported by their operators to the Bundesnetzagentur, with no live occupancy and no warranty of accuracy or completeness.
…
```
It says what it does not know: "no status data" is unknown, never free, and where
an operator publishes a price per kWh the answer shows it.
*Edited: a place key and the third site omitted, and the stand and source lines cut.*
</details>

<details>
<summary><b>📍 "What is at 52.5163, 13.3777?"</b> — <code>describe_location</code></summary>

```text
Description of 52.5163, 13.3777:
- Nearest address: Pariser Platz 1, 10117 Berlin (3 m)
- Settlement: Unter den Linden (0.7 km)
- Municipality: Berlin
- State (Land): Berlin
- Junction: Seestraße (4.2 km)

Address data as of 2026-10-06
As of 06:56 · Source: Ortsdaten: © GeoNames (CC BY 4.0), bearbeitet (…) · … · OSM-Standortdaten: © OpenStreetMap-Mitwirkende, ODbL 1.0 (…)
```
That's the Brandenburg Gate. *Edited: one of three sources cut to `…`.*
</details>

<details>
<summary><b>🌦️ "Is the road near Garmisch going to be icy this morning?"</b> — <code>check_weather_warnings</code></summary>

```text
One official notice for Garmisch-Partenkirchen, highest level 1 of 4:
1. Level 1 of 4 — Wetterwarnung (the DWD's own name; our translation: weather warning) — FROST
   Valid: until 2026-10-13 08:00 (since 2026-10-13 00:00)
   Official DWD wording, reproduced unaltered (German):
   „Amtliche WARNUNG vor FROST“
   For the drive: Expect ice and much longer braking distances; winter tyres are mandatory in these conditions (§ 2 (3a) StVO).

DWD road-surface forecast for the nearest road-weather stations (SWSMOS/METRo model forecast, run 05:00 — not a measurement and not an official warning):
- Station Farchant-Tunnel (open road, 5.3 km) — forecast 06:00: dry (Trocken), road surface 4.6 °C; no slippery class forecast until 2026-10-14 06:42.
…
Quelle: Deutscher Wetterdienst (…) · Quelle: Deutscher Wetterdienst. Datenquelle: BMVBS und Straßenbauverwaltungen der Länder (…) · …
The road-weather station data are unverified point measurements and do not reflect conditions on a road section; …
```
The official warning word for word, and beside it the forecast for the road
surface itself, with what that forecast is not.
*Edited: the area line, the CAP fields, part of the DWD text, two stations and one source omitted.*
</details>

**Why the source line matters.** Every answer ends with one, and it is the
licence speaking: show it to whoever reads the answer. Copy the line the server
sends you, not the ones on this page, which are shortened. See
[Using the data you get back](README.md#%EF%B8%8F-using-the-data-you-get-back).
