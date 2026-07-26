import type {
  BenchmarkResult,
  BenchmarkTrend,
  ComparisonEntry,
  AlertThreshold,
} from "./types";

const suites = ["core", "rendering", "network", "memory"];
const branches = ["main", "develop", "feature/optimize"];
const commitShas = ["a1b2c3d", "e4f5g6h", "i7j8k9l", "m0n1o2p"];

function rand(min: number, max: number, dp = 2): number {
  return Number((Math.random() * (max - min) + min).toFixed(dp));
}

function makeMetrics(baseId: string) {
  return [
    { id: `${baseId}-fps`, name: "Frame Rate", unit: "fps", value: rand(45, 62, 1) },
    { id: `${baseId}-cpu`, name: "CPU Usage", unit: "%", value: rand(20, 65, 1) },
    { id: `${baseId}-mem`, name: "Memory", unit: "MB", value: rand(80, 220, 1) },
    { id: `${baseId}-lat`, name: "Latency", unit: "ms", value: rand(8, 45, 2) },
  ];
}

export function generateMockResults(count = 20): BenchmarkResult[] {
  const results: BenchmarkResult[] = [];
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const suite = suites[i % suites.length];
    const branch = branches[i % branches.length];
    const commit = commitShas[i % commitShas.length];
    const metrics = makeMetrics(`b-${i}`);
    const prev = makeMetrics(`b-${i}`);
    metrics.forEach((m, j) => {
      m.previousValue = prev[j].value;
      m.deltaPercent = Number(
        (((m.value - prev[j].value) / prev[j].value) * 100).toFixed(2)
      );
    });
    const failing = metrics.some((m) => Math.abs(m.deltaPercent ?? 0) > 15);
    const warning = metrics.some((m) => Math.abs(m.deltaPercent ?? 0) > 8);
    results.push({
      id: `result-${i}`,
      benchmarkId: `bench-${i % 8}`,
      benchmarkName: `${suite} benchmark ${i % 8}`,
      suite,
      status: failing ? "failing" : warning ? "warning" : "passing",
      timestamp: new Date(now - i * 3600_000).toISOString(),
      durationMs: Math.round(rand(120, 4800, 0)),
      branch,
      commitSha: commit,
      metrics,
    });
  }
  return results;
}

export function generateMockTrend(metricId: string, points = 30): BenchmarkTrend {
  const result = generateMockResults(1)[0];
  const metric = result.metrics.find((m) => m.id.includes(metricId)) ?? result.metrics[0];
  const trendPoints = metric;
  const now = Date.now();
  const pts = Array.from({ length: points }, (_, i) => ({
    timestamp: new Date(now - (points - i) * 3600_000).toISOString(),
    value: Number((trendPoints.value * (0.9 + Math.random() * 0.2)).toFixed(2)),
    commitSha: commitShas[i % commitShas.length],
    branch: branches[i % branches.length],
  }));
  return {
    metricId: trendPoints.id,
    metricName: trendPoints.name,
    unit: trendPoints.unit,
    points: pts,
  };
}

export function generateMockComparison(): ComparisonEntry[] {
  const base = generateMockResults(10);
  return base.slice(0, 6).map((r) => {
    const m = r.metrics[0];
    const baseline = m.previousValue ?? m.value;
    return {
      benchmarkId: r.benchmarkId,
      benchmarkName: r.benchmarkName,
      baselineValue: baseline,
      currentValue: m.value,
      deltaPercent: m.deltaPercent ?? 0,
      unit: m.unit,
      status: r.status,
    };
  });
}

export function generateMockAlerts(): AlertThreshold[] {
  return generateMockResults(8)
    .filter((r) => r.status !== "passing")
    .slice(0, 5)
    .map((r) => {
      const m = r.metrics[0];
      const baseline = m.previousValue ?? m.value;
      return {
        metricId: m.id,
        metricName: m.name,
        warningPercent: 8,
        failurePercent: 15,
        currentValue: m.value,
        baselineValue: baseline,
        triggered: r.status,
      };
    });
}