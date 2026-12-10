"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { collection, getCountFromServer, query, where } from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase/client";
import {
  Activity,
  Users,
  FileText,
  Layers,
  Database,
  CheckCircle,
  AlertTriangle,
  MessageSquareText,
} from "lucide-react";

type DashboardStats = {
  totalUsers: number;
  publishedPassages: number;
  draftPassages: number;
  activeModules: number;
  totalModules: number;
};

type TeacherReport = {
  id: string;
  teacherName: string;
  teacherEmail: string;
  passageId: string;
  passageTitle: string;
  message: string;
  status: "open" | "resolved";
  createdAt: string;
};

type TeacherContentSubmission = {
  id: string;
  title: string;
  description: string;
  passageContent: string;
  topic: string;
  genre: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  educationLevel: string;
  questions: {
    questionText: string;
    questionType: string;
    options: { id: string; text: string }[];
    correctOptionId: string;
    explanation: string;
  }[];
  teacherName: string;
  teacherEmail: string;
  createdAt: string;
};

export default function YonetimPaneliPage() {
  const { profile, user, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [teacherReports, setTeacherReports] = useState<TeacherReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [resolvingReportId, setResolvingReportId] = useState<string | null>(null);
  const [contentSubmissions, setContentSubmissions] = useState<TeacherContentSubmission[]>([]);
  const [contentSubmissionsLoading, setContentSubmissionsLoading] = useState(false);
  const [contentSubmissionsError, setContentSubmissionsError] = useState<string | null>(null);
  const [moderatingSubmissionId, setModeratingSubmissionId] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!profile || profile.role !== "admin") {
      setStats(null);
      setFirestoreError(null);
      setIsLoading(false);
      return;
    }

    setStats(null);
    setFirestoreError(null);
    setIsLoading(true);

    if (!isFirebaseConfigured) {
      setFirestoreError("Firebase yapılandırması eksik.");
      setIsLoading(false);
      return;
    }

    let isCurrent = true;

    async function loadDashboardStats() {
      try {
        const [usersCount, publishedPassagesCount, draftPassagesCount, modulesCount, activeModulesCount] = await Promise.all([
          getCountFromServer(collection(db, "users")),
          getCountFromServer(query(collection(db, "placementExams"), where("status", "==", "published"))),
          getCountFromServer(query(collection(db, "placementExams"), where("status", "==", "draft"))),
          getCountFromServer(collection(db, "learningModules")),
          getCountFromServer(query(collection(db, "learningModules"), where("status", "==", "published"))),
        ]);

        if (!isCurrent) return;

        setStats({
          totalUsers: usersCount.data().count,
          publishedPassages: publishedPassagesCount.data().count,
          draftPassages: draftPassagesCount.data().count,
          activeModules: activeModulesCount.data().count,
          totalModules: modulesCount.data().count,
        });
        setFirestoreError(null);
      } catch (error) {
        console.error("Yönetici paneli Firestore verileri yüklenemedi:", error);
        if (isCurrent) {
          setStats(null);
          setFirestoreError(
            "Firestore verileri yüklenemedi. Bağlantıyı ve yönetici erişim kurallarını kontrol edin."
          );
        }
      } finally {
        if (isCurrent) setIsLoading(false);
      }
    }

    void loadDashboardStats();

    return () => {
      isCurrent = false;
    };
  }, [authLoading, profile]);

  useEffect(() => {
    if (authLoading || profile?.role !== "admin" || !user) return;
    let active = true;
    setReportsLoading(true);
    setReportsError(null);

    void (async () => {
      try {
        const response = await fetch("/api/teacher/reports", {
          headers: { Authorization: `Bearer ${await user.getIdToken()}` },
          cache: "no-store",
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Bildirimler yüklenemedi.");
        if (active) setTeacherReports(result.reports || []);
      } catch (error) {
        if (active) setReportsError(error instanceof Error ? error.message : "Bildirimler yüklenemedi.");
      } finally {
        if (active) setReportsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authLoading, profile, user]);

  useEffect(() => {
    if (authLoading || profile?.role !== "admin" || !user) return;
    let active = true;
    setContentSubmissionsLoading(true);
    setContentSubmissionsError(null);

    void (async () => {
      try {
        const response = await fetch("/api/teacher/content-submissions", {
          headers: { Authorization: `Bearer ${await user.getIdToken()}` },
          cache: "no-store",
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "İçerik başvuruları yüklenemedi.");
        if (active) setContentSubmissions(result.submissions || []);
      } catch (error) {
        if (active) setContentSubmissionsError(error instanceof Error ? error.message : "İçerik başvuruları yüklenemedi.");
      } finally {
        if (active) setContentSubmissionsLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [authLoading, profile, user]);

  const resolveTeacherReport = async (reportId: string) => {
    if (!user) return;
    setResolvingReportId(reportId);
    setReportsError(null);
    try {
      const response = await fetch("/api/teacher/reports", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await user.getIdToken()}`,
        },
        body: JSON.stringify({ reportId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Bildirim güncellenemedi.");
      setTeacherReports((reports) => reports.map((report) =>
        report.id === reportId ? { ...report, status: "resolved" } : report
      ));
    } catch (error) {
      setReportsError(error instanceof Error ? error.message : "Bildirim güncellenemedi.");
    } finally {
      setResolvingReportId(null);
    }
  };

  const reviewTeacherSubmission = async (
    submissionId: string,
    action: "approve" | "reject",
  ) => {
    if (!user) return;
    const reviewerNote = action === "reject"
      ? window.prompt("Öğretmene iletilecek düzeltme notu:")?.trim() || ""
      : "";
    if (action === "reject" && !reviewerNote) return;

    setModeratingSubmissionId(submissionId);
    setContentSubmissionsError(null);
    try {
      const response = await fetch("/api/teacher/content-submissions", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${await user.getIdToken()}`,
        },
        body: JSON.stringify({ submissionId, action, reviewerNote }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "İçerik başvurusu incelenemedi.");
      setContentSubmissions((submissions) => submissions.filter((submission) => submission.id !== submissionId));
    } catch (error) {
      setContentSubmissionsError(error instanceof Error ? error.message : "İçerik başvurusu incelenemedi.");
    } finally {
      setModeratingSubmissionId(null);
    }
  };

  const hasAdminAccess = !authLoading && profile?.role === "admin";
  const displayedStats = stats;

  const systemStats = [
    {
      label: "Toplam Kullanıcı",
      val: isLoading || !hasAdminAccess || !displayedStats ? "—" : String(displayedStats.totalUsers),
      change: "Firestore kullanıcı profilleri",
      icon: Users,
    },
    {
      label: "Yayınlanan İçerikler",
      val:
        isLoading || !hasAdminAccess || !displayedStats
          ? "—"
          : String(displayedStats.publishedPassages),
      change:
        isLoading || !hasAdminAccess || !displayedStats
          ? "Yayın durumu Firestore’dan alınır"
          : `${displayedStats.draftPassages} taslak`,
      icon: FileText,
    },
    {
      label: "Aktif Modül",
      val:
        isLoading || !hasAdminAccess || !displayedStats
          ? "—"
          : `${displayedStats.activeModules} / ${displayedStats.totalModules}`,
      change: "Yayınlanan / toplam öğrenme modülü",
      icon: Layers,
    },
    {
      label: "Firestore Durumu",
      val: isLoading
        ? "Kontrol ediliyor"
        : !hasAdminAccess
          ? "Yönetici girişi gerekli"
          : firestoreError
            ? "Bağlantı hatası"
            : "Bağlı",
      change: !hasAdminAccess
        ? "Firestore verileri yönetici oturumu gerektirir"
        : firestoreError || "Kullanıcı, içerik paketi ve modül sorguları başarılı",
      icon: Database,
    },
  ];

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-10 max-w-6xl space-y-8">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-sage-200">
        <div>
          <Badge variant="amber" className="mb-1">Sistem ve Güvenlik</Badge>
          <h1 className="text-3xl font-extrabold font-serif text-charcoal">Yönetici Paneli</h1>
          <p className="text-xs sm:text-sm text-charcoal-muted">
            Platform kullanıcıları, rol atamaları, içerik sürümleri ve güvenlik denetim kayıtları.
          </p>
        </div>

        <div className="flex gap-2">
          <Link href="/yonetim/moduller">
            <Button size="sm" variant="amber">
              <Layers className="mr-1.5 h-4 w-4" /> Modül Yönetimi
            </Button>
          </Link>
          <Link href="/yonetim/egzersizler">
            <Button size="sm" variant="outline">
              <Activity className="mr-1.5 h-4 w-4" /> Egzersiz Yönetimi
            </Button>
          </Link>
          <Link href="/yonetim/icerik">
            <Button size="sm" variant="outline">
              <FileText className="mr-1.5 h-4 w-4" /> İçerik Yönetimi
            </Button>
          </Link>
          <Link href="/yonetim/kullanicilar">
            <Button size="sm" variant="outline">
              <Users className="mr-1.5 h-4 w-4" /> Kullanıcı Yönetimi
            </Button>
          </Link>
          <Link href="/yonetim/arastirma">
            <Button size="sm" variant="amber">
              <Database className="mr-1.5 h-4 w-4" /> Araştırma Portalı
            </Button>
          </Link>
        </div>
      </div>

      {!authLoading && !hasAdminAccess && !isLoading && (
        <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Bu paneldeki verileri görüntülemek için yönetici yetkisi gerekir.
        </div>
      )}

      {/* Firestore'dan yüklenen sistem istatistikleri */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {systemStats.map((st, i) => {
          const Icon = st.icon;
          return (
            <Card key={i} className="border-sage-200">
              <CardContent className="p-5 space-y-1">
                <div className="flex items-center justify-between text-xs text-charcoal-muted">
                  <span>{st.label}</span>
                  <Icon className="h-4 w-4 text-brand-700" />
                </div>
                <div className="text-2xl font-bold font-mono text-charcoal">{st.val}</div>
                <p className={`text-[11px] font-medium ${firestoreError && st.label === "Firestore Durumu" ? "text-red-700" : "text-charcoal-muted"}`}>
                  {st.change}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {firestoreError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {firestoreError}
        </div>
      )}

      {/* Firestore bağlantı kontrolü */}
      <Card className={`border-sage-200 bg-white ${firestoreError ? "border-red-200" : ""}`}>
        <CardHeader>
          <CardTitle className="text-lg font-bold font-serif flex items-center gap-2">
            {isLoading ? (
              <Database className="h-5 w-5 text-brand-700" />
            ) : !hasAdminAccess || firestoreError ? (
              <AlertTriangle className="h-5 w-5 text-red-600" />
            ) : (
              <CheckCircle className="h-5 w-5 text-emerald-600" />
            )}
            Firestore Bağlantı Durumu
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-relaxed text-charcoal-muted">
          <p>
            {isLoading
              ? "Firestore bağlantısı kontrol ediliyor."
              : !hasAdminAccess
                ? "Firestore durumunu görmek için yönetici hesabıyla giriş yapın."
              : firestoreError
                ? firestoreError
                : displayedStats
                  ? `Firestore bağlantısı başarılı. ${displayedStats.totalUsers} kullanıcı, ${displayedStats.publishedPassages} yayınlanmış içerik paketi ve ${displayedStats.activeModules} aktif modül okundu.`
                  : "Firestore verileri yüklenemedi."}
          </p>
          <p className="text-xs">
            Bu gösterge, yönetici hesabıyla yapılan Firestore okumalarının sonucunu belirtir; güvenlik kurallarının kapsamını değerlendirmez.
          </p>
        </CardContent>
      </Card>

      {hasAdminAccess && (
        <section className="space-y-4">
          <header className="flex items-center justify-between gap-3 border-b border-sage-200 pb-3">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-bold font-serif text-charcoal">
                <MessageSquareText className="h-5 w-5 text-brand-700" /> Öğretmen bildirimleri
              </h2>
              <p className="mt-1 text-sm text-charcoal-muted">
                Metin ve testlerle ilgili hata raporları.
              </p>
            </div>
            <Badge variant="amber">
              {teacherReports.filter((report) => report.status === "open").length} açık
            </Badge>
          </header>

          {reportsError && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              {reportsError}
            </p>
          )}
          {reportsLoading ? (
            <p className="py-6 text-center text-sm text-charcoal-muted">Bildirimler yükleniyor...</p>
          ) : teacherReports.length === 0 ? (
            <p className="py-6 text-center text-sm text-charcoal-muted">Henüz öğretmen bildirimi yok.</p>
          ) : (
            <div className="divide-y divide-sage-200 border-y border-sage-200">
              {teacherReports.map((report) => (
                <article key={report.id} className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-charcoal">{report.passageTitle}</h3>
                      <Badge variant={report.status === "open" ? "amber" : "success"}>
                        {report.status === "open" ? "Açık" : "Çözüldü"}
                      </Badge>
                    </div>
                    <p className="text-xs text-charcoal-muted">
                      {report.teacherName}{report.teacherEmail ? ` · ${report.teacherEmail}` : ""} · {new Date(report.createdAt).toLocaleString("tr-TR")}
                    </p>
                    <p className="whitespace-pre-wrap pt-2 text-sm text-charcoal">{report.message}</p>
                  </div>
                  {report.status === "open" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={resolvingReportId === report.id}
                      onClick={() => void resolveTeacherReport(report.id)}
                    >
                      <CheckCircle className="mr-1.5 h-4 w-4" />
                      {resolvingReportId === report.id ? "Kaydediliyor..." : "Çözüldü işaretle"}
                    </Button>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {hasAdminAccess && (
        <section className="space-y-4">
          <header className="flex items-center justify-between gap-3 border-b border-sage-200 pb-3">
            <div>
              <h2 className="text-xl font-bold font-serif text-charcoal">Öğretmen içerik başvuruları</h2>
              <p className="mt-1 text-sm text-charcoal-muted">
                Onaylanan metinler ve testleri yayımlanır; ret durumunda öğretmene not iletilir.
              </p>
            </div>
            <Badge variant="amber">{contentSubmissions.length} bekleyen</Badge>
          </header>

          {contentSubmissionsError && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              {contentSubmissionsError}
            </p>
          )}
          {contentSubmissionsLoading ? (
            <p className="py-6 text-center text-sm text-charcoal-muted">Başvurular yükleniyor...</p>
          ) : contentSubmissions.length === 0 ? (
            <p className="py-6 text-center text-sm text-charcoal-muted">İnceleme bekleyen öğretmen içeriği yok.</p>
          ) : (
            <div className="divide-y divide-sage-200 border-y border-sage-200">
              {contentSubmissions.map((submission) => (
                <article key={submission.id} className="space-y-3 py-4">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-charcoal">{submission.title}</h3>
                      <p className="mt-1 text-xs text-charcoal-muted">
                        {submission.teacherName}{submission.teacherEmail ? ` · ${submission.teacherEmail}` : ""} · {submission.topic} · {submission.difficulty} · {new Date(submission.createdAt).toLocaleString("tr-TR")}
                      </p>
                      <p className="mt-2 text-sm text-charcoal">{submission.description}</p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={moderatingSubmissionId === submission.id}
                        onClick={() => void reviewTeacherSubmission(submission.id, "reject")}
                      >
                        Reddet
                      </Button>
                      <Button
                        size="sm"
                        variant="amber"
                        disabled={moderatingSubmissionId === submission.id}
                        onClick={() => void reviewTeacherSubmission(submission.id, "approve")}
                      >
                        {moderatingSubmissionId === submission.id ? "İşleniyor..." : "Onayla ve yayımla"}
                      </Button>
                    </div>
                  </div>
                  <details className="rounded-lg border border-sage-200 px-3 py-2">
                    <summary className="cursor-pointer text-sm font-medium text-brand-800">
                      Metin ve {submission.questions.length} soruyu incele
                    </summary>
                    <div className="mt-3 space-y-4 border-t border-sage-100 pt-3">
                      <p className="whitespace-pre-wrap text-sm leading-6 text-charcoal">{submission.passageContent}</p>
                      <ol className="space-y-4">
                        {submission.questions.map((question, index) => (
                          <li key={`${submission.id}-${index}`} className="border-t border-sage-100 pt-3">
                            <p className="text-sm font-semibold text-charcoal">{index + 1}. {question.questionText}</p>
                            <ul className="mt-2 grid gap-1 text-sm text-charcoal-muted sm:grid-cols-2">
                              {question.options.map((option) => (
                                <li key={option.id} className={`rounded px-2 py-1.5 ${option.id === question.correctOptionId ? "bg-emerald-50 font-medium text-emerald-900" : "bg-sage-50"}`}>
                                  {option.id}. {option.text}
                                </li>
                              ))}
                            </ul>
                            <p className="mt-1 text-xs text-charcoal-muted">Açıklama: {question.explanation}</p>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </details>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
