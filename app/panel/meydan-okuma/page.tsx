"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ExerciseRunner, ExerciseResult } from "@/components/activities/ExerciseRunner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { fetchActivities } from "@/lib/services/contentService";
import {
  createChallengeRoom,
  getChallengeParticipants,
  getChallengeResults,
  getChallengeRoomByCode,
  joinChallengeRoom,
  saveChallengeResult,
  updateChallengeRoom,
} from "@/lib/firebase/firestore";
import { Activity, ChallengeParticipant, ChallengeResult, ChallengeRoom, ExerciseKind } from "@/lib/types";
import { Copy, Crown, DoorOpen, Flag, Users } from "lucide-react";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function createRoomCode() {
  return Array.from({ length: 6 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join("");
}

export default function ChallengePage() {
  const { user, profile, loading: authLoading } = useAuth();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [selectedActivityId, setSelectedActivityId] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [room, setRoom] = useState<ChallengeRoom | null>(null);
  const [participants, setParticipants] = useState<ChallengeParticipant[]>([]);
  const [results, setResults] = useState<ChallengeResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const uid = user?.uid || profile?.uid || "";
  const displayName = profile?.displayName || user?.displayName || "Okur";
  const selectedActivity = useMemo(
    () => activities.find((activity) => activity.id === selectedActivityId) || null,
    [activities, selectedActivityId],
  );
  const isHost = room?.hostId === uid;

  useEffect(() => {
    if (authLoading || !uid) return;
    void fetchActivities().then((items) => {
      setActivities(items.filter((item) => item.status === "published" && item.level));
      if (!selectedActivityId && items[0]) setSelectedActivityId(items[0].id);
      setLoading(false);
    }).catch(() => {
      setError("Egzersizler yüklenemedi.");
      setLoading(false);
    });
  }, [authLoading, uid, selectedActivityId]);

  useEffect(() => {
    if (!room) return;
    let active = true;
    const refresh = async () => {
      try {
        const [nextParticipants, nextResults] = await Promise.all([
          getChallengeParticipants(room.id),
          getChallengeResults(room.id),
        ]);
        if (active) {
          setParticipants(nextParticipants);
          setResults(nextResults);
        }
      } catch (refreshError) {
        console.error("Meydan okuma güncellenemedi:", refreshError);
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [room]);

  const enterRoom = async (nextRoom: ChallengeRoom) => {
    await joinChallengeRoom(nextRoom.id, { userId: uid, displayName, joinedAt: new Date().toISOString() });
    setRoom(nextRoom);
    setMessage(`Odaya katıldınız. Kod: ${nextRoom.code}`);
    setError(null);
  };

  const createRoom = async () => {
    if (!selectedActivity) return;
    setBusy(true); setError(null);
    try {
      const createdAt = new Date().toISOString();
      const code = createRoomCode();
      const roomId = await createChallengeRoom({
        code, hostId: uid, hostName: displayName,
        activityId: selectedActivity.id, activityTitle: selectedActivity.title,
        activityKind: selectedActivity.type as ExerciseKind, status: "waiting", createdAt,
      });
      const nextRoom: ChallengeRoom = {
        id: roomId, code, hostId: uid, hostName: displayName,
        activityId: selectedActivity.id, activityTitle: selectedActivity.title,
        activityKind: selectedActivity.type as ExerciseKind, status: "waiting", createdAt,
      };
      await enterRoom(nextRoom);
    } catch (createError) {
      console.error(createError);
      setError("Oda oluşturulamadı. Lütfen tekrar deneyin.");
    } finally { setBusy(false); }
  };

  const joinRoom = async () => {
    setBusy(true); setError(null);
    try {
      const found = await getChallengeRoomByCode(joinCode);
      if (!found || found.status === "finished") throw new Error("Oda bulunamadı veya sona erdi.");
      await enterRoom(found);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "Odaya katılınamadı.");
    } finally { setBusy(false); }
  };

  const startRoom = async () => {
    if (!room || !isHost) return;
    await updateChallengeRoom(room.id, { status: "active", startedAt: new Date().toISOString() });
    setRoom({ ...room, status: "active", startedAt: new Date().toISOString() });
  };

  const completeChallenge = async (result: ExerciseResult) => {
    if (!room) return;
    await saveChallengeResult({
      roomId: room.id, userId: uid, displayName, ...result, completedAt: new Date().toISOString(),
    });
    setMessage("Sonucunuz lider tablosuna eklendi.");
  };

  if (authLoading || loading) return <div className="container mx-auto px-4 py-10 text-center text-charcoal-muted">Meydan okumalar yükleniyor...</div>;
  if (!uid) return <div className="container mx-auto px-4 py-10"><p role="alert" className="rounded-xl bg-amber-50 p-4">Meydan okumaya katılmak için giriş yapın.</p></div>;

  return (
    <div className="container mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <header className="space-y-2"><Badge variant="amber">Çoklu Oyunculu</Badge><h1 className="text-3xl font-extrabold font-serif text-charcoal">Egzersiz Meydan Okuması</h1><p className="text-sm text-charcoal-muted">Bir oda oluşturun veya kodla katılın; aynı egzersizde puanınızı karşılaştırın.</p></header>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">{message}</p>}
      {!room ? <div className="grid gap-5 md:grid-cols-2">
        <Card><CardHeader><CardTitle>Oda oluştur</CardTitle></CardHeader><CardContent className="space-y-4">
          <label className="block text-sm font-semibold">Egzersiz<select value={selectedActivityId} onChange={(event) => setSelectedActivityId(event.target.value)} className="mt-2 w-full rounded-lg border border-sage-300 bg-white p-2">
            {activities.map((activity) => <option key={activity.id} value={activity.id}>{activity.title}</option>)}
          </select></label>
          <Button onClick={() => void createRoom()} disabled={!selectedActivity || busy}><Flag className="mr-2 h-4 w-4" />Oda oluştur ve kod al</Button>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Odaya katıl</CardTitle></CardHeader><CardContent className="space-y-4">
          <input value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} maxLength={6} placeholder="6 haneli oda kodu" className="w-full rounded-lg border border-sage-300 p-2 uppercase" />
          <Button variant="outline" onClick={() => void joinRoom()} disabled={joinCode.length < 6 || busy}><DoorOpen className="mr-2 h-4 w-4" />Koda katıl</Button>
        </CardContent></Card>
      </div> : <div className="space-y-5">
        <Card><CardContent className="flex flex-wrap items-center justify-between gap-4 p-5"><div><Badge variant="amber">Oda kodu</Badge><p className="mt-1 text-3xl font-black tracking-[0.25em] text-brand-900">{room.code}</p></div><Button variant="outline" onClick={() => void navigator.clipboard?.writeText(room.code)}><Copy className="mr-2 h-4 w-4" />Kodu kopyala</Button></CardContent></Card>
        {room.status === "waiting" && <Card><CardContent className="space-y-4 p-5"><p className="flex items-center gap-2 font-semibold"><Users className="h-4 w-4" />Katılımcılar ({participants.length})</p><div className="flex flex-wrap gap-2">{participants.map((participant) => <Badge key={participant.id} variant="outline">{participant.displayName}</Badge>)}</div>{isHost && <Button onClick={() => void startRoom()}>Meydan okumayı başlat</Button>}<p className="text-sm text-charcoal-muted">{isHost ? "Rakipleriniz katılınca başlatabilirsiniz." : "Oda sahibinin başlatması bekleniyor."}</p></CardContent></Card>}
        {room.status === "active" && <ExerciseRunner activity={activities.find((activity) => activity.id === room.activityId)!} onComplete={completeChallenge} />}
        <Card><CardHeader><CardTitle className="flex items-center gap-2"><Crown className="h-5 w-5 text-amber-600" />Lider tablosu</CardTitle></CardHeader><CardContent>{results.length === 0 ? <p className="text-sm text-charcoal-muted">İlk sonuçları bekliyoruz.</p> : <ol className="space-y-2">{results.map((result, index) => <li key={result.id} className="flex items-center justify-between rounded-lg bg-ivory-warm p-3"><span>{index + 1}. {result.displayName}</span><strong>%{result.score}</strong></li>)}</ol>}</CardContent></Card>
      </div>}
    </div>
  );
}
