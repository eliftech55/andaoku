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
  options: z.array(optionSchema).length(4).refine(
    (options) => new Set(options.map((option) => option.id)).size === 4,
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
});

export type TeacherContentSubmissionInput = z.infer<typeof teacherContentSubmissionSchema>;