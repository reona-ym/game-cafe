import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { GroupedOrderInput, createEmptyGroupedOrder } from './data/menu';
import {
  APP_VERSION,
  GAME_MINUTES_PER_REAL_SEC,
  PENALTY_YEN_PER_POINT,
  START_MINUTE,
  TOTAL_OPEN_MINUTES,
  applyDayTransitionUnlock,
  applyShopChoice,
  commitActiveOrder,
  commitSeatOrTakeout,
  createDayGameState,
  createInitialCampaignState,
  finalizeCurrentDay,
  formatGameTime,
  formatYen,
  loadBestScore,
  partyLabel,
  saveBestScoreIfHigher,
  shopChoiceLabel,
  startOrderFromQueue,
  stepGameSimulation,
  submitFullHouseRefusal,
  toggleQueueSelection,
} from './engine/simulationEngine';
import {
  FLOOR_LOGICAL_HEIGHT,
  FLOOR_LOGICAL_WIDTH,
  hitTestFloorCanvas,
  renderCafeCanvas,
} from './canvas/renderCafeCanvas';
import {
  ActiveOrderSession,
  BestScoreRecord,
  CampaignState,
  DayRecord,
  FeedbackMessage,
  GamePhase,
  GameState,
  ShopChoice,
} from './types/simulation';
import { OrderInputPanel } from './components/OrderInputPanel';
import { ResultModal } from './components/ResultModal';
import { ShopModal } from './components/ShopModal';
import { PixelCafeLogo, PixelCustomerIcon, PixelTakeoutBag } from './components/PixelIcons';
import {
  getSfxMuted,
  playClosingBell,
  playError,
  playSuccess,
  playTap,
  playTurnAway,
  setSfxMuted,
} from './audio/sfx';

interface HudSnapshot {
  allowDineIn: boolean;
  currentMinute: number;
  revenue: number;
  penaltyPoints: number;
  penaltiesYen: number;
  waitingQueue: GameState['waitingQueue'];
  selectedQueueCustomerId: number | null;
  activeOrder: ActiveOrderSession | null;
  isDayFinished: boolean;
}

function extractSnapshot(state: GameState): HudSnapshot {
  return {
    allowDineIn: state.allowDineIn,
    currentMinute: state.currentMinute,
    revenue: state.stats.revenue,
    penaltyPoints: state.stats.penaltyPoints,
    penaltiesYen: state.stats.penaltiesYen,
    waitingQueue: state.waitingQueue.map((c) => ({ ...c })),
    selectedQueueCustomerId: state.selectedQueueCustomerId,
    activeOrder: state.activeOrder
      ? {
          customer: state.activeOrder.customer,
          destinationLabel: state.activeOrder.destinationLabel,
          destinationKind: state.activeOrder.destinationKind,
          input: {
            drinkSizes: {
              blend: { ...state.activeOrder.input.drinkSizes.blend },
              latte: { ...state.activeOrder.input.drinkSizes.latte },
              earlgrey: { ...state.activeOrder.input.drinkSizes.earlgrey },
              milktea: { ...state.activeOrder.input.drinkSizes.milktea },
            },
            options: { ...state.activeOrder.input.options },
            sides: { ...state.activeOrder.input.sides },
          },
        }
      : null,
    isDayFinished: state.isDayFinished,
  };
}

export default function App() {
  const initialCampaign = createInitialCampaignState();
  const campaignRef = useRef<CampaignState>(initialCampaign);
  const simRef = useRef<GameState>(createDayGameState(initialCampaign));
  const pausedRef = useRef(false);
  const feedbackTimerRef = useRef<number | null>(null);
  const feedbackIdRef = useRef(1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  const [campaign, setCampaign] = useState<CampaignState>(initialCampaign);
  const [phase, setPhase] = useState<GamePhase>('TITLE');
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(() => getSfxMuted());
  const [hud, setHud] = useState<HudSnapshot>(() => extractSnapshot(simRef.current));
  const [feedback, setFeedback] = useState<FeedbackMessage | null>(null);
  const [bestRecord, setBestRecord] = useState<BestScoreRecord | null>(() => loadBestScore());
  const [lastDayRecord, setLastDayRecord] = useState<DayRecord | null>(null);
  const [clearSummary, setClearSummary] = useState<{
    best: BestScoreRecord;
    isNewBest: boolean;
  } | null>(null);

  const showFeedback = useCallback((tone: FeedbackMessage['tone'], message: string) => {
    const id = feedbackIdRef.current++;
    setFeedback({ id, tone, message });
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback((curr) => (curr?.id === id ? null : curr));
    }, 2600);
  }, []);

  const syncHud = useCallback(() => {
    setHud(extractSnapshot(simRef.current));
  }, []);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;

    const rect = wrap.getBoundingClientRect();
    const availW = Math.max(200, rect.width - 8);
    const availH = Math.max(150, rect.height - 8);

    const scale = Math.min(availW / FLOOR_LOGICAL_WIDTH, availH / FLOOR_LOGICAL_HEIGHT);
    const cssW = Math.floor(FLOOR_LOGICAL_WIDTH * scale);
    const cssH = Math.floor(FLOOR_LOGICAL_HEIGHT * scale);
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
    renderCafeCanvas(ctx, simRef.current);
    ctx.restore();
  }, []);

  const startDayWithCampaign = useCallback(
    (nextCampaign: CampaignState) => {
      campaignRef.current = nextCampaign;
      setCampaign(nextCampaign);
      simRef.current = createDayGameState(nextCampaign);
      pausedRef.current = false;
      setIsPaused(false);
      setFeedback(null);
      setPhase('PLAYING');
      syncHud();
      drawFrame();
    },
    [drawFrame, syncHud],
  );

  const handleStartGame = useCallback(() => {
    playTap();
    setLastDayRecord(null);
    setClearSummary(null);
    startDayWithCampaign(createInitialCampaignState());
  }, [startDayWithCampaign]);

  const handleProceedFromDayResult = useCallback(() => {
    playTap();
    const curr = campaignRef.current;
    if (curr.money < 0) {
      setPhase('GAME_OVER');
      return;
    }
    if (curr.day >= 3) {
      setPhase('CAMPAIGN_CLEAR');
      return;
    }
    setPhase('SHOP');
  }, []);

  const handleStartDay2 = useCallback(() => {
    playTap();
    const next = applyDayTransitionUnlock(campaignRef.current);
    startDayWithCampaign(next);
  }, [startDayWithCampaign]);

  const handleChooseDay3 = useCallback(
    (choice: ShopChoice) => {
      playTap();
      const next = applyShopChoice(campaignRef.current, choice);
      startDayWithCampaign(next);
    },
    [startDayWithCampaign],
  );

  const handleTogglePause = useCallback(() => {
    playTap();
    const next = !pausedRef.current;
    pausedRef.current = next;
    setIsPaused(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = !isMuted;
    setSfxMuted(next);
    setIsMuted(next);
  }, [isMuted]);

  const handleQueueCustomerTap = useCallback(
    (customerId: number) => {
      if (phase !== 'PLAYING' || pausedRef.current || simRef.current.activeOrder) return;

      // Mobile food truck mode: tap waiting customer -> go straight to Order Input
      if (!simRef.current.allowDineIn) {
        const res = startOrderFromQueue(simRef.current, customerId);
        if (!res.ok) return;
        if (res.tone === 'error') {
          playError();
        } else {
          playTap();
        }
        showFeedback(res.tone, res.message);
        syncHud();
        drawFrame();
        return;
      }

      const result = toggleQueueSelection(simRef.current, customerId);
      if (result === 'ignored') return;
      playTap();
      syncHud();
      drawFrame();
    },
    [drawFrame, phase, showFeedback, syncHud],
  );

  const handleCancelQueueSelection = useCallback(() => {
    const selectedId = simRef.current.selectedQueueCustomerId;
    if (selectedId === null) return;
    toggleQueueSelection(simRef.current, selectedId);
    playTap();
    syncHud();
    drawFrame();
  }, [drawFrame, syncHud]);

  const handleRefuseFull = useCallback(() => {
    if (phase !== 'PLAYING' || pausedRef.current || simRef.current.activeOrder) return;
    const res = submitFullHouseRefusal(simRef.current);
    if (res.ok) {
      playTurnAway();
    } else {
      playError();
    }
    showFeedback(res.tone, res.message);
    syncHud();
    drawFrame();
  }, [drawFrame, phase, showFeedback, syncHud]);

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (
        phase !== 'PLAYING' ||
        pausedRef.current ||
        simRef.current.activeOrder ||
        !simRef.current.allowDineIn
      ) {
        return;
      }
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const lx = ((e.clientX - rect.left) / rect.width) * FLOOR_LOGICAL_WIDTH;
      const ly = ((e.clientY - rect.top) / rect.height) * FLOOR_LOGICAL_HEIGHT;
      const hit = hitTestFloorCanvas(lx, ly);
      if (!hit) return;

      const res = commitSeatOrTakeout(simRef.current, hit);
      if (res.tone === 'error') {
        playError();
      } else {
        playTap();
      }
      showFeedback(res.tone, res.message);
      syncHud();
      drawFrame();
    },
    [drawFrame, phase, showFeedback, syncHud],
  );

  const handleChangeOrderInput = useCallback(
    (updater: (prev: GroupedOrderInput) => GroupedOrderInput) => {
      const active = simRef.current.activeOrder;
      if (!active) return;
      active.input = updater(active.input);
      syncHud();
    },
    [syncHud],
  );

  const handleResetOrderInput = useCallback(() => {
    const active = simRef.current.activeOrder;
    if (!active) return;
    active.input = createEmptyGroupedOrder();
    syncHud();
  }, [syncHud]);

  const handleConfirmOrder = useCallback(() => {
    const res = commitActiveOrder(simRef.current);
    if (res.tone === 'error') {
      playError();
    } else {
      playSuccess();
    }
    showFeedback(res.tone, res.message);
    syncHud();
    drawFrame();
  }, [drawFrame, showFeedback, syncHud]);

  // Main 90-second day game loop (11:00–16:00)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudAccum = 0;

    const loop = (now: number) => {
      const rawDtSec = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (phase === 'PLAYING' && !pausedRef.current && !simRef.current.isDayFinished) {
        const deltaGameMin = rawDtSec * GAME_MINUTES_PER_REAL_SEC;
        const { justFinished, walkedOutCount } = stepGameSimulation(simRef.current, deltaGameMin);

        if (walkedOutCount > 0) {
          showFeedback('info', `${walkedOutCount}組が待ち切れず帰宅しました`);
        }

        if (justFinished) {
          playClosingBell();
          const { nextCampaign, record, isGameOver } = finalizeCurrentDay(
            campaignRef.current,
            simRef.current,
          );
          campaignRef.current = nextCampaign;
          setCampaign(nextCampaign);
          setLastDayRecord(record);

          if (nextCampaign.day >= 3 && !isGameOver) {
            const saved = saveBestScoreIfHigher(nextCampaign);
            setBestRecord(saved.best);
            setClearSummary(saved);
          }

          setPhase('DAY_RESULT');
          syncHud();
        } else {
          hudAccum += rawDtSec;
          if (hudAccum >= 0.12) {
            hudAccum = 0;
            syncHud();
          }
        }
      }

      drawFrame();
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [drawFrame, phase, showFeedback, syncHud]);

  // Redraw on resize
  useEffect(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    const observer = new ResizeObserver(() => {
      drawFrame();
    });
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [drawFrame]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const dayProgressPct = Math.min(
    100,
    Math.max(0, ((hud.currentMinute - START_MINUTE) / TOTAL_OPEN_MINUTES) * 100),
  );
  const selectedCustomer =
    hud.selectedQueueCustomerId !== null
      ? hud.waitingQueue.find((c) => c.id === hud.selectedQueueCustomerId) ?? null
      : null;

  const queueIndices = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];

  return (
    <div className="h-dvh w-screen overflow-hidden bg-[#21130B] flex justify-center">
      <div className="relative h-dvh w-full max-w-[480px] overflow-hidden flex flex-col bg-[#2B1A10] text-[#2B1B12] select-none sm:border-x-[3px] sm:border-[#1A0E07] sm:shadow-[0_0_48px_rgba(0,0,0,0.55)]">
        {/* Compact 2-Row Retro Wood Header Bar (64px total, zero horizontal clipping on portrait phones) */}
        <header className="relative shrink-0 wood-bar border-b-2 border-[#24150C] pt-[env(safe-area-inset-top)] text-[#FAF3E3]">
          {/* Row 1: Brand + Day + Actions */}
          <div className="h-9 px-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <PixelCafeLogo className="w-5 h-5 shrink-0" />
              <h1 className="text-sm font-bold font-pixel tracking-wide text-[#FAF3E3] whitespace-nowrap truncate">
                純喫茶ワーク
              </h1>
              <span className="text-[10px] font-mono-num text-[#D6BA96] whitespace-nowrap shrink-0">
                v{APP_VERSION}
              </span>
              <span className="text-[10px] font-bold font-pixel text-[#2B1B12] bg-[#F8DA8A] px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                Day {campaign.day}/3
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? '音をオンにする' : '音をオフにする'}
                className="p-1.5 text-[#2B1B12] bg-[#FAF3E3] rounded-md retro-btn cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>

              {phase === 'PLAYING' && (
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className={`px-2 py-1 text-[11px] font-bold rounded-md retro-btn inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    isPaused ? 'bg-[#D97724] text-[#FAF3E3]' : 'bg-[#FAF3E3] text-[#2B1B12]'
                  }`}
                >
                  {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                  {isPaused ? '再開' : '停止'}
                </button>
              )}

              <button
                type="button"
                onClick={handleStartGame}
                aria-label="最初からやり直す"
                className="px-2 py-1 text-[11px] font-bold text-[#2B1B12] bg-[#F2DFBC] rounded-md retro-btn inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>リトライ</span>
              </button>
            </div>
          </div>

          {/* Row 2: Time / Balance / Revenue / Penalty pt */}
          <div className="h-7 px-2.5 border-t border-[#5A3822]/60 flex items-baseline justify-between gap-1 text-[11px] bg-[#2D1B11]/45">
            <span className="font-bold font-mono-num text-[#FAF3E3] whitespace-nowrap">
              {formatGameTime(hud.currentMinute)}
              <span className="text-[10px] font-medium text-[#CBB08D]">/16:00</span>
            </span>
            <span aria-hidden="true" className="text-[#8C6543]">
              ·
            </span>
            <span className="font-mono-num font-bold text-[#C8E6C9] whitespace-nowrap">
              所持 {formatYen(campaign.money)}
            </span>
            <span aria-hidden="true" className="text-[#8C6543]">
              ·
            </span>
            <span className="font-mono-num font-bold text-[#F8DA8A] whitespace-nowrap">
              売上 {formatYen(hud.revenue)}
            </span>
            <span aria-hidden="true" className="text-[#8C6543]">
              ·
            </span>
            <span
              className={`font-mono-num font-bold whitespace-nowrap ${
                hud.penaltyPoints > 0 ? 'text-[#FF9E8A]' : 'text-[#CBB08D]'
              }`}
            >
              減点 {hud.penaltyPoints}pt
            </span>
          </div>

          {/* Brass progress line */}
          <div className="pointer-events-none absolute left-0 right-0 bottom-0 h-[3px] bg-[#24150C]">
            <div
              className="h-full bg-[#D4A34C] transition-[width] duration-150"
              style={{ width: `${dayProgressPct}%` }}
            />
          </div>
        </header>

        {/* Main Play Area (Portrait Top/Bottom Split) */}
        <main className="flex-1 min-h-0 relative overflow-hidden flex flex-col">
          {/* Upper: Large Interactive Portrait Canvas */}
          <div
            ref={canvasWrapRef}
            className="flex-1 min-h-0 flex items-center justify-center p-1.5 cafe-wall-bg"
          >
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              className={`rounded-lg border-[3px] border-[#2B180E] shadow-[0_5px_0_rgba(24,12,6,0.45)] ${
                selectedCustomer && hud.allowDineIn && !isPaused ? 'cursor-pointer' : 'cursor-default'
              }`}
            />
          </div>

          {/* Middle: Selection / Guide Strip */}
          <div className="shrink-0 h-11 wood-bar border-y-2 border-[#24150C] px-2.5 flex items-center justify-between gap-2 text-[#FAF3E3]">
            {hud.allowDineIn && selectedCustomer ? (
              <>
                <div className="text-xs font-bold font-pixel text-[#9EE8F0] whitespace-nowrap truncate min-w-0">
                  ▶ {partyLabel(selectedCustomer.partySize)}（
                  {selectedCustomer.serviceType === 'takeout' ? '持帰' : '店内'}）
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleCancelQueueSelection}
                    className="px-2.5 py-1 text-[11px] font-bold text-[#2B1B12] bg-[#FAF3E3] rounded-md retro-btn inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    解除
                  </button>
                  <button
                    type="button"
                    onClick={handleRefuseFull}
                    className="px-2.5 py-1 text-[11px] font-bold text-[#FAF3E3] bg-[#B83B2A] rounded-md retro-btn whitespace-nowrap cursor-pointer"
                  >
                    今満席で断る
                  </button>
                </div>
              </>
            ) : (
              <div className="text-[11px] font-bold text-[#EAD5B3] truncate">
                {hud.allowDineIn
                  ? '下の待ち行列からお客さまを選択（先頭以外は減点）'
                  : 'お客さまをタップするとすぐ注文入力へ（先頭以外は減点）'}
              </div>
            )}
          </div>

          {/* Lower: Compact Horizontal Waiting Queue (~1/4 viewport height, thumb zone) */}
          <section className="shrink-0 h-[158px] queue-wood-bg flex flex-col pb-[env(safe-area-inset-bottom)]">
            <div className="shrink-0 h-6 px-2.5 bg-[#4A2E1B] border-b border-[#2B180E] flex items-center justify-between text-[#FAF3E3]">
              <span className="text-[11px] font-bold font-pixel tracking-wide">
                待ち行列（左が先頭）
              </span>
              <span className="text-[11px] font-mono-num font-bold text-[#F8DA8A]">
                {hud.waitingQueue.length}組
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-x-auto overflow-y-hidden px-2 py-2 flex flex-nowrap items-stretch gap-2">
              {hud.waitingQueue.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-center text-xs font-bold text-[#4A2E1B] bg-[#FAF3E3]/70 border-2 border-dashed border-[#6A4429] rounded-lg px-3">
                  まもなく次のお客さまが来店します
                </div>
              ) : (
                hud.waitingQueue.map((cust, idx) => {
                  const ratio = Math.max(
                    0,
                    Math.min(1, cust.patienceMinutes / cust.maxPatienceMinutes),
                  );
                  const isUrgent = ratio < 0.28;
                  const isSelected = hud.selectedQueueCustomerId === cust.id;
                  const isHead = idx === 0;
                  const interactive = phase === 'PLAYING' && !isPaused && !hud.activeOrder;

                  return (
                    <button
                      key={cust.id}
                      type="button"
                      disabled={!interactive}
                      onClick={() => handleQueueCustomerTap(cust.id)}
                      className={`shrink-0 w-[96px] text-left p-1.5 rounded-lg flex flex-col justify-between transition-all retro-card ${
                        isSelected
                          ? 'bg-[#D7F0F2] border-[#145866] -translate-y-[2px] cursor-pointer'
                          : interactive
                            ? isUrgent
                              ? 'bg-[#FCE8E3] border-[#B83B2A] animate-urgent-wiggle cursor-pointer'
                              : 'bg-[#FAF3E3] border-[#5A3822] hover:bg-[#FFF9EC] active:translate-y-[1px] cursor-pointer'
                            : 'bg-[#FAF3E3]/70 border-[#6A4429] opacity-75 cursor-default'
                      }`}
                    >
                      {/* Top row: Physical Queue Order + Service Type */}
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className={`text-[10px] font-bold font-pixel whitespace-nowrap ${
                            isSelected
                              ? 'text-[#0F4C5C]'
                              : isHead
                                ? 'text-[#8E3226]'
                                : 'text-[#6A4A33]'
                          }`}
                        >
                          {isSelected
                            ? '選択中'
                            : isHead
                              ? `${queueIndices[idx] ?? '1'}先頭`
                              : queueIndices[idx] ?? `${idx + 1}`}
                        </span>
                        <span
                          className={`inline-flex items-center gap-0.5 text-[9px] font-bold px-1 py-0.2 rounded border whitespace-nowrap ${
                            cust.serviceType === 'takeout'
                              ? 'bg-[#FDE6C4] border-[#B86320] text-[#7D3A08]'
                              : 'bg-[#DCECE0] border-[#3F6F46] text-[#274B2C]'
                          }`}
                        >
                          {cust.serviceType === 'takeout' && (
                            <PixelTakeoutBag className="w-2.5 h-2.5" />
                          )}
                          {cust.serviceType === 'takeout' ? '持帰' : '店内'}
                        </span>
                      </div>

                      {/* Center: Icon + Party Size */}
                      <div className="flex items-center gap-1.5 my-1">
                        <div
                          className={`shrink-0 w-7 h-7 rounded-md border-2 flex items-center justify-center ${
                            isSelected
                              ? 'bg-[#BCE6EB] border-[#145866]'
                              : isUrgent
                                ? 'bg-[#F8D0C8] border-[#B83B2A]'
                                : 'bg-[#EFE0C2] border-[#6A4429]'
                          }`}
                        >
                          <PixelCustomerIcon
                            partySize={cust.partySize}
                            serviceType={cust.serviceType}
                            urgent={isUrgent}
                            className="w-5 h-5"
                          />
                        </div>
                        <span
                          className={`text-xs font-bold font-pixel leading-tight ${
                            isSelected ? 'text-[#0F4C5C]' : 'text-[#2B1B12]'
                          }`}
                        >
                          {partyLabel(cust.partySize)}
                        </span>
                      </div>

                      {/* Bottom: Patience Bar + % */}
                      <div>
                        <div className="flex items-center justify-end mb-0.5">
                          <span
                            className={`text-[10px] font-mono-num font-bold leading-none ${
                              isUrgent ? 'text-[#B83B2A]' : 'text-[#6A4A33]'
                            }`}
                          >
                            {Math.ceil(ratio * 100)}%
                          </span>
                        </div>
                        <div className="h-2 w-full bg-[#E3D1B0] border border-[#4A2E1B] rounded-sm overflow-hidden">
                          <div
                            className={`h-full transition-[width] duration-150 ${
                              isUrgent
                                ? 'bg-[#C94432]'
                                : ratio < 0.55
                                  ? 'bg-[#D9822B]'
                                  : 'bg-[#4B8A56]'
                            }`}
                            style={{ width: `${ratio * 100}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>

          {/* Full-Screen 4-Row Grouped Order Input Overlay */}
          {phase === 'PLAYING' && hud.activeOrder && (
            <div className="absolute inset-0 z-20">
              <OrderInputPanel
                session={hud.activeOrder}
                unlockedDrinks={campaign.unlockedDrinks}
                unlockedSizes={campaign.unlockedSizes}
                unlockedOptions={campaign.unlockedOptions}
                allowSides={campaign.allowSides}
                onChangeInput={handleChangeOrderInput}
                onResetInput={handleResetOrderInput}
                onConfirm={handleConfirmOrder}
              />
            </div>
          )}

          {/* Non-blocking Transient Feedback Toast */}
          {feedback && phase === 'PLAYING' && (
            <div
              className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-40 max-w-[90vw]"
              role="status"
            >
              <div
                className={`px-4 py-1.5 rounded-lg border-2 shadow-[0_3px_0_#24150C] text-xs font-bold font-pixel whitespace-nowrap truncate animate-toast-slide ${
                  feedback.tone === 'success'
                    ? 'bg-[#3F6F46] border-[#1F3A23] text-[#FAF3E3]'
                    : feedback.tone === 'error'
                      ? 'bg-[#B83B2A] border-[#5E1B12] text-[#FAF3E3]'
                      : 'bg-[#3B2416] border-[#D4A34C] text-[#FAF3E3]'
                }`}
              >
                {feedback.message}
              </div>
            </div>
          )}

          {/* Pause Overlay */}
          {phase === 'PLAYING' && isPaused && (
            <div className="absolute inset-0 z-30 bg-[#1F120A]/55 flex items-center justify-center p-4">
              <div className="bg-[#FAF3E3] retro-panel rounded-xl overflow-hidden text-center w-64">
                <div className="h-3 awning-trim border-b-2 border-[#3B2416]" />
                <div className="px-6 py-5 space-y-3">
                  <div className="text-base font-bold font-pixel text-[#2B1B12]">ただいま準備中</div>
                  <button
                    type="button"
                    onClick={handleTogglePause}
                    className="px-5 py-2 text-xs font-bold text-[#FAF3E3] bg-[#3F6F46] rounded-lg retro-btn inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    営業を再開する
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Title Screen Overlay */}
          {phase === 'TITLE' && (
            <div className="absolute inset-0 z-30 bg-[#1F120A]/60 flex items-center justify-center p-4">
              <div className="bg-[#FAF3E3] retro-panel rounded-2xl w-full max-w-md overflow-hidden">
                <div className="h-4 awning-trim border-b-2 border-[#3B2416]" />

                <div className="p-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <div className="shrink-0 w-12 h-12 rounded-xl bg-[#4A2E1B] border-2 border-[#2B180E] shadow-[0_2px_0_#24150C] flex items-center justify-center">
                      <PixelCafeLogo className="w-9 h-9" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <h2 className="text-2xl font-bold font-pixel text-[#2B1B12] leading-tight">
                          純喫茶ワーク
                        </h2>
                        <span className="text-[11px] font-mono-num text-[#6A4A33] whitespace-nowrap">
                          v{APP_VERSION} · 移動販売編
                        </span>
                      </div>
                      <p className="text-xs font-bold text-[#5C3D28] mt-1">
                        11:00〜16:00（各90秒）の3日間。維持費を払いながらメニューを広げよう！
                      </p>
                    </div>
                  </div>

                  <ol className="text-xs font-bold text-[#3B2416] space-y-1.5 slip-paper border-2 border-[#7A5233] rounded-lg p-3">
                    <li>1. 待ち行列をタップして即注文受付（先頭以外は減点）</li>
                    <li>2. 薄オレンジの順にボタンで加算（未開放は後日解除）</li>
                    <li>3. 閉店後に維持費を精算（Day 1〜2: ¥3,000 / Day 3: ¥4,000）</li>
                    <li className="text-[#8A4A32] pt-1 border-t border-[#C9B18C] mt-1 text-[11px]">
                      ※ 注文・順番ミスは 1pt ごとに {formatYen(PENALTY_YEN_PER_POINT)} 減点されます
                    </li>
                  </ol>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                    <div className="text-xs text-[#5C3D28] font-mono-num font-bold min-w-0">
                      {bestRecord ? (
                        <span className="inline-flex items-center gap-1 flex-wrap">
                          <Trophy className="w-3.5 h-3.5 text-[#C98A28] shrink-0" />
                          ベスト +{formatYen(bestRecord.totalProfit)} ·{' '}
                          {shopChoiceLabel(bestRecord.shopChoice)}
                        </span>
                      ) : (
                        <span>ベスト記録：まだなし</span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={handleStartGame}
                      className="px-5 py-2.5 text-sm font-bold font-pixel text-[#FAF3E3] bg-[#8E3226] rounded-lg retro-btn inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0 ml-auto"
                    >
                      <Play className="w-4 h-4" />
                      Day 1 スタート
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Day Result / Game Over / Campaign Clear Modals */}
        {phase === 'DAY_RESULT' && lastDayRecord && (
          <ResultModal
            mode="DAY_RESULT"
            campaign={campaign}
            dayRecord={lastDayRecord}
            onProceed={handleProceedFromDayResult}
            onRetry={handleStartGame}
          />
        )}

        {phase === 'SHOP' && (
          <ShopModal
            campaign={campaign}
            onStartDay2={handleStartDay2}
            onChooseDay3={handleChooseDay3}
          />
        )}

        {phase === 'GAME_OVER' && (
          <ResultModal
            mode="GAME_OVER"
            campaign={campaign}
            onProceed={handleProceedFromDayResult}
            onRetry={handleStartGame}
          />
        )}

        {phase === 'CAMPAIGN_CLEAR' && clearSummary && (
          <ResultModal
            mode="CAMPAIGN_CLEAR"
            campaign={campaign}
            best={clearSummary.best}
            isNewBest={clearSummary.isNewBest}
            onProceed={handleProceedFromDayResult}
            onRetry={handleStartGame}
          />
        )}
      </div>
    </div>
  );
}
