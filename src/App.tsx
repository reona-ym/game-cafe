import { useCallback, useEffect, useRef, useState } from 'react';
import { FastForward, Pause, Play, RotateCcw } from 'lucide-react';
import {
  DEFAULT_RULES,
  GAME_MINUTES_PER_REAL_SEC,
  START_MINUTE,
  TOTAL_OPEN_MINUTES,
  appendLog,
  createInitialSimulationState,
  formatGameTime,
  getTimePeriod,
  stepSimulation,
} from './engine/simulationEngine';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH, renderCafeCanvas } from './canvas/renderCafeCanvas';
import {
  OrderPreviewEvent,
  SeatingRules,
  SimSpeed,
  SimulationState,
} from './types/simulation';
import { ControlPanel } from './components/ControlPanel';
import {
  ORDER_PREVIEW_DURATION_SEC,
  OrderPreviewPanel,
} from './components/OrderPreviewPanel';
import { OperationLog } from './components/OperationLog';
import { ResultModal } from './components/ResultModal';

interface ActiveOrderPreview {
  event: OrderPreviewEvent;
  remainingSec: number;
}

interface HudSnapshot {
  currentMinute: number;
  isDayFinished: boolean;
  stats: SimulationState['stats'];
  logs: SimulationState['logs'];
  waitingCount: number;
  currentSeatedPeople: number;
  activePreview: ActiveOrderPreview | null;
  queuedPreviewCount: number;
}

function extractSnapshot(
  state: SimulationState,
  activePreview: ActiveOrderPreview | null,
  queuedPreviewCount: number,
): HudSnapshot {
  const currentSeatedPeople = state.seats.reduce((sum, s) => {
    if (s.status === 'OCCUPIED' && s.occupiedBy) {
      return sum + s.occupiedBy.partySize;
    }
    return sum;
  }, 0);

  return {
    currentMinute: state.currentMinute,
    isDayFinished: state.isDayFinished,
    stats: {
      ...state.stats,
      occupancy: { ...state.stats.occupancy },
    },
    logs: [...state.logs],
    waitingCount: state.waitingQueue.length,
    currentSeatedPeople,
    activePreview: activePreview ? { ...activePreview } : null,
    queuedPreviewCount,
  };
}

export default function App() {
  const simRef = useRef<SimulationState>(createInitialSimulationState());
  const rulesRef = useRef<SeatingRules>({ ...DEFAULT_RULES });
  const speedRef = useRef<SimSpeed>(1);

  // Real-time 5-second order preview state (non-blocking to simulation)
  const previewQueueRef = useRef<OrderPreviewEvent[]>([]);
  const activePreviewRef = useRef<ActiveOrderPreview | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  const [rules, setRules] = useState<SeatingRules>(() => ({ ...DEFAULT_RULES }));
  const [speed, setSpeed] = useState<SimSpeed>(1);
  const [hud, setHud] = useState<HudSnapshot>(() =>
    extractSnapshot(simRef.current, null, 0),
  );
  const [showResultModal, setShowResultModal] = useState(false);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;

    const rect = wrap.getBoundingClientRect();
    const availW = Math.max(320, rect.width - 20);
    const availH = Math.max(220, rect.height - 20);

    const scale = Math.min(availW / LOGICAL_WIDTH, availH / LOGICAL_HEIGHT);
    const cssW = Math.floor(LOGICAL_WIDTH * scale);
    const cssH = Math.floor(LOGICAL_HEIGHT * scale);
    const dpr = window.devicePixelRatio || 1;

    const targetPxW = Math.floor(cssW * dpr);
    const targetPxH = Math.floor(cssH * dpr);
    if (canvas.width !== targetPxW || canvas.height !== targetPxH) {
      canvas.width = targetPxW;
      canvas.height = targetPxH;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr * scale, dpr * scale);
    renderCafeCanvas(ctx, simRef.current, rulesRef.current);
    ctx.restore();
  }, []);

  const handleUpdateRules = useCallback(
    (patch: Partial<SeatingRules>, logNote?: string) => {
      const next = { ...rulesRef.current, ...patch };
      rulesRef.current = next;
      setRules(next);

      if (logNote) {
        appendLog(
          simRef.current,
          'rule',
          `${formatGameTime(simRef.current.currentMinute)} ${logNote}`,
        );
        setHud(
          extractSnapshot(
            simRef.current,
            activePreviewRef.current,
            previewQueueRef.current.length,
          ),
        );
      }
      drawFrame();
    },
    [drawFrame],
  );

  const handleSpeedChange = useCallback((nextSpeed: SimSpeed) => {
    speedRef.current = nextSpeed;
    setSpeed(nextSpeed);
  }, []);

  const handleReset = useCallback(() => {
    simRef.current = createInitialSimulationState();
    previewQueueRef.current = [];
    activePreviewRef.current = null;
    speedRef.current = 1;
    setSpeed(1);
    setShowResultModal(false);
    setHud(extractSnapshot(simRef.current, null, 0));
    drawFrame();
  }, [drawFrame]);

  // Main animation & simulation loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const loop = (now: number) => {
      const rawDtSec = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const currentSpeed = speedRef.current;
      const state = simRef.current;

      if (currentSpeed > 0 && !state.isDayFinished) {
        const deltaGameMin = rawDtSec * GAME_MINUTES_PER_REAL_SEC * currentSpeed;
        const prevLogCount = state.logs.length;
        const prevTopLogId = state.logs[0]?.id;
        const wasFinished = state.isDayFinished;

        stepSimulation(state, deltaGameMin, rulesRef.current);

        // Drain newly emitted order preview events into local display queue
        let previewChanged = false;
        if (state.pendingOrderPreviews.length > 0) {
          previewQueueRef.current.push(...state.pendingOrderPreviews);
          state.pendingOrderPreviews.length = 0;
          // Keep preview backlog bounded during peak rush so previews stay fresh
          if (previewQueueRef.current.length > 4) {
            previewQueueRef.current.splice(0, previewQueueRef.current.length - 4);
          }
          previewChanged = true;
        }

        // Advance active 5-second real-time order preview timer (never pauses simulation)
        if (activePreviewRef.current) {
          activePreviewRef.current.remainingSec -= rawDtSec;
          if (activePreviewRef.current.remainingSec <= 0) {
            activePreviewRef.current = null;
            previewChanged = true;
          }
        }
        if (!activePreviewRef.current && previewQueueRef.current.length > 0) {
          const nextEvent = previewQueueRef.current.shift()!;
          activePreviewRef.current = {
            event: nextEvent,
            remainingSec: ORDER_PREVIEW_DURATION_SEC,
          };
          previewChanged = true;
        }

        hudSyncAccum += rawDtSec;
        const logChanged =
          state.logs.length !== prevLogCount || state.logs[0]?.id !== prevTopLogId;

        if (!wasFinished && state.isDayFinished) {
          speedRef.current = 0;
          setSpeed(0);
          setHud(
            extractSnapshot(
              state,
              activePreviewRef.current,
              previewQueueRef.current.length,
            ),
          );
          setShowResultModal(true);
        } else if (previewChanged || logChanged || hudSyncAccum >= 0.1) {
          hudSyncAccum = 0;
          setHud(
            extractSnapshot(
              state,
              activePreviewRef.current,
              previewQueueRef.current.length,
            ),
          );
        }
      }

      drawFrame();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [drawFrame]);

  // Redraw on container resize
  useEffect(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    const observer = new ResizeObserver(() => {
      drawFrame();
    });
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [drawFrame]);

  const period = getTimePeriod(hud.currentMinute);
  const dayProgressPct = Math.min(
    100,
    Math.max(0, ((hud.currentMinute - START_MINUTE) / TOTAL_OPEN_MINUTES) * 100),
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F6F7F9] text-slate-900">
      {/* Top Header Bar */}
      <header className="h-12 shrink-0 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h1 className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
            カフェ経営＆座席案内シミュレーション
          </h1>
          <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">
            v0.0.1 · 自動進行
          </span>
        </div>

        {/* Time & Period Status */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold font-mono-num text-slate-900">
              {formatGameTime(hud.currentMinute)}
            </span>
            <span className="text-xs text-slate-400 font-mono-num">/ 20:00</span>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
              {period.label}
            </span>
          </div>

          <div className="flex flex-col w-28 gap-0.5">
            <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-slate-900 rounded-full transition-[width] duration-150"
                style={{ width: `${dayProgressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Simulation Playback Controls */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg"
            role="group"
            aria-label="再生速度"
          >
            <button
              type="button"
              onClick={() => handleSpeedChange(0)}
              disabled={hud.isDayFinished}
              className={`px-2 py-1 text-xs font-semibold rounded-md inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                speed === 0
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Pause className="w-3.5 h-3.5" />
              一時停止
            </button>
            <button
              type="button"
              onClick={() => handleSpeedChange(1)}
              disabled={hud.isDayFinished}
              className={`px-2 py-1 text-xs font-semibold rounded-md inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                speed === 1
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              1倍速
            </button>
            <button
              type="button"
              onClick={() => handleSpeedChange(2)}
              disabled={hud.isDayFinished}
              className={`px-2 py-1 text-xs font-semibold rounded-md inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40 ${
                speed === 2
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FastForward className="w-3.5 h-3.5" />
              2倍速
            </button>
          </div>

          {hud.isDayFinished && !showResultModal && (
            <button
              type="button"
              onClick={() => setShowResultModal(true)}
              className="px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              リザルト
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            リセット
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 min-h-0 flex">
        {/* Left + Center: Existing Canvas Stage & Bottom Operation Log */}
        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          <div
            ref={canvasWrapRef}
            className="flex-1 min-h-0 flex items-center justify-center p-2.5 overflow-hidden"
          >
            <canvas
              ref={canvasRef}
              className="rounded-xl border border-slate-200 bg-white shadow-xs"
            />
          </div>

          <OperationLog logs={hud.logs} />
        </div>

        {/* Right: 5s Read-only Order Preview + Stats & Seating Rules */}
        <aside className="w-[388px] shrink-0 border-l border-slate-200 bg-white flex flex-col min-h-0 overflow-y-auto">
          <OrderPreviewPanel
            activePreview={hud.activePreview}
            queuedPreviewCount={hud.queuedPreviewCount}
          />
          <ControlPanel
            stats={hud.stats}
            currentSeatedPeople={hud.currentSeatedPeople}
            waitingCount={hud.waitingCount}
            rules={rules}
            onUpdateRules={handleUpdateRules}
          />
        </aside>
      </div>

      {/* End-of-Day Result Modal */}
      {showResultModal && hud.isDayFinished && (
        <ResultModal
          state={simRef.current}
          rules={rules}
          onReset={handleReset}
          onClose={() => setShowResultModal(false)}
        />
      )}
    </div>
  );
}
