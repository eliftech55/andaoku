"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import {
  Activity,
  ClassItem,
  ClassMembership,
  DifficultyLevel,
  EducationLevel,
  LearningModule,
  ReadingPassage,
  TeacherAssignment,
  UserActivitySummary,
} from "@/lib/types";
import {
  fetchAllModules,
  fetchExerciseContent,
} from "@/lib/services/contentService";
import { buildExerciseAssignmentOptions } from "@/lib/services/exerciseCatalog";
import { TeacherContentSubmissionForm } from "@/components/teacher/TeacherContentSubmissionForm";
import type { TDocumentDefinitions } from "pdfmake/interfaces";
import {
  createClass,
  createTeacherAssignment,
  deleteClass,
  deleteClassMembership,
  deleteTeacherAssignment,
  getActivities,
  getAllUserActivitySummaries,
  getClassMemberships,
  getTeacherAssignments,
  getTeacherClasses,
  getUserExerciseAttempts,
  getUserProgressList,
  getUserReadingSessions,
  updateClass,
} from "@/lib/firebase/firestore";
import {
  BookOpen,
  ChevronRight,
  Copy,
  Edit3,
  Eye,
  Plus,
  Search,
  Send,
  Share2,
  Trash2,
  Users,
} from "lucide-react";

const labels: Record<EducationLevel, string> = {
  primary: "İlkokul",
  middle: "Ortaokul",
  high: "Lise",
  university: "Üniversite",
  adult: "Yetişkin",
};

const classColors: Record<"primary" | "middle" | "high", string> = {
  primary: "border-amber-300 bg-amber-50",
  middle: "border-sky-300 bg-sky-50",
  high: "border-violet-300 bg-violet-50",
};

type AssignmentStudentProgress = {
  member: ClassMembership;
  status: "not_started" | "in_progress" | "completed";
  detail: string;
  lastActivityAt?: string;
  readingWpm?: number;
  comprehensionScore?: number;
};

type PublishedContentPackage = Awaited<ReturnType<typeof fetchExerciseContent>>[number];

type TeacherContentSubmissionStatus = {
  id: string;
  title: string;
  status: "pending_review" | "approved" | "rejected";
  reviewerNote?: string;
  createdAt: string;
};

function happenedAfterAssignment(timestamp: string | undefined, assignedAt: string) {
  const activityTime = Date.parse(timestamp || "");
  const assignmentTime = Date.parse(assignedAt || "");
  return (
    Number.isNaN(assignmentTime) ||
    (!Number.isNaN(activityTime) && activityTime >= assignmentTime)
  );
}

const taskStatusLabels = {
  not_started: "Başlamadı",
  in_progress: "Devam ediyor",
  completed: "Tamamlandı",
} as const;

const taskStatusClasses = {
  not_started: "bg-sage-100 text-charcoal-muted",
  in_progress: "bg-amber-100 text-amber-900",
  completed: "bg-emerald-100 text-emerald-800",
} as const;

export function TeacherDashboard() {
  const { user, profile } = useAuth();
  const teacherId = user?.uid || profile?.uid || "";
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [classMemberCounts, setClassMemberCounts] = useState<Record<string, number>>({});
  const [classId, setClassId] = useState("");
  const [members, setMembers] = useState<ClassMembership[]>([]);
  const [assignments, setAssignments] = useState<TeacherAssignment[]>([]);
  const [summaries, setSummaries] = useState<
    Record<string, UserActivitySummary>
  >({});
  const [passages, setPassages] = useState<ReadingPassage[]>([]);
  const [contentPackages, setContentPackages] = useState<PublishedContentPackage[]>([]);
  const [contentSearch, setContentSearch] = useState("");
  const [contentDifficultyFilter, setContentDifficultyFilter] = useState<"all" | DifficultyLevel>("all");
  const [contentSort, setContentSort] = useState<"asc" | "desc">("asc");
  const [contentSubmissionFormOpen, setContentSubmissionFormOpen] = useState(false);
  const [myContentSubmissions, setMyContentSubmissions] = useState<TeacherContentSubmissionStatus[]>([]);
  const [myContentSubmissionsLoading, setMyContentSubmissionsLoading] = useState(false);
  const [previewContent, setPreviewContent] = useState<PublishedContentPackage | null>(null);
  const [passageToSend, setPassageToSend] = useState<PublishedContentPackage | null>(null);
  const [sendClassId, setSendClassId] = useState("");
  const [sendingPassage, setSendingPassage] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportMessage, setReportMessage] = useState("");
  const [reportSending, setReportSending] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [contentNotice, setContentNotice] = useState<string | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [modules, setModules] = useState<LearningModule[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [classOpen, setClassOpen] = useState(false);
  const [studentOpen, setStudentOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [showTextLibrary, setShowTextLibrary] = useState(false);
  const [taskDetailsOpen, setTaskDetailsOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TeacherAssignment | null>(null);
  const [taskProgress, setTaskProgress] = useState<AssignmentStudentProgress[]>([]);
  const [taskProgressLoading, setTaskProgressLoading] = useState(false);
  const [taskProgressError, setTaskProgressError] = useState<string | null>(null);
  const [editingClass, setEditingClass] = useState<ClassItem | null>(null);
  const [editingStudent, setEditingStudent] = useState<ClassMembership | null>(
    null,
  );
  const [classForm, setClassForm] = useState({
    name: "",
    educationLevel: "middle" as EducationLevel,
  });
  const [studentForm, setStudentForm] = useState({
    name: "",
    username: "",
    password: "",
  });
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(
    null,
  );
  const [resetPassword, setResetPassword] = useState("");
  const [classCodeNotice, setClassCodeNotice] = useState("");
  const [taskForm, setTaskForm] = useState({
    type: "passage" as "passage" | "exercise" | "module",
    difficulty: "beginner" as DifficultyLevel,
    targetId: "",
    title: "",
    dueAt: "",
  });
  const current = classes.find((item) => item.id === classId);
  const currentEducationLevel = current?.educationLevel;
  const currentTasks = assignments.filter(
    (item) => item.classId === classId && item.status === "active",
  );
  const matchingPassages = passages.filter(
    (item) =>
      item.difficulty === taskForm.difficulty &&
      (!currentEducationLevel ||
        item.educationLevel === currentEducationLevel ||
        item.educationLevels.includes(currentEducationLevel)),
  );
  const exerciseOptions = buildExerciseAssignmentOptions(activities, modules);
  const filteredContentPackages = contentPackages.filter(({ passage }) => {
    const search = contentSearch.trim().toLocaleLowerCase("tr-TR");
    const matchesSearch = !search ||
      `${passage.title} ${passage.topic} ${passage.genre}`
        .toLocaleLowerCase("tr-TR")
        .includes(search);
    const matchesDifficulty = contentDifficultyFilter === "all" || passage.difficulty === contentDifficultyFilter;
    const matchesClassLevel = !currentEducationLevel ||
      passage.educationLevel === currentEducationLevel ||
      passage.educationLevels.includes(currentEducationLevel);
    return matchesSearch && matchesDifficulty && matchesClassLevel;
  }).sort((left, right) => {
    const comparison = left.passage.title.localeCompare(right.passage.title, "tr-TR");
    return contentSort === "asc" ? comparison : -comparison;
  });
  const targets =
    taskForm.type === "passage"
      ? matchingPassages.length
        ? matchingPassages
        : passages
      : taskForm.type === "exercise"
        ? exerciseOptions
        : currentEducationLevel
          ? modules.filter((module) => !module.educationLevel || module.educationLevel === currentEducationLevel)
          : modules;
  const load = async () => {
    if (!teacherId) return;
    const [c, a, content, x, m] = await Promise.all([
      getTeacherClasses(teacherId),
      getTeacherAssignments(teacherId),
      fetchExerciseContent(),
      getActivities(),
      fetchAllModules(),
    ]);
    setClasses(c);
    const memberCounts = await Promise.all(
      c.map(async (classItem) => [
        classItem.id,
        (await getClassMemberships(classItem.id)).filter((member) => member.status === "active").length,
      ] as const)
    );
    setClassMemberCounts(Object.fromEntries(memberCounts));
    setAssignments(a);
    setContentPackages(content);
    setPassages(content.map((item) => item.passage));
    setActivities(x);
    setModules(m);
    setClassId((old) =>
      c.some((item) => item.id === old) ? old : c[0]?.id || "",
    );
  };
  useEffect(() => {
    void load();
  }, [teacherId]);
  useEffect(() => {
    if (!user || profile?.role !== "teacher") return;
    let active = true;
    setMyContentSubmissionsLoading(true);
    void (async () => {
      try {
        const response = await fetch("/api/teacher/content-submissions", {
          headers: { Authorization: `Bearer ${await user.getIdToken()}` },
          cache: "no-store",
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Gönderiler yüklenemedi.");
        if (active) setMyContentSubmissions(result.submissions || []);
      } catch (loadError) {
        console.error("Öğretmen içerik gönderileri yüklenemedi:", loadError);
      } finally {
        if (active) setMyContentSubmissionsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [profile?.role, user]);
  useEffect(() => {
    if (!classId) {
      setMembers([]);
      return;
    }
    void (async () => {
      const list = (await getClassMemberships(classId)).filter(
        (item) => item.status === "active",
      );
      setMembers(list);
      setSummaries(
        list.length
          ? await getAllUserActivitySummaries(list.map((item) => item.userId))
          : {},
      );
    })();
  }, [classId]);
  const saveClass = async () => {
    try {
      if (!classForm.name.trim()) throw new Error("Sınıf adı zorunludur.");
      if (editingClass)
        await updateClass(editingClass.id, {
          name: classForm.name,
          educationLevel: classForm.educationLevel,
          classCode: editingClass.classCode,
          status: editingClass.status,
        });
      else
        await createClass({
          name: classForm.name,
          teacherId,
          educationLevel: classForm.educationLevel,
          classCode: `OKU${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          createdAt: "",
          updatedAt: "",
          status: "active",
        });
      setClassOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sınıf kaydedilemedi.");
    }
  };
  const copyClassCode = async (classCode: string) => {
    await navigator.clipboard.writeText(classCode);
    setClassCodeNotice(`${classCode} kopyalandı.`);
    window.setTimeout(() => setClassCodeNotice(""), 2000);
  };
  const shareClass = async (classCode: string) => {
    const link = `${window.location.origin}/ogrenci-giris?classCode=${encodeURIComponent(classCode)}`;
    try {
      if (navigator.share)
        await navigator.share({
          title: "AndaOku öğrenci girişi",
          text: `Sınıf kodu: ${classCode}`,
          url: link,
        });
      else {
        await navigator.clipboard.writeText(link);
        setClassCodeNotice("Öğrenci giriş bağlantısı kopyalandı.");
        window.setTimeout(() => setClassCodeNotice(""), 2500);
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      setError("Sınıf bağlantısı paylaşılamadı.");
    }
  };
  const token = async () => {
    if (!user)
      throw new Error(
        "Demo öğretmen hesabıyla öğrenci işlemleri yapılamaz. Gerçek öğretmen hesabıyla giriş yapın.",
      );
    return user.getIdToken(true);
  };
  const checkUsername = async (value: string) => {
    if (!current || !value.trim()) {
      setUsernameAvailable(null);
      return;
    }
    try {
      const response = await fetch(
        `/api/teacher/students?classCode=${encodeURIComponent(current.classCode)}&username=${encodeURIComponent(value)}`,
      );
      const result = await response.json();
      setUsernameAvailable(response.ok ? result.available : null);
    } catch {
      setUsernameAvailable(null);
    }
  };
  const resetStudentPassword = async (member: ClassMembership) => {
    const password = window.prompt(
      "Öğrenci için yeni parola (en az 6 karakter):",
    );
    if (!current || !password || password.length < 6) return;
    try {
      const response = await fetch("/api/teacher/students", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await token()}`,
        },
        body: JSON.stringify({
          action: "resetPassword",
          classId: current.id,
          membershipId: member.id,
          studentId: member.userId,
          password,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Parola yenilenemedi.");
    }
  };
  const saveStudent = async () => {
    try {
      if (!current) throw new Error("Önce sınıf seçin.");
      if (
        !studentForm.name ||
        !studentForm.username ||
        (!editingStudent && studentForm.password.length < 6)
      )
        throw new Error(
          "Ad, kullanıcı adı ve en az 6 karakterli parola zorunludur.",
        );
      const r = await fetch("/api/teacher/students", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await token()}`,
        },
        body: JSON.stringify({
          action: editingStudent ? "update" : "create",
          classId: current.id,
          membershipId: editingStudent?.id,
          studentId: editingStudent?.userId,
          name: studentForm.name,
          username: studentForm.username,
          password: studentForm.password || undefined,
          educationLevel: current.educationLevel,
        }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error);
      setStudentOpen(false);
      setMembers(
        (await getClassMemberships(current.id)).filter(
          (item) => item.status === "active",
        ),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Öğrenci kaydedilemedi.");
    }
  };
  const deleteStudent = async (m: ClassMembership) => {
    if (
      !current ||
      !confirm(`${m.studentName || "Öğrenci"} hesabı kalıcı silinsin mi?`)
    )
      return;
    try {
      const r = await fetch("/api/teacher/students", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await token()}`,
        },
        body: JSON.stringify({
          action: "delete",
          classId: current.id,
          membershipId: m.id,
          studentId: m.userId,
        }),
      });
      if (!r.ok) throw new Error((await r.json()).error);
      setMembers((old) => old.filter((item) => item.id !== m.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Öğrenci silinemedi.");
    }
  };
  const openTaskProgress = async (assignment: TeacherAssignment) => {
    setSelectedTask(assignment);
    setTaskDetailsOpen(true);
    setTaskProgressLoading(true);
    setTaskProgressError(null);
    setTaskProgress([]);

    try {
      const progressRows = await Promise.all(
        members.map(async (member): Promise<AssignmentStudentProgress> => {
          if (assignment.assignmentType === "exercise") {
            const attempts = await getUserExerciseAttempts(member.userId);
            const activityIds = assignment.activityIds?.length
              ? assignment.activityIds
              : [assignment.activityId || assignment.targetId];
            const matchingAttempts = attempts.filter(
              (attempt) =>
                activityIds.includes(attempt.activityId) &&
                happenedAfterAssignment(attempt.createdAt, assignment.assignedAt),
            );
            const completedActivityIds = new Set(
              matchingAttempts.map((attempt) => attempt.activityId),
            );
            const status =
              completedActivityIds.size === activityIds.length
                ? "completed"
                : completedActivityIds.size > 0
                  ? "in_progress"
                  : "not_started";
            const bestScore = matchingAttempts.length
              ? Math.max(...matchingAttempts.map((attempt) => attempt.score))
              : null;
            const lastActivityAt = matchingAttempts
              .map((attempt) => attempt.createdAt)
              .sort((left, right) => right.localeCompare(left))[0];

            return {
              member,
              status,
              detail: `${completedActivityIds.size}/${activityIds.length} seviye tamamlandı${bestScore === null ? "" : ` · En iyi puan %${bestScore}`}`,
              lastActivityAt,
            };
          }

          if (assignment.assignmentType === "passage") {
            const sessions = await getUserReadingSessions(member.userId);
            const matchingSessions = sessions.filter(
              (session) =>
                session.passageId === (assignment.passageId || assignment.targetId) &&
                happenedAfterAssignment(
                  session.completedAt || session.createdAt,
                  assignment.assignedAt,
                ),
            );
            const completedSession = matchingSessions.find((session) => session.status === "completed");
            const latestSession = matchingSessions[0];
            const readingDetail = completedSession
              ? `${Math.round(completedSession.wpm)} kelime/dk${completedSession.comprehensionScore === undefined ? "" : ` · Anlama %${Math.round(completedSession.comprehensionScore)}`}`
              : matchingSessions.length
                ? "Okuma başlatıldı, tamamlanmadı"
                : "Henüz başlanmadı";

            return {
              member,
              status: completedSession
                ? "completed"
                : matchingSessions.length
                  ? "in_progress"
                  : "not_started",
              detail: completedSession ? `Okuma tamamlandı · ${readingDetail}` : readingDetail,
              lastActivityAt: latestSession?.completedAt || latestSession?.createdAt,
              readingWpm: completedSession?.wpm,
              comprehensionScore: completedSession?.comprehensionScore,
            };
          }

          const progressList = await getUserProgressList(member.userId);
          const progress = progressList.find(
            (item) => item.moduleId === assignment.targetId,
          );
          const hasActivity = Boolean(
            progress &&
              happenedAfterAssignment(
                progress.lastActivityAt || progress.updatedAt,
                assignment.assignedAt,
              ),
          );

          return {
            member,
            status: !hasActivity
              ? "not_started"
              : progress?.status === "completed"
                ? "completed"
                : "in_progress",
            detail: !hasActivity
              ? "Henüz başlanmadı"
              : `Modül puanı %${progress?.overallScore ?? progress?.completionPercentage ?? 0}`,
            lastActivityAt: hasActivity
              ? progress?.lastActivityAt || progress?.updatedAt
              : undefined,
          };
        }),
      );
      setTaskProgress(progressRows);
    } catch (taskError) {
      console.error("Görev durumu yüklenemedi:", taskError);
      setTaskProgressError("Öğrenci görev durumları yüklenemedi. Yeniden deneyin.");
    } finally {
      setTaskProgressLoading(false);
    }
  };
  const downloadTaskProgressPdf = async () => {
    if (!selectedTask) return;
    try {
      const [pdfMake, fontVfs] = await Promise.all([
        import("pdfmake/build/pdfmake"),
        import("pdfmake/build/vfs_fonts"),
      ]);
      const virtualFileSystem = "default" in fontVfs ? fontVfs.default : fontVfs;
      pdfMake.addVirtualFileSystem(virtualFileSystem);
      const docDefinition: TDocumentDefinitions = {
        pageMargins: [36, 42, 36, 42],
        defaultStyle: { font: "Roboto", fontSize: 9 },
        content: [
          { text: "AndaOku · Görev Durum Raporu", style: "title" },
          { text: selectedTask.title, style: "subtitle", margin: [0, 5, 0, 3] },
          { text: `${current?.name || "Sınıf"} · ${new Date().toLocaleString("tr-TR")}`, style: "meta", margin: [0, 0, 0, 14] },
          {
            table: {
              headerRows: 1,
              widths: ["*", 64, 76, 64, "*", 100],
              body: [
                ["Öğrenci", "Durum", "Hız (dk)", "Anlama", "Sonuç", "Son etkinlik"],
                ...taskProgress.map((item) => [
                  item.member.studentName || item.member.studentUsername || "Öğrenci",
                  taskStatusLabels[item.status],
                  item.readingWpm === undefined ? "—" : `${Math.round(item.readingWpm)} kelime`,
                  item.comprehensionScore === undefined ? "—" : `%${Math.round(item.comprehensionScore)}`,
                  item.detail,
                  item.lastActivityAt ? new Date(item.lastActivityAt).toLocaleString("tr-TR") : "—",
                ]),
              ],
            },
            layout: {
              fillColor: (rowIndex: number) => rowIndex === 0 ? "#edf3ef" : null,
              hLineColor: () => "#d8e2dc",
              vLineColor: () => "#d8e2dc",
              paddingLeft: () => 6,
              paddingRight: () => 6,
              paddingTop: () => 6,
              paddingBottom: () => 6,
            },
          },
        ],
        styles: {
          title: { fontSize: 16, bold: true, color: "#20382f" },
          subtitle: { fontSize: 12, bold: true, color: "#20382f" },
          meta: { fontSize: 9, color: "#63736b" },
        },
      };
      const fileName = selectedTask.title
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "gorev";
      pdfMake.createPdf(docDefinition).download(`andaoku-${fileName}-durum.pdf`);
    } catch (pdfError) {
      console.error("Görev PDF raporu oluşturulamadı:", pdfError);
      setTaskProgressError("PDF raporu oluşturulamadı. Yeniden deneyin.");
    }
  };
  const saveTask = async () => {
    try {
      if (!current || !taskForm.targetId)
        throw new Error("Önce gönderilecek içeriği seçin.");
      const selected = targets.find((item) => item.id === taskForm.targetId);
      const payload: Omit<TeacherAssignment, "id"> = {
        teacherId,
        classId: current.id,
        assignmentType: taskForm.type,
        targetId: taskForm.targetId,
        title: taskForm.title || selected?.title || "Yeni görev",
        assignedAt: new Date().toISOString(),
        status: "active",
      };
      if (taskForm.dueAt)
        payload.dueAt = new Date(`${taskForm.dueAt}T23:59:00`).toISOString();
      if (taskForm.type === "passage") payload.passageId = taskForm.targetId;
      if (taskForm.type === "exercise") {
        const exercise = exerciseOptions.find(
          (item) => item.id === taskForm.targetId,
        );
        if (!exercise)
          throw new Error("Beş seviyesi yayımlanmış bir egzersiz seçin.");
        payload.targetId = exercise.activityIds[0];
        payload.activityId = exercise.activityIds[0];
        payload.activityIds = exercise.activityIds;
      }
      await createTeacherAssignment(payload);
      setTaskOpen(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Görev gönderilemedi.");
    }
  };
  const sendPassageToClass = async (content: PublishedContentPackage, targetClassId: string) => {
    try {
      const targetClass = classes.find((item) => item.id === targetClassId);
      if (!targetClass) throw new Error("Metnin gönderileceği sınıfı seçin.");
      setSendingPassage(true);
      await createTeacherAssignment({
        teacherId,
        classId: targetClass.id,
        assignmentType: "passage",
        targetId: content.passage.id,
        passageId: content.passage.id,
        title: content.passage.title,
        assignedAt: new Date().toISOString(),
        status: "active",
      });
      setContentNotice(`“${content.passage.title}” ${targetClass.name} sınıfına gönderildi.`);
      setPassageToSend(null);
      await load();
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Metin gönderilemedi.");
    } finally {
      setSendingPassage(false);
    }
  };
  const submitContentReport = async () => {
    if (!previewContent) return;
    setReportSending(true);
    setReportError(null);
    try {
      const response = await fetch("/api/teacher/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await token()}`,
        },
        body: JSON.stringify({
          passageId: previewContent.passage.id,
          passageTitle: previewContent.passage.title,
          message: reportMessage,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Bildirim gönderilemedi.");
      setReportOpen(false);
      setPreviewContent(null);
      setReportMessage("");
      setContentNotice("Hata bildiriminiz yönetime iletildi.");
    } catch (submitError) {
      setReportError(submitError instanceof Error ? submitError.message : "Bildirim gönderilemedi.");
    } finally {
      setReportSending(false);
    }
  };
  return (
    <main className="container mx-auto max-w-7xl space-y-7 px-4 py-10 sm:px-6">
      <header className="flex flex-col justify-between gap-4 border-b border-sage-200 pb-5 sm:flex-row sm:items-center">
        <div>
          <Badge variant="amber">Eğitimci Yönetim Portalı</Badge>
          <h1 className="mt-2 text-3xl font-extrabold font-serif">
            Sınıflarım
          </h1>
          <p className="text-sm text-charcoal-muted">
            Sınıf, öğrenci, görev ve gelişim takibi.
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setEditingClass(null);
              setClassForm({ name: "", educationLevel: "middle" });
              setClassOpen(true);
            }}
          >
            <Plus className="mr-1 h-4 w-4" />
            Sınıf ekle
          </Button>
          <Button
            variant="amber"
            disabled={!current}
            onClick={() => setTaskOpen(true)}
          >
            <Send className="mr-1 h-4 w-4" />
            Görev gönder
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowTextLibrary((visible) => !visible)}
          >
            <BookOpen className="mr-1 h-4 w-4" />
            {showTextLibrary ? "Sınıflarıma dön" : "Metin incele"}
          </Button>
        </div>
      </header>{" "}
      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </p>
      )}
      {classCodeNotice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {classCodeNotice}
        </p>
      )}
      {contentNotice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {contentNotice}
        </p>
      )}
      {!showTextLibrary && <section className="grid gap-3 md:grid-cols-3">
        {classes.map((c) => (
          <Card
            key={c.id}
            className={`${classColors[c.educationLevel as "primary" | "middle" | "high"] || "border-sage-200 bg-white"} transition-all ${c.id === classId ? "ring-4 ring-brand-700 shadow-xl scale-[1.01]" : "hover:shadow-md"}`}
          >
            <CardContent className="p-4">
              <button
                className="w-full text-left"
                onClick={() => setClassId(c.id)}
              >
                <div className="flex justify-between gap-2">
                  <strong>{c.name}</strong>{" "}
                  <span
                    role="button"
                    tabIndex={0}
                    className="inline-flex items-center gap-1 rounded bg-sage-100 px-1 text-xs hover:bg-sage-200"
                    title="Sınıf kodunu kopyala"
                    onClick={(e) => {
                      e.stopPropagation();
                      void copyClassCode(c.classCode);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        e.stopPropagation();
                        void copyClassCode(c.classCode);
                      }
                    }}
                  >
                    <code>{c.classCode}</code>
                    <Copy className="h-3 w-3" />
                  </span>
                </div>
                <p className="mt-1 text-xs text-charcoal-muted">
                  Sınıf türü: {labels[c.educationLevel]}
                </p>
                <p className="mt-1 text-xs font-semibold text-charcoal-muted">
                  Öğrenci sayısı: {classMemberCounts[c.id] ?? 0}
                </p>
              </button>{" "}
              <div className="mt-2 flex justify-end">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void shareClass(c.classCode)}
                >
                  <Share2 className="mr-1 h-3.5 w-3.5" />
                  Paylaş
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditingClass(c);
                    setClassForm({
                      name: c.name,
                      educationLevel: c.educationLevel,
                    });
                    setClassOpen(true);
                  }}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void deleteClass(c.id).then(load)}
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {!classes.length && (
          <p className="text-sm text-charcoal-muted">Henüz sınıf yok.</p>
        )}
      </section>}
      {showTextLibrary && <section className="space-y-4">
        <header className="flex flex-col justify-between gap-3 border-b border-sage-200 pb-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-bold font-serif text-charcoal">Metinler</h2>
            <p className="mt-1 text-sm text-charcoal-muted">
              Yayımlanmış metinleri ve bağlı testleri inceleyip seçili sınıfa gönderin.
            </p>
          </div>
          <div className="grid w-full gap-2 sm:max-w-3xl sm:grid-cols-[minmax(12rem,1fr)_auto_auto_auto]">
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-muted" />
              <input
                type="search"
                className="w-full rounded-lg border border-sage-200 py-2 pl-9 pr-3 text-sm"
                value={contentSearch}
                onChange={(event) => setContentSearch(event.target.value)}
                placeholder="Metin veya konu ara"
                aria-label="Metin veya konu ara"
              />
            </label>
            <select
              className="rounded-lg border border-sage-200 px-2 py-2 text-sm"
              aria-label="Zorluğa göre filtrele"
              value={contentDifficultyFilter}
              onChange={(event) => setContentDifficultyFilter(event.target.value as "all" | DifficultyLevel)}
            >
              <option value="all">Tüm zorluklar</option>
              <option value="beginner">Kolay</option>
              <option value="intermediate">Orta</option>
              <option value="advanced">Zor</option>
            </select>
            <select
              className="rounded-lg border border-sage-200 px-2 py-2 text-sm"
              aria-label="Alfabetik sırala"
              value={contentSort}
              onChange={(event) => setContentSort(event.target.value as "asc" | "desc")}
            >
              <option value="asc">A–Z</option>
              <option value="desc">Z–A</option>
            </select>
            <Button size="sm" variant="amber" onClick={() => setContentSubmissionFormOpen(true)}>
              <Plus className="mr-1 h-4 w-4" /> Metin ve test ekle
            </Button>
          </div>
        </header>
        {filteredContentPackages.length ? (
          <div className="divide-y divide-sage-200 border-y border-sage-200">
            {filteredContentPackages.map((content) => (
              <article
                key={content.passage.id}
                className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <h3 className="truncate font-semibold text-charcoal">{content.passage.title}</h3>
                  <p className="mt-1 text-xs text-charcoal-muted">
                    {content.passage.topic} · {content.passage.wordCount} kelime · {content.questions.length} test sorusu
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" variant="outline" onClick={() => setPreviewContent(content)}>
                    <Eye className="mr-1.5 h-4 w-4" /> İncele
                  </Button>
                  <Button
                    size="sm"
                    variant="amber"
                    onClick={() => {
                      setSendClassId(classId || classes[0]?.id || "");
                      setPassageToSend(content);
                    }}
                  >
                    <Send className="mr-1.5 h-4 w-4" /> Gönder
                  </Button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-charcoal-muted">
            {contentSearch
              ? "Aramanızla eşleşen yayımlanmış metin bulunamadı."
              : "Yayımlanmış metin bulunamadı."}
          </p>
        )}
        {!classes.length && contentPackages.length > 0 && (
          <p className="text-xs text-charcoal-muted">Metin göndermek için önce en az bir sınıf oluşturun.</p>
        )}
        <section className="space-y-3 border-t border-sage-200 pt-4">
          <h3 className="font-semibold text-charcoal">Gönderdiğim içerikler</h3>
          {myContentSubmissionsLoading ? (
            <p className="text-sm text-charcoal-muted">Başvurular yükleniyor...</p>
          ) : myContentSubmissions.length === 0 ? (
            <p className="text-sm text-charcoal-muted">Henüz incelemeye gönderdiğiniz içerik yok.</p>
          ) : (
            <div className="divide-y divide-sage-100">
              {myContentSubmissions.map((submission) => (
                <div key={submission.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                  <div>
                    <p className="text-sm font-medium text-charcoal">{submission.title}</p>
                    {submission.reviewerNote && (
                      <p className="mt-1 text-xs text-charcoal-muted">Yönetici notu: {submission.reviewerNote}</p>
                    )}
                    <p className="mt-1 text-xs text-charcoal-muted">
                      {new Date(submission.createdAt).toLocaleDateString("tr-TR")}
                    </p>
                  </div>
                  <Badge variant={submission.status === "approved" ? "success" : submission.status === "rejected" ? "outline" : "amber"}>
                    {submission.status === "approved" ? "Yayımlandı" : submission.status === "rejected" ? "Düzenleme gerekli" : "İncelemede"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </section>
      </section>}
      {!showTextLibrary && current && (
        <>
          <section className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">{current.name}</h2>
              <p className="text-xs text-charcoal-muted">
                Öğrenci giriş kodu:{" "}
                <strong className="font-mono">{current.classCode}</strong>
              </p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setEditingStudent(null);
                setStudentForm({ name: "", username: "", password: "" });
                setStudentOpen(true);
              }}
            >
              <Plus className="mr-1 h-4 w-4" />
              Öğrenci ekle
            </Button>
          </section>
          <section className="grid gap-4 lg:grid-cols-[1fr_300px]">
            <Card>
              <CardHeader>
                <CardTitle className="flex gap-2">
                  <Users className="h-5 w-5" />
                  Öğrenciler ({members.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {members.map((m) => {
                  const s = summaries[m.userId];
                  return (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sage-100 p-3 text-sm"
                    >
                      <div>
                        <strong>{m.studentName}</strong>
                        <p className="text-xs text-charcoal-muted">
                          {m.studentEmail}
                        </p>
                      </div>
                      <p className="text-xs text-charcoal-muted">
                        {s?.completedActivities || 0}/{s?.totalActivities || 0}{" "}
                        etkinlik ·{" "}
                        {s?.moduleStatus === "in_progress"
                          ? "Devam ediyor"
                          : s?.moduleStatus === "completed"
                            ? "Tamamlandı"
                            : "Başlamadı"}
                      </p>
                      <div>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingStudent(m);
                            setStudentForm({
                              name: m.studentName || "",
                              username: m.studentUsername || "",
                              password: "",
                            });
                            setStudentOpen(true);
                          }}
                        >
                          {" "}
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void resetStudentPassword(m)}
                        >
                          Parola
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void deleteStudent(m)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
                {!members.length && (
                  <p className="text-sm text-charcoal-muted">
                    Öğrenci ekleyerek başlayın.
                  </p>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Aktif görevler</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {currentTasks.map((a) => (
                  <div key={a.id} className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 rounded px-1 py-1 text-left font-medium hover:bg-sage-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-600"
                      onClick={() => void openTaskProgress(a)}
                    >
                      <span className="truncate">{a.title}</span>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-charcoal-muted" />
                    </button>
                    <button
                      className="ml-auto text-rose-700"
                      onClick={() =>
                        void deleteTeacherAssignment(a.id).then(load)
                      }
                    >
                      Sil
                    </button>
                  </div>
                ))}
                {!currentTasks.length && (
                  <p className="text-sm text-charcoal-muted">
                    Henüz görev yok.
                  </p>
                )}
              </CardContent>
            </Card>
          </section>
        </>
      )}
      <Modal
        isOpen={classOpen}
        onClose={() => setClassOpen(false)}
        title={editingClass ? "Sınıfı düzenle" : "Yeni sınıf"}
        footer={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setClassOpen(false)}
            >
              Vazgeç
            </Button>
            <Button size="sm" onClick={() => void saveClass()}>
              Kaydet
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <input
            className="w-full rounded-xl border p-2"
            value={classForm.name}
            placeholder="Sınıf adı"
            onChange={(e) =>
              setClassForm({ ...classForm, name: e.target.value })
            }
          />
          <select
            className="w-full rounded-xl border p-2"
            value={classForm.educationLevel}
            onChange={(e) =>
              setClassForm({
                ...classForm,
                educationLevel: e.target.value as EducationLevel,
              })
            }
          >
            {(["primary", "middle", "high"] as const).map((k) => (
              <option key={k} value={k}>
                {labels[k]}
              </option>
            ))}
          </select>
        </div>
      </Modal>{" "}
      <Modal
        isOpen={studentOpen}
        onClose={() => setStudentOpen(false)}
        title={editingStudent ? "Öğrenciyi düzenle" : "Öğrenci ekle"}
        description="Öğrenci sınıf kodu, kullanıcı adı ve parola ile giriş yapar."
        footer={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setStudentOpen(false)}
            >
              Vazgeç
            </Button>
            <Button size="sm" onClick={() => void saveStudent()}>
              Kaydet
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <input
            className="w-full rounded-xl border p-2"
            value={studentForm.name}
            placeholder="Ad soyad"
            onChange={(e) =>
              setStudentForm({ ...studentForm, name: e.target.value })
            }
          />{" "}
          <div>
            <div className="flex items-center gap-2">
              <input
                className="w-full rounded-xl border p-2"
                value={studentForm.username}
                placeholder="Kullanıcı adı"
                onChange={(e) => {
                  setStudentForm({ ...studentForm, username: e.target.value });
                  void checkUsername(e.target.value);
                }}
              />
              {usernameAvailable === true && (
                <span className="text-emerald-600">✓</span>
              )}
              {usernameAvailable === false && (
                <span className="text-rose-600">✕</span>
              )}
            </div>
            {usernameAvailable === false && (
              <p className="mt-1 text-xs text-rose-700">
                Bu kullanıcı adı kullanılıyor.
              </p>
            )}
          </div>
          <input
            type="password"
            className="w-full rounded-xl border p-2"
            value={studentForm.password}
            placeholder={
              editingStudent
                ? "Yeni parola (boş bırakılabilir)"
                : "En az 6 karakter parola"
            }
            onChange={(e) =>
              setStudentForm({ ...studentForm, password: e.target.value })
            }
          />
        </div>
      </Modal>
      <Modal
        isOpen={taskOpen}
        onClose={() => setTaskOpen(false)}
        title="İçerik veya egzersiz gönder"
        footer={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setTaskOpen(false)}
            >
              Vazgeç
            </Button>
            <Button size="sm" variant="amber" onClick={() => void saveTask()}>
              Gönder
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <select
            className="w-full rounded-xl border p-2"
            value={taskForm.type}
            onChange={(e) =>
              setTaskForm({
                type: e.target.value as "passage" | "exercise" | "module",
                difficulty: "beginner",
                targetId: "",
                title: "",
                dueAt: "",
              })
            }
          >
            <option value="passage">Okuma içeriği</option>
            <option value="exercise">Egzersiz</option>
            <option value="module">Modül</option>
          </select>
          {taskForm.type === "passage" && (
            <select
              className="w-full rounded-xl border p-2"
              value={taskForm.difficulty}
              onChange={(e) =>
                setTaskForm({
                  ...taskForm,
                  difficulty: e.target.value as DifficultyLevel,
                  targetId: "",
                  title: "",
                })
              }
            >
              <option value="beginner">Kolay</option>
              <option value="intermediate">Orta</option>
              <option value="advanced">Zor</option>
            </select>
          )}
          <select
            className="w-full rounded-xl border p-2"
            value={taskForm.targetId}
            onChange={(e) => {
              const item = targets.find((t) => t.id === e.target.value);
              setTaskForm({
                ...taskForm,
                targetId: e.target.value,
                title: item?.title || taskForm.title,
              });
            }}
          >
            <option value="">
              {taskForm.type === "passage"
                ? "Okuma parçası seçin"
                : "İçerik seçin"}
            </option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <input
            className="w-full rounded-xl border p-2"
            value={taskForm.title}
            placeholder="Görev başlığı"
            onChange={(e) =>
              setTaskForm({ ...taskForm, title: e.target.value })
            }
          />
          <input
            type="date"
            className="w-full rounded-xl border p-2"
            value={taskForm.dueAt}
            onChange={(e) =>
              setTaskForm({ ...taskForm, dueAt: e.target.value })
            }
          />
        </div>
      </Modal>
      <Modal
        isOpen={taskDetailsOpen}
        onClose={() => setTaskDetailsOpen(false)}
        title={selectedTask?.title || "Görev durumu"}
        description={
          current
            ? `${current.name} · ${members.length} aktif öğrenci`
            : "Aktif öğrencilerin görev ilerlemesi"
        }
        maxWidth="lg"
        footer={
          <Button
            size="sm"
            variant="outline"
            disabled={taskProgressLoading || taskProgress.length === 0}
            onClick={() => void downloadTaskProgressPdf()}
          >
            Görev raporunu PDF indir
          </Button>
        }
      >
        {taskProgressLoading ? (
          <p className="py-8 text-center text-sm text-charcoal-muted">
            Öğrenci durumları yükleniyor...
          </p>
        ) : taskProgressError ? (
          <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
            {taskProgressError}
          </p>
        ) : taskProgress.length === 0 ? (
          <p className="py-8 text-center text-sm text-charcoal-muted">
            Bu sınıfta aktif öğrenci bulunmuyor.
          </p>
        ) : (
          <div>
            <div className="mb-3 flex flex-wrap gap-3 text-xs text-charcoal-muted">
              <span>
                Tamamlandı: {taskProgress.filter((item) => item.status === "completed").length}
              </span>
              <span>
                Devam ediyor: {taskProgress.filter((item) => item.status === "in_progress").length}
              </span>
              <span>
                Başlamadı: {taskProgress.filter((item) => item.status === "not_started").length}
              </span>
            </div>
            <div className="divide-y divide-sage-100">
              {taskProgress.map((item) => (
                <div
                  key={item.member.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-charcoal">
                      {item.member.studentName || item.member.studentUsername || "Öğrenci"}
                    </p>
                    <p className="mt-0.5 text-xs text-charcoal-muted">{item.detail}</p>
                    {selectedTask?.assignmentType === "passage" && (
                      <div className="mt-2 flex flex-wrap gap-2 text-xs">
                        <span className="rounded-md bg-sage-100 px-2 py-1 text-charcoal-muted">
                          Dakikadaki hız: {item.readingWpm === undefined ? "—" : `${Math.round(item.readingWpm)} kelime`}
                        </span>
                        <span className="rounded-md bg-amber-100 px-2 py-1 text-amber-900">
                          Anlama: {item.comprehensionScore === undefined ? "—" : `%${Math.round(item.comprehensionScore)}`}
                        </span>
                      </div>
                    )}
                    {item.lastActivityAt && (
                      <p className="mt-0.5 text-[11px] text-charcoal-muted">
                        Son etkinlik: {new Date(item.lastActivityAt).toLocaleString("tr-TR")}
                      </p>
                    )}
                  </div>
                  <span
                    className={`shrink-0 rounded px-2 py-1 text-xs font-semibold ${taskStatusClasses[item.status]}`}
                  >
                    {taskStatusLabels[item.status]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
      <Modal
        isOpen={Boolean(previewContent) && !reportOpen}
        onClose={() => setPreviewContent(null)}
        title={previewContent?.passage.title || "Metin önizlemesi"}
        description={previewContent?.passage.topic}
        maxWidth="xl"
        footer={
          <>
            <Button size="sm" variant="outline" onClick={() => setPreviewContent(null)}>
              Kapat
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setReportError(null);
                setReportOpen(true);
              }}
            >
              Hata bildir
            </Button>
            <Button
              size="sm"
              variant="amber"
              disabled={!previewContent || !classes.length}
              onClick={() => {
                if (!previewContent) return;
                setSendClassId(classId || classes[0]?.id || "");
                setPassageToSend(previewContent);
                setPreviewContent(null);
              }}
            >
              <Send className="mr-1.5 h-4 w-4" /> Öğrencilerime gönder
            </Button>
          </>
        }
      >
        {previewContent && (
          <div className="space-y-6">
            <section>
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-charcoal">
                <BookOpen className="h-4 w-4 text-brand-700" /> Okuma metni
              </div>
              <div className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-lg border border-sage-200 p-4 text-sm leading-7 text-charcoal">
                {previewContent.passage.content}
              </div>
            </section>
            <section>
              <h3 className="mb-3 text-sm font-semibold text-charcoal">Test soruları</h3>
              {previewContent.questions.length ? (
                <ol className="space-y-4">
                  {previewContent.questions.map((question, index) => (
                    <li key={question.id} className="border-t border-sage-100 pt-3">
                      <p className="text-sm font-medium text-charcoal">
                        {index + 1}. {question.prompt}
                      </p>
                      <ul className="mt-2 grid gap-1.5 text-sm text-charcoal-muted sm:grid-cols-2">
                        {question.options.map((option) => (
                          <li key={option.id} className="rounded bg-sage-50 px-2 py-1.5">
                            <span className="mr-1 font-semibold">{option.id}.</span> {option.text}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-charcoal-muted">Bu metne bağlı test sorusu bulunmuyor.</p>
              )}
            </section>
          </div>
        )}
      </Modal>
      <Modal
        isOpen={Boolean(passageToSend)}
        onClose={() => {
          if (!sendingPassage) setPassageToSend(null);
        }}
        title="Metni sınıfa gönder"
        description={passageToSend?.passage.title}
        footer={
          <>
            <Button size="sm" variant="outline" onClick={() => setPassageToSend(null)} disabled={sendingPassage}>
              Vazgeç
            </Button>
            <Button
              size="sm"
              variant="amber"
              disabled={sendingPassage || !sendClassId || !passageToSend}
              onClick={() => passageToSend && void sendPassageToClass(passageToSend, sendClassId)}
            >
              {sendingPassage ? "Gönderiliyor..." : "Seçili sınıfa gönder"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block text-sm font-semibold text-charcoal" htmlFor="passage-send-class">
            Gönderilecek sınıf
          </label>
          <select
            id="passage-send-class"
            className="w-full rounded-xl border border-sage-200 bg-white p-2.5"
            value={sendClassId}
            onChange={(event) => setSendClassId(event.target.value)}
            disabled={sendingPassage}
          >
            <option value="">Sınıf seçin</option>
            {classes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.classCode})
              </option>
            ))}
          </select>
          <p className="text-xs text-charcoal-muted">
            Bu metin yalnızca seçtiğiniz sınıftaki öğrencilere görev olarak gönderilir.
          </p>
        </div>
      </Modal>
      <Modal
        isOpen={reportOpen}
        onClose={() => setReportOpen(false)}
        title="İçerik hatası bildir"
        description={previewContent?.passage.title}
        footer={
          <>
            <Button size="sm" variant="outline" onClick={() => setReportOpen(false)} disabled={reportSending}>
              Vazgeç
            </Button>
            <Button
              size="sm"
              variant="amber"
              onClick={() => void submitContentReport()}
              disabled={reportSending || reportMessage.trim().length < 10}
            >
              {reportSending ? "Gönderiliyor..." : "Yönetime gönder"}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <label className="block text-sm font-medium text-charcoal" htmlFor="content-report-message">
            Hata veya düzeltme önerisi
          </label>
          <textarea
            id="content-report-message"
            className="min-h-32 w-full resize-y rounded-lg border border-sage-200 p-3 text-sm"
            value={reportMessage}
            onChange={(event) => setReportMessage(event.target.value)}
            minLength={10}
            maxLength={2000}
            placeholder="Metindeki hatayı veya test sorusuyla ilgili sorunu açıklayın."
          />
          <p className="text-right text-xs text-charcoal-muted">{reportMessage.length}/2000</p>
          {reportError && (
            <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
              {reportError}
            </p>
          )}
        </div>
      </Modal>
      <TeacherContentSubmissionForm
        isOpen={contentSubmissionFormOpen}
        educationLevel={profile?.educationLevel || "middle"}
        onClose={() => setContentSubmissionFormOpen(false)}
        onSubmitted={(title) => {
          setMyContentSubmissions((currentSubmissions) => [
            {
              id: `local-${Date.now()}`,
              title,
              status: "pending_review",
              createdAt: new Date().toISOString(),
            },
            ...currentSubmissions,
          ]);
          setContentNotice("Metin ve testiniz yönetici incelemesine gönderildi.");
        }}
      />
    </main>
  );
}
