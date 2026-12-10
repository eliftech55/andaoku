import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { buildPlacementPackageFromTeacherSubmission } from "@/lib/services/teacherContentModeration";
import { teacherContentSubmissionSchema } from "@/lib/validation/teacherContentSubmission";

export const runtime = "nodejs";

type Actor = { uid: string; role: string; displayName: string; email: string };

async function getActor(request: NextRequest): Promise<Actor | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !adminAuth || !adminDb) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const snapshot = await adminDb.collection("users").doc(decoded.uid).get();
    if (!snapshot.exists) return null;
    const profile = snapshot.data() || {};
    return {
      uid: decoded.uid,
      role: typeof profile.role === "string" ? profile.role : "",
      displayName: typeof profile.displayName === "string" ? profile.displayName : "Kullanıcı",
      email: typeof profile.email === "string" ? profile.email : "",
    };
  } catch (error) {
    console.error("Öğretmen içerik başvurusu oturumu doğrulanamadı:", error);
    return null;
  }
}

function serializeSubmission(
  document: FirebaseFirestore.QueryDocumentSnapshot,
): Record<string, unknown> & { id: string; createdAt?: string } {
  return { id: document.id, ...document.data() } as Record<string, unknown> & {
    id: string;
    createdAt?: string;
  };
}

export async function GET(request: NextRequest) {
  if (!adminAuth || !adminDb) {
    return NextResponse.json({ error: "Sunucu veritabanı yapılandırılmamış." }, { status: 503 });
  }
  const actor = await getActor(request);
  if (!actor) return NextResponse.json({ error: "Oturum doğrulanamadı." }, { status: 401 });

  try {
    let snapshot: FirebaseFirestore.QuerySnapshot;
    if (actor.role === "teacher") {
      snapshot = await adminDb.collection("teacherContentSubmissions")
        .where("teacherId", "==", actor.uid)
        .limit(100)
        .get();
    } else if (["admin", "content_manager"].includes(actor.role)) {
      snapshot = await adminDb.collection("teacherContentSubmissions")
        .where("status", "==", "pending_review")
        .limit(100)
        .get();
    } else {
      return NextResponse.json({ error: "Bu başvuruları görüntüleme yetkiniz yok." }, { status: 403 });
    }

    const submissions = snapshot.docs
      .map(serializeSubmission)
      .sort((left, right) => String(right.createdAt || "").localeCompare(String(left.createdAt || "")));
    return NextResponse.json({ submissions });
  } catch (error) {
    console.error("Öğretmen içerik başvuruları yüklenemedi:", error);
    return NextResponse.json({ error: "İçerik başvuruları yüklenemedi." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!adminAuth || !adminDb) {
    return NextResponse.json({ error: "Sunucu veritabanı yapılandırılmamış." }, { status: 503 });
  }
  const actor = await getActor(request);
  if (!actor || actor.role !== "teacher") {
    return NextResponse.json({ error: "Yalnızca öğretmen hesabı içerik gönderebilir." }, { status: 403 });
  }

  try {
    const parsed = teacherContentSubmissionSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "İçerik bilgilerini kontrol edin." },
        { status: 400 },
      );
    }

    const createdAt = new Date().toISOString();
    const document = await adminDb.collection("teacherContentSubmissions").add({
      ...parsed.data,
      teacherId: actor.uid,
      teacherName: actor.displayName,
      teacherEmail: actor.email,
      status: "pending_review",
      createdAt,
      updatedAt: createdAt,
    });
    return NextResponse.json({ id: document.id, status: "pending_review" }, { status: 201 });
  } catch (error) {
    console.error("Öğretmen içerik başvurusu kaydedilemedi:", error);
    return NextResponse.json({ error: "İçerik başvurusu kaydedilemedi." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!adminAuth || !adminDb) {
    return NextResponse.json({ error: "Sunucu veritabanı yapılandırılmamış." }, { status: 503 });
  }
  const actor = await getActor(request);
  if (!actor || !["admin", "content_manager"].includes(actor.role)) {
    return NextResponse.json({ error: "Yalnızca yönetim içerikleri inceleyebilir." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const submissionId = typeof body.submissionId === "string" ? body.submissionId.trim() : "";
    const action = body.action;
    const reviewerNote = typeof body.reviewerNote === "string" ? body.reviewerNote.trim().slice(0, 1000) : "";
    if (!submissionId || !["approve", "reject"].includes(action)) {
      return NextResponse.json({ error: "Başvuru ve inceleme kararı gereklidir." }, { status: 400 });
    }

    const submissionRef = adminDb.collection("teacherContentSubmissions").doc(submissionId);
    const outcome = await adminDb.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(submissionRef);
      if (!snapshot.exists) throw new Error("Başvuru bulunamadı.");
      const submission = snapshot.data()!;
      if (submission.status !== "pending_review") throw new Error("Bu başvuru daha önce incelenmiş.");

      const reviewedAt = new Date().toISOString();
      let publishedPassageId: string | undefined;
      if (action === "approve") {
        const parsed = teacherContentSubmissionSchema.parse(submission);
        const contentPackage = buildPlacementPackageFromTeacherSubmission(
          parsed,
          submissionId,
          String(submission.teacherId),
          reviewedAt,
        );
        publishedPassageId = contentPackage.passage.id;
        transaction.set(adminDb!.collection("placementPassages").doc(contentPackage.passage.id), contentPackage.passage);
        transaction.set(adminDb!.collection("placementExams").doc(contentPackage.exam.code), contentPackage.exam);
        contentPackage.questions.forEach((question) => {
          transaction.set(adminDb!.collection("placementQuestions").doc(question.id), question);
        });
      }

      transaction.update(submissionRef, {
        status: action === "approve" ? "approved" : "rejected",
        reviewerId: actor.uid,
        reviewerNote,
        reviewedAt,
        updatedAt: reviewedAt,
        ...(publishedPassageId ? { publishedPassageId } : {}),
      });
      return { status: action === "approve" ? "approved" : "rejected", publishedPassageId };
    });

    return NextResponse.json(outcome);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Başvuru incelenemedi.";
    const status = message === "Başvuru bulunamadı." ? 404 : message.includes("daha önce incelenmiş") ? 409 : 400;
    console.error("Öğretmen içerik başvurusu incelenemedi:", error);
    return NextResponse.json({ error: message }, { status });
  }
}