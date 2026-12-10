import { PlacementExam, PlacementPassage, PlacementQuestion } from "@/lib/types";
import { countTurkishWords } from "@/lib/utils/readingMetrics";
import { TeacherContentSubmissionInput } from "@/lib/validation/teacherContentSubmission";

export function buildPlacementPackageFromTeacherSubmission(
  submission: TeacherContentSubmissionInput,
  submissionId: string,
  teacherId: string,
  publishedAt: string,
): { exam: PlacementExam; passage: PlacementPassage; questions: PlacementQuestion[] } {
  const examCode = `teacher-${submissionId}`;
  const passageId = `passage-${submissionId}`;
  const wordCount = countTurkishWords(submission.passageContent);
  const estimatedReadingSeconds = Math.max(1, Math.ceil((wordCount / 180) * 60));

  const passage: PlacementPassage = {
    id: passageId,
    title: submission.title,
    content: submission.passageContent,
    wordCount,
    educationLevels: [submission.educationLevel],
    learningStage: "exercises",
    ageGroups: ["all"],
    difficulty: submission.difficulty,
    genre: submission.genre,
    topic: submission.topic,
    version: 1,
    status: "published",
    createdBy: teacherId,
    createdAt: publishedAt,
    updatedAt: publishedAt,
  };

  const exam: PlacementExam = {
    id: examCode,
    code: examCode,
    title: submission.title,
    description: submission.description,
    educationLevels: [submission.educationLevel],
    learningStage: "exercises",
    difficulty: submission.difficulty,
    ageGroups: ["all"],
    targetSkills: ["ana_fikir", "cikarim_yapma"],
    passageId,
    passageVersion: 1,
    questionCount: submission.questions.length,
    estimatedReadingSeconds,
    targetReadingSeconds: estimatedReadingSeconds + 15,
    readingTimeLimitEnabled: false,
    questionTimeLimitEnabled: false,
    status: "published",
    version: 1,
    createdBy: teacherId,
    createdAt: publishedAt,
    updatedAt: publishedAt,
    publishedAt,
  };

  const questions: PlacementQuestion[] = submission.questions.map((question, index) => ({
    id: `question-${submissionId}-${index + 1}`,
    examId: examCode,
    examVersion: 1,
    passageVersion: 1,
    questionText: question.questionText,
    questionType: question.questionType,
    options: question.options,
    correctOptionId: question.correctOptionId,
    explanation: question.explanation,
    points: 10,
    order: index + 1,
    status: "published",
    createdAt: publishedAt,
    updatedAt: publishedAt,
  }));

  return { exam, passage, questions };
}