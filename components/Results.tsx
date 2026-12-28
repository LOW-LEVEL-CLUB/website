import data from "@/data/results.json";

type Result = { id: number; name: string; place: number; teams: number; start: string; end: string; hidden?: boolean };

const results = (data as Result[]).filter((r) => !r.hidden);
const best = results.reduce((a, b) => (b.place / b.teams < a.place / a.teams ? b : a));

const ordinal = (n: number) => {
  const tail = n % 100 > 10 && n % 100 < 14 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${tail}`;
};
const when = ({ start, end }: Result, month: "short" | "long") => {
  const part = (d: string, o: Intl.DateTimeFormatOptions) => new Date(d).toLocaleDateString("en-GB", { timeZone: "UTC", ...o });
  const last = part(end, { day: "numeric", month, year: "numeric" });
  if (start === end) return last;
  return start.slice(0, 7) === end.slice(0, 7)
    ? `${part(start, { day: "numeric" })}–${last}`
    : `${part(start, { day: "numeric", month })} – ${last}`;
};
const url = (r: Result) => `https://ctftime.org/event/${r.id}/`;

/** The whole field from first place to last, as bits. The 1 is where we finished. */
function Field({ result: { place, teams }, bits, className }: { result: Result; bits: number; className: string }) {
  const us = Math.round(((place - 1) / Math.max(1, teams - 1)) * (bits - 1));
  return (
    <span aria-hidden className={`flex justify-between font-mono text-field select-none ${className}`}>
      {Array.from({ length: bits }, (_, i) => (
        <span key={i} className={i === us ? "font-bold text-ice" : undefined}>{i === us ? 1 : 0}</span>
      ))}
    </span>
  );
}

export function Results() {
  return (
    <section id="results" aria-labelledby="results-title" className="mx-auto max-w-5xl px-6 py-24 sm:py-32">
      <h2 id="results-title" className="text-2xl font-semibold sm:text-3xl">Results</h2>

      <a href={url(best)} className="lead group mt-10 block sm:mt-14">
        <p className="leading-none font-bold">
          <span className="text-[clamp(5rem,17vw,11rem)] leading-[0.8]">{ordinal(best.place)}</span>{" "}
          <span className="text-2xl font-normal whitespace-nowrap sm:text-4xl">of {best.teams} teams</span>
        </p>
        <p className="mt-4 text-lg sm:text-xl">
          <span className="link group-hover:text-ice group-hover:decoration-current">{best.name}</span>
          <span className="text-ice/70">, {when(best, "long")}</span>
        </p>
        <Field result={best} bits={48} className="field-wide mt-8" />
      </a>
      <p className="mt-3 text-ice/70">Each row of bits is everyone who played, first place to last. The 1 is us.</p>

      <ul className="mt-16 sm:mt-20">
        {results.filter((r) => r !== best).map((r) => (
          <li key={r.id} className="border-t border-ice/15 last:border-b">
            <a href={url(r)} className="result-row group">
              <span className="text-lg sm:text-xl">
                <span className="link group-hover:text-ice group-hover:decoration-current">{r.name}</span>
              </span>
              <span className="text-right font-mono text-sm whitespace-nowrap sm:text-base">
                {r.place} <span className="text-ice/70">of {r.teams}</span>
              </span>
              <Field result={r} bits={24} className="w-max text-[clamp(10px,3.2vw,12px)] sm:text-sm" />
              <span className="text-right whitespace-nowrap text-ice/70">{when(r, "short")}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
