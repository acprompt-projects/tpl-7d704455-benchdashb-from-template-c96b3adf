export type BenchmarkStatus = "passing" | "failing" | "warning";

export interface BenchmarkMetric {
  id: string;
  name: string;
  unit: string;
  value: number;
  previousValue?: number;
  deltaPercent?: number;
}

export interface BenchmarkResult {
  id: string;
  benchmarkId: string;
  benchmarkName: string;
  suite: string;
  status: BenchmarkStatus;
  timestamp: string;
  durationMs: number;
  branch: string;
  commitSha: string;
  metrics: BenchmarkMetric[];
}

export interface TrendPoint {
  timestamp: string;
  value: number;
  commitSha: string;
  branch: string;
}

export interface BenchmarkTrend {
  metricId: string;
  metricName: string;
  unit: string;
  points: TrendPoint[];
}

export interface ComparisonEntry {
  benchmarkId: string;
  benchmarkName: string;
  baselineValue: number;
  currentValue: number;
  deltaPercent: number;
  unit: string;
  status: BenchmarkStatus;
}

export interface AlertThreshold {
  metricId: string;
  metricName: string;
  warningPercent: number;
  failurePercent: number;
  currentValue: number;
  baselineValue: number;
  triggered: BenchmarkStatus;
}

export interface ResultsQueryParams {
  suite?: string;
  branch?: string;
  status?: BenchmarkStatus;
  limit?: number;
  cursor?: string;
}

export interface Paginated<T> {
  data: T[];
  nextCursor: string | null;
  total: number;
}