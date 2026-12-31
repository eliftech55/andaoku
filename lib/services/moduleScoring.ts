import { ExerciseKind, LearningModule, UserProgress } from "@/lib/types";

interface ModuleScoreInput {
  readingScore?: number;
  exerciseTypes: ExerciseKind[];
  bestExerciseScores: Partial<Record<ExerciseKind, number>>;
  requiredCompletionScore?: number;
}

interface ModuleScore {
  exerciseScore: number;
  overallScore: number | null;
  isComplete: boolean;
}

export const MODULE_COMPLETION_SCORE = 75;

export function getModuleCompletionScore(module?: Pick<LearningModule, "requiredCompletionScore"> | null): number {
  // 70, önceki varsayılandı; mevcut modüller de yeni %75 kuralına taşınır.
  return module?.requiredCompletionScore === 70
    ? MODULE_COMPLETION_SCORE
    : module?.requiredCompletionScore ?? MODULE_COMPLETION_SCORE;
}

export function getProgressScore(
  progress?: Pick<UserProgress, "overallScore" | "completionPercentage"> | null,
): number {
  return progress?.overallScore ?? progress?.completionPercentage ?? 0;
}

export function calculateModuleScore({
  readingScore,
  exerciseTypes,
  bestExerciseScores,
  requiredCompletionScore = MODULE_COMPLETION_SCORE,
}: ModuleScoreInput): ModuleScore {
  const exerciseScore = exerciseTypes.length
    ? Math.round(
        exerciseTypes.reduce((total, type) => total + (bestExerciseScores[type] || 0), 0) /
          exerciseTypes.length
      )
    : 0;
  const hasCompletedAllExerciseTypes =
    exerciseTypes.length === 0 ||
    exerciseTypes.every((type) => bestExerciseScores[type] !== undefined);
  const overallScore =
    readingScore === undefined
      ? null
      : exerciseTypes.length === 0
        ? readingScore
        : Math.round((readingScore + exerciseScore) / 2);

  return {
    exerciseScore,
    overallScore,
    isComplete:
      readingScore !== undefined &&
      hasCompletedAllExerciseTypes &&
      overallScore !== null &&
      overallScore >= requiredCompletionScore,
  };
}

export function isExerciseLevelUnlocked(level: number, previousLevelBestScore = 0): boolean {
  return level <= 1 || previousLevelBestScore >= 75;
}

export function getAssignedModules<T extends Pick<LearningModule, "id">>(
  modules: T[],
  assignedModuleIds: ReadonlySet<string>,
): T[] {
  return modules.filter((module) => assignedModuleIds.has(module.id));
}

export function isExerciseAvailable(
  moduleUnlocked: boolean,
  levelUnlocked: boolean,
  teacherAssigned = false
): boolean {
  return teacherAssigned || (moduleUnlocked && levelUnlocked);
}

export function isModuleUnlocked(
  module: LearningModule,
  modules: LearningModule[],
  progress: UserProgress[]
): boolean {
  return !module.prerequisites?.length || module.prerequisites.every((prerequisiteId) => {
    const prerequisiteModule = modules.find((candidate) => candidate.id === prerequisiteId);
    const prerequisiteProgress = progress.find((item) => item.moduleId === prerequisiteId);
    return Boolean(
      prerequisiteModule &&
      getProgressScore(prerequisiteProgress) >=
        getModuleCompletionScore(prerequisiteModule)
    );
  });
}
