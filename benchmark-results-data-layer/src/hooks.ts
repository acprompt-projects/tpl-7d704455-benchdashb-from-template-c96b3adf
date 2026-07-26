import { useQuery, useInfiniteQuery } from "@tanstack/react-query";
import { api } from "./api";
import type { ResultsQueryParams, BenchmarkStatus } from "./types";

export const queryKeys = {
  results: (params?: ResultsQueryParams) => ["results", params ?? {}] as const,
  result: (id: string) => ["result", id] as const,
  trend: (metricId: string, points?: number) =>
    ["trend", metricId, points ?? 30] as const,
  comparison: () => ["comparison"] as const,
  alerts: () => ["alerts"] as const,
};

export function useBenchmarkResults(params: ResultsQueryParams = {}) {
  return useQuery({
    queryKey: queryKeys.results(params),
    queryFn: () => api.getResults(params),
    staleTime: 30_000,
  });
}

export function useInfiniteBenchmarkResults(
  baseParams: Omit<ResultsQueryParams, "cursor"> = {}
) {
  return useInfiniteQuery({
    queryKey: ["results", "infinite", baseParams],
    queryFn: ({ pageParam }) => api.getResults({ ...baseParams, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    staleTime: 30_000,
  });
}

export function useBenchmarkResult(id: string | null | undefined) {
  return useQuery({
    queryKey: id ? queryKeys.result(id) : ["result", "disabled"],
    queryFn: () => api.getResult(id!),
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useBenchmarkTrend(metricId: string | null | undefined, points = 30) {
  return useQuery({
    queryKey: metricId ? queryKeys.trend(metricId, points) : ["trend", "disabled"],
    queryFn: () => api.getTrend(metricId!, points),
    enabled: !!metricId,
    staleTime: 60_000,
  });
}

export function useBenchmarkComparison() {
  return useQuery({
    queryKey: queryKeys.comparison(),
    queryFn: () => api.getComparison(),
    staleTime: 30_000,
  });
}

export function useBenchmarkAlerts(status?: BenchmarkStatus) {
  return useQuery({
    queryKey: [...queryKeys.alerts(), status ?? "all"],
    queryFn: async () => {
      const alerts = await api.getAlerts();
      return status ? alerts.filter((a) => a.triggered === status) : alerts;
    },
    refetchInterval: 15_000,
    staleTime: 10_000,
  });
}