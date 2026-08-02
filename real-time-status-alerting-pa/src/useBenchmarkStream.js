import { useState, useEffect, useCallback, useRef } from 'react';

export const DEFAULT_THRESHOLDS = {
  maxQueueDepth: 50,
  maxConsecutiveFailures: 3,
  maxRunDuration: 600,
  maxFailureRate: 0.15,
};

export function useBenchmarkStream({ pollInterval = 3000, apiBase = '/api/benchmarks', initialThresholds } = {}) {
  const [runs, setRuns] = useState([]);
  const [queueDepth, setQueueDepth] = useState(0);
  const [failures, setFailures] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [thresholds, setThresholds] = useState(initialThresholds || DEFAULT_THRESHOLDS);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const alertIdRef = useRef(0);
  const consecutiveFailuresRef = useRef(0);
  const wsRef = useRef(null);
  const pollTimerRef = useRef(null);
  const mountedRef = useRef(true);

  const addAlert = useCallback((severity, message) => {
    const id = ++alertIdRef.current;
    setAlerts(prev => [{ id, severity, message, timestamp: Date.now() }, ...prev].slice(0, 10));
  }, []);

  const dismissAlert = useCallback((id) => {
    setAlerts(prev => prev.filter(a => a.id !== id));
  }, []);

  const updateThresholds = useCallback((newThresholds) => {
    setThresholds(newThresholds);
  }, []);

  const processUpdate = useCallback((data) => {
    if (!mountedRef.current) return;
    const { activeRuns = [], queueDepth: qd = 0, recentFailures = [] } = data;

    setRuns(activeRuns);
    setQueueDepth(qd);
    setFailures(recentFailures);

    // Queue depth threshold
    if (qd >= thresholds.maxQueueDepth) {
      addAlert('critical', `Queue depth critical: ${qd} (threshold: ${thresholds.maxQueueDepth})`);
    } else if (qd >= thresholds.maxQueueDepth * 0.7) {
      addAlert('warning', `Queue depth elevated: ${qd} (threshold: ${thresholds.maxQueueDepth})`);
    }

    // Consecutive failures
    const latestCompleted = activeRuns.filter(r => r.status === 'completed' || r.status === 'failed');
    const lastFailed = latestCompleted.length > 0 && latestCompleted[latestCompleted.length - 1].status === 'failed';
    consecutiveFailuresRef.current = lastFailed ? consecutiveFailuresRef.current + 1 : 0;
    if (consecutiveFailuresRef.current >= thresholds.maxConsecutiveFailures) {
      addAlert('critical', `${consecutiveFailuresRef.current} consecutive failures (threshold: ${thresholds.maxConsecutiveFailures})`);
    }

    // Long-running benchmarks
    activeRuns.filter(r => r.status === 'running' && r.duration).forEach(r => {
      if (r.duration > thresholds.maxRunDuration) {
        addAlert('warning', `Run "${r.name}" exceeded ${thresholds.maxRunDuration}s (${Math.round(r.duration)}s)`);
      }
    });

    // Failure rate
    const total = recentFailures.length + activeRuns.filter(r => r.status === 'completed').length;
    if (total >= 5) {
      const rate = recentFailures.length / total;
      if (rate > thresholds.maxFailureRate) {
        addAlert('warning', `Failure rate ${(rate * 100).toFixed(1)}% exceeds threshold ${(thresholds.maxFailureRate * 100).toFixed(0)}%`);
      }
    }
  }, [thresholds, addAlert]);

  // WebSocket connection attempt
  const connectWS = useCallback(() => {
    try {
      const wsUrl = apiBase.replace(/^http/, 'ws').replace(/\/$/, '') + '/ws';
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => { if (mountedRef.current) setConnectionStatus('connected'); };
      ws.onmessage = (event) => {
        try { processUpdate(JSON.parse(event.data)); } catch { /* ignore parse errors */ }
      };
      ws.onerror = () => { if (mountedRef.current) setConnectionStatus('error'); };
      ws.onclose = () => {
        wsRef.current = null;
        if (mountedRef.current) setConnectionStatus('disconnected');
        // Reconnect after delay
        setTimeout(() => { if (mountedRef.current && !wsRef.current) connectWS(); }, 5000);
      };
    } catch {
      // WebSocket not available, fall back to polling
      if (mountedRef.current) setConnectionStatus('polling');
    }
  }, [apiBase, processUpdate]);

  // Polling fallback
  const poll = useCallback(async () => {
    try {
      const res = await fetch(`${apiBase}/status`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (mountedRef.current && !wsRef.current) {
        setConnectionStatus('connected');
        processUpdate(data);
      }
    } catch {
      if (mountedRef.current && !wsRef.current) setConnectionStatus('error');
    }
  }, [apiBase, processUpdate]);

  useEffect(() => {
    mountedRef.current = true;
    connectWS();

    pollTimerRef.current = setInterval(() => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        poll();
      }
    }, pollInterval);

    // Initial fetch
    poll();

    return () => {
      mountedRef.current = false;
      if (wsRef.current) wsRef.current.close();
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, [connectWS, poll, pollInterval]);

  return { runs, queueDepth, failures, alerts, thresholds, updateThresholds, dismissAlert, connectionStatus };
}