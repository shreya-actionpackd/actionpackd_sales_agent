"use client";

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers instanceof Headers ? Object.fromEntries(init.headers) : init?.headers),
    },
  });
  const body = (await response.json().catch(() => ({}))) as { error?: string };
  if (response.status === 401) {
    window.location.href = "/login";
    throw new Error("Sign in required.");
  }
  if (!response.ok) throw new Error(body.error || "Request failed.");
  return body as T;
}
