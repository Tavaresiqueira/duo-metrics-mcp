#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod/v4";
import { defaultUserId, defaultUsername, readSessionCookie } from "./config.js";
import {
  DuolingoApiError,
  getAuthenticatedProfile,
  getPublicProfile,
  getXpSummaries,
  makeReadableSummary,
  todayIsoDate,
} from "./duolingoClient.js";

const server = new McpServer({
  name: "duo-metrics-mcp",
  version: "0.1.0",
});

function textJson(value: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(value, null, 2),
      },
    ],
  };
}

function toolError(error: unknown) {
  const payload =
    error instanceof DuolingoApiError
      ? { error: error.message, status: error.status, body: error.body }
      : { error: error instanceof Error ? error.message : String(error) };

  return {
    isError: true,
    ...textJson(payload),
  };
}

async function requireCookie(): Promise<string> {
  const cookie = await readSessionCookie();
  if (!cookie) {
    throw new Error(
      "Missing Duolingo session. Set DUOLINGO_COOKIE or create .duolingo-session.json with { \"cookie\": \"...\" }.",
    );
  }

  return cookie;
}

async function resolveUserId(inputUserId?: number, inputUsername?: string): Promise<number> {
  if (inputUserId) return inputUserId;

  const envUserId = defaultUserId();
  if (envUserId) return envUserId;

  const username = inputUsername || defaultUsername();
  if (!username) {
    throw new Error("Provide userId, username, or DUOLINGO_USER_ID / DUOLINGO_USERNAME.");
  }

  const profile = await getPublicProfile(username);
  return profile.id;
}

server.registerTool(
  "duolingo_get_public_profile",
  {
    title: "Get public Duolingo profile",
    description: "Fetch public Duolingo profile, streak, total XP, and courses by username.",
    inputSchema: {
      username: z.string().optional().describe("Duolingo username. Defaults to DUOLINGO_USERNAME."),
    },
  },
  async ({ username }) => {
    try {
      const resolvedUsername = username || defaultUsername();
      if (!resolvedUsername) {
        throw new Error("Provide username or set DUOLINGO_USERNAME.");
      }

      const profile = await getPublicProfile(resolvedUsername);
      return textJson(profile);
    } catch (error) {
      return toolError(error);
    }
  },
);

server.registerTool(
  "duolingo_get_authenticated_profile",
  {
    title: "Get authenticated Duolingo profile",
    description: "Fetch the richer authenticated profile for a Duolingo user id.",
    inputSchema: {
      userId: z.number().optional().describe("Duolingo numeric user id. Defaults to DUOLINGO_USER_ID."),
      username: z.string().optional().describe("Used only to resolve userId when no userId is provided."),
    },
  },
  async ({ userId, username }) => {
    try {
      const cookie = await requireCookie();
      const resolvedUserId = await resolveUserId(userId, username);
      const profile = await getAuthenticatedProfile(resolvedUserId, cookie);
      return textJson(profile);
    } catch (error) {
      return toolError(error);
    }
  },
);

server.registerTool(
  "duolingo_get_xp_summaries",
  {
    title: "Get Duolingo XP summaries",
    description: "Fetch authenticated daily XP summaries with sessions and practice time.",
    inputSchema: {
      userId: z.number().optional().describe("Duolingo numeric user id. Defaults to DUOLINGO_USER_ID."),
      username: z.string().optional().describe("Used only to resolve userId when no userId is provided."),
      startDate: z.string().optional().describe("Start date in YYYY-MM-DD."),
      endDate: z.string().optional().describe("End date in YYYY-MM-DD."),
      timezone: z.string().optional().default("America/Sao_Paulo"),
      readable: z.boolean().optional().default(true).describe("Return normalized date/minute fields."),
    },
  },
  async ({ userId, username, startDate, endDate, timezone, readable }) => {
    try {
      const cookie = await requireCookie();
      const resolvedUserId = await resolveUserId(userId, username);
      const data = await getXpSummaries({
        userId: resolvedUserId,
        cookie,
        startDate,
        endDate,
        timezone,
      });

      if (!readable) {
        return textJson(data);
      }

      return textJson({
        userId: resolvedUserId,
        timezone,
        summaries: data.summaries.map(makeReadableSummary),
      });
    } catch (error) {
      return toolError(error);
    }
  },
);

server.registerTool(
  "duolingo_today_status",
  {
    title: "Get today's Duolingo status",
    description: "Return whether the user practiced today, XP gained, sessions, minutes, and streak status.",
    inputSchema: {
      userId: z.number().optional().describe("Duolingo numeric user id. Defaults to DUOLINGO_USER_ID."),
      username: z.string().optional().describe("Used only to resolve userId when no userId is provided."),
      timezone: z.string().optional().default("America/Sao_Paulo"),
    },
  },
  async ({ userId, username, timezone }) => {
    try {
      const cookie = await requireCookie();
      const resolvedUserId = await resolveUserId(userId, username);
      const today = todayIsoDate(timezone);
      const data = await getXpSummaries({
        userId: resolvedUserId,
        cookie,
        startDate: today,
        endDate: today,
        timezone,
      });

      const summaries = data.summaries.map(makeReadableSummary);
      const todaySummary = summaries.find((summary) => summary.date === today);

      return textJson({
        userId: resolvedUserId,
        date: today,
        timezone,
        playedToday: Boolean(todaySummary && todaySummary.gainedXp > 0),
        xpToday: todaySummary?.gainedXp ?? 0,
        sessionsToday: todaySummary?.numSessions ?? 0,
        minutesToday: todaySummary?.totalSessionTimeMinutes ?? 0,
        streakExtended: todaySummary?.streakExtended ?? false,
        summary: todaySummary ?? null,
      });
    } catch (error) {
      return toolError(error);
    }
  },
);

server.registerTool(
  "duolingo_auth_help",
  {
    title: "Duolingo auth setup help",
    description: "Explain how to configure a Duolingo browser session cookie for authenticated tools.",
  },
  async () =>
    textJson({
      supportedAuth: [
        "DUOLINGO_COOKIE environment variable containing the full Cookie header.",
        ".duolingo-session.json in the MCP working directory containing { \"cookie\": \"...\" }.",
      ],
      notes: [
        "Public profile works without auth.",
        "XP summaries and today's status require an authenticated Duolingo session.",
        "Do not commit .duolingo-session.json.",
      ],
    }),
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("duo-metrics-mcp running on stdio");
}

main().catch((error) => {
  console.error("duo-metrics-mcp failed:", error);
  process.exit(1);
});
