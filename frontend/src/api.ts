export type User = {
  id: number;
  username: string;
  is_admin: boolean;
  is_active: boolean;
  created_at: string;
};

export type TrafficDay = {
  day: string;
  upload_bytes: number;
  download_bytes: number;
};

export type TrafficHour = {
  hour: number;
  upload_bytes: number;
  download_bytes: number;
};

export type TrafficHistory = {
  device_id: number;
  days: TrafficDay[];
  hours: TrafficHour[];
  timezone?: string;
};

export type Device = {
  id: number;
  name: string;
  mac: string;
  address_list: string;
  category: "child" | "pc" | "tv" | "other" | string;
  sort_order: number;
  notes: string | null;
  owner_id: number | null;
  internet_blocked: boolean;
  social_blocked: boolean;
  social_slow: boolean;
  internet_blocked_since: string | null;
  social_blocked_since: string | null;
  created_at: string;
  mikrotik_filter_id?: string | null;
  traffic_upload_bytes?: number | null;
  traffic_download_bytes?: number | null;
  traffic_today_upload_bytes?: number | null;
  traffic_today_download_bytes?: number | null;
};

export type SocialMode = "on" | "slow" | "off";

export type ScheduleAction =
  | "internet_on"
  | "internet_off"
  | "social_on"
  | "social_slow"
  | "social_off";

export type ScheduleRule = {
  id: number;
  device_id: number;
  enabled: boolean;
  days: string;
  time: string;
  action: ScheduleAction | string;
  last_fired: string | null;
};

export type Status = {
  mikrotik_configured: boolean;
  mikrotik_ok: boolean | null;
  mikrotik_error: string | null;
  adguard_configured: boolean;
  adguard_ok: boolean | null;
  adguard_error: string | null;
  social_slow_limit_kbps?: number | null;
  timezone?: string | null;
};

const TOKEN_KEY = "im_token";
const TOKEN_REFRESHED_KEY = "im_token_refreshed_at";

export const UNAUTHORIZED_EVENT = "im:unauthorized";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(TOKEN_REFRESHED_KEY, String(Date.now()));
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_REFRESHED_KEY);
  }
}

export function shouldRefreshToken(): boolean {
  if (!getToken()) return false;
  const last = Number(localStorage.getItem(TOKEN_REFRESHED_KEY) || "0");
  // Refresh at most once every 24 hours
  return !last || Date.now() - last > 24 * 60 * 60 * 1000;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res: Response;
  try {
    res = await fetch(path, { ...options, headers });
  } catch {
    throw new ApiError("Sieťová chyba – skús to znova (alebo otvor appku cez LAN IP Unraidu).", 0);
  }

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!res.ok) {
    if (res.status === 401 && path !== "/api/auth/login") {
      setToken(null);
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      throw new ApiError("Prihlásenie vypršalo – prihlás sa znova.", 401);
    }
    if (res.status === 502 || res.status === 504) {
      throw new ApiError(
        "Server nestihol odpovedať (502/504). Skús aplikáciu otvoriť cez lokálnu LAN IP alebo skontroluj pripojenie.",
        res.status,
      );
    }
    const detail =
      typeof data === "object" && data && "detail" in data
        ? String((data as { detail: unknown }).detail)
        : text.trim().startsWith("<")
          ? `Chyba ${res.status} od proxy`
          : text.trim().slice(0, 200) || `Chyba ${res.status}`;
    throw new ApiError(detail, res.status);
  }
  return data as T;
}

export const api = {
  login: async (username: string, password: string) => {
    const body = new URLSearchParams();
    body.set("username", username);
    body.set("password", password);
    return request<{ access_token: string }>("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
  },
  me: () => request<User>("/api/auth/me"),
  refreshToken: () => request<{ access_token: string }>("/api/auth/refresh", { method: "POST" }),
  users: () => request<User[]>("/api/auth/users"),
  createUser: (data: { username: string; password: string; is_admin: boolean }) =>
    request<User>("/api/auth/users", { method: "POST", body: JSON.stringify(data) }),
  updateUser: (id: number, data: Partial<{ password: string; is_admin: boolean; is_active: boolean }>) =>
    request<User>(`/api/auth/users/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteUser: (id: number) => request<void>(`/api/auth/users/${id}`, { method: "DELETE" }),
  getUserDevices: (id: number) =>
    request<{ user_id: number; device_ids: number[] }>(`/api/auth/users/${id}/devices`),
  setUserDevices: (id: number, device_ids: number[]) =>
    request<{ user_id: number; device_ids: number[] }>(`/api/auth/users/${id}/devices`, {
      method: "PUT",
      body: JSON.stringify({ device_ids }),
    }),

  status: () => request<Status>("/api/status"),
  devices: () => request<Device[]>("/api/devices"),
  createDevice: (data: {
    name: string;
    mac: string;
    address_list: string;
    category: string;
    sort_order?: number;
    notes?: string;
  }) => request<Device>("/api/devices", { method: "POST", body: JSON.stringify(data) }),
  updateDevice: (id: number, data: Record<string, unknown>) =>
    request<Device>(`/api/devices/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteDevice: (id: number) => request<void>(`/api/devices/${id}`, { method: "DELETE" }),
  toggleInternet: (id: number, blocked: boolean) =>
    request<Device>(`/api/devices/${id}/internet`, {
      method: "POST",
      body: JSON.stringify({ blocked }),
    }),
  setSocialMode: (id: number, mode: SocialMode) =>
    request<Device>(`/api/devices/${id}/social`, {
      method: "POST",
      body: JSON.stringify({ mode }),
    }),
  trafficHistory: (id: number, days = 14) =>
    request<TrafficHistory>(`/api/devices/${id}/traffic?days=${days}`),
  schedules: (deviceId: number) =>
    request<ScheduleRule[]>(`/api/devices/${deviceId}/schedules`),
  createSchedule: (
    deviceId: number,
    data: { days: string; time: string; action: ScheduleAction; enabled?: boolean },
  ) =>
    request<ScheduleRule>(`/api/devices/${deviceId}/schedules`, {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateSchedule: (ruleId: number, data: Partial<ScheduleRule>) =>
    request<ScheduleRule>(`/api/schedules/${ruleId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteSchedule: (ruleId: number) =>
    request<void>(`/api/schedules/${ruleId}`, { method: "DELETE" }),
};
