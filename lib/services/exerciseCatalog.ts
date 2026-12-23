import { Activity, ExerciseDefinition, ExerciseKind, LearningModule } from "@/lib/types";

export const EXERCISE_LEVELS = [1, 2, 3, 4, 5] as const;

const LEVEL_CONFIGS = [
  { level: 1, label: "Başlangıç", gridSize: 4, seconds: 50, targetCount: 5, sequenceLength: 4, flashDurationMs: 6000 },
  { level: 2, label: "Kolay", gridSize: 5, seconds: 45, targetCount: 7, sequenceLength: 6, flashDurationMs: 5500 },
  { level: 3, label: "Orta", gridSize: 6, seconds: 40, targetCount: 10, sequenceLength: 8, flashDurationMs: 5000 },
  { level: 4, label: "Zor", gridSize: 7, seconds: 35, targetCount: 14, sequenceLength: 10, flashDurationMs: 4500 },
  { level: 5, label: "Uzman", gridSize: 8, seconds: 30, targetCount: 18, sequenceLength: 12, flashDurationMs: 4000 },
] as const;

const EXERCISES: Record<
  ExerciseKind,
  { title: string; description: string; instructions: string; targetSymbol: string }
> = {
  peripheral_vision: {
    title: "Çevresel Görüş",
    description: "Merkez odağı korurken çevredeki hedef sembolleri fark etme çalışması.",
    instructions: "Bakışınızı merkezde tutun; çevrede gördüğünüz hedeflerin tümünü seçin.",
    targetSymbol: "●",
  },
  target_scan: {
    title: "Hedef ve Harf Tarama",
    description: "Karışık sembol ve harfler arasından hedefleri hızlı ve doğru bulma çalışması.",
    instructions: "Izgaradaki hedef sembollerin tümünü süre bitmeden seçin.",
    targetSymbol: "A",
  },
  eye_saccade: {
    title: "Göz Sıçraması",
    description: "Görüşü farklı noktalara kontrollü biçimde taşıma ve hedef sırasını izleme çalışması.",
    instructions: "Sarı noktayı gözlerinizle bulun, o noktaya tıklayın ve bir sonraki sarı noktaya geçin. Noktalar rastgele sıradadır; başınızı sabit tutup yalnızca gözlerinizi hızlı ve kontrollü biçimde hareket ettirin.",
    targetSymbol: "●",
  },
  flash_words: {
    title: "Flaş Kelime Tanıma",
    description: "Kısa süre gösterilen kelime grubunu akılda tutup listede olmayan kelimeyi bulma çalışması.",
    instructions: "Gösterilen kelimeleri aklınızda tutun. Liste gizlendiğinde, az önceki kelimelerden biri olmayan kelimeyi seçin. Seviyeler ilerledikçe kelime sayısı artar.",
    targetSymbol: "",
  },
  point_tracking: {
    title: "Çizgi Takibi",
    description: "Belirlenen süre içinde fareyle soluk renkli çizgiyi takip ederek çizme çalışması.",
    instructions: "Fareyi basılı tutarak soluk renkli çizginin üzerinden ilerleyin ve çizgiyi süre dolmadan tamamlayın.",
    targetSymbol: "",
  },
  infinity_tracking: {
    title: "Labirent Takibi",
    description: "Daireyi dairesel ve labirent benzeri bir yol üzerinde doğru sırayla ilerletme çalışması.",
    instructions: "Daireyi sıradaki yol noktasına tıklayarak aynı patikada ilerletin. Yanlış seçimler hata sayılır; seviyeler ilerledikçe yol uzar.",
    targetSymbol: "●",
  },
  chunk_reading: {
    title: "Kelime Grubu Flaş",
    description: "Kelimeleri tek tek yerine anlamlı gruplar hâlinde algılama çalışması.",
    instructions: "Kısa süre gösterilen kelime grubunu okuyun. Grup gizlendiğinde, az önce gördüğünüz kelimeleri aynı grup içinde bulup seçin.",
    targetSymbol: "",
  },
  pacer_reading: {
    title: "Rehberli Satır Takibi",
    description: "Metin üzerinde düzenli hızda ilerleyen vurguyu takip etme çalışması.",
    instructions: "Vurgulanan kelime veya kelime grubunu geriye dönmeden takip edin.",
    targetSymbol: "",
  },
  schulte_table: {
    title: "Schulte Tablosu",
    description: "Türk alfabesindeki harfleri sırayla bularak görsel tarama ve odaklanma çalışması.",
    instructions: "Tablodaki Türkçe harfleri Türk alfabesi sırasına göre (A, B, C, Ç, D, ...) süre bitmeden seçin.",
    targetSymbol: "",
  },
  regression_prevention: {
    title: "Geri Dönüşü Engelleme",
    description: "Okuma sırasında geriye dönmeden ilerlemeyi destekleyen çalışma.",
    instructions: "Vurguyu takip edin; geride kalan kelimeler silikleşirken metni ileri doğru okuyun.",
    targetSymbol: "",
  },
  digit_memory: {
    title: "Rakam Dizisi Hafızası",
    description: "Rastgele sayı dizilerini kısa süreli bellekte tutma çalışması.",
    instructions: "Görünen sayı dizisini kaybolduktan sonra doğru sırayla girin.",
    targetSymbol: "",
  },
  word_memory: {
    title: "Kelime Listesi Hatırlama",
    description: "Farklı Türkçe kelimeleri kısa süreli bellekte tutma çalışması.",
    instructions: "Gösterilen kelimeleri hatırlayıp her kelimeyi ayrı metin kutusuna, gösterilen sırayla yazın.",
    targetSymbol: "",
  },
  matching_cards: {
    title: "Eşleştirme Kartları",
    description: "Kart çiftlerini konumlarıyla hatırlama ve eşleştirme çalışması.",
    instructions: "Kartları ikişer açın ve aynı çiftleri mümkün olduğunca az hamlede bulun.",
    targetSymbol: "",
  },
  sequence_memory: {
    title: "Görsel Sıra Hafızası",
    description: "Işık dizilerini aynı sırayla tekrarlayarak çalışma belleğini geliştirme.",
    instructions: "Yanan kutuları aynı sırayla seçin; her başarılı turda dizi uzar.",
    targetSymbol: "",
  },
  passage_memory: {
    title: "Metin Parçası Hatırlama",
    description: "Farklı kısa metinleri okuyup ana bilgileri hatırlama çalışması.",
    instructions: "Metin parçalarını ve doğru sıralarını hatırlayın; parçalar gizlendikten sonra doğru sıraya sürükleyin.",
    targetSymbol: "",
  },
  memory_palace: {
    title: "Hafıza Sarayı",
    description: "Kelimeleri ve nesneleri konumlarıyla ilişkilendirme çalışması.",
    instructions: "Kelimeleri tabloda gösterildiği yerleriyle hatırlayın; süre bitince kelimeleri doğru hücrelere sürükleyin.",
    targetSymbol: "",
  },
  n_back: {
    title: "Çift Görev Hafızası",
    description: "Güncel uyaranı önceki uyaranlarla karşılaştırarak çalışma belleğini geliştirme.",
    instructions: "Konumun veya harfin N adım önceki uyaranla eşleşip eşleşmediğini seçin.",
    targetSymbol: "",
  },
  visual_change: {
    title: "Neyin Değişti?",
    description: "Görsel düzen içindeki küçük değişiklikleri fark etme çalışması.",
    instructions: "İki görsel arasındaki değişen nesneyi seçin.",
    targetSymbol: "",
  },
};

export const REMOVED_EXERCISE_KINDS: ExerciseKind[] = [
  "infinity_tracking",
  "chunk_reading",
  "pacer_reading",
  "n_back",
  "regression_prevention",
];

export const EXERCISE_KINDS_BY_DIFFICULTY: Record<
  "beginner" | "intermediate" | "advanced",
  ExerciseKind[]
> = {
  beginner: ["peripheral_vision", "target_scan", "eye_saccade", "flash_words", "point_tracking"],
  intermediate: ["schulte_table", "digit_memory", "word_memory", "matching_cards", "sequence_memory"],
  advanced: ["passage_memory", "memory_palace", "visual_change"],
};

export const AVAILABLE_EXERCISE_KINDS: ExerciseKind[] = [
  ...EXERCISE_KINDS_BY_DIFFICULTY.beginner,
  ...EXERCISE_KINDS_BY_DIFFICULTY.intermediate,
  ...EXERCISE_KINDS_BY_DIFFICULTY.advanced,
];

export const BUILT_IN_EXERCISE_DEFINITIONS: ExerciseDefinition[] = (
  Object.keys(EXERCISES) as ExerciseKind[]
).flatMap((kind) =>
  REMOVED_EXERCISE_KINDS.includes(kind) ? [] :
  LEVEL_CONFIGS.map((level) => {
    const exercise = EXERCISES[kind];
    return {
      id: `${kind}-level-${level.level}`,
      kind,
      level: level.level as 1 | 2 | 3 | 4 | 5,
      title: `${exercise.title} — Seviye ${level.level} (${level.label})`,
      description: exercise.description,
      instructions: exercise.instructions,
      config: {
        gridSize: level.gridSize,
        targetCount: level.targetCount,
        timeLimitSeconds: kind === "memory_palace" ? 75 : level.seconds,
        sequenceLength: level.sequenceLength,
        flashDurationMs: level.flashDurationMs,
        targetSymbol: exercise.targetSymbol,
      },
      status: "published" as const,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };
  })
);

export interface ExerciseAssignmentOption {
  id: ExerciseKind;
  title: string;
  activityIds: string[];
}

export function buildExerciseAssignmentOptions(
  activities: Pick<Activity, "id" | "moduleId" | "title" | "type" | "level">[],
  modules: Pick<LearningModule, "id" | "order">[]
): ExerciseAssignmentOption[] {
  const moduleOrder = new Map(modules.map((module) => [module.id, module.order]));
  const groups = new Map<ExerciseKind, { title: string; levels: Map<number, string> }>();
  const orderedActivities = [...activities].sort(
    (left, right) =>
      (moduleOrder.get(left.moduleId) ?? Number.MAX_SAFE_INTEGER) -
        (moduleOrder.get(right.moduleId) ?? Number.MAX_SAFE_INTEGER) ||
      (left.level ?? 0) - (right.level ?? 0)
  );

  for (const activity of orderedActivities) {
    if (
      !Number.isInteger(activity.level) ||
      activity.level! < 1 ||
      activity.level! > 5 ||
      !AVAILABLE_EXERCISE_KINDS.includes(activity.type as ExerciseKind)
    ) {
      continue;
    }

    const kind = activity.type as ExerciseKind;
    const group = groups.get(kind) || {
      title: activity.title.replace(/\s+—\s+Seviye\s+\d+.*$/, ""),
      levels: new Map<number, string>(),
    };
    if (!group.levels.has(activity.level!)) group.levels.set(activity.level!, activity.id);
    groups.set(kind, group);
  }

  return Array.from(groups.entries())
    .filter(([, group]) => [1, 2, 3, 4, 5].every((level) => group.levels.has(level)))
    .map(([id, group]) => ({
      id,
      title: group.title,
      activityIds: [1, 2, 3, 4, 5].map((level) => group.levels.get(level)!),
    }))
    .sort((left, right) => left.title.localeCompare(right.title, "tr"));
}
