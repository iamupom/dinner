import React, { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Settings,
  RefreshCw,
  X,
  Play,
  Pause,
  Trophy,
  Goal,
} from "lucide-react";
import { create } from "zustand";
import { twMerge } from "tailwind-merge";

// Real game duration in seconds (20–30 real seconds = full 90-min display)
const TOTAL_REAL_SECONDS = 25;

// --- State Management ---
const useGameStore = create((set) => ({
  settings: {
    gameTitle: "PREMIER LEAGUE",
    matchDate: "24/05 SUN",
    matchRound: "38/38",
    teamA: {
      name: "CRYSTAL PALACE",
      logo: "https://upload.wikimedia.org/wikipedia/en/a/a2/Crystal_Palace_FC_logo_%282022%29.svg",
      color: "#003399",
    },
    teamB: {
      name: "ARSENAL",
      logo: "https://upload.wikimedia.org/wikipedia/en/5/53/Arsenal_FC.svg",
      color: "#DB0007",
    },
    arenaColor: "#ffffff",
    ballSize: 40,
    speed: 5,
    goalSize: 40, // degrees
  },
  scores: { teamA: 0, teamB: 0 },
  elapsedReal: 0, // Real seconds elapsed (0 → TOTAL_REAL_SECONDS)
  isRunning: true,
  updateSettings: (newSettings) =>
    set((state) => ({ settings: { ...state.settings, ...newSettings } })),
  addScore: (teamIndex) =>
    set((state) => {
      // If teamA (index 0) enters goal, teamB (index 1) scores
      const scoringTeam = teamIndex === 0 ? "teamB" : "teamA";
      return {
        scores: {
          ...state.scores,
          [scoringTeam]: state.scores[scoringTeam] + 1,
        },
      };
    }),
  resetGame: () => set({ scores: { teamA: 0, teamB: 0 }, elapsedReal: 0 }),
  setRunning: (running) => set({ isRunning: running }),
  // Ticks every 100ms — each tick = 0.1 real second
  tickTimer: () =>
    set((state) => ({
      elapsedReal: Math.min(state.elapsedReal + 0.1, TOTAL_REAL_SECONDS),
    })),
}));

// --- Physics Engine ---
const usePhysics = (arenaRef, balls) => {
  const requestRef = useRef();
  const state = useGameStore();

  const update = useCallback(() => {
    if (!state.isRunning) return;

    balls.current.forEach((ball, index) => {
      // Move
      ball.x += ball.vx;
      ball.y += ball.vy;

      // Arena constraints
      const dist = Math.sqrt(ball.x * ball.x + ball.y * ball.y);
      const radius = 200; // Arena radius in logical units
      const ballRadius = state.settings.ballSize / 2;
      const limit = radius - ballRadius;

      if (dist > limit) {
        // Goal detection
        const angle = Math.atan2(ball.y, ball.x);
        const goalAngle = -Math.PI / 2; // Top
        const halfGoal = (state.settings.goalSize * Math.PI) / 360;

        const isGoal = Math.abs(angle - goalAngle) < halfGoal;

        if (isGoal) {
          state.addScore(index); // index is 0 or 1
          // Reset position
          ball.x = index === 0 ? -100 : 100;
          ball.y = 0;
          // Randomize velocity
          const speed = state.settings.speed;
          const theta = Math.random() * Math.PI * 2;
          ball.vx = Math.cos(theta) * speed;
          ball.vy = Math.sin(theta) * speed;
          return;
        }

        // Collision reflection
        const nx = ball.x / dist;
        const ny = ball.y / dist;
        const dot = ball.vx * nx + ball.vy * ny;
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;

        // Push out of wall
        ball.x = nx * limit;
        ball.y = ny * limit;
      }

      // Ball to Ball collision (optional but adds realism)
      balls.current.forEach((other, otherIndex) => {
        if (index === otherIndex) return;
        const dx = other.x - ball.x;
        const dy = other.y - ball.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const minDist = ballRadius * 2;
        if (d < minDist) {
          const nx = dx / d;
          const ny = dy / d;
          const p =
            ball.vx * nx + ball.vy * ny - (other.vx * nx + other.vy * ny);
          ball.vx -= p * nx;
          ball.vy -= p * ny;
          other.vx += p * nx;
          other.vy += p * ny;
          // Resolve overlap
          const overlap = minDist - d;
          ball.x -= (nx * overlap) / 2;
          ball.y -= (ny * overlap) / 2;
          other.x += (nx * overlap) / 2;
          other.y += (ny * overlap) / 2;
        }
      });
    });

    requestRef.current = requestAnimationFrame(update);
  }, [state.isRunning, state.settings]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(update);
    return () => cancelAnimationFrame(requestRef.current);
  }, [update]);
};

// --- Components ---

const SettingsModal = ({ isOpen, onClose }) => {
  const { settings, updateSettings, resetGame } = useGameStore();

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-[#1a1a1a] text-white w-full max-w-lg rounded-2xl p-6 shadow-2xl border border-white/10"
      >
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Settings className="w-5 h-5" /> Game Settings
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-full transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
          {/* Teams Section */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-3">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                Team A (Left)
              </label>
              <input
                type="text"
                value={settings.teamA.name}
                onChange={(e) =>
                  updateSettings({
                    teamA: { ...settings.teamA, name: e.target.value },
                  })
                }
                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm focus:outline-none focus:border-blue-500"
                placeholder="Name"
              />
              <input
                type="text"
                value={settings.teamA.logo}
                onChange={(e) =>
                  updateSettings({
                    teamA: { ...settings.teamA, logo: e.target.value },
                  })
                }
                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm focus:outline-none focus:border-blue-500"
                placeholder="Logo URL"
              />
              <input
                type="color"
                value={settings.teamA.color}
                onChange={(e) =>
                  updateSettings({
                    teamA: { ...settings.teamA, color: e.target.value },
                  })
                }
                className="w-full h-8 bg-transparent rounded cursor-pointer"
              />
            </div>
            <div className="space-y-3">
              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                Team B (Right)
              </label>
              <input
                type="text"
                value={settings.teamB.name}
                onChange={(e) =>
                  updateSettings({
                    teamB: { ...settings.teamB, name: e.target.value },
                  })
                }
                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm focus:outline-none focus:border-blue-500"
                placeholder="Name"
              />
              <input
                type="text"
                value={settings.teamB.logo}
                onChange={(e) =>
                  updateSettings({
                    teamB: { ...settings.teamB, logo: e.target.value },
                  })
                }
                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm focus:outline-none focus:border-blue-500"
                placeholder="Logo URL"
              />
              <input
                type="color"
                value={settings.teamB.color}
                onChange={(e) =>
                  updateSettings({
                    teamB: { ...settings.teamB, color: e.target.value },
                  })
                }
                className="w-full h-8 bg-transparent rounded cursor-pointer"
              />
            </div>
          </div>

          {/* Game Section */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Match Info
            </label>
            <input
              type="text"
              value={settings.gameTitle}
              onChange={(e) => updateSettings({ gameTitle: e.target.value })}
              className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm focus:outline-none focus:border-blue-500"
              placeholder="Game Title"
            />
            <div className="grid grid-cols-2 gap-4">
              <input
                type="text"
                value={settings.matchDate}
                onChange={(e) => updateSettings({ matchDate: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm focus:outline-none focus:border-blue-500"
                placeholder="Date"
              />
              <input
                type="text"
                value={settings.matchRound}
                onChange={(e) => updateSettings({ matchRound: e.target.value })}
                className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-sm focus:outline-none focus:border-blue-500"
                placeholder="Round"
              />
            </div>
          </div>

          {/* Physics Section */}
          <div className="space-y-4">
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider">
              Simulation
            </label>
            <div className="flex flex-col gap-2">
              <span className="text-xs text-gray-400">
                Speed: {settings.speed}
              </span>
              <input
                type="range"
                min="1"
                max="20"
                step="0.5"
                value={settings.speed}
                onChange={(e) =>
                  updateSettings({ speed: parseFloat(e.target.value) })
                }
                className="w-full accent-blue-500"
              />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs text-gray-400">
                Ball Size: {settings.ballSize}
              </span>
              <input
                type="range"
                min="20"
                max="80"
                value={settings.ballSize}
                onChange={(e) =>
                  updateSettings({ ballSize: parseInt(e.target.value) })
                }
                className="w-full accent-blue-500"
              />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-xs text-gray-400">
                Goal Opening: {settings.goalSize}°
              </span>
              <input
                type="range"
                min="10"
                max="90"
                value={settings.goalSize}
                onChange={(e) =>
                  updateSettings({ goalSize: parseInt(e.target.value) })
                }
                className="w-full accent-blue-500"
              />
            </div>
          </div>
        </div>

        <div className="mt-8 flex gap-3">
          <button
            onClick={() => {
              resetGame();
              onClose();
            }}
            className="flex-1 bg-white/10 hover:bg-white/20 p-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" /> Reset Score
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-blue-600 hover:bg-blue-700 p-3 rounded-xl font-bold transition-all"
          >
            Done
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default function SoccerGame() {
  const {
    settings,
    scores,
    elapsedReal,
    isRunning,
    tickTimer,
    setRunning,
    resetGame,
  } = useGameStore();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [goalAlert, setGoalAlert] = useState(null);
  const prevScoresRef = useRef(scores);

  // Derived display values
  // Map elapsedReal (0–TOTAL_REAL_SECONDS) → display seconds (0–5400)
  const displaySeconds = Math.floor((elapsedReal / TOTAL_REAL_SECONDS) * 5400);
  const isFullTime = elapsedReal >= TOTAL_REAL_SECONDS;

  const balls = useRef([
    { x: -100, y: 0, vx: settings.speed, vy: settings.speed, team: "teamA" },
    { x: 100, y: 0, vx: -settings.speed, vy: -settings.speed, team: "teamB" },
  ]);

  const [ballPositions, setBallPositions] = useState([
    { x: -100, y: 0 },
    { x: 100, y: 0 },
  ]);

  // Sync physics to React state for rendering
  useEffect(() => {
    let frame;
    const sync = () => {
      setBallPositions(balls.current.map((b) => ({ x: b.x, y: b.y })));
      frame = requestAnimationFrame(sync);
    };
    frame = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(frame);
  }, []);

  usePhysics(null, balls);

  // Timer: tick every 100ms (0.1 real second per tick)
  useEffect(() => {
    if (!isRunning || isFullTime) return;
    const interval = setInterval(tickTimer, 100);
    return () => clearInterval(interval);
  }, [isRunning, isFullTime, tickTimer]);

  // Goal alert trigger
  useEffect(() => {
    const totalScore = scores.teamA + scores.teamB;
    if (totalScore > 0) {
      // Determine who scored by comparing current scores with previous
      const teamWhoScored =
        scores.teamA > (prevScoresRef.current?.teamA || 0) ? "teamA" : "teamB";
      setGoalAlert(settings[teamWhoScored].name);
      const timer = setTimeout(() => setGoalAlert(null), 2000);
      prevScoresRef.current = { ...scores };
      return () => clearTimeout(timer);
    }
    prevScoresRef.current = { ...scores };
  }, [scores, settings]);

  // Format display seconds as MM:SS
  const formatTime = (s) => {
    const mins = String(Math.floor(s / 60)).padStart(2, "0");
    const secs = String(s % 60).padStart(2, "0");
    return `${mins}:${secs}`;
  };

  // Result label for full time screen
  const getResult = () => {
    if (scores.teamA > scores.teamB) return `${settings.teamA.name} WIN!`;
    if (scores.teamB > scores.teamA) return `${settings.teamB.name} WIN!`;
    return "IT'S A DRAW!";
  };

  return (
    <div className="relative w-full h-screen bg-[#0d5c3b] overflow-hidden font-sans text-white select-none">
      {/* Background Pattern */}
      <div
        className="absolute inset-0 opacity-10 pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle at 2px 2px, white 1px, transparent 0)",
          backgroundSize: "40px 40px",
        }}
      />

      {/* Main Layout */}
      <div className="relative z-10 h-full flex flex-col p-4 max-w-md mx-auto">
        {/* Scoreboard Header */}
        <header className="bg-black/40 backdrop-blur-md rounded-2xl border border-white/10 p-4 shadow-xl">
          <div className="flex items-center justify-between gap-4">
            {/* Team A */}
            <div className="flex-1 flex flex-col items-center gap-1">
              <div className="w-12 h-12 rounded-full bg-white/10 p-2 flex items-center justify-center">
                <img
                  src={settings.teamA.logo}
                  alt={settings.teamA.name}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-[10px] font-bold text-gray-300 truncate w-full text-center uppercase tracking-tighter">
                {settings.teamA.name}
              </span>
            </div>

            {/* Score & Time */}
            <div className="flex flex-col items-center">
              <div className="text-3xl font-black tabular-nums tracking-wider flex items-center gap-3">
                <span>{scores.teamA}</span>
                <span className="text-white/30">-</span>
                <span>{scores.teamB}</span>
              </div>
              {/* Timer badge — shows MM:SS or FULL TIME */}
              <div
                className={twMerge(
                  "mt-1 text-[10px] font-bold px-2 py-0.5 rounded uppercase flex items-center gap-1",
                  isFullTime
                    ? "bg-red-500 text-white animate-pulse"
                    : "bg-yellow-400 text-black",
                )}
              >
                {isFullTime ? (
                  "⏱ FULL TIME"
                ) : (
                  <>
                    <Play className="w-2 h-2 fill-current" />
                    {formatTime(displaySeconds)}
                  </>
                )}
              </div>
            </div>

            {/* Team B */}
            <div className="flex-1 flex flex-col items-center gap-1">
              <div className="w-12 h-12 rounded-full bg-white/10 p-2 flex items-center justify-center">
                <img
                  src={settings.teamB.logo}
                  alt={settings.teamB.name}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-[10px] font-bold text-gray-300 truncate w-full text-center uppercase tracking-tighter">
                {settings.teamB.name}
              </span>
            </div>
          </div>
        </header>

        {/* Game Arena Container */}
        <main className="flex-1 flex items-center justify-center relative my-8">
          {/* Circular Arena */}
          <div className="relative w-full aspect-square max-w-[340px] flex items-center justify-center">
            {/* Arena Wall */}
            <div className="absolute inset-0 rounded-full border-4 border-white/40 shadow-[0_0_20px_rgba(255,255,255,0.2)]">
              {/* Goal Opening Visualizer */}
              <div
                className="absolute -top-1 left-1/2 -translate-x-1/2 w-20 h-2 bg-[#0d5c3b] z-20"
                style={{ width: `${settings.goalSize * 2}px` }}
              />
              <div className="absolute -top-2 left-1/2 -translate-x-1/2 flex flex-col items-center">
                <div className="w-24 h-12 border-x-2 border-t-2 border-white/60 rounded-t-lg" />
                <span className="text-[8px] font-bold text-white/40 mt-1 uppercase">
                  GOAL
                </span>
              </div>
            </div>

            {/* Logical Coordinates Container */}
            <div
              className="relative w-full h-full"
              style={{ transform: "scale(0.85)" }}
            >
              {/* Balls */}
              {ballPositions.map((pos, i) => (
                <motion.div
                  key={i}
                  className="absolute rounded-full shadow-lg flex items-center justify-center p-1"
                  style={{
                    width: settings.ballSize,
                    height: settings.ballSize,
                    left: `calc(50% + ${pos.x}px)`,
                    top: `calc(50% + ${pos.y}px)`,
                    transform: "translate(-50%, -50%)",
                    backgroundColor:
                      i === 0 ? settings.teamA.color : settings.teamB.color,
                    border: "2px solid rgba(255,255,255,0.3)",
                  }}
                >
                  <img
                    src={i === 0 ? settings.teamA.logo : settings.teamB.logo}
                    className="w-full h-full object-contain brightness-110 drop-shadow-md"
                    alt="logo"
                  />
                </motion.div>
              ))}
            </div>

            {/* Arena Center Mark */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-1/3 h-1/3 rounded-full border border-white/10" />
              <div className="absolute w-1 h-1 bg-white/20 rounded-full" />
            </div>
          </div>

          {/* Goal Alert Overlay */}
          <AnimatePresence>
            {goalAlert && (
              <motion.div
                initial={{ opacity: 0, y: 20, scale: 0.5 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 1.5 }}
                className="absolute z-30 pointer-events-none flex flex-col items-center gap-2"
              >
                <div className="bg-yellow-400 text-black px-6 py-2 rounded-full font-black text-2xl shadow-2xl flex items-center gap-3">
                  <motion.div
                    animate={{ y: [0, -10, 0] }}
                    transition={{ repeat: Infinity, duration: 0.6 }}
                  >
                    <Goal className="w-6 h-6" />
                  </motion.div>
                  GOOOAL!
                </div>
                <div className="text-white font-bold text-sm bg-black/60 backdrop-blur-md px-4 py-1 rounded-full border border-white/20">
                  {goalAlert} SCORES!
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── FULL TIME Overlay ── */}
          <AnimatePresence>
            {isFullTime && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 18 }}
                className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-black/70 backdrop-blur-md rounded-2xl"
              >
                {/* FULL TIME badge */}
                <div className="bg-red-500 text-white px-6 py-2 rounded-full font-black text-sm tracking-widest uppercase shadow-xl">
                  ⏱ FULL TIME
                </div>

                {/* Teams + Final Score */}
                <div className="flex items-center gap-4">
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-16 h-16 rounded-full bg-white/10 p-2 flex items-center justify-center">
                      <img
                        src={settings.teamA.logo}
                        alt={settings.teamA.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <span className="text-[10px] font-bold text-gray-300 uppercase text-center w-20 truncate">
                      {settings.teamA.name}
                    </span>
                  </div>

                  <div className="flex flex-col items-center">
                    <div className="text-5xl font-black tabular-nums tracking-widest drop-shadow-lg">
                      {scores.teamA} – {scores.teamB}
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-2">
                    <div className="w-16 h-16 rounded-full bg-white/10 p-2 flex items-center justify-center">
                      <img
                        src={settings.teamB.logo}
                        alt={settings.teamB.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <span className="text-[10px] font-bold text-gray-300 uppercase text-center w-20 truncate">
                      {settings.teamB.name}
                    </span>
                  </div>
                </div>

                {/* Result label */}
                <div className="text-yellow-400 font-black text-xl tracking-wide uppercase">
                  {getResult()}
                </div>

                {/* Play Again */}
                <button
                  onClick={resetGame}
                  className="mt-2 bg-white text-black font-black px-8 py-3 rounded-2xl flex items-center gap-2 hover:bg-yellow-300 transition-all active:scale-95 shadow-xl"
                >
                  <RefreshCw className="w-5 h-5" /> Play Again
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Footer Info Card */}
        <footer className="space-y-4">
          <div className="bg-white/5 rounded-2xl border border-white/10 p-4 flex items-center justify-between overflow-hidden relative">
            <div className="flex flex-col gap-0.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                {settings.gameTitle}
              </span>
              <span className="text-lg font-black tracking-tight">
                {settings.matchDate}
              </span>
            </div>
            <div className="flex flex-col items-end gap-0.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
                MATCH DAY
              </span>
              <span className="text-lg font-black tracking-tight">
                {settings.matchRound}
              </span>
            </div>
            {/* Decorative Background Icon */}
            <Trophy className="absolute -right-4 -bottom-4 w-24 h-24 text-white/5 rotate-12" />
          </div>

          {/* Controls */}
          <div className="flex gap-3">
            <button
              onClick={() => setIsSettingsOpen(true)}
              className="flex-1 bg-white/10 hover:bg-white/20 h-14 rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              <Settings className="w-5 h-5" />
              <span className="font-bold">Customize</span>
            </button>
            <button
              onClick={() => setRunning(!isRunning)}
              className={twMerge(
                "w-14 h-14 rounded-2xl flex items-center justify-center transition-all active:scale-95 shadow-lg",
                isRunning
                  ? "bg-red-500/20 text-red-500 border border-red-500/20"
                  : "bg-green-500 text-white",
              )}
            >
              {isRunning ? (
                <Pause className="w-6 h-6 fill-current" />
              ) : (
                <Play className="w-6 h-6 fill-current ml-1" />
              )}
            </button>
          </div>
        </footer>
      </div>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* Styles for Custom Scrollbar & Animations */}
      <style jsx global>{`
        @keyframes bounce-slow {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: rgba(255, 255, 255, 0.05);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.2);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.3);
        }
      `}</style>
    </div>
  );
}
