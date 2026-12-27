import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { siteVisits } from "@/db/schema";

export type VisitCounts = {
  visitors: number;
  visits: number;
};

export type VisitSummary = {
  daily: VisitCounts;
  weekly: VisitCounts;
  monthly: VisitCounts;
  total: VisitCounts;
};

export type PeriodRow = {
  period: string;
  visitors: number;
  visits: number;
};

export type CountryRow = {
  country: string;
  visitors: number;
  visits: number;
};

export type CityRow = {
  country: string;
  region: string | null;
  city: string;
  visitors: number;
  visits: number;
};

export type PageRow = {
  path: string;
  visitors: number;
  visits: number;
};

export async function getVisitSummary(): Promise<VisitSummary> {
  const rows = await db.execute<{
    daily_visitors: number;
    daily_visits: number;
    weekly_visitors: number;
    weekly_visits: number;
    monthly_visitors: number;
    monthly_visits: number;
    total_visitors: number;
    total_visits: number;
  }>(sql`
    SELECT
      COUNT(DISTINCT ${siteVisits.visitorHash}) FILTER (WHERE ${siteVisits.visitedAt} >= date_trunc('day', now()))::int AS daily_visitors,
      COUNT(*) FILTER (WHERE ${siteVisits.visitedAt} >= date_trunc('day', now()))::int AS daily_visits,
      COUNT(DISTINCT ${siteVisits.visitorHash}) FILTER (WHERE ${siteVisits.visitedAt} >= now() - interval '7 days')::int AS weekly_visitors,
      COUNT(*) FILTER (WHERE ${siteVisits.visitedAt} >= now() - interval '7 days')::int AS weekly_visits,
      COUNT(DISTINCT ${siteVisits.visitorHash}) FILTER (WHERE ${siteVisits.visitedAt} >= now() - interval '30 days')::int AS monthly_visitors,
      COUNT(*) FILTER (WHERE ${siteVisits.visitedAt} >= now() - interval '30 days')::int AS monthly_visits,
      COUNT(DISTINCT ${siteVisits.visitorHash})::int AS total_visitors,
      COUNT(*)::int AS total_visits
    FROM ${siteVisits}
  `);

  const r = rows.rows[0];
  return {
    daily: { visitors: r?.daily_visitors ?? 0, visits: r?.daily_visits ?? 0 },
    weekly: { visitors: r?.weekly_visitors ?? 0, visits: r?.weekly_visits ?? 0 },
    monthly: { visitors: r?.monthly_visitors ?? 0, visits: r?.monthly_visits ?? 0 },
    total: { visitors: r?.total_visitors ?? 0, visits: r?.total_visits ?? 0 },
  };
}

export async function getVisitBreakdown(): Promise<{
  daily: PeriodRow[];
  weekly: PeriodRow[];
  monthly: PeriodRow[];
  countries: CountryRow[];
  cities: CityRow[];
  topPages: PageRow[];
}> {
  const [dailyRes, weeklyRes, monthlyRes, countriesRes, citiesRes, pagesRes] = await Promise.all([
    db.execute<PeriodRow>(sql`
      SELECT
        to_char(date_trunc('day', ${siteVisits.visitedAt}), 'YYYY-MM-DD') AS period,
        COUNT(DISTINCT ${siteVisits.visitorHash})::int AS visitors,
        COUNT(*)::int AS visits
      FROM ${siteVisits}
      WHERE ${siteVisits.visitedAt} >= now() - interval '14 days'
      GROUP BY 1
      ORDER BY 1 DESC
    `),
    db.execute<PeriodRow>(sql`
      SELECT
        to_char(date_trunc('week', ${siteVisits.visitedAt}), 'YYYY-MM-DD') AS period,
        COUNT(DISTINCT ${siteVisits.visitorHash})::int AS visitors,
        COUNT(*)::int AS visits
      FROM ${siteVisits}
      WHERE ${siteVisits.visitedAt} >= now() - interval '8 weeks'
      GROUP BY 1
      ORDER BY 1 DESC
    `),
    db.execute<PeriodRow>(sql`
      SELECT
        to_char(date_trunc('month', ${siteVisits.visitedAt}), 'YYYY-MM') AS period,
        COUNT(DISTINCT ${siteVisits.visitorHash})::int AS visitors,
        COUNT(*)::int AS visits
      FROM ${siteVisits}
      WHERE ${siteVisits.visitedAt} >= now() - interval '12 months'
      GROUP BY 1
      ORDER BY 1 DESC
    `),
    db.execute<CountryRow>(sql`
      SELECT
        COALESCE(${siteVisits.country}, 'Unknown') AS country,
        COUNT(DISTINCT ${siteVisits.visitorHash})::int AS visitors,
        COUNT(*)::int AS visits
      FROM ${siteVisits}
      GROUP BY 1
      ORDER BY visitors DESC, visits DESC
      LIMIT 15
    `),
    db.execute<CityRow>(sql`
      SELECT
        COALESCE(${siteVisits.country}, 'Unknown') AS country,
        ${siteVisits.region} AS region,
        ${siteVisits.city} AS city,
        COUNT(DISTINCT ${siteVisits.visitorHash})::int AS visitors,
        COUNT(*)::int AS visits
      FROM ${siteVisits}
      WHERE ${siteVisits.city} IS NOT NULL
      GROUP BY 1, 2, 3
      ORDER BY visitors DESC, visits DESC
      LIMIT 15
    `),
    db.execute<PageRow>(sql`
      SELECT
        ${siteVisits.path} AS path,
        COUNT(DISTINCT ${siteVisits.visitorHash})::int AS visitors,
        COUNT(*)::int AS visits
      FROM ${siteVisits}
      GROUP BY 1
      ORDER BY visitors DESC, visits DESC
      LIMIT 10
    `),
  ]);

  return {
    daily: dailyRes.rows,
    weekly: weeklyRes.rows,
    monthly: monthlyRes.rows,
    countries: countriesRes.rows,
    cities: citiesRes.rows,
    topPages: pagesRes.rows,
  };
}
