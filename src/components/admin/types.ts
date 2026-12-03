export interface DemoUser {
  id: string; name: string; email: string; role: string; city: string; createdAt: string; lastActiveAt: string;
}
export interface DemoLeague {
  id: string; name: string; ownerId: string; city: string; state: string; divisions: number; teams: number; players: number; matches: number; plan: string; createdAt: string;
}
export interface DashboardData {
  viewer: { name: string; email: string };
  mode: 'example'; snapshotAt: string;
  users: DemoUser[]; leagues: DemoLeague[];
  subscriptions: { id: string; userId: string; leagueId: string; plan: string; status: string; monthlyAmount: number; renewsAt: string | null }[];
  trend: { date: string; registered: number; active: number; matches: number }[];
  usage: { daily: number; weekly: number; monthly: number; retention: number[]; platforms: { name: string; value: number }[] };
  services: { name: string; status: string; latency: string; detail: string }[];
  queues: { name: string; pending: number; failed: number }[];
  catalogs: { id: string; group: string; name: string; code: string; description: string }[];
}

export interface UserRecord {
  id: string; name: string; email: string; role: string; createdAt: string; leagues: number; teams: number;
}
export interface LeagueRecord {
  id: string; name: string; ownerId: string; ownerName: string; city: string; createdAt: string;
  divisions: number; teams: number; players: number; matches: number; plan: string; states: string[];
  divisionDetails: { id: string; name: string; state: string; code: string }[];
}
export interface SubscriptionRecord {
  id: string; name: string; email: string; plan: string; status: string; activeUntil: string | null; verifiedAt: string | null;
}
export interface Page<T> { items: T[]; total: number; page: number; pageSize: number }
export interface LiveDashboardData {
  mode: 'live'; snapshotAt: string; environment: 'PREVIEW' | 'PRODUCTION'; viewer: { name: string; email: string };
  totals: { users: number; leagues: number; divisions: number; teams: number; players: number; matches: number;
    organizers: number; captains: number; inProgress: number; locations: number; paid: number };
  trend: { date: string; registered: number; newUsers: number; matches: number }[];
  platforms?: { androidOnly: number; iosOnly: number; both: number; unknown: number };
  queues: DashboardData['queues']; catalogs: DashboardData['catalogs'];
}
