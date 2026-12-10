import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";

async function isAdminRequest(request: NextRequest): Promise<boolean> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !adminAuth || !adminDb) return false;

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (decoded.admin === true || decoded.role === "admin") return true;
    const profile = await adminDb.collection("users").doc(decoded.uid).get();
    return profile.data()?.role === "admin";
  } catch (error) {
    console.error("Yönetim istatistikleri admin oturumu doğrulanamadı:", error);
    return false;
  }
}

export async function GET(request: NextRequest) {
  if (!adminAuth || !adminDb) {
    return NextResponse.json(
      { error: "Sunucu Firebase Admin yapılandırması eksik." },
      { status: 503 },
    );
  }

  if (!(await isAdminRequest(request))) {
    return NextResponse.json(
      { error: "Bu işlem için gerçek yönetici oturumu gerekir." },
      { status: 403 },
    );
  }

  try {
    const [users, publishedPassages, draftPassages, modules, activeModules] = await Promise.all([
      adminDb.collection("users").count().get(),
      adminDb.collection("placementExams").where("status", "==", "published").count().get(),
      adminDb.collection("placementExams").where("status", "==", "draft").count().get(),
      adminDb.collection("learningModules").count().get(),
      adminDb.collection("learningModules").where("status", "==", "published").count().get(),
    ]);

    return NextResponse.json({
      stats: {
        totalUsers: users.data().count,
        publishedPassages: publishedPassages.data().count,
        draftPassages: draftPassages.data().count,
        activeModules: activeModules.data().count,
        totalModules: modules.data().count,
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Yönetim istatistikleri yüklenemedi:", error);
    return NextResponse.json(
      { error: "Yönetim istatistikleri Firestore’dan alınamadı." },
      { status: 500 },
    );
  }
}
