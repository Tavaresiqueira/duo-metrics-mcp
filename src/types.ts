export type DuolingoCourse = {
  id?: string;
  title?: string;
  learningLanguage?: string;
  fromLanguage?: string;
  xp?: number;
};

export type DuolingoPublicProfile = {
  id: number;
  username: string;
  name?: string;
  totalXp?: number;
  streak?: number;
  streakData?: {
    currentStreak?: {
      length?: number;
      startDate?: string;
      endDate?: string;
    };
  };
  currentCourseId?: string;
  learningLanguage?: string;
  fromLanguage?: string;
  courses?: DuolingoCourse[];
};

export type XpSummary = {
  gainedXp: number;
  frozen: boolean;
  streakExtended: boolean;
  date: number;
  userId: number;
  repaired: boolean;
  dailyGoalXp: number;
  numSessions: number;
  totalSessionTime: number;
  shielded: boolean;
};

export type XpSummariesResponse = {
  summaries: XpSummary[];
};

export type ReadableXpSummary = {
  date: string;
  gainedXp: number;
  numSessions: number;
  totalSessionTimeSeconds: number;
  totalSessionTimeMinutes: number;
  streakExtended: boolean;
  frozen: boolean;
  repaired: boolean;
  dailyGoalXp: number;
  shielded: boolean;
};

export type SessionFile = {
  cookie?: string;
  createdAt?: string;
  source?: string;
};
