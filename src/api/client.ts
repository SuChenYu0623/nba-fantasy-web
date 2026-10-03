import createClient from "openapi-fetch";
import type { paths } from "./schema";

export const API_BASE_URL: string | undefined = import.meta.env.VITE_API_BASE_URL;
export const api = createClient<paths>({ baseUrl: API_BASE_URL });

export class ApiError extends Error {}

export async function unwrap<T>(request: () => Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> {
  if (!API_BASE_URL) throw new ApiError("VITE_API_BASE_URL 未設定，請 cp .env.example .env");
  let result: { data?: T; error?: unknown; response: Response };
  try {
    result = await request();
  } catch {
    throw new ApiError(`無法連線到 API（${API_BASE_URL}）`);
  }
  if (result.data === undefined) {
    const detail = (result.error as { detail?: unknown } | undefined)?.detail;
    throw new ApiError(typeof detail === "string" ? detail : `API 錯誤（HTTP ${result.response.status}）`);
  }
  return result.data;
}
