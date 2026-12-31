import { z } from "zod";

const optionSchema = z.object({
  id: z.enum(["A", "B", "C", "D"]),
  text: z.string().trim().min(1).max(300),
});

const questionSchema = z.object({
  questionText: z.string().trim().min(10).max(500),
  questionType: z.enum([
    "acik_bilgi",
    "ana_fikir",
    "cikarim",
    "kelime_anlami",
    "siralama",
    "yazar_amaci",
  ]),
  options: z.array(optionSchema).min(3).max(4).refine(
    (options) => new Set(options.map((option) => option.id)).size === options.length,
    "A, B, C ve D seçeneklerinin her biri bir kez kullanılmalıdır.",
  ),
  correctOptionId: z.enum(["A", "B", "C", "D"]),
  explanation: z.string().trim().min(5).max(500),
});

export const teacherContentSubmissionSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(300),
  passageContent: z.string().trim().min(100).max(10000),
  topic: z.string().trim().min(2).max(120),
  genre: z.enum(["bilgilendirici", "oykuleyici", "aciklayici", "akademik", "diger"]),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  educationLevel: z.enum(["primary", "middle", "high", "university", "adult"]),
  questions: z.array(questionSchema).min(1).max(10),
}).superRefine((submission, ctx) => {
  const expectedCount = submission.educationLevel === "primary" ? 6 : 10;
  const expectedOptions = submission.educationLevel === "primary" ? 3 : 4;
  if (submission.questions.length !== expectedCount) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["questions"], message: `${submission.educationLevel === "primary" ? "İlkokul" : "Bu kademe"} içerikleri ${expectedCount} soru içermelidir.` });
  }
  submission.questions.forEach((question, index) => {
    if (question.options.length !== expectedOptions) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["questions", index, "options"], message: `Her soru ${expectedOptions} seçenek içermelidir.` });
    }
    if (!question.options.some((option) => option.id === question.correctOptionId)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["questions", index, "correctOptionId"], message: "Doğru cevap seçeneklerden biri olmalıdır." });
    }
  });
});

export type TeacherContentSubmissionInput = z.infer<typeof teacherContentSubmissionSchema>;
