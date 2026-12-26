# Trip Lens: requirements

Static React web app (no backend) that shows a trip from a planning spreadsheet. For each day: the hotel for the night, then one ordered schedule of everything planned.

## Data flow

```
planning .xlsx  --npm run import-xlsx-->  src/data/trips/<id>/trip.json  --npm run geocode-->  + lat/lng
```

- `schema/trip.schema.json` (v2.0.0) is the contract; `src/types.ts` mirrors it by hand; `npm run validate` checks every trip (also part of `npm run build`).
- Every folder under `src/data/trips/` is a trip. Folder name must equal `trip.id`. The app shows the latest trip by start date.
- Optional `images.json` in the trip folder maps item id (`d02-i01`, `stay-01`) to a file in `public/images/<id>/` (`npm run fetch-images`).

## Workbook format (`import-xlsx`)

| Sheet | Used for |
|---|---|
| `Itinerary` | Header row starts with `Date`. A row with a Date starts a day; rows below with an empty Date belong to it. Columns: Date, City, Accommodation (night of), Place / activity, Estimated time spent, Estimated arrival, Estimated leaving, Note, Travel Note. Optional `Metadata` cell: JSON string such as `{"dayEmoji":"🎂"}`; `dayEmoji` is stored as `day.day_emoji`. |
| `Flights & Transport` | Rows with a flight number (`CZ362`) and times like `CAN ... 11:55 (UTC+8)` become flights; the Connection column becomes the leg's note |
| `Hotels` | Name, Dates (`Check-in ... (window), check-out ... (window). N nights`), Room, Booking details (only the address is read) |
| `* Places` (optional) | Type column, used only to derive a place category |

Nothing is guessed: an unparseable row fails the import and nothing is written. Booking numbers, passenger names, seats and prices are never copied. Other sheets (Budget, Notes, backups) are ignored.

## Screens

- **Today** (`#/today`): countdown before the trip; during it, today's hotel, heads-up and plan. "Today" is evaluated in the trip's `destination_timezone`.
- **Trip** (`#/trip`): flights and the list of days (route, hotel, stop count, weather).
- **Day** (`#/trip/day/:n`): hero + weather, **hotel card on top**, then **Schedule**: a single list in sheet order with the time on the left. It contains the morning check-out (from the previous hotel), the day's flights, then every itinerary row with its duration, leave time, note, travel note ("how to get there"), copy-name and Google Maps actions. Below it, a map of the day's pins.
- **Map** (`#/map`): one pin per city stretch, joined in order.

## Weather

[Open-Meteo](https://open-meteo.com) from the browser, using `day.location` lat/lng and the trip's `destination_timezone`. Forecast only appears within 15 days of the date.

## Non-goals

No accounts, no editing in the app, no booking data, no budget.
