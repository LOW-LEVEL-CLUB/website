// Refreshes data/results.json from CTFtime. Run with `pnpm sync`, check the diff, then deploy.
// Names you have edited and events you have marked "hidden": true are kept.
import { readFileSync, writeFileSync } from "node:fs";

const TEAM = 446592;
const FIRST_YEAR = 2026;
const FILE = "data/results.json";

// CTFtime turns away bursts of requests, so ask for one thing at a time and wait when it says it is busy.
const get = async (path, tries = 3) => {
  const res = await fetch(`https://ctftime.org/api/v1/${path}/`, { headers: { "User-Agent": "Mozilla/5.0" } });
  if ((res.status === 503 || res.status === 429) && tries > 1) {
    await new Promise((r) => setTimeout(r, 4000));
    return get(path, tries - 1);
  }
  if (!res.ok) throw new Error(`CTFtime answered ${res.status} for ${path}`);
  return res.json();
};
const tidy = (title) => title.replace(/\s*\[.*?\]/g, "").replace(/\s+20\d\d\b/g, "").trim();

let old = [];
try {
  old = JSON.parse(readFileSync(FILE, "utf8"));
} catch (e) {
  if (e.code !== "ENOENT") throw e;
}
const known = new Map(old.map((r) => [r.id, r]));

const years = Array.from({ length: new Date().getUTCFullYear() - FIRST_YEAR + 1 }, (_, i) => FIRST_YEAR + i);
const seasons = [];
for (const y of years) seasons.push(await get(`results/${y}`));
const played = seasons.flatMap((season) =>
  Object.entries(season).flatMap(([id, { title, scores }]) => {
    const us = scores.find((s) => s.team_id === TEAM);
    return us ? [{ id: Number(id), title, place: us.place, teams: scores.length }] : [];
  }));
if (!played.length) throw new Error("CTFtime returned no results for the team; leaving the file alone.");

const results = [];
for (const { id, title, place, teams } of played) {
  const was = known.get(id);
  const dates = was ?? (await get(`events/${id}`).then((e) => ({ start: e.start.slice(0, 10), end: e.finish.slice(0, 10) })));
  results.push({
    id, name: was?.name ?? tidy(title), place, teams, start: dates.start, end: dates.end,
    ...(was?.hidden && { hidden: true }),
  });
}
// newest first; events on the same weekend go best placing first
results.sort((a, b) => b.end.localeCompare(a.end) || a.place / a.teams - b.place / b.teams);

writeFileSync(FILE, `[\n${results.map((r) => `  ${JSON.stringify(r)}`).join(",\n")}\n]\n`);
for (const r of results) {
  const was = known.get(r.id);
  const note = !was ? "new" : was.place !== r.place || was.teams !== r.teams ? `was ${was.place} of ${was.teams}` : "";
  console.log(`${String(r.place).padStart(4)} of ${String(r.teams).padEnd(5)} ${r.name}${note && `  (${note})`}`);
}
