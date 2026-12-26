export async function apiRequest<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("skedul_session") : null;
  const customHeaders = (options.headers as Record<string, string>) ?? {};
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...customHeaders,
  };
  if (token && !headers["Authorization"] && !headers["authorization"]) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export function mutateResource(entity: string, id?: number, body?: unknown, method?: string) {
  return apiRequest(
    id != null ? `/api/resources/${entity}/${id}` : `/api/resources/${entity}`,
    {
      method: method ?? (id != null ? "PATCH" : "POST"),
      body: body != null ? JSON.stringify(body) : undefined,
    }
  );
}

export function deleteResource(entity: string, id: number) {
  return apiRequest(`/api/resources/${entity}/${id}`, { method: "DELETE" });
}
