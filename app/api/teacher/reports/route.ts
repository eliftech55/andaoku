import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";

type Actor = {
  uid: string;
  role: string;
  displayName: string;
  email: string;
};

async function getActor(request: NextRequest): Promise<Actor | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !adminAuth || !adminDb) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const profileSnapshot = await adminDb.collection("users").doc(decoded.uid).get();
    if (!profileSnapshot.exists) return null;
    const profile = profileSnapshot.data() || {};
    return {
      uid: decoded.uid,
      role: typeof profile.role === "string" ? profile.role : "",
      displayName: typeof profile.displayName === "string" ? profile.displayName : "Öğretmen",
      email: typeof profile.email === "string" ? profile.email : "",
    };
  } catch (error) {
    console.error("Öğretmen raporu oturumu doğrulanamadı:", error);
    return null;
  }
}

export async function GET(request: NextRequest) {
  if (!adminDb || !adminAuth) {
    return NextResponse.json({ error: "Sunucu veritabanı yapılandırılmamış." }, { status: 503 });
  }

  const actor = await getActor(request);
  if (!actor || !["admin", "content_manager"].includes(actor.role)) {
    return NextResponse.json({ error: "Bu bildirimleri görüntüleme yetkiniz yok." }, { status: 403 });
  }

  try {
    const snapshot = await adminDb.collection("teacherReports")
      .orderBy("createdAt", "desc")
      .limit(100)
      .get();
    const reports = snapshot.docs.map((document) => ({ id: document.id, ...document.data() }));
    return NextResponse.json({ reports });
  } catch (error) {
    console.error("Öğretmen raporları yüklenemedi:", error);
    return NextResponse.json({ error: "Öğretmen bildirimleri yüklenemedi." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!adminDb || !adminAuth) {
    return NextResponse.json({ error: "Sunucu veritabanı yapılandırılmamış." }, { status: 503 });
  }

  const actor = await getActor(request);
  if (!actor || actor.role !== "teacher") {
    return NextResponse.json({ error: "Öğretmen oturumu doğrulanamadı." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const passageId = typeof body.passageId === "string" ? body.passageId.trim() : "";
    const passageTitle = typeof body.passageTitle === "string" ? body.passageTitle.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!passageId || !passageTitle || message.length < 10 || message.length > 2000) {
      return NextResponse.json(
        { error: "Metin bilgisi ve 10-2000 karakter arasında bir açıklama zorunludur." },
        { status: 400 },
      );
    }

    const createdAt = new Date().toISOString();
    const reportRef = adminDb.collection("teacherReports").doc();
    await reportRef.set({
      teacherId: actor.uid,
      teacherName: actor.displayName,
      teacherEmail: actor.email,
      passageId,
      passageTitle,
      message,
      status: "open",
      createdAt,
      updatedAt: createdAt,
    });

    return NextResponse.json({ id: reportRef.id, status: "open" }, { status: 201 });
  } catch (error) {
    console.error("Öğretmen metin bildirimi kaydedilemedi:", error);
    return NextResponse.json({ error: "Bildirim kaydedilemedi." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!adminDb || !adminAuth) {
    return NextResponse.json({ error: "Sunucu veritabanı yapılandırılmamış." }, { status: 503 });
  }

  const actor = await getActor(request);
  if (!actor || !["admin", "content_manager"].includes(actor.role)) {
    return NextResponse.json({ error: "Bu bildirimi güncelleme yetkiniz yok." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const reportId = typeof body.reportId === "string" ? body.reportId.trim() : "";
    if (!reportId) {
      return NextResponse.json({ error: "Bildirim kimliği zorunludur." }, { status: 400 });
    }
    await adminDb.collection("teacherReports").doc(reportId).update({
      status: "resolved",
      resolvedAt: new Date().toISOString(),
      resolvedBy: actor.uid,
      updatedAt: new Date().toISOString(),
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Öğretmen metin bildirimi güncellenemedi:", error);
    return NextResponse.json({ error: "Bildirim güncellenemedi." }, { status: 500 });
  }
}