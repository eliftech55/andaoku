import { EducationLevel } from "./types";

export const QUESTION_POLICIES = {
  primary: { questionCount: 6, optionIds: ["A", "B", "C"] as const },
  middle: { questionCount: 10, optionIds: ["A", "B", "C", "D"] as const },
  high: { questionCount: 10, optionIds: ["A", "B", "C", "D"] as const },
  university: { questionCount: 10, optionIds: ["A", "B", "C", "D"] as const },
  adult: { questionCount: 10, optionIds: ["A", "B", "C", "D"] as const },
} as const satisfies Record<EducationLevel, { questionCount: number; optionIds: readonly string[] }>;

export function getQuestionPolicy(level: EducationLevel) {
  return QUESTION_POLICIES[level];
}

export function isPrimaryLevel(level: EducationLevel) {
  return level === "primary";
}
