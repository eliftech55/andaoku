import { z } from "zod";

export const generationInputSchema = z.object({
  topic: z.string().trim().min(2).max(120),
  targetDifficulty: z.enum(["beginner", "intermediate", "advanced"]),
  educationLevels: z
    .array(z.enum(["primary", "middle", "high", "university", "adult"]))
    .min(1)
    .length(1),
});

const questionCategorySchema = z.enum([
  "acik_bilgi",
  "ana_fikir",
  "cikarim",
  "kelime_anlami",
  "siralama",
  "yazar_amaci",
]);

export const generatedContentSchema = z.object({
  title: z.string().min(3).max(120),
  description: z.string().min(10).max(300),
  passageTitle: z.string().min(3).max(120),
  passageContent: z.string().min(300).max(10000),
  genre: z.enum(["bilgilendirici", "oykuleyici", "aciklayici", "akademik", "diger"]),
  topic: z.string().min(2).max(120),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  questions: z
    .array(
      z.object({
        questionText: z.string().min(10).max(500),
        questionType: questionCategorySchema,
        options: z
          .array(
            z.object({
              id: z.enum(["A", "B", "C", "D"]),
              text: z.string().min(1).max(300),
            })
          )
          .min(3)
          .max(4),
        correctOptionId: z.enum(["A", "B", "C", "D"]),
        explanation: z.string().min(5).max(500),
      })
    )
    .min(6)
    .max(10)
    .superRefine((questions, ctx) => {
      const isPrimary = questions.length === 6;
      if (!isPrimary && questions.length !== 10) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "İçerik 6 veya 10 soru içermelidir." });
        return;
      }
      const optionCount = isPrimary ? 3 : 4;
      questions.forEach((question, index) => {
        if (question.options.length !== optionCount) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, "options"], message: `Bu içerik için her soru ${optionCount} seçenek içermelidir.` });
        }
        if (!question.options.some((option) => option.id === question.correctOptionId)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [index, "correctOptionId"], message: "Doğru cevap seçeneklerden biri olmalıdır." });
        }
      });
    }),
});

export type GeneratedContent = z.infer<typeof generatedContentSchema>;
