import createClient from "openapi-fetch";
import type { paths } from "./schema";

export const API_BASE_URL: string | undefined = import.meta.env.VITE_API_BASE_URL;
export const api = createClient<paths>({ baseUrl: API_BASE_URL });
