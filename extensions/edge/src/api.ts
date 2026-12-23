const API_BASE = 'https://api.dco.ink';

export class DcoApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'api_error') {
    super(message);
    this.name = 'DcoApiError';
    this.status = status;
    this.code = code;
  }
}

export interface ShortLink {
  shortCode: string;
  shortUrl: string;
  targetUrl: string;
  isCustom?: boolean;
  createdAt?: string;
  expiresAt?: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  isSubscribed: boolean;
}

interface RawLink {
  short_code: string;
  short_url?: string;
  target_url: string;
  is_custom?: number;
  created_at?: string;
  expires_at?: string | null;
}

function mapLink(raw: RawLink): ShortLink {
  return {
    shortCode: raw.short_code,
    shortUrl: raw.short_url || `https://dco.ink/${raw.short_code}`,
    targetUrl: raw.target_url,
    isCustom: raw.is_custom === 1,
    createdAt: raw.created_at,
    expiresAt: raw.expires_at ?? null,
  };
}

async function request<T>(path: string, options: RequestInit = {}, apiKey?: string): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (apiKey) {
    headers['X-API-Key'] = apiKey;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let code = 'api_error';
    try {
      const body = await res.json();
      if (body?.message) message = body.message;
      if (body?.error) code = body.error;
    } catch {
      // ignore non-JSON error body
    }
    throw new DcoApiError(message, res.status, code);
  }

  return res.json() as Promise<T>;
}

export async function shorten(
  url: string,
  options: { apiKey?: string; customCode?: string } = {}
): Promise<ShortLink> {
  const body: Record<string, string> = { url };
  if (options.customCode) {
    body.custom_code = options.customCode;
  }
  const raw = await request<RawLink>(
    '/api/links',
    { method: 'POST', body: JSON.stringify(body) },
    options.apiKey
  );
  return mapLink(raw);
}

export class Client {
  private apiKey: string;

  constructor(config: { apiKey: string }) {
    this.apiKey = config.apiKey;
  }

  async getMe(): Promise<UserProfile> {
    const raw = await request<{
      id: string;
      email: string;
      name: string;
      avatar_url: string | null;
      is_subscribed: number;
    }>('/api/auth/me', {}, this.apiKey);

    return {
      id: raw.id,
      email: raw.email,
      name: raw.name || raw.email || 'User',
      avatarUrl: raw.avatar_url,
      isSubscribed: raw.is_subscribed === 1,
    };
  }

  async listLinks(params: { limit?: number; offset?: number } = {}): Promise<ShortLink[]> {
    const query = new URLSearchParams();
    if (params.limit != null) query.set('limit', String(params.limit));
    if (params.offset != null) query.set('offset', String(params.offset));
    const qs = query.toString() ? `?${query.toString()}` : '';

    const raw = await request<{ links: RawLink[] }>(`/api/links${qs}`, {}, this.apiKey);
    return (raw.links || []).map(mapLink);
  }

  async updateLink(shortCode: string, url: string): Promise<void> {
    await request(
      `/api/links/${encodeURIComponent(shortCode)}`,
      { method: 'PUT', body: JSON.stringify({ url }) },
      this.apiKey
    );
  }

  async deleteLink(shortCode: string): Promise<void> {
    await request(
      `/api/links/${encodeURIComponent(shortCode)}`,
      { method: 'DELETE' },
      this.apiKey
    );
  }
}
