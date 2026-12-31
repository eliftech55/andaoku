"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Activity, ExerciseKind } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Play, RotateCcw, Trophy } from "lucide-react";

export interface ExerciseResult {
  score: number;
  correctCount: number;
  totalCount: number;
  durationSeconds: number;
}

interface ChunkRound {
  group: string[];
  choices: string[][];
}

interface PassageMemoryRound {
  passage: string;
  pieces: string[];
}

interface ExerciseRunnerProps {
  activity: Activity;
  onComplete: (result: ExerciseResult) => Promise<void>;
  nextActivityHref?: string;
  showProgressionHint?: boolean;
}

interface FlashRound {
  word: string;
  choices: string[];
}

interface FlashWordRound {
  words: string[];
  choices: string[];
  oddOneOut: string;
}

interface WordMemoryRound {
  words: string[];
}

interface MemoryPalaceRound {
  rows: number;
  columns: number;
  shapes: string[];
}

interface MatchingCard {
  id: number;
  value: string;
  flipped: boolean;
  matched: boolean;
}

interface SequenceMemoryRound {
  sequence: number[];
  choices: number[];
}

interface DigitMemoryRound {
  sequence: number[];
}

interface PacerRound {
  lines: string[];
}

interface NBackRound {
  sequence: string[];
  n: number;
}

interface VisualChangeRound {
  before: string[];
  after: string[];
  changedIndex: number;
}

const DISTRACTORS: Record<ExerciseKind, string[]> = {
  peripheral_vision: ["▲", "■", "◆", "✦", "●", "○"],
  target_scan: ["R", "H", "K", "4", "Λ", "A"],
  eye_saccade: ["●"],
  flash_words: [
    "okuma", "dikkat", "bilgi", "anlam", "kitap", "öğrenme", "tarama", "odak",
    "merak", "çözüm", "kaynak", "fikir", "yöntem", "hafıza", "cümle", "metin",
    "başarı", "alışkanlık", "keşif", "düşünce",
  ],
  point_tracking: ["●"],
  infinity_tracking: ["●"],
  chunk_reading: ["hızlı okuma", "bilgi", "dikkatli düşünme", "anlam kurma", "göz hareketi"],
  pacer_reading: ["Kısa metinleri düzenli hızda okuyun.", "Bakışınızı satır boyunca akıcı biçimde ilerletin.", "Anlamı koruyarak gereksiz duraklamaları azaltın."],
  schulte_table: ["1", "2", "3", "4", "5", "6", "7", "8", "9"],
  regression_prevention: ["okuma", "anlama", "odak", "metin", "ilerleme"],
  digit_memory: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
  word_memory: ["kitap", "nehir", "merdiven", "ışık", "kalem", "orman", "soru", "yol"],
  matching_cards: ["daire", "kare", "üçgen", "yıldız", "elma", "bulut"],
  sequence_memory: ["kırmızı", "mavi", "yeşil", "sarı", "mor", "turuncu"],
  passage_memory: ["bilim", "tarih", "doğa", "günlük yaşam", "keşif", "öğrenme"],
  memory_palace: ["salon", "mutfak", "bahçe", "masa", "saat", "kitaplık"],
  n_back: ["A", "B", "C", "D", "E", "F", "G", "H"],
  visual_change: ["●", "■", "▲", "★", "◆", "⬟"],
};

function shuffled<T>(items: T[]): T[] {
  return [...items].sort(() => Math.random() - 0.5);
}

function randomDigitSequence(length: number): number[] {
  return Array.from({ length }, () => Math.floor(Math.random() * 10));
}

const FLASH_LIKE_KINDS: ExerciseKind[] = [
  "flash_words",
  "chunk_reading",
  "word_memory",
  "matching_cards",
  "sequence_memory",
  "passage_memory",
  "memory_palace",
];

const FLASH_WORD_DURATIONS = [6000, 5500, 5000, 4500, 4000];
const FLASH_WORD_COUNTS = [3, 4, 5, 6, 7];
const WORD_MEMORY_DURATIONS = [10000, 9000, 8500, 8000, 7500];
const WORD_MEMORY_COUNTS = [3, 3, 4, 4, 5];
const WORD_MEMORY_TIME_LIMITS = [75, 60, 100, 75, 100];
const POINT_TRACKING_DURATIONS = [30, 45, 90, 60, 45];
const EXERCISE_ROUND_COUNT = 5;
const MEMORY_PALACE_SHAPES = ["▲", "●", "■", "◆", "⬟", "♥", "★"];
const MEMORY_PALACE_LEVELS = [
  { duration: 75, cellCounts: [2, 3, 4, 5, 6] },
  { duration: 75, cellCounts: [3, 4, 5, 6, 6] },
  { duration: 60, cellCounts: [2, 3, 4, 5, 6] },
  { duration: 60, cellCounts: [3, 4, 5, 6, 6] },
  { duration: 60, cellCounts: [4, 5, 6, 6, 6] },
] as const;
const TURKISH_ALPHABET = ["A", "B", "C", "Ç", "D", "E", "F", "G", "Ğ", "H", "I", "İ", "J", "K", "L", "M", "N", "O", "Ö", "P", "R", "S", "Ş", "T", "U", "Ü", "V", "Y", "Z"];

interface CursorTrackingGameProps {
  level: number;
  durationSeconds: number;
  onComplete: (result: ExerciseResult) => void;
}

function CursorTrackingGame({ level, durationSeconds, onComplete }: CursorTrackingGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const pointerRef = useRef({ x: -1000, y: -1000, active: false });
  const [timeLeft, setTimeLeft] = useState(durationSeconds);
  const [inside, setInside] = useState(false);
  const [trackingPercent, setTrackingPercent] = useState(0);
  const routeName = ["Temel Tarama", "Tek 8 Döngüsü", "Zikzak Takibi", "Tek Spiral", "Usta Kaos"][Math.min(5, Math.max(1, level)) - 1];
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const beep = (frequency = 180) => {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = audioRef.current || new AudioContextClass();
    audioRef.current = context;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    oscillator.type = "sine";
    gain.gain.setValueAtTime(0.035, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.09);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.1);
  };

  const routePoint = (progress: number, currentLevel: number) => {
    const t = progress * Math.PI * 2;
    if (currentLevel === 1) {
      return { x: 48 + progress * 664, y: 190 + Math.sin(progress * Math.PI) * 18 };
    }
    if (currentLevel === 2) {
      return { x: 380 + Math.sin(t) * 280, y: 190 + Math.sin(t * 2) * 125 };
    }
    if (currentLevel === 3) {
      const startDelay = 0.12;
      const motionProgress = progress <= startDelay
        ? 0
        : (progress - startDelay) / (1 - startDelay);
      const easedProgress = motionProgress * motionProgress * 0.48;
      return {
        x: 380 + Math.sin(easedProgress * Math.PI * 6) * 340,
        // Keep the route large while starting and moving slowly at level 3.
        y: 45 + easedProgress * 260,
      };
    }
    if (currentLevel === 4) {
      const radius = 28 + (1 - progress) * 245;
      return { x: 380 + Math.cos(t) * radius, y: 190 + Math.sin(t) * radius * 0.62 };
    }
    return {
      x: 380 + Math.sin(t * 1.7) * (285 - Math.sin(t * 2.3) * 65),
      y: 190 + Math.cos(t * 2.6) * (130 + Math.sin(t * 1.1) * 50),
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const width = 760;
    const height = 380;
    const deviceScale = window.devicePixelRatio || 1;
    canvas.width = width * deviceScale;
    canvas.height = height * deviceScale;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(deviceScale, deviceScale);

    let startedAt = performance.now();
    let lastTime = startedAt;
    let insideSeconds = 0;
    let warningAt = 0;
    let previousInside = false;
    const targetRadius = Math.max(15, 27 - level * 2.2);

    const drawRoute = (now: number) => {
      const points = Array.from({ length: 100 }, (_, index) => routePoint(index / 99, level));
      context.beginPath();
      points.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
      context.strokeStyle = level >= 3 ? "rgba(116, 238, 213, 0.3)" : "rgba(148, 214, 198, 0.4)";
      context.lineWidth = 3;
      context.setLineDash([7, 10]);
      context.stroke();
      context.setLineDash([]);
      if (level === 5) {
        for (let index = 0; index < 22; index += 1) {
          const x = (index * 137 + now * 0.04) % width;
          const y = 28 + ((index * 83) % 320);
          context.fillStyle = `rgba(250, 190, 75, ${0.15 + Math.abs(Math.sin(now / 180 + index)) * 0.3})`;
          context.beginPath();
          context.arc(x, y, index % 3 === 0 ? 3 : 2, 0, Math.PI * 2);
          context.fill();
        }
      }
    };

    const animate = (now: number) => {
      const delta = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsed = (now - startedAt) / 1000;
      const progress = (elapsed / durationSeconds) % 1;
      const target = routePoint(progress, level);
      const pointer = pointerRef.current;
      const distance = Math.hypot(pointer.x - target.x, pointer.y - target.y);
      const isInside = pointer.active && distance <= targetRadius;
      if (isInside) insideSeconds += delta;
      if (pointer.active && previousInside && !isInside && now - warningAt > 450) {
        beep();
        warningAt = now;
      }
      previousInside = isInside;
      setInside(isInside);
      setTimeLeft(Math.max(0, durationSeconds - Math.floor(elapsed)));
      setTrackingPercent(Math.min(100, Math.round((insideSeconds / Math.max(elapsed, 0.1)) * 100)));

      context.clearRect(0, 0, width, height);
      const background = context.createLinearGradient(0, 0, width, height);
      background.addColorStop(0, "#102d35");
      background.addColorStop(1, level === 5 ? "#251b35" : "#173d45");
      context.fillStyle = background;
      context.fillRect(0, 0, width, height);
      drawRoute(now);

      const ghost = level === 5 && Math.sin(now / 260) > 0.78;
      if (!ghost) {
        context.save();
        context.translate(target.x, target.y);
        context.shadowBlur = isInside ? 38 : 20;
        context.shadowColor = isInside ? "#5dffb0" : "#ff4d61";
        context.fillStyle = isInside ? "#5dffb0" : "#ff4d61";
        context.beginPath();
        context.arc(0, 0, targetRadius, 0, Math.PI * 2);
        context.fill();
        context.shadowBlur = 0;
        if (isInside) {
          context.strokeStyle = "rgba(122, 255, 190, 0.7)";
          context.lineWidth = 3;
          context.beginPath();
          context.arc(0, 0, targetRadius + 10 + Math.sin(now / 90) * 3, 0, Math.PI * 2);
          context.stroke();
          context.strokeStyle = "rgba(122, 255, 190, 0.35)";
          context.beginPath();
          context.arc(0, 0, targetRadius + 20 + Math.sin(now / 120) * 4, 0, Math.PI * 2);
          context.stroke();
        } else {
          context.strokeStyle = "rgba(255, 100, 110, 0.6)";
          context.lineWidth = 2;
          context.stroke();
        }
        context.restore();
      }

      if (elapsed >= durationSeconds) {
        const score = Math.round((insideSeconds / durationSeconds) * 100);
        onCompleteRef.current({
          score: Math.min(100, score),
          correctCount: score >= 75 ? 1 : 0,
          totalCount: 1,
          durationSeconds: Math.max(1, Math.round((now - startedAt) / 1000)),
        });
        return;
      }
      animationRef.current = requestAnimationFrame(animate);
    };
    animationRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current);
      if (audioRef.current) void audioRef.current.close();
    };
  }, [durationSeconds, level]);

  const updatePointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    pointerRef.current = {
      x: ((event.clientX - rect.left) / rect.width) * 760,
      y: ((event.clientY - rect.top) / rect.height) * 380,
      active: true,
    };
  };

  return (
    <div className="space-y-4 rounded-xl bg-slate-950 p-4 text-center">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-white">
        <span>Seviye {level} · {routeName} · Tek tur · Süre {timeLeft} sn</span>
        <span className={inside ? "text-emerald-300" : "text-rose-300"}>{inside ? "Hedef kilitlendi" : "Hedefi yakala"}</span>
      </div>
      <canvas ref={canvasRef} className="mx-auto aspect-[2/1] w-full max-w-3xl touch-none rounded-xl border border-cyan-900 shadow-2xl" onPointerMove={updatePointer} onPointerDown={(event) => { updatePointer(event); void audioRef.current?.resume(); }} onPointerLeave={() => { pointerRef.current.active = false; setInside(false); }} aria-label="Fare imleciyle enerji topunu takip etme alanı" />
      <p className="text-xs text-slate-300">Fare imlecini parlak enerji topunun içinde tutun. Takip yüzdesi: <strong className="text-emerald-300">%{trackingPercent}</strong></p>
    </div>
  );
}

export function ExerciseRunner({ activity, onComplete, nextActivityHref, showProgressionHint = true }: ExerciseRunnerProps) {
  const kind = activity.type as ExerciseKind;
  const targetSymbol = activity.contentConfig.targetSymbol || (kind === "target_scan" ? "A" : "●");
  const gridSize = Math.min(10, Math.max(3, activity.contentConfig.gridSize || 4));
  const targetCount = Math.min(
    gridSize * gridSize - 1,
    Math.max(3, activity.contentConfig.targetCount || 5)
  );
  const schulteGridSize = Math.min(6, Math.max(3, activity.level || 1) + 2);
  const levelIndex = Math.min(5, Math.max(1, activity.level || 1)) - 1;
  const durationLimit = kind === "point_tracking"
    ? POINT_TRACKING_DURATIONS[levelIndex]
    : kind === "matching_cards"
    ? 75
    : kind === "word_memory"
      ? WORD_MEMORY_TIME_LIMITS[levelIndex]
    : Math.min(
      180,
      Math.max(["word_memory", "passage_memory", "memory_palace"].includes(kind) ? 75 : 10, activity.contentConfig.timeLimitSeconds || 60)
    );
  const saccadeTargetLimitMs = [3500, 3000, 2500, 2000, 1500][
    Math.min(5, Math.max(1, activity.level || 1)) - 1
  ];
  const sequenceLength = Math.min(20, Math.max(3, activity.contentConfig.sequenceLength || 4));
  const flashDuration = kind === "flash_words"
    ? FLASH_WORD_DURATIONS[Math.min(5, Math.max(1, activity.level || 1)) - 1]
    : kind === "chunk_reading"
      ? 2500
    : kind === "passage_memory"
      ? 5000
    : Math.min(3000, Math.max(200, activity.contentConfig.flashDurationMs || 1000));
  const wordMemoryDuration = WORD_MEMORY_DURATIONS[levelIndex];
  const memoryPalaceLevel = MEMORY_PALACE_LEVELS[Math.min(5, Math.max(1, activity.level || 1)) - 1];
  const memoryPalaceRoundConfig = memoryPalaceLevel.cellCounts.map((cellCount) => ({
    cellCount,
    duration: memoryPalaceLevel.duration,
  }));
  const words = activity.contentConfig.wordList?.length
    ? activity.contentConfig.wordList
    : DISTRACTORS[kind];

  const [phase, setPhase] = useState<"idle" | "playing" | "finished">("idle");
  const [timeLeft, setTimeLeft] = useState(durationLimit);
  const [grid, setGrid] = useState<string[]>([]);
  const [targets, setTargets] = useState<number[]>([]);
  const [selectedCells, setSelectedCells] = useState<number[]>([]);
  const [wrongCells, setWrongCells] = useState<number[]>([]);
  const [sequence, setSequence] = useState<number[]>([]);
  const [sequenceIndex, setSequenceIndex] = useState(0);
  const [saccadeTimeLeftMs, setSaccadeTimeLeftMs] = useState(saccadeTargetLimitMs);
  const [saccadeError, setSaccadeError] = useState(false);
  const [flashRounds, setFlashRounds] = useState<FlashRound[]>([]);
  const [flashWordRounds, setFlashWordRounds] = useState<FlashWordRound[]>([]);
  const [chunkRounds, setChunkRounds] = useState<ChunkRound[]>([]);
  const [passageMemoryRounds, setPassageMemoryRounds] = useState<PassageMemoryRound[]>([]);
  const [passageMemoryPlaced, setPassageMemoryPlaced] = useState<(string | null)[]>([]);
  const [passageMemoryDragged, setPassageMemoryDragged] = useState<string | null>(null);
  const [wordMemoryRounds, setWordMemoryRounds] = useState<WordMemoryRound[]>([]);
  const [memoryPalaceRounds, setMemoryPalaceRounds] = useState<MemoryPalaceRound[]>([]);
  const [memoryPalacePlaced, setMemoryPalacePlaced] = useState<(string | null)[]>([]);
  const [memoryPalaceDragged, setMemoryPalaceDragged] = useState<string | null>(null);
  const [matchingCards, setMatchingCards] = useState<MatchingCard[]>([]);
  const [matchingFirst, setMatchingFirst] = useState<number | null>(null);
  const [matchingBusy, setMatchingBusy] = useState(false);
  const [matchingMoves, setMatchingMoves] = useState(0);
  const [matchingPairs, setMatchingPairs] = useState(0);
  const [sequenceMemoryRound, setSequenceMemoryRound] = useState<SequenceMemoryRound | null>(null);
  const [sequenceMemoryInput, setSequenceMemoryInput] = useState<number[]>([]);
  const [sequenceMemoryStage, setSequenceMemoryStage] = useState<"show" | "choose">("show");
  const [sequenceMemoryVisibleCount, setSequenceMemoryVisibleCount] = useState(0);
  const [digitMemoryRounds, setDigitMemoryRounds] = useState<DigitMemoryRound[]>([]);
  const [digitMemoryInput, setDigitMemoryInput] = useState<number[]>([]);
  const [pacerRounds, setPacerRounds] = useState<PacerRound[]>([]);
  const [pacerWordIndex, setPacerWordIndex] = useState(0);
  const [nBackRound, setNBackRound] = useState<NBackRound | null>(null);
  const [nBackIndex, setNBackIndex] = useState(0);
  const [visualChangeRound, setVisualChangeRound] = useState<VisualChangeRound | null>(null);
  const [mazePath, setMazePath] = useState<{ x: number; y: number }[]>([]);
  const [mazeStep, setMazeStep] = useState(0);
  const [schulteExpected, setSchulteExpected] = useState("A");
  const [trackingPath, setTrackingPath] = useState<{ x: number; y: number }[]>([]);
  const [drawingPoints, setDrawingPoints] = useState<{ x: number; y: number }[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [flashIndex, setFlashIndex] = useState(0);
  const [flashStage, setFlashStage] = useState<"show" | "choose">("show");
  const [flashCountdown, setFlashCountdown] = useState(0);
  const memoryPalaceDuration = memoryPalaceRoundConfig[flashIndex]?.duration ?? 15;
  const [wordMemoryInputs, setWordMemoryInputs] = useState<string[]>([]);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [summary, setSummary] = useState<ExerciseResult | null>(null);
  // Exam handling for passage_memory and pacer_reading
  const [examStage, setExamStage] = useState<"none" | "questions" | "finished">("none");
  const sampleQuestions = Array.from({ length: 10 }, (_, i) => ({
    id: i,
    text: `Soru ${i + 1}: Bu pasajdaki ${i + 1}. kelime ne?`,
    answer: "",
  }));
  const [questions, setQuestions] = useState(sampleQuestions);

  const [saveError, setSaveError] = useState<string | null>(null);
  const [savePending, setSavePending] = useState(false);
  const startedAt = useRef<number>(0);
  const correctRef = useRef(0);
  const wrongRef = useRef(0);
  const totalRef = useRef(0);
  const flashDeadlineRef = useRef<number | null>(null);
  const matchingMatchesRef = useRef(0);
  const matchingMovesRef = useRef(0);
  const completed = useRef(false);
  const drawingPointsRef = useRef<{ x: number; y: number }[]>([]);

  const createTrackingPath = () => {
    const level = Math.min(5, Math.max(1, activity.level || 1));
    const pointCount = 14 + level * 3;
    return Array.from({ length: pointCount }, (_, index) => {
      const progress = index / (pointCount - 1);
      return {
        x: 24 + progress * 312,
        y: 90 + Math.sin(progress * Math.PI * (1.5 + level * 0.12)) * (18 + level * 5) + Math.sin(progress * Math.PI * 4) * (level * 2),
      };
    });
  };

  const finish = (correct: number, wrong: number, total: number, scoreOverride?: number) => {
    if (completed.current) return;
    completed.current = true;
    setPhase("finished");
    const score = typeof scoreOverride === "number" ? scoreOverride : kind === "matching_cards"
      ? matchingMovesRef.current > 0
        ? Math.min(100, Math.round((matchingMatchesRef.current / matchingMovesRef.current) * 200))
        : 0
      : total > 0
        ? Math.min(100, Math.round((correct / total) * 100))
        : 0;
    const result = {
      score,
      correctCount: correct,
      totalCount: total,
      durationSeconds: Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)),
    };
    setSummary(result);
    setSaveError(null);
    setSavePending(true);
    void onComplete(result).catch((error: unknown) => {
      console.error("Egzersiz puanı kaydedilemedi:", error);
      setSaveError("Puan kaydedilemedi veya modül ilerlemesi güncellenemedi. Bağlantıyı kontrol edip yeniden deneyin.");
    }).finally(() => setSavePending(false));
  };

  const begin = () => {
    completed.current = false;
    correctRef.current = 0;
    wrongRef.current = 0;
    totalRef.current =
      kind === "eye_saccade"
        ? sequenceLength
        : kind === "word_memory"
          ? WORD_MEMORY_COUNTS[levelIndex] * EXERCISE_ROUND_COUNT
        : ["matching_cards", "point_tracking"].includes(kind)
          ? EXERCISE_ROUND_COUNT
          : ["pacer_reading", "regression_prevention", "digit_memory", "n_back", "visual_change", "infinity_tracking"].includes(kind)
            ? EXERCISE_ROUND_COUNT
          : kind === "memory_palace"
            ? memoryPalaceRoundConfig.length
            : kind === "schulte_table"
              ? schulteGridSize * schulteGridSize
            : targetCount;
    flashDeadlineRef.current = null;
    setCorrectAnswers(0);
    setSummary(null);
    setSaveError(null);
    setSavePending(false);
    setSaccadeError(false);
    setWordMemoryInputs([]);
    setFlashIndex(0);
    setChunkRounds([]);
    setPassageMemoryRounds([]);
    setPassageMemoryPlaced([]);
    setPassageMemoryDragged(null);
    setMatchingCards([]);
    setMatchingFirst(null);
    setMatchingBusy(false);
    setMatchingMoves(0);
    setMatchingPairs(0);
    matchingMatchesRef.current = 0;
    matchingMovesRef.current = 0;
    setSequenceMemoryRound(null);
    setSequenceMemoryInput([]);
    setSequenceMemoryStage("show");
    setSequenceMemoryVisibleCount(0);
    setDigitMemoryRounds([]);
    setDigitMemoryInput([]);
    setPacerRounds([]);
    setPacerWordIndex(0);
    setNBackRound(null);
    setNBackIndex(0);
    setVisualChangeRound(null);
    setMazePath([]);
    setMazeStep(0);
    setSchulteExpected("A");
    setTrackingPath(kind === "point_tracking" ? createTrackingPath() : []);
    drawingPointsRef.current = [];
    setDrawingPoints([]);
    setIsDrawing(false);
    setTimeLeft(durationLimit);
    setSaccadeTimeLeftMs(saccadeTargetLimitMs);
    startedAt.current = Date.now();

    if (kind === "peripheral_vision" || kind === "target_scan") {
      const symbols = DISTRACTORS[kind].filter((symbol) => symbol !== targetSymbol);
      const cells = Array.from({ length: gridSize * gridSize }, () =>
        symbols[Math.floor(Math.random() * symbols.length)]
      );
      const centerIndex = Math.floor(cells.length / 2);
      const availableIndices = cells
        .map((_, index) => index)
        .filter((index) => kind !== "peripheral_vision" || index !== centerIndex);
      const targetIndices = shuffled(availableIndices).slice(0, targetCount);
      targetIndices.forEach((index) => {
        cells[index] = targetSymbol;
      });
      setGrid(cells);
      setTargets(targetIndices);
      setSelectedCells([]);
      setWrongCells([]);
    } else if (kind === "schulte_table") {
      const cellCount = schulteGridSize * schulteGridSize;
      setGrid(shuffled(TURKISH_ALPHABET.slice(0, cellCount)));
      setSelectedCells([]);
      setWrongCells([]);
      setSchulteExpected(TURKISH_ALPHABET[0]);
    } else if (kind === "eye_saccade") {
      const positions = shuffled(Array.from({ length: 9 }, (_, index) => index));
      setSequence(positions.slice(0, Math.min(sequenceLength, positions.length)));
      setSequenceIndex(0);
    } else if (kind === "flash_words") {
      const sourceWords = Array.from(new Set(words.length ? words : DISTRACTORS.flash_words));
      const levelIndex = Math.min(5, Math.max(1, activity.level || 1)) - 1;
      const wordCount = FLASH_WORD_COUNTS[levelIndex];
      const rounds = Array.from({ length: EXERCISE_ROUND_COUNT }, () => {
        const roundWords = shuffled(sourceWords).slice(0, wordCount);
        const usedWords = new Set(roundWords);
        const oddOneOut = shuffled(sourceWords.filter((word) => !usedWords.has(word)))[0] || "çalışma";
        return {
          words: roundWords,
          choices: shuffled([...roundWords, oddOneOut]),
          oddOneOut,
        };
      });
      setFlashWordRounds(rounds);
      setFlashRounds([]);
      setFlashIndex(0);
      setFlashStage("show");
      setFlashCountdown(Math.ceil(flashDuration / 1000));
    } else if (kind === "word_memory") {
      const sourceWords = words.length ? words : DISTRACTORS.word_memory;
      const levelIndex = Math.min(5, Math.max(1, activity.level || 1)) - 1;
      const wordCount = WORD_MEMORY_COUNTS[levelIndex];
      const rounds = Array.from({ length: EXERCISE_ROUND_COUNT }, () => ({
        words: shuffled(sourceWords).slice(0, wordCount),
      }));
      setWordMemoryRounds(rounds);
      setFlashRounds([]);
      setFlashWordRounds([]);
      setFlashIndex(0);
      setFlashStage("show");
      setFlashCountdown(Math.ceil(wordMemoryDuration / 1000));
      setWordMemoryInputs(Array(rounds[0]?.words.length ?? 0).fill(""));
    } else if (kind === "memory_palace") {
      const sourceWords = Array.from(new Set([
        ...(words.length ? words : DISTRACTORS.memory_palace),
        "kalem", "çiçek", "köprü", "bulut", "nehir", "orman", "kitap", "yıldız", "masa",
      ]));
      const rounds = memoryPalaceRoundConfig.map(({ cellCount }) => {
        const columns = Math.min(3, Math.max(2, Math.ceil(Math.sqrt(cellCount))));
        const rows = Math.ceil(cellCount / columns);
        return {
          rows,
          columns,
          shapes: shuffled(MEMORY_PALACE_SHAPES).slice(0, cellCount),
        };
      });
      setMemoryPalaceRounds(rounds);
      setMemoryPalacePlaced([]);
      setMemoryPalaceDragged(null);
      setFlashRounds([]);
      setFlashWordRounds([]);
      setFlashIndex(0);
      setFlashStage("show");
      setFlashCountdown(memoryPalaceRoundConfig[0].duration);
    } else if (kind === "matching_cards") {
      const levelIndex = Math.min(5, Math.max(1, activity.level || 1)) - 1;
      const pairCount = Math.min(6, 3 + levelIndex);
      const sourceValues = Array.from(new Set([
        ...(words.length ? words : DISTRACTORS.matching_cards),
        "güneş", "ay", "çiçek", "ev",
      ])).slice(0, pairCount);
      const cards = shuffled(sourceValues.flatMap((value, pairIndex) => [
        { id: pairIndex * 2, value, flipped: false, matched: false },
        { id: pairIndex * 2 + 1, value, flipped: false, matched: false },
      ]));
      setMatchingCards(cards);
      setMatchingFirst(null);
      setMatchingMoves(0);
      setMatchingPairs(0);
    } else if (kind === "sequence_memory") {
      const sequenceLength = 1;
      const sequence = shuffled(Array.from({ length: 9 }, (_, index) => index)).slice(0, sequenceLength);
      setSequenceMemoryRound({
        sequence,
        choices: Array.from({ length: 9 }, (_, index) => index),
      });
      setSequenceMemoryInput([]);
      setSequenceMemoryStage("show");
      setSequenceMemoryVisibleCount(0);
      setFlashIndex(0);
    } else if (kind === "point_tracking") {
      setFlashIndex(0);
    } else if (kind === "chunk_reading") {
      const sourceWords = Array.from(new Set([
        ...(words.length ? words : DISTRACTORS.chunk_reading),
        ...DISTRACTORS.chunk_reading,
        "odak",
        "anlam",
      ]));
      const levelIndex = Math.min(5, Math.max(1, activity.level || 1)) - 1;
      const groupSize = levelIndex >= 2 ? 3 : 2;
      const rounds = Array.from({ length: EXERCISE_ROUND_COUNT }, () => {
        const group = shuffled(sourceWords).slice(0, groupSize);
        const correctKey = group.join(" • ");
        const distractorGroups: string[][] = [];
        const usedKeys = new Set([correctKey]);
        let attempts = 0;
        while (distractorGroups.length < 3 && attempts < 30) {
          const candidate = shuffled(sourceWords).slice(0, groupSize);
          const candidateKey = candidate.join(" • ");
          attempts += 1;
          if (candidate.length === groupSize && !usedKeys.has(candidateKey)) {
            usedKeys.add(candidateKey);
            distractorGroups.push(candidate);
          }
        }
        while (distractorGroups.length < 3) {
          const candidate = Array.from({ length: groupSize }, (_, index) =>
            sourceWords[(index + distractorGroups.length + 1) % sourceWords.length]
          );
          const candidateKey = candidate.join(" • ");
          if (!usedKeys.has(candidateKey)) {
            usedKeys.add(candidateKey);
            distractorGroups.push(candidate);
          }
        }
        return {
          group,
          choices: shuffled([group, ...distractorGroups]),
        };
      });
      setChunkRounds(rounds);
      setFlashIndex(0);
      setFlashStage("show");
      setFlashCountdown(Math.ceil(flashDuration / 1000));
    } else if (kind === "digit_memory") {
      const initialLength = Math.min(8, Math.max(3, (activity.level || 1) + 2));
      const rounds = Array.from({ length: EXERCISE_ROUND_COUNT }, (_, roundIndex) => ({
        sequence: randomDigitSequence(initialLength + roundIndex),
      }));
      setDigitMemoryRounds(rounds);
      setDigitMemoryInput([]);
      setFlashIndex(0);
      setFlashStage("show");
      setFlashCountdown(Math.max(2, 7 - (activity.level || 1)));
    } else if (kind === "pacer_reading" || kind === "regression_prevention") {
      const source = kind === "pacer_reading"
        ? [
          "Düzenli okuma dikkati güçlendirir ve anlamayı kolaylaştırır.",
          "Bakışınızı satır boyunca akıcı biçimde ilerletin.",
          "Her satırı tamamladığınızda bir sonraki satıra geçin.",
        ]
        : [
          "İleriye doğru okurken anlamı korumaya odaklanın.",
          "Geride kalan kelimelere dönmeden cümleyi tamamlayın.",
          "Akıcı ilerlemek okuma hızını ve güvenini artırır.",
        ];
      const rounds = Array.from({ length: EXERCISE_ROUND_COUNT }, (_, round) => ({
        lines: source[(round + (activity.level || 1) - 1) % source.length].split(" "),
      }));
      setPacerRounds(rounds);
      setPacerWordIndex(0);
      setFlashIndex(0);
    } else if (kind === "n_back") {
      const n = Math.min(3, Math.max(1, activity.level || 1));
      const sequence = Array.from({ length: 8 + n }, () => DISTRACTORS.n_back[Math.floor(Math.random() * DISTRACTORS.n_back.length)]);
      setNBackRound({ sequence, n });
      setNBackIndex(0);
    } else if (kind === "visual_change") {
      const size = Math.min(16, 6 + (activity.level || 1) * 2);
      const before = Array.from({ length: size }, () => DISTRACTORS.visual_change[Math.floor(Math.random() * DISTRACTORS.visual_change.length)]);
      const changedIndex = Math.floor(Math.random() * size);
      const after = [...before];
      const alternatives = DISTRACTORS.visual_change.filter((item) => item !== before[changedIndex]);
      after[changedIndex] = alternatives[Math.floor(Math.random() * alternatives.length)];
      setVisualChangeRound({ before, after, changedIndex });
    } else if (kind === "infinity_tracking") {
      const pointCount = 8 + Math.max(0, (activity.level || 1) - 1) * 2;
      const path = Array.from({ length: pointCount }, (_, index) => {
        const angle = (index / pointCount) * Math.PI * 2;
        const radius = index % 2 === 0 ? 105 : 55;
        return { x: 180 + Math.cos(angle) * radius, y: 100 + Math.sin(angle) * radius };
      });
      setMazePath(path);
      setMazeStep(0);
    } else if (kind === "passage_memory") {
      const passageSets = [
        [
          "Kıyıdaki fener, geceleri gemilere güvenli yolu gösterir. Bekçi her akşam ışığı kontrol eder. Bu düzenli bakım denizcilerin işini kolaylaştırır.",
          "Bir tohum toprağa düşünce su ve güneşle filizlenir. Kökler aşağıya, gövde yukarıya doğru büyür. Zamanla küçük bitki güçlenir.",
          "Müzede eski haritalar sergilenir. Ziyaretçiler bu haritalarla şehirlerin nasıl değiştiğini karşılaştırır. Tarihi belgeler geçmişi anlamaya yardım eder.",
          "Bisiklet sürmek için denge ve dikkat gerekir. Kask takmak güvenliği artırır. Düzenli pratik hareketleri daha akıcı yapar.",
          "Kışın kuşlar yiyecek bulmakta zorlanır. Bahçeye bırakılan yemler onlara destek olur. Temiz su da kuşların sağlığı için önemlidir.",
        ],
        [
          "Düzenli okuma, kelime dağarcığını geliştirir. Yeni kelimeler metinleri anlamayı kolaylaştırır. Bu alışkanlık bilgiyi daha kolay hatırlamayı sağlar.",
          "Arılar çiçeklerden nektar toplar. Bu sırada bitkilerin tozlaşmasına yardım ederler. Böylece birçok bitkinin üremesine katkı sağlarlar.",
          "Su döngüsünde güneş suyun buharlaşmasını sağlar. Buhar yükselerek bulutları oluşturur. Yağışla birlikte su yeniden yeryüzüne döner.",
          "Kütüphaneler bilgi edinmek isteyenler için önemli kaynaklardır. Kitaplar düzenli biçimde sınıflandırılır. Sessiz ortam dikkati korur.",
          "Bir hedefe ulaşmak için önce plan yapmak gerekir. Küçük adımlarla ilerlemek süreci kolaylaştırır. Düzenli çaba başarı olasılığını artırır.",
        ],
        [
          "Dağların yüksek kesimlerinde hava daha serindir. Kar eriyince dereler beslenir. Bu sular vadilerdeki yaşamı destekler.",
          "Rüzgâr türbinleri hareket eden havanın gücünü kullanır. Kanatlar döndükçe jeneratör çalışır. Böylece elektrik üretilebilir.",
          "Arkeologlar kazı alanında dikkatle çalışır. Buldukları parçaları numaralandırıp kaydederler. Bu yöntem geçmiş hakkında güvenilir bilgi sağlar.",
          "Bir takımın başarısı iletişime bağlıdır. Üyeler görevlerini paylaşır ve birbirini dinler. Ortak hedef çalışmayı kolaylaştırır.",
          "Uyku sırasında beyin gün içinde öğrenilenleri düzenler. Yeterli dinlenme dikkati artırır. Bu nedenle düzenli uyku öğrenmenin bir parçasıdır.",
        ],
        [
          "Mercan resifleri çok sayıda canlıya barınak sağlar. Sıcaklık değişimleri bu hassas ekosistemi etkileyebilir. Denizleri korumak canlı çeşitliliğini sürdürür.",
          "Geri dönüşüm atıkların yeniden kullanılmasını sağlar. Kâğıt, cam ve metal ayrı toplanır. Doğru ayırma doğal kaynakların korunmasına yardım eder.",
          "Bir deneyde değişkenleri kontrol etmek önemlidir. Gözlemler düzenli biçimde yazılır. Sonuçlar tekrarlandığında daha güvenilir olur.",
          "Şehir planlamasında yeşil alanlar nefes alma imkânı sunar. Ağaçlar gölge ve serinlik sağlar. Parklar insanların dinlenmesine yardımcı olur.",
          "Ses dalgaları titreşimlerle yayılır. Farklı maddeler sesi farklı hızlarda iletir. Kulak bu titreşimleri sinyallere dönüştürür.",
        ],
        [
          "Uzun bir yolculuk öncesi harita ve hava durumu incelenir. Gerekli eşyalar listeye göre hazırlanır. Planlı hareket etmek beklenmedik durumları azaltır.",
          "Bir araştırmacı önce sorusunu açıkça belirler. Kaynakları karşılaştırır ve kanıtları değerlendirir. Böylece sağlam bir sonuca ulaşabilir.",
          "Ormanlar karbonu depolar ve havayı temizler. Farklı ağaç türleri birçok canlıya yuva olur. Ormanları korumak iklim için de önemlidir.",
          "Yeni bir beceri öğrenirken hatalar doğal bir basamaktır. Geri bildirim veren kişi eksikleri gösterir. Sabırlı tekrar gelişimi hızlandırır.",
          "Güneş panelleri ışığı elektrik enerjisine çevirir. Panellerin yönü verimi etkiler. Temiz enerji kullanımı çevreye katkı sağlar.",
        ],
      ];
      const passages = passageSets[Math.min(5, Math.max(1, activity.level || 1)) - 1];
      const rounds = passages.map((passage) => {
        const sentences = passage.match(/[^.!?]+[.!?]+/g) || [passage];
        return { passage, pieces: sentences.map((sentence) => sentence.trim()) };
      });
      setPassageMemoryRounds(rounds);
      setPassageMemoryPlaced([]);
      setPassageMemoryDragged(null);
      setFlashIndex(0);
      setFlashStage("show");
      setFlashCountdown(Math.ceil(flashDuration / 1000));
    } else if (FLASH_LIKE_KINDS.includes(kind)) {
      const sourceWords = words.length ? words : DISTRACTORS[kind];
      const rounds = Array.from({ length: EXERCISE_ROUND_COUNT }, () => {
        const word = sourceWords[Math.floor(Math.random() * sourceWords.length)];
        const options = shuffled([word, ...shuffled(sourceWords.filter((item) => item !== word)).slice(0, 3)]);
        return { word, choices: options };
      });
      setFlashRounds(rounds);
      setFlashIndex(0);
      setFlashStage("show");
      setFlashCountdown(Math.ceil(flashDuration / 1000));
    }
    setPhase("playing");
  };

  useEffect(() => {
    if (phase !== "playing" || kind !== "memory_palace" || flashStage !== "show") return;
    const duration = memoryPalaceDuration * 1000;
    const deadline = Date.now() + duration;
    flashDeadlineRef.current = deadline;
    setFlashCountdown(Math.ceil(duration / 1000));
    const countdownTimer = window.setInterval(() => {
      setFlashCountdown(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 100);
    const finishTimer = window.setTimeout(() => {
      setFlashCountdown(0);
      setMemoryPalacePlaced(Array(memoryPalaceRounds[flashIndex]?.shapes.length ?? 0).fill(null));
      setFlashStage("choose");
    }, duration);
    return () => {
      window.clearInterval(countdownTimer);
      window.clearTimeout(finishTimer);
      if (flashDeadlineRef.current === deadline) flashDeadlineRef.current = null;
    };
  }, [flashIndex, flashStage, kind, memoryPalaceDuration, memoryPalaceRounds, phase]);

  useEffect(() => {
    if (phase !== "playing" || !["flash_words", "word_memory", "chunk_reading", "passage_memory", "digit_memory"].includes(kind) || flashStage !== "show") return;
    const displayDuration = kind === "word_memory"
      ? wordMemoryDuration
      : kind === "digit_memory"
        ? Math.max(2000, (7 - (activity.level || 1)) * 1000)
      : flashDuration;
    const deadline = Date.now() + displayDuration;
    flashDeadlineRef.current = deadline;
    const updateCountdown = () => {
      const remaining = Math.max(0, deadline - Date.now());
      setFlashCountdown(Math.ceil(remaining / 1000));
      if (remaining <= 0) {
        if (kind === "memory_palace") {
          setMemoryPalacePlaced(Array(memoryPalaceRounds[flashIndex]?.shapes.length ?? 0).fill(null));
        } else if (kind === "passage_memory") {
          setPassageMemoryPlaced(Array(passageMemoryRounds[flashIndex]?.pieces.length ?? 0).fill(null));
        } else if (kind === "digit_memory") {
          setDigitMemoryInput([]);
        }
        setFlashStage("choose");
      }
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 100);
    return () => {
      window.clearInterval(timer);
      if (flashDeadlineRef.current === deadline) flashDeadlineRef.current = null;
    };
  }, [activity.level, flashDuration, flashIndex, flashStage, kind, memoryPalaceRounds, passageMemoryRounds, phase, sequenceMemoryStage, wordMemoryDuration]);

  useEffect(() => {
    if (phase !== "playing" || kind !== "sequence_memory" || !sequenceMemoryRound || sequenceMemoryStage !== "show") {
      return;
    }
    setSequenceMemoryVisibleCount(0);
    const timer = window.setInterval(() => {
      setSequenceMemoryVisibleCount((current) => {
        if (current + 1 >= sequenceMemoryRound.sequence.length) {
          window.clearInterval(timer);
          window.setTimeout(() => setSequenceMemoryStage("choose"), 500);
          return sequenceMemoryRound.sequence.length;
        }
        return current + 1;
      });
    }, 700);
    return () => window.clearInterval(timer);
  }, [kind, phase, sequenceMemoryRound, sequenceMemoryStage]);

  useEffect(() => {
    if (phase !== "playing" || timeLeft <= 0 || kind === "point_tracking") return;
    const timer = window.setTimeout(() => {
      if (timeLeft === 1) {
        finish(correctRef.current, wrongRef.current, totalRef.current);
        setTimeLeft(0);
      } else {
        setTimeLeft((current) => current - 1);
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [phase, timeLeft]);

  useEffect(() => {
    if (phase !== "playing" || kind !== "eye_saccade" || sequenceIndex >= sequence.length) {
      return;
    }

    const deadline = Date.now() + saccadeTargetLimitMs;
    let timedOut = false;
    const updateRemaining = () => {
      const remaining = Math.max(0, deadline - Date.now());
      setSaccadeTimeLeftMs(remaining);
      if (remaining === 0 && !timedOut) {
        timedOut = true;
        wrongRef.current += 1;
        setSaccadeError(true);
        const next = sequenceIndex + 1;
        setSequenceIndex(next);
        if (next === sequence.length) {
          finish(correctRef.current, wrongRef.current, sequence.length);
        }
      }
    };

    updateRemaining();
    const timer = window.setInterval(updateRemaining, 100);
    return () => window.clearInterval(timer);
  }, [kind, phase, saccadeTargetLimitMs, sequence.length, sequenceIndex]);

  const handleGridClick = (index: number) => {
    if (phase !== "playing" || selectedCells.includes(index) || wrongCells.includes(index)) return;
    if (targets.includes(index)) {
      const nextSelected = [...selectedCells, index];
      setSelectedCells(nextSelected);
      correctRef.current = nextSelected.length;
      setCorrectAnswers(nextSelected.length);
      if (nextSelected.length === targets.length) finish(nextSelected.length, wrongRef.current, targets.length);
    } else {
      const nextWrong = [...wrongCells, index];
      setWrongCells(nextWrong);
      wrongRef.current = nextWrong.length;
    }
  };

  const handleSchulteClick = (index: number) => {
    if (phase !== "playing" || kind !== "schulte_table") return;
    const value = grid[index];
    if (value !== schulteExpected) {
      wrongRef.current += 1;
      setWrongCells((current) => [...current, index]);
      return;
    }

    setSelectedCells((current) => [...current, index]);
    correctRef.current += 1;
    setCorrectAnswers(correctRef.current);
    if (value === grid[grid.length - 1]) {
      finish(correctRef.current, wrongRef.current, grid.length);
      return;
    }
    const nextLetter = TURKISH_ALPHABET[TURKISH_ALPHABET.indexOf(value) + 1];
    setSchulteExpected(nextLetter);
  };

  const handleSaccadeClick = (index: number) => {
    if (phase !== "playing") return;
    if (saccadeTimeLeftMs <= 0) return;
    if (index !== sequence[sequenceIndex]) {
      wrongRef.current += 1;
      setSaccadeError(true);
      return;
    }
    setSaccadeError(false);
    setSaccadeTimeLeftMs(saccadeTargetLimitMs);
    const next = sequenceIndex + 1;
    setSequenceIndex(next);
    correctRef.current = next;
    setCorrectAnswers(next);
    if (next === sequence.length) finish(next, wrongRef.current, sequence.length);
  };

  const handleTrackingRoundComplete = () => {
    if (phase !== "playing" || !["infinity_tracking", "point_tracking"].includes(kind)) return;
    correctRef.current += 1;
    setCorrectAnswers(correctRef.current);
    const next = flashIndex + 1;
    if (next >= EXERCISE_ROUND_COUNT) {
      finish(correctRef.current, wrongRef.current, EXERCISE_ROUND_COUNT);
      return;
    }
    setFlashIndex(next);
  };

  const getTrackingPoint = (event: React.PointerEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 360,
      y: ((event.clientY - rect.top) / rect.height) * 180,
    };
  };

  const handleTrackingPointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (phase !== "playing" || kind !== "point_tracking") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = getTrackingPoint(event);
    drawingPointsRef.current = [point];
    setDrawingPoints([point]);
    setIsDrawing(true);
  };

  const handleTrackingPointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawing || phase !== "playing" || kind !== "point_tracking") return;
    const point = getTrackingPoint(event);
    const previous = drawingPointsRef.current[drawingPointsRef.current.length - 1];
    if (previous && Math.hypot(point.x - previous.x, point.y - previous.y) < 2) return;
    const next = [...drawingPointsRef.current, point];
    drawingPointsRef.current = next;
    setDrawingPoints(next);
  };

  const handleTrackingPointerUp = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawing || kind !== "point_tracking") return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    setIsDrawing(false);
    const points = drawingPointsRef.current;
    const matchedRatio = points.length > 4
      ? points.filter((point) => Math.min(...trackingPath.map((target) => Math.hypot(point.x - target.x, point.y - target.y))) <= 22).length / points.length
      : 0;
    completeRound(points.length > 8 && matchedRatio >= 0.68);
    drawingPointsRef.current = [];
    setDrawingPoints([]);
    if (flashIndex + 1 < EXERCISE_ROUND_COUNT) setTrackingPath(createTrackingPath());
  };

  const completeRound = (correct: boolean, total = EXERCISE_ROUND_COUNT) => {
    if (correct) {
      correctRef.current += 1;
      setCorrectAnswers(correctRef.current);
    } else {
      wrongRef.current += 1;
    }
    const next = flashIndex + 1;
    if (next >= total) {
      finish(correctRef.current, wrongRef.current, total);
    } else {
      setFlashIndex(next);
    }
  };

  const handleDigitMemoryInputChange = (value: string) => {
    if (phase !== "playing" || kind !== "digit_memory" || flashStage !== "choose") return;
    const next = value.replace(/\D/g, "").split("").map(Number);
    const expected = digitMemoryRounds[flashIndex]?.sequence ?? [];

    if (next.length <= digitMemoryInput.length) {
      setDigitMemoryInput(next);
      return;
    }

    setDigitMemoryInput(next);
    if (next.some((digit, index) => digit !== expected[index])) {
      setFlashStage("show");
      setFlashCountdown(Math.max(2, 7 - (activity.level || 1)));
      completeRound(false);
    } else if (next.length === expected.length) {
      completeRound(true);
      setFlashStage("show");
      setFlashCountdown(Math.max(2, 7 - (activity.level || 1)));
      setDigitMemoryInput([]);
    }
  };

  const handleDigitMemoryContinue = () => {
    if (phase !== "playing" || kind !== "digit_memory" || flashStage !== "show") return;
    flashDeadlineRef.current = null;
    setFlashCountdown(0);
    setDigitMemoryInput([]);
    setFlashStage("choose");
  };

  const handlePacerClick = () => {
    if (phase !== "playing" || !["pacer_reading", "regression_prevention"].includes(kind)) return;
    const wordsInRound = pacerRounds[flashIndex]?.lines ?? [];
    if (pacerWordIndex + 1 >= wordsInRound.length) {
      // Transition to exam stage instead of finishing round directly
      setExamStage("questions");
      setPacerWordIndex(0);
    } else {
      setPacerWordIndex((current) => current + 1);
    }
  };

  // Exam helpers for passage_memory and pacer_reading
  const updateAnswer = (id: number, value: string) => {
    setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, answer: value } : q)));
  };

  const handleExamSubmit = () => {
    const correct = questions.filter((q) => q.answer.trim() !== "").length;
    const total = questions.length;
    const score = Math.round((correct / total) * 100);
    const result: ExerciseResult = {
      score,
      correctCount: correct,
      totalCount: total,
      durationSeconds: Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)),
    };
    setSummary(result);
    setExamStage("finished");
    setPhase("finished");
  };

  // Start exam after passage_memory reading finishes
  useEffect(() => {
    if (phase !== "playing" || kind !== "passage_memory" || flashStage !== "choose") return;
    setExamStage("questions");
  }, [phase, kind, flashStage]);

  const handleNBackAnswer = (matches: boolean) => {
    if (phase !== "playing" || kind !== "n_back" || !nBackRound || nBackIndex < nBackRound.n) return;
    const expected = nBackRound.sequence[nBackIndex] === nBackRound.sequence[nBackIndex - nBackRound.n];
    if (matches === expected) correctRef.current += 1;
    else wrongRef.current += 1;
    setCorrectAnswers(correctRef.current);
    const next = nBackIndex + 1;
    if (next >= nBackRound.sequence.length) finish(correctRef.current, wrongRef.current, nBackRound.sequence.length - nBackRound.n);
    else setNBackIndex(next);
  };

  const handleVisualChange = (index: number) => {
    if (phase !== "playing" || kind !== "visual_change" || !visualChangeRound) return;
    completeRound(index === visualChangeRound.changedIndex);
    if (flashIndex + 1 < EXERCISE_ROUND_COUNT) {
      const size = visualChangeRound.before.length;
      const before = Array.from({ length: size }, () => DISTRACTORS.visual_change[Math.floor(Math.random() * DISTRACTORS.visual_change.length)]);
      const changedIndex = Math.floor(Math.random() * size);
      const after = [...before];
      const alternatives = DISTRACTORS.visual_change.filter((item) => item !== before[changedIndex]);
      after[changedIndex] = alternatives[Math.floor(Math.random() * alternatives.length)];
      setVisualChangeRound({ before, after, changedIndex });
    }
  };

  const handleMazeStep = (index: number) => {
    if (phase !== "playing" || kind !== "infinity_tracking" || !mazePath.length) return;
    if (index !== mazeStep) {
      wrongRef.current += 1;
      return;
    }
    if (mazeStep + 1 >= mazePath.length) {
      completeRound(true);
      setMazeStep(0);
    } else {
      setMazeStep((current) => current + 1);
    }
  };

  const handleFlashChoice = (choice: string) => {
    if (phase !== "playing" || flashStage !== "choose") return;
    const isCorrect = kind === "flash_words"
      ? choice === flashWordRounds[flashIndex]?.oddOneOut
      : choice === flashRounds[flashIndex]?.word;
    if (isCorrect) {
      correctRef.current += 1;
      setCorrectAnswers(correctRef.current);
    } else {
      wrongRef.current += 1;
    }
    const next = flashIndex + 1;
    const roundCount = kind === "flash_words" ? flashWordRounds.length : flashRounds.length;
    if (next >= roundCount) {
      finish(correctRef.current, wrongRef.current, roundCount);
      return;
    }
    setFlashIndex(next);
    setFlashStage("show");
  };

  const handleFlashWordsContinue = () => {
    if (phase !== "playing" || kind !== "flash_words" || flashStage !== "show") return;
    setFlashCountdown(0);
    setFlashStage("choose");
  };

  const handleMemoryPalaceContinue = () => {
    if (phase !== "playing" || kind !== "memory_palace" || flashStage !== "show") return;
    setFlashCountdown(0);
    setMemoryPalacePlaced(Array(memoryPalaceRounds[flashIndex]?.shapes.length ?? 0).fill(null));
    setFlashStage("choose");
  };

  const handleChunkChoice = (choice: string[]) => {
    if (phase !== "playing" || kind !== "chunk_reading" || flashStage !== "choose") return;
    const round = chunkRounds[flashIndex];
    const isCorrect = Boolean(round) && choice.join(" • ") === round.group.join(" • ");
    if (isCorrect) {
      correctRef.current += 1;
      setCorrectAnswers(correctRef.current);
    } else {
      wrongRef.current += 1;
    }
    const next = flashIndex + 1;
    if (next >= chunkRounds.length) {
      finish(correctRef.current, wrongRef.current, chunkRounds.length);
      return;
    }
    setFlashIndex(next);
    setFlashStage("show");
    setFlashCountdown(Math.ceil(flashDuration / 1000));
  };

  const handlePassageMemoryDrop = (targetIndex: number) => {
    if (
      phase !== "playing" ||
      kind !== "passage_memory" ||
      flashStage !== "choose" ||
      !passageMemoryDragged ||
      passageMemoryPlaced[targetIndex]
    ) return;

    const round = passageMemoryRounds[flashIndex];
    if (!round) return;
    const nextPlaced = [...passageMemoryPlaced];
    nextPlaced[targetIndex] = passageMemoryDragged;
    setPassageMemoryPlaced(nextPlaced);
    setPassageMemoryDragged(null);

    if (nextPlaced.every(Boolean)) {
      const correct = nextPlaced.every((piece, index) => piece === round.pieces[index]);
      if (correct) {
        correctRef.current += 1;
        setCorrectAnswers(correctRef.current);
      } else {
        wrongRef.current += 1;
      }
      const next = flashIndex + 1;
      if (next >= passageMemoryRounds.length) {
        finish(correctRef.current, wrongRef.current, passageMemoryRounds.length);
        return;
      }
      setFlashIndex(next);
      setFlashStage("show");
      setFlashCountdown(Math.ceil(flashDuration / 1000));
    }
  };

  const handleMemoryPalaceDrop = (targetIndex: number) => {
    if (
      phase !== "playing" ||
      kind !== "memory_palace" ||
      flashStage !== "choose" ||
      !memoryPalaceDragged ||
      memoryPalacePlaced[targetIndex]
    ) return;

    const round = memoryPalaceRounds[flashIndex];
    if (!round) return;
    const nextPlaced = [...memoryPalacePlaced];
    nextPlaced[targetIndex] = memoryPalaceDragged;
    setMemoryPalacePlaced(nextPlaced);
    setMemoryPalaceDragged(null);

    if (nextPlaced.every(Boolean)) {
      const correct = nextPlaced.reduce(
        (count, shape, index) => count + (shape === round.shapes[index] ? 1 : 0),
        0
      );
      correctRef.current += correct === round.shapes.length ? 1 : 0;
      wrongRef.current += correct === round.shapes.length ? 0 : 1;
      setCorrectAnswers(correctRef.current);
      const next = flashIndex + 1;
      if (next >= memoryPalaceRounds.length) {
        finish(correctRef.current, wrongRef.current, memoryPalaceRounds.length);
        return;
      }
      setFlashIndex(next);
      setFlashStage("show");
      setFlashCountdown(memoryPalaceRoundConfig[next].duration);
    }
  };

  const handleMatchingCardClick = (index: number) => {
    if (phase !== "playing" || kind !== "matching_cards" || matchingBusy) return;
    const card = matchingCards[index];
    if (!card || card.flipped || card.matched) return;

    const revealedCards = matchingCards.map((item, cardIndex) =>
      cardIndex === index ? { ...item, flipped: true } : item
    );
    setMatchingCards(revealedCards);

    if (matchingFirst === null) {
      setMatchingFirst(index);
      return;
    }

    setMatchingMoves((current) => current + 1);
    matchingMovesRef.current += 1;
    const firstCard = revealedCards[matchingFirst];
    const isMatch = firstCard?.value === card.value;
    if (isMatch) {
      const matchedCards = revealedCards.map((item, cardIndex) =>
        cardIndex === matchingFirst || cardIndex === index
          ? { ...item, matched: true }
          : item
      );
      const nextPairs = matchingPairs + 1;
      setMatchingCards(matchedCards);
      setMatchingPairs(nextPairs);
      matchingMatchesRef.current += 1;
      setMatchingFirst(null);

      if (nextPairs === matchingCards.length / 2) {
        correctRef.current += 1;
        setCorrectAnswers(correctRef.current);
        const nextRound = flashIndex + 1;
        if (nextRound >= EXERCISE_ROUND_COUNT) {
          finish(correctRef.current, wrongRef.current, totalRef.current);
          return;
        }
        setFlashIndex(nextRound);
        window.setTimeout(() => {
          const pairCount = matchingCards.length / 2;
          const values = shuffled(Array.from(new Set(matchingCards.map((item) => item.value))));
          setMatchingCards(shuffled(values.flatMap((value, pairIndex) => [
            { id: pairIndex * 2, value, flipped: false, matched: false },
            { id: pairIndex * 2 + 1, value, flipped: false, matched: false },
          ])));
          setMatchingPairs(0);
          setMatchingMoves(0);
        }, 500);
      }
      return;
    }

    wrongRef.current += 1;
    setMatchingBusy(true);
    window.setTimeout(() => {
      setMatchingCards((current) => current.map((item, cardIndex) =>
        cardIndex === matchingFirst || cardIndex === index ? { ...item, flipped: false } : item
      ));
      setMatchingFirst(null);
      setMatchingBusy(false);
    }, 700);
  };

  const handleSequenceMemoryClick = (index: number) => {
    if (
      phase !== "playing" ||
      kind !== "sequence_memory" ||
      !sequenceMemoryRound ||
      sequenceMemoryStage !== "choose"
    ) return;

    const nextInput = [...sequenceMemoryInput, index];
    setSequenceMemoryInput(nextInput);
    const expectedIndex = nextInput.length - 1;
    if (index !== sequenceMemoryRound.sequence[expectedIndex]) {
      wrongRef.current += 1;
      finish(correctRef.current, wrongRef.current, EXERCISE_ROUND_COUNT);
      return;
    }

    if (nextInput.length === sequenceMemoryRound.sequence.length) {
      correctRef.current += 1;
      setCorrectAnswers(correctRef.current);
      const nextRound = flashIndex + 1;
      if (nextRound >= EXERCISE_ROUND_COUNT) {
        finish(correctRef.current, wrongRef.current, EXERCISE_ROUND_COUNT);
        return;
      }
      const nextLength = Math.min(9, sequenceMemoryRound.sequence.length + 1);
      const nextSequence = shuffled(Array.from({ length: 9 }, (_, cell) => cell)).slice(0, nextLength);
      setFlashIndex(nextRound);
      setSequenceMemoryRound({ sequence: nextSequence, choices: Array.from({ length: 9 }, (_, cell) => cell) });
      setSequenceMemoryInput([]);
      setSequenceMemoryStage("show");
      setSequenceMemoryVisibleCount(0);
    }
  };

  const handleWordMemorySubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (phase !== "playing" || kind !== "word_memory" || flashStage !== "choose") return;

    const expected = wordMemoryRounds[flashIndex]?.words ?? [];
    const answer = wordMemoryInputs
      .map((word) => word.trim().toLocaleLowerCase("tr-TR"))
      .filter(Boolean);
    const expectedCounts = new Map<string, number>();
    expected.forEach((word) => {
      const normalizedWord = word.toLocaleLowerCase("tr-TR");
      expectedCounts.set(normalizedWord, (expectedCounts.get(normalizedWord) || 0) + 1);
    });
    let rememberedCount = 0;
    answer.forEach((word) => {
      const remaining = expectedCounts.get(word) || 0;
      if (remaining === 0) return;
      expectedCounts.set(word, remaining - 1);
      rememberedCount += 1;
    });

    correctRef.current += rememberedCount;
    wrongRef.current += answer.length - rememberedCount;
    setCorrectAnswers(correctRef.current);

    const next = flashIndex + 1;
    if (next >= wordMemoryRounds.length) {
      finish(correctRef.current, wrongRef.current, wordMemoryRounds.length * expected.length);
      return;
    }
    setFlashIndex(next);
    setFlashStage("show");
    setFlashCountdown(Math.ceil(wordMemoryDuration / 1000));
    setWordMemoryInputs(Array(wordMemoryRounds[next]?.words.length ?? expected.length).fill(""));
  };

  const title = kind === "point_tracking" ? "Çizgi Takibi" : activity.title;
  const instructions = kind === "point_tracking"
    ? "Fareyi basılı tutarak soluk renkli çizginin üzerinden ilerleyin. Çizgiyi belirlenen süre dolmadan tamamlamaya çalışın."
    : kind === "eye_saccade"
    ? `3×3 alanda sarı noktaya tıklayın. Her hedef için ${Math.round(saccadeTargetLimitMs / 100) / 10} saniyeniz var; süre dolarsa hata sayılır ve sıradaki hedefe geçilir.`
    : activity.instructions;
  const progressCount = kind === "eye_saccade" ? sequenceIndex : FLASH_LIKE_KINDS.includes(kind) ? correctAnswers : selectedCells.length;
  const roundNumber = kind === "eye_saccade"
    ? Math.min(sequenceIndex + 1, sequenceLength)
    : kind === "matching_cards"
      ? Math.min(flashIndex + 1, EXERCISE_ROUND_COUNT)
      : kind === "sequence_memory" || kind === "point_tracking"
        ? Math.min(flashIndex + 1, EXERCISE_ROUND_COUNT)
    : FLASH_LIKE_KINDS.includes(kind)
      ? Math.min(flashIndex + 1, EXERCISE_ROUND_COUNT)
      : Math.min(selectedCells.length + 1, EXERCISE_ROUND_COUNT);
  const totalRounds = kind === "point_tracking" ? 1 : EXERCISE_ROUND_COUNT;

  return (
    <Card className="mx-auto max-w-2xl border-sage-200">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge variant="amber">{activity.level ? `Seviye ${activity.level} / 5` : "Egzersiz"}</Badge>
        {phase === "playing" && (
          <div className="flex items-center gap-3 text-sm font-mono">
            <span>Tur {roundNumber}/{totalRounds}</span>
            <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{timeLeft} sn</span>
          </div>
        )}
        </div>
        <CardTitle className="font-serif">{title}</CardTitle>
        <p className="text-sm text-charcoal-muted">{instructions}</p>
      </CardHeader>
      <CardContent className="space-y-5">
        {phase === "idle" && (
          <div className="rounded-2xl border border-sage-200 bg-ivory-warm p-8 text-center">
            {showProgressionHint && <p className="mb-5 text-sm text-charcoal-muted">Beş seviyeli ilerleme sisteminde sonraki seviye, bu seviyeden en az %75 puan aldığınızda açılır.</p>}
            <Button variant="amber" size="lg" onClick={begin}><Play className="mr-2 h-4 w-4" />Egzersizi başlat</Button>
          </div>
        )}

        {phase === "playing" && kind === "chunk_reading" && chunkRounds[flashIndex] && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-charcoal">Kelime grubunu okuyup aklınızda tutun.</p>
              <span className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-sm font-bold tabular-nums text-amber-900" aria-live="polite">
                {flashCountdown} sn
              </span>
            </div>
            {flashStage === "show" ? (
              <>
                <div className="flex min-h-36 items-center justify-center rounded-xl border border-amber-200 bg-white px-4 text-2xl font-extrabold text-brand-900">
                  {chunkRounds[flashIndex].group.join(" • ")}
                </div>
                <p className="text-xs text-charcoal-muted">
                  Kelimeleri tek tek değil, tek bir anlam grubu olarak okuyun.
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-charcoal">
                  Az önce gördüğünüz kelime grubu hangisiydi?
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {chunkRounds[flashIndex].choices.map((choice) => (
                    <Button key={choice.join("-")} variant="outline" onClick={() => handleChunkChoice(choice)}>
                      {choice.join(" • ")}
                    </Button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {phase === "playing" && kind === "passage_memory" && passageMemoryRounds[flashIndex] && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            <p className="text-xs font-semibold text-charcoal-muted">
              Tur {flashIndex + 1}/{passageMemoryRounds.length}
            </p>
            {flashStage === "show" ? (
              <>
                <p className="text-sm font-semibold text-charcoal">Parçaları ve doğru sıralarını hatırlayın.</p>
                <div className="rounded-xl border border-amber-200 bg-white p-5 text-left text-base leading-relaxed text-brand-900">
                  {passageMemoryRounds[flashIndex].pieces.join(" ")}
                </div>
                <span className="inline-block rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-sm font-bold tabular-nums text-amber-900" aria-live="polite">
                  {flashCountdown} sn
                </span>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-charcoal">Parçaları doğru sıraya sürükleyin:</p>
                <div className="space-y-2 text-left">
                  {passageMemoryPlaced.map((piece, index) => (
                    <div
                      key={index}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => handlePassageMemoryDrop(index)}
                      className="min-h-14 rounded-lg border-2 border-dashed border-sage-300 bg-white p-3 text-sm text-brand-900"
                    >
                      {piece ? `${index + 1}. ${piece}` : `${index + 1}. Buraya bırakın`}
                    </div>
                  ))}
                </div>
                <div className="flex flex-col gap-2 text-left">
                  {passageMemoryRounds[flashIndex].pieces
                    .filter((piece) => !passageMemoryPlaced.includes(piece))
                    .sort()
                    .map((piece) => (
                      <button
                        key={piece}
                        type="button"
                        draggable
                        onDragStart={() => setPassageMemoryDragged(piece)}
                        onDragEnd={() => setPassageMemoryDragged(null)}
                        className="cursor-grab rounded-lg border border-brand-200 bg-white p-3 text-sm font-semibold text-brand-900 shadow-sm active:cursor-grabbing"
                      >
                        {piece}
                      </button>
                    ))}
                </div>
              </>
            )}
          </div>
        )}

        {phase === "playing" && kind === "schulte_table" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-sm text-charcoal-muted">
              <span>Sıradaki harf: <strong className="text-brand-900">{schulteExpected}</strong></span>
              <span>{selectedCells.length}/{grid.length} doğru</span>
            </div>
            <div
              className="grid gap-2 rounded-xl bg-ivory-warm p-3"
              style={{ gridTemplateColumns: `repeat(${schulteGridSize}, minmax(0, 1fr))` }}
            >
              {grid.map((value, index) => (
                <button
                  key={index}
                  type="button"
                  aria-label={`Schulte harfi ${value}`}
                  onClick={() => handleSchulteClick(index)}
                  disabled={selectedCells.includes(index)}
                  className={`aspect-square rounded-lg border text-xl font-bold ${
                    selectedCells.includes(index)
                      ? "border-emerald-500 bg-emerald-100 text-emerald-800"
                      : wrongCells.includes(index)
                        ? "border-rose-300 bg-rose-100 text-rose-700"
                        : "border-sage-200 bg-white text-charcoal hover:bg-amber-50"
                  }`}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === "playing" && (kind === "peripheral_vision" || kind === "target_scan") && (
          <div className="space-y-3">
            <p className="text-sm text-charcoal-muted">Hedef: <strong className="text-lg">{targetSymbol}</strong> · Bulunan {selectedCells.length}/{targets.length}</p>
            {kind === "peripheral_vision" && <div className="text-center text-xs text-charcoal-muted">Bakışınızı sabit merkez işaretinde tutun; çevredeki hedeflere tıklayın.</div>}
            <div className="grid gap-2 rounded-xl bg-ivory-warm p-3" style={{ gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))` }}>
              {grid.map((symbol, index) => (
                <button key={index} type="button" aria-label={`Izgara hücresi ${index + 1}`} onClick={() => handleGridClick(index)} className={`aspect-square rounded-lg border text-xl font-bold ${selectedCells.includes(index) ? "border-emerald-500 bg-emerald-100 text-emerald-800" : wrongCells.includes(index) ? "border-rose-300 bg-rose-100 text-rose-700" : kind === "peripheral_vision" && index === Math.floor(grid.length / 2) ? "border-amber-400 bg-amber-100 text-brand-900" : "border-sage-200 bg-white text-charcoal hover:bg-amber-50"}`}>
                  {kind === "peripheral_vision" && index === Math.floor(grid.length / 2) ? "◎" : symbol}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === "playing" && kind === "eye_saccade" && (
          <div className="space-y-3">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-semibold">Soluk çizgiyi fareyle takip edin</p>
              <ol className="mt-1 list-inside list-decimal space-y-1">
                <li>3×3 alanda sarı noktayı bulun.</li>
                <li>Sarı noktaya tıklayın; beyaz noktalara tıklamayın.</li>
                <li>Her hedefi süre dolmadan tamamlayın; süre dolarsa hata sayılır.</li>
                <li>Yeni sarı nokta başka bir yerde görünür. 5 tur tamamlanana kadar tekrarlayın.</li>
              </ol>
              <p className="mt-2 text-xs">Amaç, gözlerinizi farklı konumlara hızlıca taşıyıp doğru hedefi seçmektir. Başınızı sabit tutmaya çalışın.</p>
            </div>
            <div className="flex items-center justify-between text-sm text-charcoal-muted">
              <span>Hedef {sequenceIndex + 1}/{sequence.length}</span>
              <span>{sequenceIndex} doğru · {wrongRef.current} yanlış · {(saccadeTimeLeftMs / 1000).toFixed(1)} sn hedef süresi</span>
            </div>
            {saccadeError && <p role="alert" className="text-sm font-semibold text-rose-700">Bu nokta sıradaki hedef değil. Sarı noktaya tıklayın.</p>}
            <div className="flex items-center justify-center gap-4 text-xs text-charcoal-muted">
              <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-amber-400" />Tıklanacak hedef</span>
              <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full border border-sage-300 bg-white" />Tıklanmayacak alan</span>
            </div>
            <div className="grid max-w-sm grid-cols-3 gap-3 mx-auto rounded-xl bg-ivory-warm p-4">
              {Array.from({ length: 9 }, (_, index) => (
                <button key={index} type="button" aria-label={sequence[sequenceIndex] === index ? "Sıradaki sarı hedef" : `Bakış noktası ${index + 1}`} onClick={() => handleSaccadeClick(index)} className={`aspect-square rounded-full border-2 text-2xl transition-colors ${sequence[sequenceIndex] === index ? "border-amber-500 bg-amber-300 text-brand-900 shadow-md" : sequence.slice(0, sequenceIndex).includes(index) ? "border-emerald-400 bg-emerald-100 text-emerald-700" : "border-sage-200 bg-white text-transparent hover:border-amber-300"}`}>
                  {sequence[sequenceIndex] === index ? "●" : sequence.slice(0, sequenceIndex).includes(index) ? "✓" : "●"}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === "playing" && kind === "infinity_tracking" && mazePath.length > 0 && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-semibold">Labirent yolunu takip edin</p>
              <p className="mt-1">Daireyi sıradaki noktaya tıklayarak aynı yolu izletin. Yanlış noktaya tıklamak hata sayılır; seviyeler ilerledikçe yol uzar.</p>
            </div>
            <svg viewBox="0 0 360 200" className="mx-auto h-56 w-full max-w-lg" role="img" aria-label="Daireyi izlenecek labirent yolu üzerinde hareket ettirin">
              <polyline points={mazePath.map(({ x, y }) => `${x},${y}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" className="text-brand-200" />
              {mazePath.map((point, index) => (
                <circle key={index} cx={point.x} cy={point.y} r={index === mazeStep ? 13 : 7} className={index === mazeStep ? "fill-amber-500" : index < mazeStep ? "fill-emerald-500" : "fill-white stroke-brand-400"} />
              ))}
            </svg>
            <div className="flex flex-wrap justify-center gap-2">
              {mazePath.map((_, index) => <Button key={index} type="button" size="sm" variant={index === mazeStep ? "primary" : "outline"} onClick={() => handleMazeStep(index)}>{index + 1}</Button>)}
            </div>
          </div>
        )}

        {phase === "playing" && kind === "point_tracking" && (
          <CursorTrackingGame
            level={activity.level || 1}
            durationSeconds={durationLimit}
            onComplete={(result) => finish(result.correctCount, result.totalCount - result.correctCount, result.totalCount, result.score)}
          />
        )}

        {false && phase === "playing" && kind === "point_tracking" && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-semibold">Nasıl yapılır?</p>
              <p className="mt-1">
                Fare tuşuna basın, soluk çizginin üzerinden ilerleyin ve tuşu bıraktığınızda tur tamamlanır.
              </p>
            </div>
            <svg viewBox="0 0 360 180" className="mx-auto h-52 w-full max-w-lg touch-none cursor-crosshair rounded-xl border border-sage-200 bg-white" role="img" aria-label="Fareyle takip edilecek soluk çizgi" onPointerDown={handleTrackingPointerDown} onPointerMove={handleTrackingPointerMove} onPointerUp={handleTrackingPointerUp} onPointerCancel={handleTrackingPointerUp}>
              <path
                d={trackingPath.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ")}
                fill="none"
                stroke="#bfd3cb"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {drawingPoints.length > 1 && <polyline points={drawingPoints.map((point) => `${point.x},${point.y}`).join(" ")} fill="none" stroke="#d99a32" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
            </svg>
            <p className="text-sm text-charcoal-muted">
              Soluk çizgiden ne kadar az saparsanız puanınız o kadar yüksek olur. Süre: {timeLeft} saniye.
            </p>
          </div>
        )}

        {phase === "playing" && kind === "flash_words" && flashWordRounds[flashIndex] && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            <p className="text-xs text-charcoal-muted">{flashWordRounds[flashIndex].words.length} kelime</p>
            {flashStage === "show" ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-charcoal">Bu kelimeleri aklınızda tutun.</p>
                  <span className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-sm font-bold tabular-nums text-amber-900" aria-live="polite">
                    {flashCountdown} sn
                  </span>
                </div>
                <div aria-live="polite" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {flashWordRounds[flashIndex].words.map((word) => (
                    <div key={word} className="rounded-lg border border-amber-200 bg-white px-3 py-3 text-lg font-bold text-brand-900">{word}</div>
                  ))}
                </div>
                <Button type="button" variant="primary" onClick={handleFlashWordsContinue}>
                  Devam et
                </Button>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-charcoal">Az önceki listede hangisi yoktu?</p>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {flashWordRounds[flashIndex].choices.map((choice) => <Button key={choice} variant="outline" onClick={() => handleFlashChoice(choice)}>{choice}</Button>)}
                </div>
              </>
            )}
          </div>
        )}

        {phase === "playing" && kind === "memory_palace" && memoryPalaceRounds[flashIndex] && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            <p className="text-xs font-semibold text-charcoal-muted">
              Tur {flashIndex + 1}/{memoryPalaceRounds.length} · {memoryPalaceRounds[flashIndex].rows}×{memoryPalaceRounds[flashIndex].columns}
            </p>
            {flashStage === "show" ? (
              <>
                <p className="text-sm font-semibold text-charcoal">Şekilleri ve tabloda bulundukları yerleri hatırlayın:</p>
                <div
                  className="mx-auto grid max-w-lg gap-2"
                  style={{ gridTemplateColumns: `repeat(${memoryPalaceRounds[flashIndex].columns}, minmax(0, 1fr))` }}
                  aria-label="Hatırlanacak şekil tablosu"
                >
                  {memoryPalaceRounds[flashIndex].shapes.map((shape) => (
                    <div key={shape} className="flex min-h-16 items-center justify-center rounded-lg border border-amber-200 bg-white px-2 py-3 text-3xl font-bold text-brand-900 sm:text-4xl">
                      {shape}
                    </div>
                  ))}
                </div>
                <span className="inline-block rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-sm font-bold tabular-nums text-amber-900" aria-live="assertive">
                  Kalan süre: {flashCountdown} sn
                </span>
                <Button type="button" variant="primary" onClick={handleMemoryPalaceContinue}>
                  Devam et
                </Button>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-charcoal">Şekilleri doğru hücrelere sürükleyin. Yerleştirdiğiniz şekle tıklarsanız başlangıç alanına döner:</p>
                <div
                  className="mx-auto grid max-w-lg gap-2"
                  style={{ gridTemplateColumns: `repeat(${memoryPalaceRounds[flashIndex].columns}, minmax(0, 1fr))` }}
                  aria-label="Şekillerin bırakılacağı tablo"
                >
                  {memoryPalacePlaced.map((shape, index) => (
                    <div
                      key={index}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => handleMemoryPalaceDrop(index)}
                      onClick={() => {
                        if (!shape) return;
                        setMemoryPalacePlaced((current) => current.map((item, cellIndex) => cellIndex === index ? null : item));
                      }}
                      className={`flex min-h-16 items-center justify-center rounded-lg border-2 border-dashed border-sage-300 bg-white px-2 py-3 text-3xl font-bold text-brand-900 ${shape ? "cursor-pointer hover:border-amber-400" : ""}`}
                    >
                      {shape || "Buraya bırakın"}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap justify-center gap-2" aria-label="Sürüklenecek şekiller">
                  {memoryPalaceRounds[flashIndex].shapes
                    .filter((shape) => !memoryPalacePlaced.includes(shape))
                    .map((shape) => (
                    <button
                      key={shape}
                      type="button"
                      draggable
                      onDragStart={() => setMemoryPalaceDragged(shape)}
                      onDragEnd={() => setMemoryPalaceDragged(null)}
                      className="cursor-grab rounded-lg border border-brand-200 bg-white px-4 py-2 text-3xl font-semibold text-brand-900 shadow-sm active:cursor-grabbing"
                    >
                      {shape}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {phase === "playing" && kind === "word_memory" && wordMemoryRounds[flashIndex] && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            <p className="text-xs text-charcoal-muted">
              {wordMemoryRounds[flashIndex].words.length} kelime · Hatırladığınız kelimeleri yazın; bilmediklerinizi boş bırakabilirsiniz.
            </p>
            {flashStage === "show" ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-charcoal">Kelimeleri aklınızda tutun:</p>
                  <span className="rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-sm font-bold tabular-nums text-amber-900" aria-live="polite">
                    {flashCountdown} sn
                  </span>
                </div>
                <div aria-live="polite" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {wordMemoryRounds[flashIndex].words.map((word) => (
                    <div key={word} className="rounded-lg border border-amber-200 bg-white px-3 py-3 text-lg font-bold text-brand-900">{word}</div>
                  ))}
                </div>
                <Button type="button" variant="primary" onClick={() => setFlashStage("choose")}>
                  Devam et
                </Button>
              </>
            ) : (
              <form className="space-y-3 text-left" onSubmit={handleWordMemorySubmit}>
                <p className="text-sm font-semibold text-charcoal">
                  Hatırladığınız kelimeleri yazın. Sıra önemli değildir; bilmediklerinizi boş bırakabilirsiniz:
                </p>
                <div className="space-y-2">
                  {wordMemoryRounds[flashIndex].words.map((_, index) => (
                    <input
                      key={index}
                      id={`word-memory-answer-${index}`}
                      type="text"
                      value={wordMemoryInputs[index] || ""}
                      onChange={(event) => {
                        const nextInputs = [...wordMemoryInputs];
                        nextInputs[index] = event.target.value;
                        setWordMemoryInputs(nextInputs);
                      }}
                      placeholder={`${index + 1}. kelime`}
                      autoComplete="off"
                      autoFocus={index === 0}
                      aria-label={`${index + 1}. kelime`}
                      className="w-full rounded-lg border border-sage-300 bg-white px-3 py-3 text-charcoal outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                    />
                  ))}
                </div>
                <Button type="submit" variant="primary">
                  Cevabı gönder
                </Button>
              </form>
            )}
          </div>
        )}

        {phase === "playing" && kind === "matching_cards" && matchingCards.length > 0 && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            <div className="flex items-center justify-between text-sm text-charcoal-muted">
              <span>Aynı çiftleri bulun: {matchingPairs}/{matchingCards.length / 2}</span>
              <span>Hamle: {matchingMoves}</span>
            </div>
            <p className="text-sm font-semibold text-charcoal">
              Kartları ikişer açın. Aynı sembol veya kelimeyi bulduğunuzda çift eşleşir.
            </p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {matchingCards.map((card, index) => (
                <button
                  key={card.id}
                  type="button"
                  aria-label={card.flipped || card.matched ? `Kart ${card.value}` : `Kapalı kart ${index + 1}`}
                  onClick={() => handleMatchingCardClick(index)}
                  className={`aspect-square rounded-xl border-2 p-2 text-sm font-bold transition-all ${
                    card.matched
                      ? "border-emerald-400 bg-emerald-100 text-emerald-800"
                      : card.flipped
                        ? "border-amber-400 bg-amber-100 text-brand-900"
                        : "border-sage-200 bg-white text-transparent hover:border-amber-300"
                  }`}
                >
                  {card.flipped || card.matched ? card.value : "?"}
                </button>
              ))}
            </div>
          </div>
        )}

        {phase === "playing" && kind === "sequence_memory" && sequenceMemoryRound && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            {sequenceMemoryStage === "show" ? (
              <>
                <p className="text-sm font-semibold text-charcoal">Yanan kutuları bu sırayla aklınızda tutun.</p>
                <div className="grid max-w-sm grid-cols-3 gap-3 mx-auto rounded-xl bg-white p-4">
                  {sequenceMemoryRound.choices.map((cell) => (
                    <div
                      key={cell}
                      className={`aspect-square rounded-lg border-2 ${
                        sequenceMemoryRound.sequence.slice(0, sequenceMemoryVisibleCount).includes(cell)
                          ? "border-amber-400 bg-amber-300"
                          : "border-sage-200 bg-sage-50"
                      }`}
                    />
                  ))}
                </div>
                <span className="inline-block rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-sm font-bold tabular-nums text-amber-900">
                  {flashCountdown} sn
                </span>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-charcoal">
                  Kutuları yanan sırayla seçin. Seçim: {sequenceMemoryInput.length}/{sequenceMemoryRound.sequence.length}
                </p>
                <div className="grid max-w-sm grid-cols-3 gap-3 mx-auto rounded-xl bg-white p-4">
                  {sequenceMemoryRound.choices.map((cell) => (
                    <button
                      key={cell}
                      type="button"
                      onClick={() => handleSequenceMemoryClick(cell)}
                      disabled={sequenceMemoryInput.includes(cell)}
                      className={`aspect-square rounded-lg border-2 transition-colors ${
                        sequenceMemoryInput.includes(cell)
                          ? "border-emerald-400 bg-emerald-100"
                          : "border-sage-200 bg-sage-50 hover:border-amber-400 hover:bg-amber-100"
                      }`}
                      aria-label={`Sıra kutusu ${cell + 1}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {phase === "playing" && kind === "digit_memory" && digitMemoryRounds[flashIndex] && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            {flashStage === "show" ? (
              <>
                <p className="text-sm font-semibold">Sayı dizisini sırayla aklınızda tutun.</p>
                <span className="inline-block rounded-full border border-amber-300 bg-amber-100 px-3 py-1 text-sm font-bold">
                  {flashCountdown} sn
                </span>
                <div className="rounded-xl border border-amber-200 bg-white p-6 text-3xl font-mono font-bold tracking-[0.35em]">{digitMemoryRounds[flashIndex].sequence.join("")}</div>
                <div>
                  <Button type="button" variant="primary" onClick={handleDigitMemoryContinue}>
                    Devam et
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold">
                  Diziyi aynı sırayla yazın: {digitMemoryInput.length}/{digitMemoryRounds[flashIndex].sequence.length}
                </p>
                <input
                  autoFocus
                  inputMode="numeric"
                  pattern="[0-9]*"
                  type="text"
                  value={digitMemoryInput.join("")}
                  onChange={(event) => handleDigitMemoryInputChange(event.target.value)}
                  className="mx-auto block w-full max-w-sm rounded-xl border border-amber-300 bg-white px-4 py-3 text-center text-2xl font-mono font-bold tracking-[0.35em] outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-200"
                  aria-label="Sayı dizisini yazın"
                  placeholder="Sayıları yazın"
                />
                <p className="text-xs text-charcoal-muted">Klavyenizden yalnızca rakamları yazın.</p>
              </>
            )}
          </div>
        )}

        {phase === "playing" && (kind === "pacer_reading" || kind === "regression_prevention") && pacerRounds[flashIndex] && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            <p className="text-sm font-semibold">
              {kind === "pacer_reading" ? "Vurguyu satır boyunca izleyin." : "İleriye doğru okuyun; geride kalan kelimeye dönmeyin."}
            </p>
            <div className="flex flex-wrap justify-center gap-2 rounded-xl border border-amber-200 bg-white p-6 text-lg leading-10">
              {pacerRounds[flashIndex].lines.map((word, index) => (
                <button
                  key={`${word}-${index}`}
                  type="button"
                  onClick={handlePacerClick}
                  disabled={index !== pacerWordIndex}
                  className={`rounded px-2 transition ${
                    index === pacerWordIndex
                      ? "bg-amber-300 font-bold text-brand-900"
                      : index < pacerWordIndex
                        ? "text-emerald-700"
                        : "text-sage-400"
                  }`}
                >
                  {word}
                </button>
              ))}
            </div>
            <p className="text-xs text-charcoal-muted">
              Kelime {pacerWordIndex + 1}/{pacerRounds[flashIndex].lines.length}
            </p>
          </div>
        )}

        {phase === "playing" && kind === "n_back" && nBackRound && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            <p className="text-sm font-semibold">{nBackRound.n}-back: Geçerli harf {nBackRound.n} adım öncekiyle aynı mı?</p>
            <div className="text-6xl font-bold text-brand-900">{nBackRound.sequence[nBackIndex]}</div>
            {nBackIndex < nBackRound.n ? <Button type="button" variant="primary" onClick={() => setNBackIndex((index) => index + 1)}>Başlangıç dizisini göster</Button> : <div className="flex justify-center gap-3"><Button type="button" variant="outline" onClick={() => handleNBackAnswer(true)}>Aynı</Button><Button type="button" variant="outline" onClick={() => handleNBackAnswer(false)}>Farklı</Button></div>}
            <p className="text-xs text-charcoal-muted">{Math.min(nBackIndex + 1, nBackRound.sequence.length)}/{nBackRound.sequence.length}</p>
          </div>
        )}

        {phase === "playing" && kind === "visual_change" && visualChangeRound && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            <p className="text-sm font-semibold">İki görsel arasındaki değişen konumu seçin.</p>
            <div className="grid grid-cols-2 gap-3">
              {[visualChangeRound.before, visualChangeRound.after].map((items, side) => <div key={side} className="grid grid-cols-4 gap-2 rounded-xl border border-sage-200 bg-white p-3">{items.map((item, index) => <span key={index} className="flex aspect-square items-center justify-center rounded border border-sage-100 text-2xl">{item}</span>)}</div>)}
            </div>
            <div className="mx-auto grid max-w-sm grid-cols-4 gap-2">{visualChangeRound.before.map((_, index) => <Button key={index} type="button" size="sm" variant="outline" onClick={() => handleVisualChange(index)}>{index + 1}</Button>)}</div>
          </div>
        )}

        {phase === "playing" && !["matching_cards", "flash_words", "word_memory", "chunk_reading", "passage_memory"].includes(kind) && FLASH_LIKE_KINDS.includes(kind) && flashRounds[flashIndex] && (
          <div className="space-y-4 rounded-xl bg-ivory-warm p-6 text-center">
            {flashStage === "show" ? (
              <div aria-live="polite" className="flex min-h-36 items-center justify-center text-3xl font-extrabold text-brand-900">{flashRounds[flashIndex].word}</div>
            ) : (
              <>
                <p className="text-sm text-charcoal-muted">Az önce gördüğünüz kelime hangisiydi?</p>
                <div className="grid grid-cols-2 gap-3">
                  {flashRounds[flashIndex].choices.map((choice) => <Button key={choice} variant="outline" onClick={() => handleFlashChoice(choice)}>{choice}</Button>)}
                </div>
              </>
            )}
          </div>
        )}

        {phase === "finished" && summary && (
          <div className="space-y-4 rounded-2xl border border-sage-200 bg-ivory-warm p-6 text-center">
            <Trophy className="mx-auto h-9 w-9 text-amber-600" />
            <h3 className="text-xl font-bold font-serif text-charcoal">Deneme tamamlandı</h3>
            <div className="text-4xl font-extrabold font-mono text-brand-900">%{summary.score}</div>
            <p className="text-sm text-charcoal-muted">{summary.correctCount}/{summary.totalCount} doğru · {summary.durationSeconds} saniye</p>
            {summary.score >= 70 ? (
              <p className="text-sm font-semibold text-emerald-700">
                {savePending ? "Başarılı puanınız kaydediliyor..." : saveError ? "Puanınız başarılı; sonraki seviye için kaydın tamamlanması gerekir." : "Başarılı! Sonraki seviye açıldı."}
              </p>
            ) : <p className="text-sm font-semibold text-amber-800">Sonraki seviyeyi açmak için %75’e ulaşın.</p>}
            {saveError && <p role="alert" className="text-sm text-red-800">{saveError}</p>}
            {!savePending && !saveError && nextActivityHref && (
              <Link href={nextActivityHref}>
                <Button variant="primary">
                  Sonraki egzersize geç
                </Button>
              </Link>
            )}
            <Button variant="outline" onClick={begin} disabled={savePending}><RotateCcw className="mr-2 h-4 w-4" />Yeniden dene</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
