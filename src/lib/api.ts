// Copyright (c) 2026 ROME VI and the ROME VI contributors.
// SPDX-License-Identifier: LicenseRef-ROMEVI-1.0

// The docs ask the portal's API one thing: the game catalog's search, public and read-only. It is
// another origin (https://api.romevi.net), so a request carries no cookie and no custom header:
// a plain GET the API answers for any site. VITE_API_ORIGIN points it elsewhere (a local API).

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/** A 4xx answer: the request is wrong, and asking again gives the same answer. */
export function isClientError(error: unknown): boolean {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}

const ORIGIN = (import.meta.env.VITE_API_ORIGIN as string | undefined) || 'https://api.romevi.net';
const BASE = `${ORIGIN.replace(/\/$/, '')}/api/v1`;

async function failure(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as { error?: { code?: string; message?: string } };
    if (body.error?.message) {
      return new ApiError(response.status, body.error.code ?? 'error', body.error.message);
    }
  } catch {
    // Not JSON: fall through.
  }
  if (response.status === 429) return new ApiError(429, 'rate_limited', 'Too many requests. Try again shortly.');
  if (response.status >= 500) return new ApiError(response.status, 'unavailable', 'The search is having trouble. Try again in a moment.');
  return new ApiError(response.status, 'error', `Request failed (${response.status}).`);
}

async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE + path, { headers: { accept: 'application/json' }, credentials: 'omit', signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'offline', 'Could not reach the search. Check your connection.');
  }
  if (!response.ok) throw await failure(response);
  return (await response.json()) as T;
}

export const api = { get };
