import { describe, expect, it } from "vitest";
import { buildExerciseAssignmentOptions } from "../lib/services/exerciseCatalog";
import { ExerciseKind } from "../lib/types";

const levels = [1, 2, 3, 4, 5];

function makeActivities(activityLevels: number[]) {
  return activityLevels.map((level) => ({
    id: `module-1-peripheral_vision-level-${level}`,
    moduleId: "module-1",
    title: `Çevresel Görüş — Seviye ${level}`,
    type: "peripheral_vision" as ExerciseKind,
    level,
  }));
}

describe("exercise assignment options", () => {
  it("shows one exercise name with all five levels in order", () => {
    const options = buildExerciseAssignmentOptions(makeActivities(levels), [
      { id: "module-1", order: 1 },
    ]);

    expect(options).toEqual([
      {
        id: "peripheral_vision",
        title: "Çevresel Görüş",
        activityIds: levels.map((level) => `module-1-peripheral_vision-level-${level}`),
      },
    ]);
  });

  it("omits an exercise when any of its five levels is missing", () => {
    expect(
      buildExerciseAssignmentOptions(makeActivities([1, 2, 3, 5]), [
        { id: "module-1", order: 1 },
      ])
    ).toEqual([]);
  });
});