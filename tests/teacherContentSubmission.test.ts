import { describe, expect, it } from "vitest";
import { buildPlacementPackageFromTeacherSubmission } from "../lib/services/teacherContentModeration";
import { teacherContentSubmissionSchema } from "../lib/validation/teacherContentSubmission";

const validSubmission = {
  title: "Bahçedeki Yaşam",
  description: "Kent bahçelerinin doğaya katkıları hakkında kısa bir metin.",
  passageContent: "Okulun bahçesinde öğrenciler sebzeler yetiştirdi ve çevreyi gözlemledi. ".repeat(4),
  topic: "Doğa",
  genre: "bilgilendirici" as const,
  difficulty: "beginner" as const,
  educationLevel: "middle" as const,
  questions: Array.from({ length: 10 }, () => ({
      questionText: "Öğrenciler bahçede ne yaptı?",
      questionType: "acik_bilgi" as const,
      options: [
        { id: "A" as const, text: "Sebze yetiştirdi" },
        { id: "B" as const, text: "Bir ev inşa etti" },
        { id: "C" as const, text: "Bir yarış düzenledi" },
        { id: "D" as const, text: "Bir mağaza açtı" },
      ],
      correctOptionId: "A" as const,
      explanation: "Metinde öğrencilerin sebze yetiştirdiği belirtiliyor.",
    })),
};

describe("teacher content submissions", () => {
  it("requires distinct options and the level-specific question count", () => {
    const invalid = structuredClone(validSubmission);
    invalid.questions[0].options[3].id = "A";

    expect(teacherContentSubmissionSchema.safeParse(validSubmission).success).toBe(true);
    expect(teacherContentSubmissionSchema.safeParse(invalid).success).toBe(false);
  });

  it("builds a published package while preserving passage and question content", () => {
    const submission = teacherContentSubmissionSchema.parse(validSubmission);
    const result = buildPlacementPackageFromTeacherSubmission(
      submission,
      "submission-1",
      "teacher-1",
      "2026-12-09T12:00:00.000Z",
    );

    expect(result.exam.status).toBe("published");
    expect(result.passage.status).toBe("published");
    expect(result.questions[0]).toMatchObject({
      examId: result.exam.code,
      questionText: validSubmission.questions[0].questionText,
      correctOptionId: "A",
      status: "published",
    });
  });
});
