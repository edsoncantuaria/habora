/** Disparado após toda gravação bem-sucedida; contadores do menu se atualizam. */
export const CHANGED_EVENT = "habora:changed";

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  const res = await fetch(path, {
    method: options.method ?? "GET",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
  } & T;
  if (!res.ok) throw new Error(data.error ?? `Erro ${res.status}`);
  if (options.method && options.method !== "GET")
    window.dispatchEvent(new Event(CHANGED_EVENT));
  return data;
}
