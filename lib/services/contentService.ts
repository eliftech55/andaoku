/**
 * AndaOku — İçerik ve Veri Servisi
 * Firestore'a bağlı olarak çalışır, Firestore henüz boş veya çevrimdışı ise
 * SEED verilerini güvenli bir başlangıç noktası olarak sunar.
 */

import {
  getReadingPassages,
  getPassageById as getPassageByIdFirestore,
  getLearningModules as getLearningModulesFirestore,
  getActivities as getActivitiesFirestore,
  getActivityById as getActivityByIdFirestore,
  getQuestionsForPassage as getQuestionsFirestore,
  saveReadingPassage as savePassageFirestore,
} from "../firebase/firestore";
import {
  SEED_MODULES,
  SEED_PASSAGES,
  SEED_QUESTIONS,
  SEED_ACTIVITIES,
} from "./seedData";
import {
  ReadingPassage,
  LearningModule,
  Activity,
  Question,
  EducationLevel,
  DifficultyLevel,
} from "../types";
import {
  BUILT_IN_EXERCISE_DEFINITIONS,
  EXERCISE_KINDS_BY_DIFFICULTY,
  EXERCISE_LEVELS,
} from "./exerciseCatalog";
import {
  getAllPlacementExams,
  getPublishedPlacementPackages,
  getPlacementPassageById,
  getStudentPlacementQuestions,
} from "./placementExamService";

export async function fetchAllModules(level?: EducationLevel): Promise<LearningModule[]> {
  try {
    const list = await getLearningModulesFirestore();
    if (list && list.length > 0) {
      const publishedModules = list.filter(
        (module) =>
          module.status === "published" &&
          (!level || !module.educationLevel || module.educationLevel === level),
      );
      if (publishedModules.length > 0) return publishedModules;
    }
  } catch (e) {
    console.warn("Firestore'dan modüller alınamadı, başlangıç paketi kullanılıyor.");
  }
  return SEED_MODULES.filter((module) => !level || !module.educationLevel || module.educationLevel === level);
}

export async function fetchPassages(
  level?: EducationLevel,
  difficulty?: DifficultyLevel
): Promise<ReadingPassage[]> {
  try {
    const list = await getReadingPassages(level, difficulty);
    if (list && list.length > 0) return list;
  } catch (e) {
    console.warn("Firestore'dan metinler alınamadı, başlangıç paketi kullanılıyor.");
  }

  let filtered = [...SEED_PASSAGES];
  if (level) {
    filtered = filtered.filter((p) => p.educationLevels.includes(level));
  }
  if (difficulty) {
    filtered = filtered.filter((p) => p.difficulty === difficulty);
  }
  return filtered;
}

export async function fetchExerciseContent(): Promise<
  { passage: ReadingPassage; questions: Question[] }[]
> {
  let packages: Awaited<ReturnType<typeof getPublishedPlacementPackages>> = [];
  try {
    packages = await getPublishedPlacementPackages();
  } catch (error) {
    // placementQuestions is intentionally restricted to content managers.
    // Authenticated learners and teachers load their questions through the server API.
    console.warn("Egzersiz paketleri doğrudan alınamadı; sorular güvenli API üzerinden yüklenecek.", error);
    const passages = await getReadingPassages();
    return (passages.length ? passages : SEED_PASSAGES).map((passage) => ({
      passage,
      questions: [],
    }));
  }

  return packages.map(({ exam, passage, questions }) => ({
    passage: {
      id: passage.id,
      title: passage.title,
      content: passage.content,
      wordCount: passage.wordCount,
      educationLevels: passage.educationLevels,
      educationLevel: passage.educationLevel,
      learningStage: "exercises",
      ageGroups: passage.ageGroups,
      difficulty: passage.difficulty,
      genre:
        passage.genre === "bilgilendirici" ||
        passage.genre === "oykuleyici" ||
        passage.genre === "aciklayici" ||
        passage.genre === "akademik" ||
        passage.genre === "diger"
          ? passage.genre
          : "diger",
      topic: passage.topic,
      targetSkills: exam.targetSkills,
      estimatedReadingTime: exam.estimatedReadingSeconds,
      status: exam.status,
      version: passage.version,
      createdBy: passage.createdBy,
      createdAt: passage.createdAt,
      updatedAt: passage.updatedAt,
      publishedAt: exam.publishedAt,
    },
    questions: questions.map((question) => ({
      id: question.id,
      passageId: passage.id,
      passageVersion: question.passageVersion,
      questionType: "multiple_choice",
      prompt: question.questionText,
      options: question.options,
      correctAnswer: question.correctOptionId,
      points: question.points,
      explanation: question.explanation,
      targetSkill: question.questionType,
      status: question.status,
    })),
  }));
}

export async function fetchPassageById(id: string): Promise<ReadingPassage | null> {
  try {
    const p = await getPassageByIdFirestore(id);
    if (p) return p;
  } catch (e) {}

  const placementPassage = await getPlacementPassageById(id);
  if (placementPassage) {
    return {
      ...placementPassage,
      genre:
        placementPassage.genre === "bilgilendirici" ||
        placementPassage.genre === "oykuleyici" ||
        placementPassage.genre === "aciklayici" ||
        placementPassage.genre === "akademik" ||
        placementPassage.genre === "diger"
          ? placementPassage.genre
          : "diger",
      targetSkills: [],
      estimatedReadingTime: 0,
    };
  }

  return SEED_PASSAGES.find((p) => p.id === id) || null;
}

export async function fetchActivities(moduleId?: string): Promise<Activity[]> {
  try {
    const list = await getActivitiesFirestore(moduleId);
    if (list && list.length > 0) return list;
  } catch (e) {}

  if (moduleId) {
    return SEED_ACTIVITIES.filter((a) => a.moduleId === moduleId);
  }
  return SEED_ACTIVITIES;
}

export function buildFallbackModuleActivities(module: LearningModule): Activity[] {
  const kinds = module.exerciseTypes?.length
    ? module.exerciseTypes
    : EXERCISE_KINDS_BY_DIFFICULTY[module.difficulty];
  const now = new Date().toISOString();

  return kinds.flatMap((kind) => {
    const levels = module.exerciseLevels?.[kind] || [...EXERCISE_LEVELS];
    return BUILT_IN_EXERCISE_DEFINITIONS
      .filter((definition) => definition.kind === kind && levels.includes(definition.level))
      .map((definition) => ({
        id: `${module.id}-${definition.id}`,
        moduleId: module.id,
        title: definition.title,
        type: definition.kind,
        level: definition.level,
        description: definition.description,
        targetSkills: module.targetSkills,
        difficulty: module.difficulty,
        ageGroups: ["all"],
        educationLevels: ["primary", "middle", "high", "university", "adult"],
        instructions: definition.instructions,
        contentConfig: { ...definition.config, exerciseKind: definition.kind },
        completionRules: {},
        status: "published" as const,
        createdAt: definition.createdAt || now,
        updatedAt: now,
      } satisfies Activity));
  });
}

export async function fetchActivityById(id: string): Promise<Activity | null> {
  try {
    const act = await getActivityByIdFirestore(id);
    if (act) return act;
  } catch (e) {}
  return SEED_ACTIVITIES.find((a) => a.id === id) || null;
}

export async function fetchQuestionsForPassage(
  passageId: string,
  accessToken?: string,
  questionIds?: string[]
): Promise<Question[]> {
  try {
    const list = await getQuestionsFirestore(passageId);
    if (list && list.length > 0) return list;
  } catch (e) {}

  try {
    if (accessToken) {
      const response = await fetch(
        `/api/placement/questions?passageId=${encodeURIComponent(passageId)}`,
        { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
      );
      if (response.ok) {
        const data = (await response.json()) as {
          questions?: Array<{
            id: string;
            passageVersion: number;
            questionText: string;
            options: Question["options"];
            correctOptionId: string;
            points: number;
            explanation: string;
            questionType: string;
            status: Question["status"];
          }>;
        };
        if (data.questions?.length) {
          return data.questions.map((question) => ({
            id: question.id,
            passageId,
            passageVersion: question.passageVersion,
            questionType: "multiple_choice",
            prompt: question.questionText,
            options: question.options,
            correctAnswer: question.correctOptionId,
            points: question.points,
            explanation: question.explanation,
            targetSkill: question.questionType,
            status: question.status,
          }));
        }
      }
    }

    const packages = await getPublishedPlacementPackages();
    const passage = await fetchPassageById(passageId);
    const normalize = (value: string) =>
      value.trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " ");
    const packageContent = packages.find((content) =>
      content.passage.id === passageId ||
      (passage &&
        (normalize(content.passage.title) === normalize(passage.title) ||
          normalize(content.passage.content) === normalize(passage.content)))
    );
    if (packageContent?.questions.length) {
      return packageContent.questions.map((question) => ({
        id: question.id,
        passageId,
        passageVersion: question.passageVersion,
        questionType: "multiple_choice",
        prompt: question.questionText,
        options: question.options,
        correctAnswer: question.correctOptionId,
        points: question.points,
        explanation: question.explanation,
        targetSkill: question.questionType,
        status: question.status,
      }));
    }

    const matchingPackage = packages.find(
      (item) =>
        item.exam.passageId === passageId ||
        (passage &&
          (normalize(item.passage.title) === normalize(passage.title) ||
            normalize(item.passage.content) === normalize(passage.content)))
    );
    const matchingExam = matchingPackage?.exam ||
      (await getAllPlacementExams()).find((item) => item.passageId === passageId) ||
      (passage
        ? (
            await Promise.all(
              (await getAllPlacementExams()).map(async (item) => {
                const placementPassage = await getPlacementPassageById(item.passageId);
                if (!placementPassage) return null;
                return normalize(placementPassage.title) === normalize(passage.title) ||
                  normalize(placementPassage.content) === normalize(passage.content)
                  ? item
                  : null;
              })
            )
          ).find((item): item is NonNullable<typeof item> => item !== null)
        : undefined);
    if (matchingExam) {
      const placementQuestions = await getStudentPlacementQuestions(matchingExam.code);
      if (placementQuestions.length > 0) {
        return placementQuestions.map((question) => ({
          id: question.id,
          passageId,
          passageVersion: question.passageVersion,
          questionType: "multiple_choice",
          prompt: question.questionText,
          options: question.options,
          correctAnswer: "",
          points: question.points,
          explanation: question.explanation,
          targetSkill: question.questionType,
          status: question.status,
        }));
      }
    }
  } catch (e) {
    console.warn("Yayınlanmış sınav soruları alınamadı, başlangıç soruları denenecek.");
  }

  if (questionIds?.length) {
    const questionsById = new Map(SEED_QUESTIONS.map((question) => [question.id, question]));
    const configuredQuestions = questionIds
      .map((questionId) => questionsById.get(questionId))
      .filter((question): question is Question => Boolean(question));
    if (configuredQuestions.length) {
      return configuredQuestions.map((question) => ({ ...question, passageId }));
    }
  }

  const seedPassage = SEED_PASSAGES.find((item) => item.id === passageId);
  if (seedPassage) {
    return SEED_QUESTIONS.filter((q) => q.passageId === passageId);
  }

  const passage = await fetchPassageById(passageId);
  if (passage) {
    const normalize = (value: string) =>
      value.trim().toLocaleLowerCase("tr-TR").replace(/\s+/g, " ");
    const matchingSeedPassage = SEED_PASSAGES.find(
      (item) =>
        normalize(item.title) === normalize(passage.title) ||
        normalize(item.content) === normalize(passage.content)
    );
    if (matchingSeedPassage) {
      return SEED_QUESTIONS.filter((q) => q.passageId === matchingSeedPassage.id).map((q) => ({
        ...q,
        passageId,
      }));
    }
  }

  return [];
}
