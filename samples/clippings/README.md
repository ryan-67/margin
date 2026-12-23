# Harbor

Harbor prints tide height and slack windows for a station, a date, and a time zone.

```
harbor --station battery --date 2026-03-08 --zone America/New_York
```

The March fixture is the one that fails. Daylight time is stored as a UTC boundary in `src/zones.js`.
