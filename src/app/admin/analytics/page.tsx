import { BarChart3, Calendar, Globe, MapPin, TrendingUp, Users } from "lucide-react";
import { AdminHeader, StatCard } from "@/components/admin";
import { EmptyState } from "@/components/ui";
import { requireModerator } from "@/lib/auth";
import { getVisitBreakdown, getVisitSummary, type PeriodRow } from "@/lib/analytics";

function PeriodCard({
  title,
  subtitle,
  rows,
  formatLabel,
}: {
  title: string;
  subtitle: string;
  rows: PeriodRow[];
  formatLabel?: (period: string) => string;
}) {
  const maxVisitors = Math.max(1, ...rows.map((r) => r.visitors));
  return (
    <section className="card p-5">
      <div className="mb-4">
        <h2 className="font-semibold text-white">{title}</h2>
        <p className="text-xs text-slate-500">{subtitle}</p>
      </div>
      {rows.length === 0 ? (
        <EmptyState title="No visits recorded yet" />
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const pct = Math.max(4, Math.round((r.visitors / maxVisitors) * 100));
            return (
              <li key={r.period} className="space-y-1 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-200">{formatLabel ? formatLabel(r.period) : r.period}</span>
                  <span className="text-xs text-slate-400">
                    <strong className="text-white">{r.visitors.toLocaleString("en-US")}</strong>{" "}
                    {r.visitors === 1 ? "visitor" : "visitors"} · {r.visits.toLocaleString("en-US")}{" "}
                    {r.visits === 1 ? "visit" : "visits"}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 to-blue-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default async function AdminAnalyticsPage() {
  await requireModerator();
  const [summary, breakdown] = await Promise.all([getVisitSummary(), getVisitBreakdown()]);
  const totalCountryVisitors = Math.max(
    1,
    breakdown.countries.reduce((acc, c) => acc + c.visitors, 0),
  );

  return (
    <>
      <AdminHeader
        title="Visitor Analytics"
        subtitle="Daily, weekly, and monthly website traffic plus visitor locations."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Daily visitors (Today)"
          value={summary.daily.visitors}
          icon={<Users className="size-4" />}
        />
        <StatCard
          label="Weekly visitors (7d)"
          value={summary.weekly.visitors}
          icon={<Calendar className="size-4" />}
        />
        <StatCard
          label="Monthly visitors (30d)"
          value={summary.monthly.visitors}
          icon={<TrendingUp className="size-4" />}
        />
        <StatCard
          label="Total page visits"
          value={summary.total.visits}
          icon={<BarChart3 className="size-4" />}
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <PeriodCard title="Daily traffic" subtitle="Last 14 days" rows={breakdown.daily} />
        <PeriodCard
          title="Weekly traffic"
          subtitle="Last 8 weeks"
          rows={breakdown.weekly}
          formatLabel={(p) => `Week of ${p}`}
        />
        <PeriodCard title="Monthly traffic" subtitle="Last 12 months" rows={breakdown.monthly} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="card p-5" aria-labelledby="countries-heading">
          <h2 id="countries-heading" className="mb-1 flex items-center gap-2 font-semibold text-white">
            <Globe className="size-4 text-violet-300" /> Visitor locations (Countries)
          </h2>
          <p className="mb-4 text-xs text-slate-500">Top countries by unique visitors</p>
          {breakdown.countries.length === 0 ? (
            <EmptyState title="No location data yet" />
          ) : (
            <ul className="space-y-3">
              {breakdown.countries.map((c) => {
                const pct = Math.max(3, Math.round((c.visitors / totalCountryVisitors) * 100));
                return (
                  <li key={c.country} className="space-y-1 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-slate-200">{c.country}</span>
                      <span className="shrink-0 text-xs text-slate-400">
                        <strong className="text-white">{c.visitors.toLocaleString("en-US")}</strong>{" "}
                        {c.visitors === 1 ? "visitor" : "visitors"} · {c.visits.toLocaleString("en-US")}{" "}
                        {c.visits === 1 ? "visit" : "visits"}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card p-5" aria-labelledby="cities-heading">
          <h2 id="cities-heading" className="mb-1 flex items-center gap-2 font-semibold text-white">
            <MapPin className="size-4 text-violet-300" /> Top cities &amp; regions
          </h2>
          <p className="mb-4 text-xs text-slate-500">Resolved from CDN/proxy geo headers or public IP</p>
          {breakdown.cities.length === 0 ? (
            <EmptyState title="No city-level data yet" text="City data appears for public IPs or when deployed behind a CDN." />
          ) : (
            <ul className="space-y-3">
              {breakdown.cities.map((c) => (
                <li key={`${c.country}-${c.region ?? ""}-${c.city}`} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate text-slate-200">
                    {c.city}
                    {c.region ? `, ${c.region}` : ""} · <span className="text-slate-400">{c.country}</span>
                  </span>
                  <span className="shrink-0 text-xs text-slate-400">
                    <strong className="text-white">{c.visitors.toLocaleString("en-US")}</strong>{" "}
                    {c.visitors === 1 ? "visitor" : "visitors"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card mt-8 p-5" aria-labelledby="pages-heading">
        <h2 id="pages-heading" className="mb-4 font-semibold text-white">Most visited pages</h2>
        {breakdown.topPages.length === 0 ? (
          <EmptyState title="No page visits recorded yet" />
        ) : (
          <ul className="space-y-2.5">
            {breakdown.topPages.map((p) => (
              <li key={p.path} className="flex items-center justify-between gap-3 text-sm">
                <code className="truncate rounded bg-white/5 px-2 py-0.5 text-xs text-violet-200">{p.path}</code>
                <span className="shrink-0 text-xs text-slate-400">
                  <strong className="text-white">{p.visitors.toLocaleString("en-US")}</strong>{" "}
                  {p.visitors === 1 ? "visitor" : "visitors"} · {p.visits.toLocaleString("en-US")}{" "}
                  {p.visits === 1 ? "visit" : "visits"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
