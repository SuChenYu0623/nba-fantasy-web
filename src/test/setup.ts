import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterAll, afterEach } from "vitest";
import { server } from "./server";

// listen() 必須在 src/api/client.ts 載入前執行：openapi-fetch 在 createClient 時就綁定 globalThis.fetch，
// 晚於它才 patch fetch 會讓請求繞過 MSW。
server.listen({ onUnhandledFrame: "error" });
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => server.close());

// jsdom 沒有 ResizeObserver；Radix tooltip 與 Recharts 的 ResponsiveContainer 需要它。
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// jsdom 沒有 scrollIntoView；Streaming 的「試算」按鈕會呼叫它。
Element.prototype.scrollIntoView ??= () => {};
