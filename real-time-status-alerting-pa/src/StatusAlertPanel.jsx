import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useBenchmarkStream, DEFAULT_THRESHOLDS } from './useBenchmarkStream';

const STATUS_COLORS = { running: '#3b82f6', queued: '#f59e0b', completed: '#10b981', failed: '#ef4444' };
const ALERT_SEVERITY = { info: 'ℹ️', warning: '⚠️', critical: '🚨' };

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function ThresholdConfig({ thresholds, onChange }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(thresholds);

  useEffect(() => setDraft(thresholds), [thresholds]);

  const save = () => { onChange(draft); setOpen(false); };

  return (
    <div style={{ marginBottom: 12 }}>
      <button onClick={() => setOpen(!open)} style={styles.btnSmall}>
        {open ? 'Close' : '⚙️ Thresholds'}
      </button>
      {open && (
        <div style={styles.thresholdPanel}>
          {Object.entries(draft).map(([key, val]) => (
            <div key={key} style={styles.thresholdRow}>
              <label style={styles.label}>{key.replace(/([A-Z])/g, ' $1').trim()}</label>
              <input type="number" value={val} min={0}
                onChange={e => setDraft(d => ({ ...d, [key]: Number(e.target.value) }))}
                style={styles.input} />
            </div>
          ))}
          <button onClick={save} style={{ ...styles.btnSmall, marginTop: 8 }}>Save</button>
        </div>
      )}
    </div>
  );
}

function RunItem({ run }) {
  const dot = { width: 8, height: 8, borderRadius: '50%', background: STATUS_COLORS[run.status] || '#999', display: 'inline-block', marginRight: 8 };
  return (
    <div style={styles.runRow}>
      <span style={dot} />
      <span style={{ flex: 1, fontWeight: 500 }}>{run.name}</span>
      <span style={{ color: STATUS_COLORS[run.status], fontSize: 12 }}>{run.status}</span>
      {run.duration && <span style={{ color: '#94a3b8', fontSize: 12, marginLeft: 8 }}>{run.duration}s</span>}
    </div>
  );
}

function FailureItem({ fail }) {
  return (
    <div style={styles.failureRow}>
      <span style={{ color: '#ef4444', marginRight: 8 }}>✕</span>
      <span style={{ flex: 1, color: '#fca5a5', fontSize: 13 }}>{fail.name}</span>
      <span style={{ color: '#94a3b8', fontSize: 11 }}>{formatTime(fail.timestamp)}</span>
    </div>
  );
}

function AlertBanner({ alerts, onDismiss }) {
  if (!alerts.length) return null;
  const top = alerts[0];
  return (
    <div style={{ ...styles.alertBanner, borderLeftColor: top.severity === 'critical' ? '#ef4444' : '#f59e0b' }}>
      <span>{ALERT_SEVERITY[top.severity]} {top.message}</span>
      <button onClick={() => onDismiss(top.id)} style={styles.dismissBtn}>✕</button>
    </div>
  );
}

export default function StatusAlertPanel({ pollInterval = 3000, apiBase = '/api/benchmarks', thresholds: externalThresholds }) {
  const { runs, queueDepth, failures, alerts, thresholds, updateThresholds, dismissAlert, connectionStatus } =
    useBenchmarkStream({ pollInterval, apiBase, initialThresholds: externalThresholds });

  const queuePct = Math.min((queueDepth / thresholds.maxQueueDepth) * 100, 100);
  const queueAlert = queueDepth >= thresholds.maxQueueDepth ? 'critical' : queueDepth >= thresholds.maxQueueDepth * 0.7 ? 'warning' : 'info';

  return (
    <div style={styles.panel}>
      <div style={styles.header}>
        <h2 style={styles.title}>Live Status & Alerts</h2>
        <span style={{
          ...styles.connDot,
          background: connectionStatus === 'connected' ? '#10b981' : connectionStatus === 'error' ? '#ef4444' : '#f59e0b'
        }} />
      </div>

      <AlertBanner alerts={alerts} onDismiss={dismissAlert} />

      <ThresholdConfig thresholds={thresholds} onChange={updateThresholds} />

      <div style={styles.statsRow}>
        <div style={styles.statCard}>
          <div style={styles.statValue}>{runs.filter(r => r.status === 'running').length}</div>
          <div style={styles.statLabel}>Running</div>
        </div>
        <div style={styles.statCard}>
          <div style={styles.statValue} style={{ color: queueAlert === 'critical' ? '#ef4444' : queueAlert === 'warning' ? '#f59e0b' : '#e2e8f0' }}>
            {queueDepth}
          </div>
          <div style={styles.statLabel}>Queue Depth</div>
          <div style={styles.barBg}><div style={{ ...styles.barFill, width: `${queuePct}%`, background: queueAlert === 'critical' ? '#ef4444' : queueAlert === 'warning' ? '#f59e0b' : '#3b82f6' }} /></div>
        </div>
        <div style={styles.statCard}>
          <div style={{ ...styles.statValue, color: failures.length > 0 ? '#ef4444' : '#e2e8f0' }}>{failures.length}</div>
          <div style={styles.statLabel}>Recent Failures</div>
        </div>
      </div>

      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>Active Runs</h3>
        {runs.filter(r => r.status === 'running' || r.status === 'queued').length === 0
          ? <div style={styles.empty}>No active runs</div>
          : runs.filter(r => r.status === 'running' || r.status === 'queued').map(r => <RunItem key={r.id} run={r} />)}
      </div>

      <div style={styles.section}>
        <h3 style={styles.sectionTitle}>Recent Failures</h3>
        {failures.length === 0
          ? <div style={styles.empty}>No recent failures</div>
          : failures.slice(0, 5).map(f => <FailureItem key={f.id} fail={f} />)}
      </div>
    </div>
  );
}

const styles = {
  panel: { background: '#0f172a', borderRadius: 12, padding: 20, color: '#e2e8f0', fontFamily: 'Inter, system-ui, sans-serif', maxWidth: 520 },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: 700, margin: 0 },
  connDot: { width: 10, height: 10, borderRadius: '50%', display: 'inline-block' },
  statsRow: { display: 'flex', gap: 12, marginBottom: 16 },
  statCard: { flex: 1, background: '#1e293b', borderRadius: 8, padding: 12, textAlign: 'center' },
  statValue: { fontSize: 28, fontWeight: 700, color: '#e2e8f0' },
  statLabel: { fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },
  barBg: { height: 4, background: '#334155', borderRadius: 2, marginTop: 6, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 2, transition: 'width 0.5s ease' },
  section: { marginBottom: 12 },
  sectionTitle: { fontSize: 13, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5, margin: '0 0 8px 0' },
  runRow: { display: 'flex', alignItems: 'center', padding: '6px 8px', background: '#1e293b', borderRadius: 6, marginBottom: 4 },
  failureRow: { display: 'flex', alignItems: 'center', padding: '6px 8px', background: '#1c1017', borderRadius: 6, marginBottom: 4 },
  empty: { color: '#64748b', fontSize: 13, fontStyle: 'italic', padding: 8 },
  alertBanner: { background: '#1e293b', borderLeft: '4px solid #f59e0b', padding: '10px 12px', borderRadius: 6, marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13 },
  dismissBtn: { background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', fontSize: 14, padding: 0 },
  btnSmall: { background: '#334155', border: 'none', color: '#e2e8f0', padding: '6px 12px', borderRadius: 6, cursor: 'pointer', fontSize: 12 },
  thresholdPanel: { background: '#1e293b', borderRadius: 8, padding: 12, marginTop: 8 },
  thresholdRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  label: { fontSize: 13, color: '#94a3b8' },
  input: { width: 80, background: '#0f172a', border: '1px solid #334155', color: '#e2e8f0', borderRadius: 4, padding: '4px 8px', fontSize: 13 },
};