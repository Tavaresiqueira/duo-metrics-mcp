import {
  DuolingoPublicProfile,
  ReadableXpSummary,
  XpSummariesResponse,
  XpSummary,
} from "./types.js";

const BASE_URL = "https://www.duolingo.com";

export class DuolingoApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly body?: string,
  ) {
    super(message);
    this.name = "DuolingoApiError";
  }
}

type RequestOptions = {
  cookie?: string;
};

async function requestJson<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    accept: "application/json",
    "user-agent": "duo-metrics-mcp/0.1.0",
  };

  if (options.cookie) {
    headers.cookie = options.cookie;
  }

  const response = await fetch(`${BASE_URL}${path}`, { headers });
  const text = await response.text();

  if (!response.ok) {
    throw new DuolingoApiError(
      `Duolingo returned HTTP ${response.status}`,
      response.status,
      text.slice(0, 1000),
    );
  }

  return JSON.parse(text) as T;
}

export async function getPublicProfile(username: string): Promise<DuolingoPublicProfile> {
  const query = new URLSearchParams({ username });
  const payload = await requestJson<{ users?: DuolingoPublicProfile[] }>(
    `/2017-06-30/users?${query.toString()}`,
  );

  const profile = payload.users?.[0];
  if (!profile) {
    throw new DuolingoApiError(`No public Duolingo profile found for username "${username}"`);
  }

  return profile;
}

export async function getAuthenticatedProfile(
  userId: number,
  cookie: string,
): Promise<DuolingoPublicProfile> {
  return requestJson<DuolingoPublicProfile>(`/2017-06-30/users/${userId}`, { cookie });
}

export async function getXpSummaries(params: {
  userId: number;
  cookie: string;
  startDate?: string;
  endDate?: string;
  timezone?: string;
}): Promise<XpSummariesResponse> {
  const query = new URLSearchParams();
  if (params.startDate) query.set("startDate", params.startDate);
  if (params.endDate) query.set("endDate", params.endDate);
  if (params.timezone) query.set("timezone", params.timezone);

  const suffix = query.size > 0 ? `?${query.toString()}` : "";
  return requestJson<XpSummariesResponse>(
    `/2017-06-30/users/${params.userId}/xp_summaries${suffix}`,
    { cookie: params.cookie },
  );
}

export function toIsoDateFromDuolingoTimestamp(seconds: number): string {
  return new Date(seconds * 1000).toISOString().slice(0, 10);
}

export function makeReadableSummary(summary: XpSummary): ReadableXpSummary {
  return {
    date: toIsoDateFromDuolingoTimestamp(summary.date),
    gainedXp: summary.gainedXp,
    numSessions: summary.numSessions,
    totalSessionTimeSeconds: summary.totalSessionTime,
    totalSessionTimeMinutes: Math.round((summary.totalSessionTime / 60) * 10) / 10,
    streakExtended: summary.streakExtended,
    frozen: summary.frozen,
    repaired: summary.repaired,
    dailyGoalXp: summary.dailyGoalXp,
    shielded: summary.shielded,
  };
}

export function todayIsoDate(timezone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error(`Could not format today's date for timezone ${timezone}`);
  }

  return `${year}-${month}-${day}`;
}
