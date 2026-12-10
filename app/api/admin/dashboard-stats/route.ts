import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";

async function isAdminRequest(request: NextRequest): Promise<boolean> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return false;

  if (adminAuth && adminDb) {
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      if (decoded.admin === true || decoded.role === "admin") return true;
      const profile = await adminDb.collection("users").doc(decoded.uid).get();
      if (profile.data()?.role === "admin") return true;
    } catch (error) {
      console.warn("Admin SDK token doğrulaması başarısız, Firebase REST yedeği deneniyor:", error);
    }
  }

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!apiKey || !projectId) return false;

  try {
    const identityResponse = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token }),
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!identityResponse.ok) return false;

    const identity = (await identityResponse.json()) as { users?: { localId?: string }[] };
    const uid = identity.users?.[0]?.localId;
    if (!uid) return false;

    const profileResponse = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      },
    );
    if (!profileResponse.ok) return false;

    const profile = (await profileResponse.json()) as {
      fields?: { role?: { stringValue?: string } };
    };
    return profile.fields?.role?.stringValue === "admin";
  } catch (error) {
    console.error("Firebase REST admin oturumu doğrulanamadı:", error);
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
