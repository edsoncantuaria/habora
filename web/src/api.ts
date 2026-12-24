import { t } from "./i18n";

/** Disparado após toda gravação bem-sucedida; contadores do menu se atualizam. */
export const CHANGED_EVENT = "habora:changed";

/** Sessão expirada no meio do uso: o app volta para a tela de entrar. */
export const UNAUTHORIZED_EVENT = "habora:unauthorized";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: options.method ?? "GET",
      headers: options.body
        ? { "Content-Type": "application/json" }
        : undefined,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, t("networkError"));
  }
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
  } & T;
  if (!res.ok) {
    if (
      res.status === 401 &&
      !path.startsWith("/api/auth/") &&
      path !== "/api/me"
    )
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    throw new ApiError(
      res.status,
      data.error ?? `${t("serverError")} (${res.status})`,
    );
  }
  if (options.method && options.method !== "GET")
    window.dispatchEvent(new Event(CHANGED_EVENT));
  return data;
}
