"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { DifficultyLevel, EducationLevel, PlacementQuestionCategory } from "@/lib/types";
import { teacherContentSubmissionSchema, TeacherContentSubmissionInput } from "@/lib/validation/teacherContentSubmission";
import { getQuestionPolicy } from "@/lib/contentPolicy";
import { Plus, Trash2 } from "lucide-react";

interface TeacherContentSubmissionFormProps {
  isOpen: boolean;
  educationLevel: EducationLevel;
  onClose: () => void;
  onSubmitted: (title: string) => void;
}

const questionTypes: { value: PlacementQuestionCategory; label: string }[] = [
  { value: "acik_bilgi", label: "Açık bilgi" },
  { value: "ana_fikir", label: "Ana fikir" },
  { value: "cikarim", label: "Çıkarım" },
  { value: "kelime_anlami", label: "Kelime anlamı" },
  { value: "siralama", label: "Sıralama" },
  { value: "yazar_amaci", label: "Yazarın amacı" },
];

function createQuestion(educationLevel: EducationLevel): TeacherContentSubmissionInput["questions"][number] {
  const optionIds = getQuestionPolicy(educationLevel).optionIds;
  return {
    questionText: "",
    questionType: "acik_bilgi",
    options: optionIds.map((id) => ({ id, text: "" })),
    correctOptionId: "A",
    explanation: "",
  };
}

function createForm(educationLevel: EducationLevel): TeacherContentSubmissionInput {
  return {
    title: "",
    description: "",
    passageContent: "",
    topic: "",
    genre: "bilgilendirici",
    difficulty: "beginner",
    educationLevel,
    questions: Array.from({ length: getQuestionPolicy(educationLevel).questionCount }, () => createQuestion(educationLevel)),
  };
}

export function TeacherContentSubmissionForm({
  isOpen,
  educationLevel,
  onClose,
  onSubmitted,
}: TeacherContentSubmissionFormProps) {
  const { user } = useAuth();
  const [form, setForm] = useState(() => createForm(educationLevel));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(createForm(educationLevel));
      setError(null);
    }
  }, [educationLevel, isOpen]);

  const updateQuestion = (
    questionIndex: number,
    changes: Partial<TeacherContentSubmissionInput["questions"][number]>,
  ) => {
    setForm((current) => ({
      ...current,
      questions: current.questions.map((question, index) =>
        index === questionIndex ? { ...question, ...changes } : question,
      ),
    }));
  };

  const updateOption = (questionIndex: number, optionIndex: number, text: string) => {
    const question = form.questions[questionIndex];
    updateQuestion(questionIndex, {
      options: question.options.map((option, index) =>
        index === optionIndex ? { ...option, text } : option,
      ),
    });
  };

  const submit = async () => {
    setError(null);
    const parsed = teacherContentSubmissionSchema.safeParse(form);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || "İçerik bilgilerini kontrol edin.");
      return;
    }
    if (!user) {
      setError("İçerik göndermek için öğretmen hesabıyla giriş yapın.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/teacher/content-submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await user.getIdToken()}`,
        },
        body: JSON.stringify(parsed.data),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "İçerik incelemeye gönderilemedi.");
      onSubmitted(parsed.data.title);
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "İçerik incelemeye gönderilemedi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Metin ve test ekle"
      description="Gönderiniz yönetici incelemesinden geçtikten sonra yayımlanır."
      maxWidth="xl"
      footer={
        <>
          <Button size="sm" variant="outline" onClick={onClose} disabled={submitting}>Vazgeç</Button>
          <Button size="sm" variant="amber" onClick={() => void submit()} disabled={submitting}>
            {submitting ? "Gönderiliyor..." : "İncelemeye gönder"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-sm font-medium text-charcoal">
            Metin başlığı
            <input className="w-full rounded-lg border border-sage-200 p-2 text-sm font-normal" value={form.title} maxLength={120} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          </label>
          <label className="space-y-1 text-sm font-medium text-charcoal">
            Konu
            <input className="w-full rounded-lg border border-sage-200 p-2 text-sm font-normal" value={form.topic} maxLength={120} onChange={(event) => setForm({ ...form, topic: event.target.value })} />
          </label>
          <label className="space-y-1 text-sm font-medium text-charcoal">
            Kısa açıklama
            <input className="w-full rounded-lg border border-sage-200 p-2 text-sm font-normal" value={form.description} maxLength={300} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          </label>
          <label className="space-y-1 text-sm font-medium text-charcoal">
            Tür
            <select className="w-full rounded-lg border border-sage-200 p-2 text-sm font-normal" value={form.genre} onChange={(event) => setForm({ ...form, genre: event.target.value as TeacherContentSubmissionInput["genre"] })}>
              <option value="bilgilendirici">Bilgilendirici</option>
              <option value="oykuleyici">Öyküleyici</option>
              <option value="aciklayici">Açıklayıcı</option>
              <option value="akademik">Akademik</option>
              <option value="diger">Diğer</option>
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium text-charcoal">
            Zorluk
            <select className="w-full rounded-lg border border-sage-200 p-2 text-sm font-normal" value={form.difficulty} onChange={(event) => setForm({ ...form, difficulty: event.target.value as DifficultyLevel })}>
              <option value="beginner">Kolay</option>
              <option value="intermediate">Orta</option>
              <option value="advanced">Zor</option>
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium text-charcoal">
            Eğitim kademesi
            <select className="w-full rounded-lg border border-sage-200 p-2 text-sm font-normal" value={form.educationLevel} onChange={(event) => {
              const level = event.target.value as EducationLevel;
              setForm({ ...form, educationLevel: level, questions: Array.from({ length: getQuestionPolicy(level).questionCount }, () => createQuestion(level)) });
            }}>
              <option value="primary">İlkokul</option>
              <option value="middle">Ortaokul</option>
              <option value="high">Lise</option>
              <option value="university">Üniversite</option>
              <option value="adult">Yetişkin</option>
            </select>
          </label>
        </div>

        <label className="block space-y-1 text-sm font-medium text-charcoal">
          Okuma metni
          <textarea className="min-h-40 w-full rounded-lg border border-sage-200 p-3 text-sm font-normal leading-6" value={form.passageContent} maxLength={10000} onChange={(event) => setForm({ ...form, passageContent: event.target.value })} />
          <span className="block text-right text-xs font-normal text-charcoal-muted">{form.passageContent.length}/10000</span>
        </label>

        <section className="space-y-4">
          <header className="flex items-center justify-between border-b border-sage-200 pb-2">
            <h3 className="font-semibold text-charcoal">Test soruları ({form.questions.length}/{getQuestionPolicy(form.educationLevel).questionCount})</h3>
              <Button size="sm" variant="outline" disabled={form.questions.length >= getQuestionPolicy(form.educationLevel).questionCount} onClick={() => setForm({ ...form, questions: [...form.questions, createQuestion(form.educationLevel)] })}>
              <Plus className="mr-1 h-4 w-4" /> Soru ekle
            </Button>
          </header>
          {form.questions.map((question, questionIndex) => (
            <fieldset key={questionIndex} className="space-y-3 border-b border-sage-100 pb-4">
              <div className="flex items-center justify-between gap-3">
                <legend className="text-sm font-semibold text-charcoal">Soru {questionIndex + 1}</legend>
                <Button size="sm" variant="ghost" disabled={form.questions.length <= 1} aria-label={`Soru ${questionIndex + 1} sil`} onClick={() => setForm({ ...form, questions: form.questions.filter((_, index) => index !== questionIndex) })}>
                  <Trash2 className="h-4 w-4 text-rose-600" />
                </Button>
              </div>
              <label className="block space-y-1 text-sm text-charcoal">
                Soru metni
                <textarea className="min-h-20 w-full rounded-lg border border-sage-200 p-2" value={question.questionText} maxLength={500} onChange={(event) => updateQuestion(questionIndex, { questionText: event.target.value })} />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                    {question.options.map((option, optionIndex) => (
                  <label key={option.id} className="space-y-1 text-xs font-semibold text-charcoal">
                    Seçenek {option.id}
                    <input className="w-full rounded-lg border border-sage-200 p-2 text-sm font-normal" value={option.text} maxLength={300} onChange={(event) => updateOption(questionIndex, optionIndex, event.target.value)} />
                  </label>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm text-charcoal">
                  Soru türü
                  <select className="w-full rounded-lg border border-sage-200 p-2" value={question.questionType} onChange={(event) => updateQuestion(questionIndex, { questionType: event.target.value as PlacementQuestionCategory })}>
                    {questionTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                  </select>
                </label>
                <label className="space-y-1 text-sm text-charcoal">
                  Doğru seçenek
                  <select className="w-full rounded-lg border border-sage-200 p-2" value={question.correctOptionId} onChange={(event) => updateQuestion(questionIndex, { correctOptionId: event.target.value as "A" | "B" | "C" | "D" })}>
                    {getQuestionPolicy(form.educationLevel).optionIds.map((id) => <option key={id} value={id}>{id}</option>)}
                  </select>
                </label>
              </div>
              <label className="block space-y-1 text-sm text-charcoal">
                Açıklama
                <input className="w-full rounded-lg border border-sage-200 p-2" value={question.explanation} maxLength={500} onChange={(event) => updateQuestion(questionIndex, { explanation: event.target.value })} />
              </label>
            </fieldset>
          ))}
        </section>

        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      </div>
    </Modal>
  );
}
