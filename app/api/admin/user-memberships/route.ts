import { NextRequest, NextResponse } from "next/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";

export const runtime = "nodejs";

async function getAdminId(request: NextRequest): Promise<string | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token || !adminAuth || !adminDb) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const profile = await adminDb.collection("users").doc(decoded.uid).get();
    return profile.data()?.role === "admin" ? decoded.uid : null;
  } catch (error) {
    console.error("Üyelik yönetimi admin oturumu doğrulanamadı:", error);
    return null;
  }
}

export async function GET(request: NextRequest) {
  if (!adminDb || !adminAuth) {
    return NextResponse.json({ error: "Sunucu veritabanı yapılandırılmamış." }, { status: 503 });
  }
  if (!(await getAdminId(request))) {
    return NextResponse.json({ error: "Bu işlem için yönetici yetkisi gerekir." }, { status: 403 });
  }

  try {
    const [membershipSnapshot, classSnapshot] = await Promise.all([
      adminDb.collection("classMemberships").where("status", "==", "active").get(),
      adminDb.collection("classes").get(),
    ]);
    const classNames = new Map(classSnapshot.docs.map((item) => [item.id, String(item.data().name || "Sınıf")]));
    const memberships = membershipSnapshot.docs.map((document) => {
      const membership = document.data();
      return {
        id: document.id,
        userId: String(membership.userId || ""),
        classId: String(membership.classId || ""),
        className: classNames.get(String(membership.classId || "")) || "Sınıf",
        status: "active" as const,
      };
    }).filter((membership) => membership.userId && membership.classId);
    return NextResponse.json({ memberships });
  } catch (error) {
    console.error("Sınıf üyelikleri yönetim için yüklenemedi:", error);
    return NextResponse.json({ error: "Sınıf üyelikleri yüklenemedi." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  if (!adminDb || !adminAuth) {
    return NextResponse.json({ error: "Sunucu veritabanı yapılandırılmamış." }, { status: 503 });
  }
  const adminId = await getAdminId(request);
  if (!adminId) {
    return NextResponse.json({ error: "Bu işlem için yönetici yetkisi gerekir." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const userId = typeof body.userId === "string" ? body.userId.trim() : "";
    if (userId) {
      if (userId === adminId) {
        return NextResponse.json({ error: "Kendi yönetici hesabınızı silemezsiniz." }, { status: 400 });
      }
      const userRef = adminDb.collection("users").doc(userId);
      const userSnapshot = await userRef.get();
      if (!userSnapshot.exists) {
        return NextResponse.json({ error: "Kullanıcı bulunamadı." }, { status: 404 });
      }
      if (userSnapshot.data()?.role === "admin") {
        const adminSnapshot = await adminDb.collection("users").where("role", "==", "admin").get();
        if (adminSnapshot.size <= 1) {
          return NextResponse.json({ error: "Son yönetici hesabı silinemez. Önce başka bir yönetici atayın." }, { status: 409 });
        }
      }
      await adminAuth.deleteUser(userId);
      await userRef.delete();
      return NextResponse.json({ ok: true, userId });
    }

    const membershipId = typeof body.membershipId === "string" ? body.membershipId.trim() : "";
    if (!membershipId) {
      return NextResponse.json({ error: "Üyelik kimliği zorunludur." }, { status: 400 });
    }

    const membershipRef = adminDb.collection("classMemberships").doc(membershipId);
    const snapshot = await membershipRef.get();
    if (!snapshot.exists) {
      return NextResponse.json({ error: "Sınıf üyeliği bulunamadı." }, { status: 404 });
    }
    if (snapshot.data()?.status !== "active") {
      return NextResponse.json({ error: "Sınıf üyeliği zaten kaldırılmış." }, { status: 409 });
    }

    const removedAt = new Date().toISOString();
    await membershipRef.update({ status: "removed", removedAt, removedBy: adminId });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Sınıf üyeliği kaldırılamadı:", error);
    return NextResponse.json({ error: "Sınıf üyeliği kaldırılamadı." }, { status: 500 });
  }
}
