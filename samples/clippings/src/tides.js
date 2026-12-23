import { zoneOffset } from "./zones.js";

export function tideAt(station, instant, zone) {
  const utc = instant instanceof Date ? instant : new Date(instant);
  const offset = zoneOffset(zone, utc);
  const local = new Date(utc.getTime() + offset * 60000);
  const hours = local.getUTCHours() + local.getUTCMinutes() / 60;
  let height = station.datum;
  for (const row of station.harmonics) {
    const angle = (2 * Math.PI * hours) / row.period + row.phase;
    height += row.amplitude * Math.cos(angle);
  }
  return { height, localHour: hours, zone, offset };
}
