import type {
  BenchmarkResult,
  BenchmarkTrend,
  ComparisonEntry,
  AlertThreshold,
  ResultsQueryParams,
  Paginated,
} from "./types";
import {
  generateMockResults,
  generateMockTrend,
  generateMockComparison,
  generateMockAlerts,
} from "./mock";

const API_BASE = process.env.BENCH_API_BASE ?? "/api/v1";
const USE_MOCK = process.env.NODE_ENV === "test" || process.env.BENCH_USE_MOCK === "true";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${res.statusText} (${path})`);
  }
  return res.json() as Promise<T>;
}

function toQuery(params: ResultsQueryParams): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v != null && v !== "") sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}

export const api = {
  async getResults(params: ResultsQueryParams = {}): Promise<Paginated<BenchmarkResult>> {
    if (USE_MOCK) {
      const all = generateMockResults(params.limit ?? 20);
      const filtered = all.filter((r) => {
        if (params.suite && r.suite !== params.suite) return false;
        if (params.branch && r.branch !== params.branch) return false;
        if (params.status && r.status !== params.status) return false;
        return true;
      });
      return { data: filtered, nextCursor: null, total: filtered.length };
    }
    return request<Paginated<BenchmarkResult>>(`/results${toQuery(params)}`);
  },

  async getResult(id: string): Promise<BenchmarkResult> {
    if (USE_MOCK) {
      const r = generateMockResults(1)[0];
      return { ...r, id };
    }
    return request<BenchmarkResult>(`/results/${encodeURIComponent(id)}`);
  },

  async getTrend(metricId: string, points = 30): Promise<BenchmarkTrend> {
    if (USE_MOCK) return generateMockTrend(metricId, points);
    return request<BenchmarkTrend>(
      `/trends/${encodeURIComponent(metricId)}?points=${points}`
    );
  },

  async getComparison(): Promise<ComparisonEntry[]> {
    if (USE_MOCK) return generateMockComparison();
    return request<ComparisonEntry[]>(`/comparison`);
  },

  async getAlerts(): Promise<AlertThreshold[]> {
    if (USE_MOCK) return generateMockAlerts();
    return request<AlertThreshold[]>(`/alerts`);
  },
};