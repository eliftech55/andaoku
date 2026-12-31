import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  deleteDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "./client";
import {
  ReadingPassage,
  LearningModule,
  Activity,
  Question,
  ReadingSession,
  AssessmentResult,
  UserProgress,
  ClassItem,
  ClassMembership,
  TeacherAssignment,
  AssignmentSubmission,
  UserAssignment,
  AuditLog,
  EducationLevel,
  DifficultyLevel,
  ExerciseAttempt,
  ExerciseDefinition,
  ExerciseKind,
  UserProfile,
  UserRole,
  UserActivitySummary,
  ChallengeRoom,
  ChallengeParticipant,
  ChallengeResult,
} from "../types";
import {
  AVAILABLE_EXERCISE_KINDS,
  BUILT_IN_EXERCISE_DEFINITIONS,
  EXERCISE_KINDS_BY_DIFFICULTY,
} from "../services/exerciseCatalog";
import { calculateModuleScore, getModuleCompletionScore } from "../services/moduleScoring";

const FIRESTORE_IN_QUERY_LIMIT = 30;

function chunkValues<T>(values: T[], size = FIRESTORE_IN_QUERY_LIMIT): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}

async function getUserScopedDocuments(collectionName: string, userIds: string[]) {
  const uniqueUserIds = Array.from(new Set(userIds)).filter(Boolean);
  if (uniqueUserIds.length === 0) return [];

  const snapshots = await Promise.all(
    chunkValues(uniqueUserIds).map((ids) =>
      getDocs(query(collection(db, collectionName), where("userId", "in", ids)))
    )
  );
  return snapshots.flatMap((snapshot) => snapshot.docs);
}

// ==========================================
// 1. OKUMA METİNLERİ (readingPassages)
// ==========================================

export async function getReadingPassages(
  educationLevel?: EducationLevel,
  difficulty?: DifficultyLevel
): Promise<ReadingPassage[]> {
  try {
    const passagesRef = collection(db, "readingPassages");
    let q = query(passagesRef, where("status", "==", "published"));

    if (educationLevel) {
      q = query(q, where("educationLevels", "array-contains", educationLevel));
    }

    const snapshot = await getDocs(q);
    const list: ReadingPassage[] = [];
    snapshot.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as ReadingPassage);
    });

    if (difficulty) {
      return list.filter((p) => p.difficulty === difficulty);
    }
    return list;
  } catch (error) {
    console.error("Metinleri getirme hatası:", error);
    return [];
  }
}

export async function getPassageById(id: string): Promise<ReadingPassage | null> {
  try {
    const docRef = doc(db, "readingPassages", id);
    const snapshot = await getDoc(docRef);
    if (snapshot.exists()) {
      return { id: snapshot.id, ...snapshot.data() } as ReadingPassage;
    }
    return null;
  } catch (error) {
    console.error("Metin getirme hatası:", error);
    return null;
  }
}

export async function saveReadingPassage(passage: Omit<ReadingPassage, "id">, id?: string) {
  try {
    if (id) {
      const docRef = doc(db, "readingPassages", id);
      await setDoc(docRef, { ...passage, updatedAt: new Date().toISOString() }, { merge: true });
      return id;
    } else {
      const docRef = await addDoc(collection(db, "readingPassages"), {
        ...passage,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      return docRef.id;
    }
  } catch (error) {
    console.error("Metin kaydetme hatası:", error);
    throw error;
  }
}

// ==========================================
// 2. ÖĞRENME MODÜLLERİ (learningModules)
// ==========================================

export async function getLearningModules(): Promise<LearningModule[]> {
  try {
    const modulesRef = collection(db, "learningModules");
    const q = query(modulesRef, orderBy("order", "asc"));
    const snapshot = await getDocs(q);
    const list: LearningModule[] = [];
    snapshot.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as LearningModule);
    });
    return list;
  } catch (error) {
    console.error("Modülleri getirme hatası:", error);
    return [];
  }
}

export async function saveLearningModuleWithActivities(
  module: LearningModule,
  activities: Activity[]
): Promise<void> {
  const batch = writeBatch(db);
  const { id: moduleId, ...moduleData } = module;

  batch.set(doc(db, "learningModules", moduleId), moduleData);

  activities.forEach(({ id, ...activityData }) => {
    batch.set(doc(db, "activities", id), activityData);
  });

  await batch.commit();
}

export async function updateLearningModuleStatus(
  moduleId: string,
  status: "draft" | "published"
): Promise<void> {
  await setDoc(
    doc(db, "learningModules", moduleId),
    { status, updatedAt: new Date().toISOString() },
    { merge: true }
  );
}

export async function getExerciseDefinitions(): Promise<ExerciseDefinition[]> {
  const snapshot = await getDocs(collection(db, "exerciseDefinitions"));
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }) as ExerciseDefinition)
    .filter((definition) => AVAILABLE_EXERCISE_KINDS.includes(definition.kind));
}

export async function initializeExerciseCatalog(): Promise<void> {
  const definitionsRef = collection(db, "exerciseDefinitions");
  const existing = await getDocs(definitionsRef);
  const existingIds = new Set(existing.docs.map((item) => item.id));
  const missingDefinitions = BUILT_IN_EXERCISE_DEFINITIONS.filter(
    (definition) => !existingIds.has(definition.id)
  );
  if (missingDefinitions.length === 0) return;

  const batch = writeBatch(db);
  missingDefinitions.forEach(({ id, ...definition }) => {
    batch.set(doc(db, "exerciseDefinitions", id), definition);
  });
  await batch.commit();
}

export async function synchronizeExerciseCatalogAndModules(): Promise<{
  definitionCount: number;
  moduleCount: number;
  skippedModuleCount: number;
}> {
  const now = new Date().toISOString();
  const definitionsBatch = writeBatch(db);
  BUILT_IN_EXERCISE_DEFINITIONS.forEach(({ id, ...definition }) => {
    definitionsBatch.set(doc(db, "exerciseDefinitions", id), {
      ...definition,
      updatedAt: now,
    }, { merge: true });
  });
  await definitionsBatch.commit();

  const modulesSnapshot = await getDocs(collection(db, "learningModules"));
  const modules = modulesSnapshot.docs.map(
    (item) => ({ id: item.id, ...item.data() }) as LearningModule
  );
  const definitions = BUILT_IN_EXERCISE_DEFINITIONS;
  let moduleCount = 0;
  let skippedModuleCount = 0;

  const modulesByDifficulty = new Map<DifficultyLevel, LearningModule[]>();
  modules
    .sort((left, right) => left.order - right.order)
    .forEach((module) => {
      const current = modulesByDifficulty.get(module.difficulty) || [];
      current.push(module);
      modulesByDifficulty.set(module.difficulty, current);
    });

  for (const module of modules) {
    const exerciseTypes = EXERCISE_KINDS_BY_DIFFICULTY[module.difficulty];
    if (!module.readingPassageId || !exerciseTypes?.length) {
      skippedModuleCount += 1;
      continue;
    }

    try {
      const difficultyModules = modulesByDifficulty.get(module.difficulty) || [];
      const moduleIndex = difficultyModules.findIndex((item) => item.id === module.id);
      const levelStart = moduleIndex === 0 ? 1 : 3;
      const assignedLevels = [levelStart, levelStart + 1, levelStart + 2];
      await assignExercisesToModule(
        module.id,
        module.readingPassageId,
        exerciseTypes,
        Object.fromEntries(
          exerciseTypes.map((kind) => [kind, assignedLevels])
        ) as Partial<Record<ExerciseKind, number[]>>,
        definitions
      );
      moduleCount += 1;
    } catch (error) {
      console.warn(`Modül egzersizleri eşleştirilemedi (${module.id}):`, error);
      skippedModuleCount += 1;
    }
  }

  return {
    definitionCount: BUILT_IN_EXERCISE_DEFINITIONS.length,
    moduleCount,
    skippedModuleCount,
  };
}

export async function saveExerciseDefinition(definition: ExerciseDefinition): Promise<void> {
  const { id, ...data } = definition;
  await setDoc(doc(db, "exerciseDefinitions", id), {
    ...data,
    updatedAt: new Date().toISOString(),
  }, { merge: true });
}

export async function assignExercisesToModule(
  moduleId: string,
  readingPassageId: string,
  exerciseTypes: ExerciseKind[],
  exerciseLevels: Partial<Record<ExerciseKind, number[]>>,
  definitions: ExerciseDefinition[]
): Promise<void> {
  if (!readingPassageId) {
    throw new Error("Modüle yayımlanmış bir okuma metni atanmalıdır.");
  }
  const moduleRef = doc(db, "learningModules", moduleId);
  const [moduleSnapshot, passageSnapshot] = await Promise.all([
    getDoc(moduleRef),
    getDoc(doc(db, "readingPassages", readingPassageId)),
  ]);
  if (!moduleSnapshot.exists()) {
    throw new Error("Seçilen modül bulunamadı.");
  }
  if (!passageSnapshot.exists() || passageSnapshot.data().status !== "published") {
    throw new Error("Modüle yalnızca yayımlanmış bir okuma metni atanabilir.");
  }

  const module = { id: moduleSnapshot.id, ...moduleSnapshot.data() } as LearningModule;
  const passage = passageSnapshot.data() as ReadingPassage;
  if (module.difficulty && passage.difficulty !== module.difficulty) {
    throw new Error("Modül ve okuma metni zorluk seviyeleri aynı olmalıdır.");
  }
  const normalizedLevels: Partial<Record<ExerciseKind, number[]>> = {};
  for (const kind of exerciseTypes) {
    const levels = Array.from(new Set(exerciseLevels[kind] || [])).sort(
      (left, right) => left - right
    );
    if (
      !levels.length ||
      levels.some((level, index) => level !== levels[0] + index)
    ) {
      throw new Error("Egzersiz seviyeleri kesintisiz seçilmelidir.");
    }
    normalizedLevels[kind] = levels;
  }
  const assignedDefinitions = definitions.filter(
    (definition) =>
      AVAILABLE_EXERCISE_KINDS.includes(definition.kind) &&
      exerciseTypes.includes(definition.kind) &&
      normalizedLevels[definition.kind]?.includes(definition.level) &&
      definition.status === "published"
  );
  const expectedDefinitionCount = exerciseTypes.reduce(
    (total, kind) => total + (normalizedLevels[kind]?.length || 0),
    0
  );
  if (assignedDefinitions.length !== expectedDefinitionCount) {
    throw new Error("Seçilen her egzersiz seviyesi yayımlanmış olmalıdır.");
  }

  const nextActivities: Activity[] = assignedDefinitions.map((definition) => {
    const activityId = `${moduleId}-${definition.id}`;
    const levelDifficulty: DifficultyLevel =
      definition.level <= 2 ? "beginner" : definition.level === 3 ? "intermediate" : "advanced";
    return {
      id: activityId,
      moduleId,
      title: definition.title,
      type: definition.kind,
      level: definition.level,
      description: definition.description,
      targetSkills: [definition.kind, "gorsel_dikkat"],
      difficulty: levelDifficulty,
      ageGroups: ["all"],
      educationLevels: module.educationLevel
        ? [module.educationLevel]
        : ["primary", "middle", "high", "university", "adult"],
      instructions: definition.instructions,
      contentConfig: {
        ...definition.config,
        exerciseKind: definition.kind,
        ...(definition.kind === "flash_words"
          ? { wordList: ["okuma", "dikkat", "bilgi", "anlam", "kitap", "öğrenme", "tarama", "odak"] }
          : {}),
      },
      completionRules: { requiredAccuracy: 70 },
      status: module.status,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });

  const batch = writeBatch(db);
  const previousActivityIds = (module.activityIds || []) as string[];
  previousActivityIds.forEach((activityId) => {
    if (!nextActivities.some((activity) => activity.id === activityId)) {
      batch.set(doc(db, "activities", activityId), { status: "archived", updatedAt: new Date().toISOString() }, { merge: true });
    }
  });
  nextActivities.forEach(({ id, ...activity }) => {
    batch.set(doc(db, "activities", id), activity);
  });
  const { id: _moduleId, ...moduleData } = module;
  batch.set(moduleRef, {
    ...moduleData,
    readingPassageId,
    exerciseTypes,
    exerciseLevels: normalizedLevels,
    activityIds: nextActivities.map((activity) => activity.id),
    requiredCompletionScore: 75,
    updatedAt: new Date().toISOString(),
  }, { merge: true });
  await batch.commit();
}

// ==========================================
// 3. ETKİNLİKLER (activities)
// ==========================================

export async function getActivities(moduleId?: string): Promise<Activity[]> {
  try {
    const actRef = collection(db, "activities");
    let q = query(actRef, where("status", "==", "published"));
    if (moduleId) {
      q = query(q, where("moduleId", "==", moduleId));
    }
    const snapshot = await getDocs(q);
    const list: Activity[] = [];
    snapshot.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as Activity);
    });
    return list.filter((activity) => AVAILABLE_EXERCISE_KINDS.includes(activity.type as ExerciseKind));
  } catch (error) {
    console.error("Etkinlikleri getirme hatası:", error);
    return [];
  }
}

export async function getActivityById(id: string): Promise<Activity | null> {
  try {
    const docRef = doc(db, "activities", id);
    const snapshot = await getDoc(docRef);
    if (snapshot.exists()) {
      const activity = { id: snapshot.id, ...snapshot.data() } as Activity;
      return AVAILABLE_EXERCISE_KINDS.includes(activity.type as ExerciseKind) ? activity : null;
    }
    return null;
  } catch (error) {
    console.error("Etkinlik getirme hatası:", error);
    return null;
  }
}

// ==========================================
// 4. ANLAMA SORULARI (questions)
// ==========================================

export async function getQuestionsForPassage(passageId: string): Promise<Question[]> {
  try {
    const qRef = collection(db, "questions");
    const q = query(qRef, where("passageId", "==", passageId));
    const snapshot = await getDocs(q);
    const list: Question[] = [];
    snapshot.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as Question);
    });
    return list;
  } catch (error) {
    console.error("Soruları getirme hatası:", error);
    return [];
  }
}

// ==========================================
// 5. OKUMA OTURUMU & DEĞERLENDİRME SONUÇLARI
// ==========================================

export async function saveReadingSession(session: Omit<ReadingSession, "id">): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, "readingSessions"), {
      ...session,
      serverCreatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Okuma oturumu kaydetme hatası:", error);
    throw error;
  }
}

export async function getUserReadingSessions(userId: string): Promise<ReadingSession[]> {
  try {
    const sessionsRef = collection(db, "readingSessions");
    const q = query(sessionsRef, where("userId", "==", userId), orderBy("createdAt", "desc"), limit(50));
    const snapshot = await getDocs(q);
    const list: ReadingSession[] = [];
    snapshot.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as ReadingSession);
    });
    return list;
  } catch (error) {
    console.error("Oturumları getirme hatası:", error);
    return [];
  }
}

export async function saveAssessmentResult(result: Omit<AssessmentResult, "id">): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, "assessmentResults"), {
      ...result,
      serverCreatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Değerlendirme kaydetme hatası:", error);
    throw error;
  }
}

export async function getUserAssessmentResults(userId: string): Promise<AssessmentResult[]> {
  try {
    const resultsRef = collection(db, "assessmentResults");
    const q = query(resultsRef, where("userId", "==", userId), orderBy("createdAt", "desc"), limit(50));
    const snapshot = await getDocs(q);
    const list: AssessmentResult[] = [];
    snapshot.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as AssessmentResult);
    });
    return list;
  } catch (error) {
    console.error("Değerlendirme sonuçlarını getirme hatası:", error);
    return [];
  }
}

// ==========================================
// 6. KULLANICI İLERLEMESİ (userProgress)
// ==========================================

export async function getUserProgressList(userId: string): Promise<UserProgress[]> {
  try {
    const progressRef = collection(db, "userProgress");
    const q = query(progressRef, where("userId", "==", userId));
    const snapshot = await getDocs(q);
    const list: UserProgress[] = [];
    snapshot.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as UserProgress);
    });
    return list;
  } catch (error) {
    console.error("İlerleme getirme hatası:", error);
    return [];
  }
}

export async function getUserExerciseAttempts(userId: string): Promise<ExerciseAttempt[]> {
  const snapshot = await getDocs(
    query(collection(db, "exerciseAttempts"), where("userId", "==", userId))
  );
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }) as ExerciseAttempt)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

function getBestExerciseScoresForModule(
  attempts: ExerciseAttempt[],
  moduleId: string,
  module: LearningModule | null
): Partial<Record<ExerciseKind, number>> {
  const bestScores: Partial<Record<ExerciseKind, number>> = {};
  for (const attempt of attempts) {
    if (attempt.moduleId !== moduleId) continue;
    if (module?.activityIds && !module.activityIds.includes(attempt.activityId)) continue;
    bestScores[attempt.exerciseKind] = Math.max(
      bestScores[attempt.exerciseKind] || 0,
      attempt.score
    );
  }
  return bestScores;
}

export async function saveExerciseAttempt(
  attempt: Omit<ExerciseAttempt, "id">
): Promise<ExerciseAttempt> {
  const attemptRef = doc(collection(db, "exerciseAttempts"));
  await setDoc(attemptRef, attempt);

  try {
    const [moduleSnapshot, progressList, attempts] = await Promise.all([
      getDoc(doc(db, "learningModules", attempt.moduleId)),
      getUserProgressList(attempt.userId),
      getUserExerciseAttempts(attempt.userId),
    ]);
    const module = moduleSnapshot.exists()
      ? ({ id: moduleSnapshot.id, ...moduleSnapshot.data() } as LearningModule)
      : null;
    const existingProgress = progressList.find(
      (progress) => progress.moduleId === attempt.moduleId
    ) || null;
    const bestExerciseScores = getBestExerciseScoresForModule(
      attempts,
      attempt.moduleId,
      module
    );

    const score = calculateModuleScore({
      readingScore: existingProgress?.readingScore,
      exerciseTypes: module?.exerciseTypes || [],
      bestExerciseScores,
      requiredCompletionScore: getModuleCompletionScore(module),
    });
    const now = new Date().toISOString();
    await setDoc(doc(db, "userProgress", `${attempt.userId}_${attempt.moduleId}`), {
      userId: attempt.userId,
      moduleId: attempt.moduleId,
      activityId: attempt.activityId,
      status: score.isComplete ? "completed" : "in_progress",
      completionPercentage: score.overallScore ?? score.exerciseScore,
      attemptCount: (existingProgress?.attemptCount || 0) + 1,
      exerciseScore: score.exerciseScore,
      overallScore: score.overallScore,
      bestExerciseScores,
      lastActivityAt: now,
      updatedAt: now,
    }, { merge: true });
  } catch (error) {
    console.error("Egzersiz kaydedildi ancak modül ilerlemesi güncellenemedi:", error);
    throw error;
  }

  return { id: attemptRef.id, ...attempt };
}

export async function saveModuleReadingScore(
  userId: string,
  moduleId: string,
  readingScore: number
): Promise<void> {
  const [moduleSnapshot, progressSnapshot, attempts] = await Promise.all([
    getDoc(doc(db, "learningModules", moduleId)),
    getDoc(doc(db, "userProgress", `${userId}_${moduleId}`)),
    getUserExerciseAttempts(userId),
  ]);
  const module = moduleSnapshot.exists()
    ? ({ id: moduleSnapshot.id, ...moduleSnapshot.data() } as LearningModule)
    : null;
  const existingProgress = progressSnapshot.exists()
    ? (progressSnapshot.data() as UserProgress)
    : null;
  const bestReadingScore = Math.max(existingProgress?.readingScore || 0, readingScore);
  const bestExerciseScores = getBestExerciseScoresForModule(attempts, moduleId, module);
  const score = calculateModuleScore({
    readingScore: bestReadingScore,
    exerciseTypes: module?.exerciseTypes || [],
    bestExerciseScores,
    requiredCompletionScore: getModuleCompletionScore(module),
  });
  const now = new Date().toISOString();
  await setDoc(doc(db, "userProgress", `${userId}_${moduleId}`), {
    userId,
    moduleId,
    status: score.isComplete ? "completed" : "in_progress",
    completionPercentage: score.overallScore ?? score.exerciseScore,
    attemptCount: (existingProgress?.attemptCount || 0) + 1,
    readingScore: bestReadingScore,
    exerciseScore: score.exerciseScore,
    overallScore: score.overallScore,
    bestExerciseScores,
    lastActivityAt: now,
    updatedAt: now,
  }, { merge: true });
}

export async function upsertUserProgress(progress: Omit<UserProgress, "id">) {
  try {
    const docId = `${progress.userId}_${progress.moduleId}`;
    const docRef = doc(db, "userProgress", docId);
    await setDoc(docRef, { ...progress, updatedAt: new Date().toISOString() }, { merge: true });
  } catch (error) {
    console.error("İlerleme güncelleme hatası:", error);
    throw error;
  }
}

// ==========================================
// 7. ÖĞRETMEN VE SINIF YÖNETİMİ
// ==========================================

export async function getTeacherClasses(teacherId: string): Promise<ClassItem[]> {
  try {
    const classesRef = collection(db, "classes");
    const q = query(classesRef, where("teacherId", "==", teacherId));
    const snapshot = await getDocs(q);
    const list: ClassItem[] = [];
    snapshot.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as ClassItem);
    });
    return list;
  } catch (error) {
    console.error("Sınıfları getirme hatası:", error);
    return [];
  }
}

export async function createClass(classData: Omit<ClassItem, "id">): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, "classes"), {
      ...classData,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Sınıf oluşturma hatası:", error);
    throw error;
  }
}

export async function updateClass(
  classId: string,
  changes: Pick<ClassItem, "name" | "educationLevel" | "classCode" | "status">
): Promise<void> {
  await updateDoc(doc(db, "classes", classId), {
    ...changes,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteClass(classId: string): Promise<void> {
  await deleteDoc(doc(db, "classes", classId));
}

export async function getClassMemberships(classId: string): Promise<ClassMembership[]> {
  try {
    const membersRef = collection(db, "classMemberships");
    const q = query(membersRef, where("classId", "==", classId));
    const snapshot = await getDocs(q);
    const list: ClassMembership[] = [];
    snapshot.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as ClassMembership);
    });
    return list;
  } catch (error) {
    console.error("Sınıf üyelerini getirme hatası:", error);
    return [];
  }
}

export async function createClassMembership(
  membership: Omit<ClassMembership, "id" | "joinedAt">
): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, "classMemberships"), {
      ...membership,
      joinedAt: new Date().toISOString(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Sınıf üyeliği oluşturulamadı:", error);
    throw error;
  }
}

export async function updateClassMembership(
  membershipId: string,
  changes: Pick<ClassMembership, "studentName" | "studentEmail" | "status">
): Promise<void> {
  await updateDoc(doc(db, "classMemberships", membershipId), changes);
}

export async function deleteClassMembership(membershipId: string): Promise<void> {
  await deleteDoc(doc(db, "classMemberships", membershipId));
}

export async function getUserClassMemberships(userId: string): Promise<ClassMembership[]> {
  try {
    const snapshot = await getDocs(
      query(collection(db, "classMemberships"), where("userId", "==", userId))
    );
    return snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }) as ClassMembership)
      .filter((membership) => membership.status === "active");
  } catch (error) {
    console.error("Kullanıcının sınıf üyelikleri getirilemedi:", error);
    return [];
  }
}

export async function getUserClasses(userId: string): Promise<ClassItem[]> {
  const memberships = await getUserClassMemberships(userId);
  const classes = await Promise.all(
    memberships.map(async (membership) => {
      const snapshot = await getDoc(doc(db, "classes", membership.classId));
      return snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as ClassItem) : null;
    })
  );
  return classes.filter((item): item is ClassItem => Boolean(item && item.status === "active"));
}

export async function getStudentClassByCode(userId: string, classCode: string): Promise<ClassItem | null> {
  const memberships = await getUserClassMemberships(userId);
  const normalizedCode = classCode.trim().toUpperCase();
  for (const membership of memberships) {
    const snapshot = await getDoc(doc(db, "classes", membership.classId));
    if (snapshot.exists()) {
      const classItem = { id: snapshot.id, ...snapshot.data() } as ClassItem;
      if (classItem.status === "active" && classItem.classCode.toUpperCase() === normalizedCode) return classItem;
    }
  }
  return null;
}

export async function getTeacherAssignments(teacherId: string): Promise<TeacherAssignment[]> {
  try {
    const assignRef = collection(db, "teacherAssignments");
    const q = query(assignRef, where("teacherId", "==", teacherId));
    const snapshot = await getDocs(q);
    const list: TeacherAssignment[] = [];
    snapshot.forEach((d) => {
      list.push({ id: d.id, ...d.data() } as TeacherAssignment);
    });
    return list;
  } catch (error) {
    console.error("Ödevleri getirme hatası:", error);
    return [];
  }
}

export async function createTeacherAssignment(
  assignment: Omit<TeacherAssignment, "id">
): Promise<string> {
  try {
    const cleanAssignment = {
      teacherId: assignment.teacherId,
      classId: assignment.classId,
      assignmentType: assignment.assignmentType,
      targetId: assignment.targetId,
      title: assignment.title,
      status: assignment.status,
      ...(assignment.dueAt ? { dueAt: assignment.dueAt } : {}),
      ...(assignment.assignmentType === "passage"
        ? { passageId: assignment.passageId ?? assignment.targetId }
        : {}),
      ...(assignment.assignmentType === "exercise"
        ? {
            activityId: assignment.activityId ?? assignment.targetId,
            ...(assignment.activityIds?.length ? { activityIds: assignment.activityIds } : {}),
          }
        : {}),
    };
    const docRef = await addDoc(collection(db, "teacherAssignments"), {
      ...cleanAssignment,
      assignedAt: assignment.assignedAt || new Date().toISOString(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Ödev atama hatası:", error);
    throw error;
  }
}

export async function deleteTeacherAssignment(assignmentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "teacherAssignments", assignmentId));
  } catch (error) {
    console.error("Öğretmen ataması silinemedi:", error);
    throw error;
  }
}

export async function getAssignmentsForStudent(userId: string): Promise<TeacherAssignment[]> {
  const memberships = await getUserClassMemberships(userId);
  if (memberships.length === 0) return [];
  const classIds = Array.from(new Set(memberships.map((membership) => membership.classId)));
  try {
    const snapshots = await Promise.all(
      chunkValues(classIds).map((ids) =>
        getDocs(query(
          collection(db, "teacherAssignments"),
          where("classId", "in", ids),
          where("status", "==", "active"),
        ))
      )
    );
    return snapshots.flatMap((snapshot) => snapshot.docs)
      .map((item) => ({ id: item.id, ...item.data() }) as TeacherAssignment)
      .sort((left, right) => right.assignedAt.localeCompare(left.assignedAt));
  } catch (error) {
    console.error("Öğrenci atamaları getirilemedi:", error);
    return [];
  }
}

export async function createChallengeRoom(room: Omit<ChallengeRoom, "id">): Promise<string> {
  const ref = await addDoc(collection(db, "challengeRooms"), room);
  return ref.id;
}

export async function getChallengeRoomByCode(code: string): Promise<ChallengeRoom | null> {
  const snapshot = await getDocs(query(
    collection(db, "challengeRooms"),
    where("code", "==", code.trim().toUpperCase()),
    limit(1),
  ));
  const item = snapshot.docs[0];
  return item ? ({ id: item.id, ...item.data() } as ChallengeRoom) : null;
}

export async function getChallengeRoomById(roomId: string): Promise<ChallengeRoom | null> {
  const snapshot = await getDoc(doc(db, "challengeRooms", roomId));
  return snapshot.exists() ? ({ id: snapshot.id, ...snapshot.data() } as ChallengeRoom) : null;
}

export async function updateChallengeRoom(
  roomId: string,
  changes: Partial<Pick<ChallengeRoom, "status" | "startedAt" | "finishedAt">>,
): Promise<void> {
  await updateDoc(doc(db, "challengeRooms", roomId), changes);
}

export async function joinChallengeRoom(
  roomId: string,
  participant: Omit<ChallengeParticipant, "id" | "roomId">,
): Promise<void> {
  await setDoc(doc(db, "challengeParticipants", `${roomId}_${participant.userId}`), {
    roomId,
    ...participant,
  }, { merge: true });
}

export async function getChallengeParticipants(roomId: string): Promise<ChallengeParticipant[]> {
  const snapshot = await getDocs(query(
    collection(db, "challengeParticipants"),
    where("roomId", "==", roomId),
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as ChallengeParticipant)
    .sort((left, right) => left.joinedAt.localeCompare(right.joinedAt));
}

export async function saveChallengeResult(result: Omit<ChallengeResult, "id">): Promise<void> {
  await setDoc(doc(db, "challengeResults", `${result.roomId}_${result.userId}`), result, { merge: true });
}

export async function getChallengeResults(roomId: string): Promise<ChallengeResult[]> {
  const snapshot = await getDocs(query(
    collection(db, "challengeResults"),
    where("roomId", "==", roomId),
  ));
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as ChallengeResult)
    .sort((left, right) => right.score - left.score || left.durationSeconds - right.durationSeconds);
}

export async function getAssignmentSubmissions(assignmentIds: string[]): Promise<AssignmentSubmission[]> {
  if (assignmentIds.length === 0) return [];
  try {
    const snapshots = await Promise.all(
      assignmentIds.map((assignmentId) =>
        getDocs(query(collection(db, "assignmentSubmissions"), where("assignmentId", "==", assignmentId)))
      )
    );
    return snapshots.flatMap((snapshot) =>
      snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as AssignmentSubmission)
    );
  } catch (error) {
    console.error("Atama teslimleri getirilemedi:", error);
    return [];
  }
}

export async function saveAssignmentSubmission(
  submission: Omit<AssignmentSubmission, "id" | "updatedAt">
): Promise<void> {
  const submissionId = `${submission.assignmentId}_${submission.userId}`;
  try {
    await setDoc(
      doc(db, "assignmentSubmissions", submissionId),
      { ...submission, updatedAt: new Date().toISOString() },
      { merge: true }
    );
  } catch (error) {
    console.error("Atama teslimi kaydedilemedi:", error);
    throw error;
  }
}

export async function getAllUserProfiles(): Promise<UserProfile[]> {
  try {
    const snapshot = await getDocs(collection(db, "users"));
    return snapshot.docs.map((item) => item.data() as UserProfile);
  } catch (error) {
    console.error("Kullanıcı profilleri getirilemedi:", error);
    throw error;
  }
}

export async function getAllUserActivitySummaries(
  userIds: string[]
): Promise<Record<string, UserActivitySummary>> {
  try {
      const [
        sessionDocuments,
        resultDocuments,
        progressDocuments,
        attemptDocuments,
        modulesSnapshot,
        activitiesSnapshot,
      ] =
        await Promise.all([
          getUserScopedDocuments("readingSessions", userIds),
          getUserScopedDocuments("assessmentResults", userIds),
          getUserScopedDocuments("userProgress", userIds),
          getUserScopedDocuments("exerciseAttempts", userIds),
          getDocs(query(collection(db, "learningModules"), where("status", "==", "published"))),
          getDocs(query(collection(db, "activities"), where("status", "==", "published"))),
        ]);

      const summaries: Record<string, UserActivitySummary> = {};
      for (const userId of userIds) {
        summaries[userId] = {
          userId,
          completedModules: 0,
          totalModules: modulesSnapshot.size,
          completedActivities: 0,
          totalActivities: 0,
          moduleStatus: "not_started",
        };
      }

      const sessions = sessionDocuments
        .map((item) => item.data())
        .filter((item) => typeof item.userId === "string" && summaries[item.userId])
        .sort((left, right) =>
          String(right.completedAt || right.createdAt || "").localeCompare(
            String(left.completedAt || left.createdAt || "")
          )
        );
      const results = resultDocuments
        .map((item) => item.data())
        .filter((item) => typeof item.userId === "string" && summaries[item.userId])
        .sort((left, right) =>
          String(right.createdAt || "").localeCompare(String(left.createdAt || ""))
        );

      for (const session of sessions) {
        const summary = summaries[session.userId as string];
        if (summary.lastReadingSpeed === undefined && typeof session.wpm === "number") {
          summary.lastReadingSpeed = session.wpm;
        }
      }
      for (const result of results) {
        const summary = summaries[result.userId as string];
        if (
          summary.lastComprehensionScore === undefined &&
          typeof result.comprehensionScore === "number"
        ) {
          summary.lastComprehensionScore = result.comprehensionScore;
        }
      }

      const moduleIds = new Set(modulesSnapshot.docs.map((item) => item.id));
      const activityIds = new Set(activitiesSnapshot.docs.map((item) => item.id));
      const totalActivities = modulesSnapshot.docs.reduce((total, module) => {
        const activityIdsForModule = module.data().activityIds;
        return total + (Array.isArray(activityIdsForModule) ? activityIdsForModule.length : 0);
      }, 0);
      for (const summary of Object.values(summaries)) {
        summary.totalActivities = totalActivities;
      }
      const attemptsByUser = new Map<string, Set<string>>();
      for (const item of attemptDocuments) {
        const attempt = item.data();
        if (
          typeof attempt.userId !== "string" ||
          !summaries[attempt.userId] ||
          typeof attempt.activityId !== "string" ||
          !activityIds.has(attempt.activityId)
        ) {
          continue;
        }
        const userAttempts = attemptsByUser.get(attempt.userId) || new Set<string>();
        userAttempts.add(attempt.activityId);
        attemptsByUser.set(attempt.userId, userAttempts);
      }
      const progressByUser = new Map<string, Array<Record<string, unknown>>>();
      for (const item of progressDocuments) {
        const progress = item.data();
        if (
          typeof progress.userId !== "string" ||
          !summaries[progress.userId] ||
          typeof progress.moduleId !== "string" ||
          !moduleIds.has(progress.moduleId)
        ) {
          continue;
        }
        const current = progressByUser.get(progress.userId) || [];
        current.push(progress);
        progressByUser.set(progress.userId, current);
      }

      progressByUser.forEach((progressList, userId) => {
        const summary = summaries[userId];
        const completedProgress = progressList.filter((item) => item.status === "completed");
        summary.completedModules = completedProgress.length;
        summary.moduleStatus =
          completedProgress.length === moduleIds.size && moduleIds.size > 0
            ? "completed"
            : progressList.length > 0
              ? "in_progress"
              : "not_started";
        summary.completedActivities = attemptsByUser.get(userId)?.size || 0;
      });

      return summaries;
    } catch (error) {
      console.error("Kullanıcı aktivite özetleri getirilemedi:", error);
      throw error;
    }
  }

export async function updateUserStatus(
  userId: string,
  status: UserProfile["status"]
): Promise<void> {
  try {
    await updateDoc(doc(db, "users", userId), {
      status,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Kullanıcı durumu güncellenemedi:", error);
    throw error;
  }
}

export async function updateUserRole(userId: string, role: UserRole): Promise<void> {
  try {
    await updateDoc(doc(db, "users", userId), {
      role,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Kullanıcı rolü güncellenemedi:", error);
    throw error;
  }
}

export async function createUserAssignment(
  assignment: Omit<UserAssignment, "id">
): Promise<string> {
  try {
    const docRef = await addDoc(collection(db, "userAssignments"), assignment);
    return docRef.id;
  } catch (error) {
    console.error("Kullanıcı görevi oluşturulamadı:", error);
    throw error;
  }
}

export async function getUserAssignments(userId: string): Promise<UserAssignment[]> {
  try {
    const snapshot = await getDocs(
      query(collection(db, "userAssignments"), where("userId", "==", userId))
    );
    return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as UserAssignment);
  } catch (error) {
    console.error("Kullanıcı görevleri getirilemedi:", error);
    throw error;
  }
}

export async function updateUserAssignment(
  assignmentId: string,
  changes: Pick<UserAssignment, "title" | "dueAt" | "status">
): Promise<void> {
  try {
    await updateDoc(doc(db, "userAssignments", assignmentId), changes);
  } catch (error) {
    console.error("Kullanıcı görevi güncellenemedi:", error);
    throw error;
  }
}

// ==========================================
// 8. DENETİM GÜNLÜĞÜ (auditLogs)
// ==========================================

export async function createAuditLog(log: Omit<AuditLog, "id">) {
  try {
    await addDoc(collection(db, "auditLogs"), {
      ...log,
      timestamp: new Date().toISOString(),
      serverTimestamp: serverTimestamp(),
    });
  } catch (error) {
    console.error("Denetim günlüğü kaydetme hatası:", error);
  }
}
