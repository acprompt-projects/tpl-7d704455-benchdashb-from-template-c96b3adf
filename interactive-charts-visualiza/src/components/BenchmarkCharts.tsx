import React, { useState, useCallback, useRef, useMemo } from 'react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, Brush, ReferenceLine,
  Area, AreaChart, Cell
} from 'recharts';

// ── Types ────────────────────────────────────────────────────────────────────
export interface TrendDataPoint {
  date: string;
  [metric: string]: string | number;
}

export interface ComparisonDataPoint {
  name: string;
  value: number;
  baseline?: number;
  threshold?: number;
}

export interface HeatmapCell {
  x: number;
  y: number;
  value: number;
  label?: string;
}

export interface ChartProps {
  width?: string | number;
  height?: number;
  title?: string;
  exportEnabled?: boolean;
}

export interface TrendChartProps extends ChartProps {
  data: TrendDataPoint[];
  metrics: { key: string; color: string; name?: string }[];
  thresholds?: { metric: string; value: number; label?: string }[];
  onBrushChange?: (range: { startIndex: number; endIndex: number }) => void;
}

export interface ComparisonBarProps extends ChartProps {
  data: ComparisonDataPoint[];
  color?: string;
  showBaseline?: boolean;
  alertThreshold?: number;
}

export interface HeatmapProps extends ChartProps {
  data: HeatmapCell[];
  xLabels: string[];
  yLabels: string[];
  colorScale?: [string, string, string];
  onCellClick?: (cell: HeatmapCell) => void;
}

// ── Export helpers ───────────────────────────────────────────────────────────
function svgToPng(svgEl: SVGElement, w: number, h: number): Promise<Blob> {
  const serializer = new XMLSerializer();
  const svgStr = serializer.serializeToString(svgEl);
  const canvas = document.createElement('canvas');
  canvas.width = w * 2;
  canvas.height = h * 2;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);
  const img = new Image();
  return new Promise((resolve, reject) => {
    img.onload = () => {
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob((b) => (b ? resolve(b) : reject()), 'image/png');
    };
    img.onerror = reject;
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgStr)));
  });
}

function useChartExport(containerRef: React.RefObject<HTMLDivElement | null>, title: string) {
  const [exporting, setExporting] = useState(false);
  const exportPng = useCallback(async () => {
    const container = containerRef.current;
    if (!container) return;
    setExporting(true);
    try {
      const svg = container.querySelector('.recharts-surface') as SVGElement | null;
      if (!svg) return;
      const rect = container.getBoundingClientRect();
      const blob = await svgToPng(svg, rect.width, rect.height);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.replace(/\s+/g, '_')}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }, [title]);
  const exportCsv = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const table = container.querySelector('table');
    if (!table) return;
    const rows = Array.from(table.querySelectorAll('tr'));
    const csv = rows.map((r) =>
      Array.from(r.querySelectorAll('th,td')).map((c) => `"${c.textContent}"`).join(',')
    ).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [title]);
  return { exporting, exportPng, exportCsv };
}

// ── ChartHeader ─────────────────────────────────────────────────────────────
function ChartHeader({ title, exporting, onExportPng, exportEnabled }: {
  title?: string; exporting: boolean; onExportPng: () => void; exportEnabled?: boolean;
}) {
  if (!title && !exportEnabled) return null;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
      <h3 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: '#1e293b' }}>{title}</h3>
      {exportEnabled && (
        <button
          onClick={onExportPng}
          disabled={exporting}
          style={{
            fontSize: 11, padding: '4px 10px', borderRadius: 4, border: '1px solid #cbd5e1',
            background: exporting ? '#f1f5f9' : '#fff', cursor: exporting ? 'wait' : 'pointer', color: '#334155'
          }}
        >
          {exporting ? 'Exporting…' : '⬇ PNG'}
        </button>
      )}
    </div>
  );
}

// ── Custom Tooltip ───────────────────────────────────────────────────────────
function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: '#fff', border: '1px solid #e2e8f0', borderRadius: 6, padding: '8px 12px',
      boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', fontSize: 12, maxWidth: 260
    }}>
      <p style={{ margin: '0 0 4px', fontWeight: 600, color: '#334155' }}>{label}</p>
      {payload.map((p: any, i: number) => (
        <p key={i} style={{ margin: '2px 0', color: p.color }}>
          <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: p.color, marginRight: 6 }} />
          {p.name}: <strong>{typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</strong>
        </p>
      ))}
    </div>
  );
}

// ── TrendLineChart ───────────────────────────────────────────────────────────
export function TrendLineChart({
  data, metrics, thresholds = [], width = '100%', height = 340,
  title, exportEnabled = true, onBrushChange
}: TrendChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { exporting, exportPng } = useChartExport(ref, title ?? 'trend');
  const [opacity, setOpacity] = useState<Record<string, number>>({});

  const handleLegendMouseEnter = useCallback((e: any) => {
    setOpacity((o) => ({ ...o, [e.dataKey]: 1 }));
  }, []);
  const handleLegendMouseLeave = useCallback((e: any) => {
    setOpacity((o) => ({ ...o, [e.dataKey]: 0.3 }));
  }, []);

  return (
    <div ref={ref} style={{ width, minWidth: 300 }}>
      <ChartHeader title={title} exporting={exporting} onExportPng={exportPng} exportEnabled={exportEnabled} />
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <defs>
            {metrics.map((m) => (
              <linearGradient key={m.key} id={`grad-${m.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={m.color} stopOpacity={0.25} />
                <stop offset="95%" stopColor={m.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#94a3b8" />
          <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" />
          <Tooltip content={<ChartTooltip />} />
          <Legend onMouseEnter={handleLegendMouseEnter} onMouseLeave={handleLegendMouseLeave} />
          {thresholds.map((t, i) => (
            <ReferenceLine key={i} y={t.value} stroke="#ef4444" strokeDasharray="6 3" label={{ value: t.label ?? `Threshold ${t.value}`, fontSize: 10, fill: '#ef4444' }} />
          ))}
          {metrics.map((m) => (
            <Area
              key={m.key} type="monotone" dataKey={m.key} name={m.name ?? m.key}
              stroke={m.color} strokeWidth={2} fill={`url(#grad-${m.key})`}
              strokeOpacity={opacity[m.key] ?? 1} fillOpacity={opacity[m.key] ?? 1}
              dot={false} activeDot={{ r: 4, strokeWidth: 2 }}
            />
          ))}
          <Brush dataKey="date" height={24} stroke="#3b82f6" onChange={onBrushChange as any}
            tickFormatter={(v: string) => v.slice(5)} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── ComparisonBarChart ───────────────────────────────────────────────────────
export function ComparisonBarChart({
  data, color = '#3b82f6', height = 300, width = '100%',
  title, exportEnabled = true, showBaseline = true, alertThreshold
}: ComparisonBarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { exporting, exportPng } = useChartExport(ref, title ?? 'comparison');

  const getBarColor = useCallback((d: ComparisonDataPoint) => {
    if (alertThreshold !== undefined && d.value > alertThreshold) return '#ef4444';
    if (d.baseline !== undefined && d.value > d.baseline * 1.1) return '#f59e0b';
    return color;
  }, [color, alertThreshold]);

  return (
    <div ref={ref} style={{ width, minWidth: 280 }}>
      <ChartHeader title={title} exporting={exporting} onExportPng={exportPng} exportEnabled={exportEnabled} />
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} stroke="#94a3b8" />
          <YAxis tick={{ fontSize: 11 }} stroke="#94a3b8" />
          <Tooltip content={<ChartTooltip />} />
          <Legend />
          <Bar dataKey="value" name="Result" radius={[4, 4, 0, 0]} maxBarSize={48}>
            {data.map((d, i) => <Cell key={i} fill={getBarColor(d)} />)}
          </Bar>
          {showBaseline && (
            <Bar dataKey="baseline" name="Baseline" fill="#94a3b8" radius={[4, 4, 0, 0]} maxBarSize={48} opacity={0.5} />
          )}
          {alertThreshold !== undefined && (
            <ReferenceLine y={alertThreshold} stroke="#ef4444" strokeDasharray="6 3"
              label={{ value: 'Alert', fontSize: 10, fill: '#ef4444' }} />
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ── RegressionHeatmap ────────────────────────────────────────────────────────
export function RegressionHeatmap({
  data, xLabels, yLabels, height = 320, width = '100%',
  title, exportEnabled = true, colorScale = ['#10b981', '#fbbf24', '#ef4444'],
  onCellClick
}: HeatmapProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { exporting, exportPng } = useChartExport(ref, title ?? 'heatmap');
  const [hovered, setHovered] = useState<HeatmapCell | null>(null);

  const { min, max } = useMemo(() => {
    const vals = data.map((d) => d.value);
    return { min: Math.min(...vals), max: Math.max(...vals) };
  }, [data]);

  const getColor = useCallback((v: number) => {
    const t = max === min ? 0.5 : (v - min) / (max - min);
    if (t < 0.5) {
      const u = t * 2;
      return lerpColor(colorScale[0], colorScale[1], u);
    }
    return lerpColor(colorScale[1], colorScale[2], (t - 0.5) * 2);
  }, [min, max, colorScale]);

  const cellW = 64, cellH = 36, padLeft = 80, padTop = 28, padRight = 16, padBottom = 8;
  const svgW = padLeft + xLabels.length * cellW + padRight;
  const svgH = padTop + yLabels.length * cellH + padBottom;

  return (
    <div ref={ref} style={{ width, minWidth: 280 }}>
      <ChartHeader title={title} exporting={exporting} onExportPng={exportPng} exportEnabled={exportEnabled} />
      <div style={{ position: 'relative', overflowX: 'auto' }}>
        <svg width={svgW} height={svgH} style={{ display: 'block' }}>
          {xLabels.map((xl, i) => (
            <text key={`x${i}`} x={padLeft + i * cellW + cellW / 2} y={16}
              textAnchor="middle" fontSize={10} fill="#64748b">{xl}</text>
          ))}
          {yLabels.map((yl, i) => (
            <text key={`y${i}`} x={padLeft - 6} y={padTop + i * cellH + cellH / 2 + 4}
              textAnchor="end" fontSize={10} fill="#64748b">{yl}</text>
          ))}
          {data.map((cell, i) => {
            const cx = padLeft + cell.x * cellW;
            const cy = padTop + cell.y * cellH;
            const isHov = hovered && hovered.x === cell.x && hovered.y === cell.y;
            return (
              <g key={i}>
                <rect x={cx + 1} y={cy + 1} width={cellW - 2} height={cellH - 2}
                  rx={3} fill={getColor(cell.value)}
                  stroke={isHov ? '#1e293b' : 'none'} strokeWidth={isHov ? 2 : 0}
                  style={{ cursor: onCellClick ? 'pointer' : 'default', transition: 'opacity 0.15s' }}
                  opacity={isHov ? 1 : 0.88}
                  onMouseEnter={() => setHovered(cell)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => onCellClick?.(cell)}
                />
                <text x={cx + cellW / 2} y={cy + cellH / 2 + 4} textAnchor="middle"
                  fontSize={10} fontWeight={600} fill={cell.value > (min + max) / 2 ? '#fff' : '#1e293b'}>
                  {cell.value.toFixed(1)}
                </text>
              </g>
            );
          })}
        </svg>
        {hovered && (
          <div style={{
            position: 'absolute', top: padTop + hovered.y * cellH - 32,
            left: padLeft + hovered.x * cellW, background: '#1e293b', color: '#fff',
            fontSize: 11, padding: '3px 8px', borderRadius: 4, pointerEvents: 'none',
            whiteSpace: 'nowrap'
          }}>
            {xLabels[hovered.x]} × {yLabels[hovered.y]}: {hovered.value.toFixed(2)}
            {hovered.label && ` (${hovered.label})`}
          </div>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, fontSize: 10, color: '#64748b' }}>
        <span>Low</span>
        <div style={{ width: 120, height: 10, borderRadius: 3, background: `linear-gradient(to right, ${colorScale[0]}, ${colorScale[1]}, ${colorScale[2]})` }} />
        <span>High</span>
      </div>
    </div>
  );
}

// ── Color interpolation ──────────────────────────────────────────────────────
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function lerpColor(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}