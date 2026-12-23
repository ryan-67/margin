const TABLE = {
  UTC: [{ from: "1900-01-01", offset: 0 }],
  "America/New_York": [
    { from: "2026-03-08T07:00:00Z", offset: -240 },
    { from: "2026-11-01T06:00:00Z", offset: -300 },
  ],
};

export function zoneOffset(zone, instant) {
  const rows = TABLE[zone];
  if (!rows) throw new Error("unknown zone: " + zone);
  const t = instant.getTime();
  let offset = rows[0].offset;
  for (const row of rows) {
    if (t >= Date.parse(row.from)) offset = row.offset;
  }
  return offset;
}
