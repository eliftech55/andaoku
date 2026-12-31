import { describe, expect, it } from "vitest";
import { calculateModuleScore, getAssignedModules, getProgressScore, isExerciseAvailable, isExerciseLevelUnlocked, isModuleUnlocked } from "../lib/services/moduleScoring";
import { ExerciseKind, LearningModule, UserProgress } from "../lib/types";

const exerciseTypes: ExerciseKind[] = ["peripheral_vision", "target_scan"];

describe("module scoring", () => {
  it("averages reading and exercise scores equally and completes at 75", () => {
    const result = calculateModuleScore({
      readingScore: 80,
      exerciseTypes,
      bestExerciseScores: { peripheral_vision: 80, target_scan: 60 },
    });

    expect(result.exerciseScore).toBe(70);
    expect(result.overallScore).toBe(75);
    expect(result.isComplete).toBe(true);
  });

  it("does not complete a module below the 75-point threshold", () => {
    const result = calculateModuleScore({
      readingScore: 68,
      exerciseTypes: ["peripheral_vision"],
      bestExerciseScores: { peripheral_vision: 70 },
    });

    expect(result.overallScore).toBe(69);
    expect(result.isComplete).toBe(false);
  });

  it("does not complete a module when the combined score is exactly 70", () => {
    const result = calculateModuleScore({
      readingScore: 80,
      exerciseTypes: ["peripheral_vision"],
      bestExerciseScores: { peripheral_vision: 60 },
    });

    expect(result.overallScore).toBe(70);
    expect(result.isComplete).toBe(false);
  });

  it("uses the module-specific completion threshold", () => {
    const result = calculateModuleScore({
      readingScore: 70,
      exerciseTypes: ["peripheral_vision"],
      bestExerciseScores: { peripheral_vision: 70 },
      requiredCompletionScore: 75,
    });

    expect(result.overallScore).toBe(70);
    expect(result.isComplete).toBe(false);
  });

  it("requires a score for every assigned exercise kind", () => {
    const result = calculateModuleScore({
      readingScore: 100,
      exerciseTypes,
      bestExerciseScores: { peripheral_vision: 100 },
    });

    expect(result.exerciseScore).toBe(50);
    expect(result.isComplete).toBe(false);
  });

  it("keeps the module incomplete until a reading score is recorded", () => {
    const result = calculateModuleScore({
      exerciseTypes: ["peripheral_vision"],
      bestExerciseScores: { peripheral_vision: 100 },
    });

    expect(result.overallScore).toBeNull();
    expect(result.isComplete).toBe(false);
  });

  it("uses the reading score as the module score when no exercises are assigned", () => {
    const result = calculateModuleScore({
      readingScore: 75,
      exerciseTypes: [],
      bestExerciseScores: {},
    });

    expect(result.exerciseScore).toBe(0);
    expect(result.overallScore).toBe(75);
    expect(result.isComplete).toBe(true);
  });
});

describe("exercise level unlocking", () => {
  it("unlocks the first level by default", () => {
    expect(isExerciseLevelUnlocked(1)).toBe(true);
  });

  it("unlocks the next level only after a previous best score of at least 75", () => {
    expect(isExerciseLevelUnlocked(2, 74)).toBe(false);
    expect(isExerciseLevelUnlocked(2, 75)).toBe(true);
  });
});

describe("teacher-assigned exercises", () => {
  it("allows an assigned exercise despite module and level locks", () => {
    expect(isExerciseAvailable(false, false, true)).toBe(true);
  });

  it("keeps both locks for exercises that were not assigned", () => {
    expect(isExerciseAvailable(false, true)).toBe(false);
    expect(isExerciseAvailable(true, false)).toBe(false);
    expect(isExerciseAvailable(true, true)).toBe(true);
  });
});

describe("module unlocking", () => {
  const prerequisite: LearningModule = {
    id: "module-1",
    title: "Modül 1",
    description: "",
    targetSkills: [],
    difficulty: "beginner",
    exerciseTypes: exerciseTypes,
    prerequisites: [],
    requiredCompletionScore: 70,
    order: 1,
    estimatedDuration: 10,
    status: "published",
    createdAt: "",
    updatedAt: "",
  };
  const lockedModule: LearningModule = {
    ...prerequisite,
    id: "module-2",
    title: "Modül 2",
    prerequisites: ["module-1"],
    order: 2,
  };

  it("keeps a module locked below its prerequisite score", () => {
    const progress: UserProgress[] = [{
      id: "progress-1",
      userId: "user-1",
      moduleId: "module-1",
      status: "completed",
      overallScore: 65,
      completionPercentage: 65,
      attemptCount: 1,
      lastActivityAt: "",
      updatedAt: "",
    }];

    expect(isModuleUnlocked(lockedModule, [prerequisite, lockedModule], progress)).toBe(false);
  });

  it("unlocks a module when its prerequisite meets the threshold", () => {
    const progress: UserProgress[] = [{
      id: "progress-1",
      userId: "user-1",
      moduleId: "module-1",
      status: "completed",
      overallScore: 75,
      completionPercentage: 70,
      attemptCount: 1,
      lastActivityAt: "",
      updatedAt: "",
    }];

    expect(isModuleUnlocked(lockedModule, [prerequisite, lockedModule], progress)).toBe(true);
  });

  it("unlocks a module when the prerequisite score meets the threshold even if status is stale", () => {
    const progress: UserProgress[] = [{
      id: "progress-1",
      userId: "user-1",
      moduleId: "module-1",
      status: "in_progress",
      overallScore: 75,
      completionPercentage: 74,
      attemptCount: 1,
      lastActivityAt: "",
      updatedAt: "",
    }];

    expect(isModuleUnlocked(lockedModule, [prerequisite, lockedModule], progress)).toBe(true);
  });

  it("uses the legacy completion percentage when overall score is missing", () => {
    const progress: UserProgress = {
      id: "progress-1",
      userId: "user-1",
      moduleId: "module-1",
      status: "completed",
      completionPercentage: 75,
      attemptCount: 1,
      lastActivityAt: "",
      updatedAt: "",
    };

    expect(getProgressScore(progress)).toBe(75);
    expect(isModuleUnlocked(lockedModule, [prerequisite, lockedModule], [progress])).toBe(true);
  });
});

describe("assigned module visibility", () => {
  it("returns only modules explicitly assigned by a teacher", () => {
    const assigned = getAssignedModules(
      [{ id: "module-1" }, { id: "module-2" }],
      new Set(["module-2"]),
    );

    expect(assigned).toEqual([{ id: "module-2" }]);
  });

  it("returns no modules when there are no module assignments", () => {
    expect(getAssignedModules([{ id: "module-1" }], new Set())).toEqual([]);
  });
});
