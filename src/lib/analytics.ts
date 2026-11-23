/**
 * analytics.ts – Fungsi murni untuk kalkulasi analitik dashboard guru (Fase 3).
 * Semua kalkulasi HANYA dari sesi WAJIB (D-01).
 * Tidak ada impor Prisma di sini; data di-pass dari server action/page.
 */

import {
  HARD_TOPIC_THRESHOLD,
  EASY_TOPIC_THRESHOLD,
  WEAK_TOPIC_THRESHOLD,
  WEAK_STUDENT_TOPIC_COUNT,
  LOW_OVERALL_THRESHOLD,
  MIN_ANSWERS_STUDENT_TOPIC,
  MIN_ANSWERS_OVERALL,
  MIN_ANSWERS_TOPIC_COHORT,
} from "@/lib/config";

// ─────────────────────────────────────────────
// Tipe data mentah (dari DB, sudah difilter ke sesi WAJIB)
// ─────────────────────────────────────────────

export interface RawAnswer {
  studentId: number;
  questionId: number;
  topicId: number;
  isCorrect: boolean;
  answeredAt: Date;
}

export interface RawAssessment {
  id: number;
  title: string;
  opensAt: Date | null;
  closesAt: Date | null;
  gradeLevel: number;
  sourceTopicId: number | null;
  topicName: string | null;   // nama materi dari sourceTopic
  pillarCode: string | null;  // kode pilar dari sourceTopic.pillar
}

// ─────────────────────────────────────────────
// Filter periode
// ─────────────────────────────────────────────

export type PeriodFilter =
  | { kind: "days"; days: number }
  | { kind: "all" }
  | { kind: "custom"; from: Date; to: Date };

export function applyPeriodFilter(answeredAt: Date, filter: PeriodFilter, now: Date): boolean {
  if (filter.kind === "all") return true;
  if (filter.kind === "days") {
    const cutoff = new Date(now.getTime() - filter.days * 24 * 60 * 60 * 1000);
    return answeredAt >= cutoff;
  }
  return answeredAt >= filter.from && answeredAt <= filter.to;
}

// ─────────────────────────────────────────────
// D-02: Kategori materi (per materi, semua siswa dalam filter)
// ─────────────────────────────────────────────

export type TopicCategory = "Sulit" | "Sedang" | "Mudah" | "Data belum cukup";

export interface TopicDifficulty {
  topicId: number;
  topicName: string;
  pillarCode: string;
  totalAnswers: number;
  correctAnswers: number;
  accuracy: number | null; // null jika belum cukup data
  category: TopicCategory;
}

export function computeTopicDifficulties(
  answers: RawAnswer[],
  topics: { id: number; name: string; pillarCode: string }[],
): TopicDifficulty[] {
  // Hitung akurasi per topicId dari jawaban yang sudah difilter
  const topicStats = new Map<number, { total: number; correct: number }>();
  for (const a of answers) {
    const s = topicStats.get(a.topicId) ?? { total: 0, correct: 0 };
    s.total++;
    if (a.isCorrect) s.correct++;
    topicStats.set(a.topicId, s);
  }

  return topics.map((t) => {
    const stats = topicStats.get(t.id) ?? { total: 0, correct: 0 };
    if (stats.total < MIN_ANSWERS_TOPIC_COHORT) {
      return {
        topicId: t.id,
        topicName: t.name,
        pillarCode: t.pillarCode,
        totalAnswers: stats.total,
        correctAnswers: stats.correct,
        accuracy: null,
        category: "Data belum cukup" as TopicCategory,
      };
    }
    const accuracy = stats.correct / stats.total;
    let category: TopicCategory;
    if (accuracy < HARD_TOPIC_THRESHOLD) category = "Sulit";
    else if (accuracy < EASY_TOPIC_THRESHOLD) category = "Sedang";
    else category = "Mudah";

    return {
      topicId: t.id,
      topicName: t.name,
      pillarCode: t.pillarCode,
      totalAnswers: stats.total,
      correctAnswers: stats.correct,
      accuracy,
      category,
    };
  }).sort((a, b) => {
    // Urut dari akurasi terendah; Data belum cukup di bawah
    if (a.accuracy === null && b.accuracy === null) return 0;
    if (a.accuracy === null) return 1;
    if (b.accuracy === null) return -1;
    return a.accuracy - b.accuracy;
  });
}

// ─────────────────────────────────────────────
// D-03: Status siswa
// ─────────────────────────────────────────────

export type StudentStatus = "Perlu Pendampingan" | "Pantau" | "Belum Cukup Data" | "Aman";

export interface StudentStatusResult {
  studentId: number;
  status: StudentStatus;
  weakTopics: string[]; // nama materi lemah
  totalAnswers: number;
  correctAnswers: number;
  overallAccuracy: number | null;
}

export function computeStudentStatus(
  studentId: number,
  answers: RawAnswer[], // sudah difilter ke sesi WAJIB + periode + kelas
  topics: { id: number; name: string }[],
): StudentStatusResult {
  const topicMap = new Map(topics.map((t) => [t.id, t.name]));

  // Hitung per topik
  const topicStats = new Map<number, { total: number; correct: number }>();
  let totalAnswers = 0;
  let correctAnswers = 0;

  for (const a of answers) {
    if (a.studentId !== studentId) continue;
    totalAnswers++;
    if (a.isCorrect) correctAnswers++;

    const s = topicStats.get(a.topicId) ?? { total: 0, correct: 0 };
    s.total++;
    if (a.isCorrect) s.correct++;
    topicStats.set(a.topicId, s);
  }

  // Materi lemah: akurasi < 60% dengan >= 3 jawaban
  const weakTopics: string[] = [];
  for (const [topicId, s] of topicStats) {
    if (s.total >= MIN_ANSWERS_STUDENT_TOPIC && s.correct / s.total < WEAK_TOPIC_THRESHOLD) {
      weakTopics.push(topicMap.get(topicId) ?? `Materi #${topicId}`);
    }
  }

  const overallAccuracy = totalAnswers > 0 ? correctAnswers / totalAnswers : null;

  // Belum Cukup Data: tidak ada topik dengan >= 3 jawaban DAN total < 10
  const hasAnyTopicWithMin = [...topicStats.values()].some((s) => s.total >= MIN_ANSWERS_STUDENT_TOPIC);
  if (!hasAnyTopicWithMin && totalAnswers < MIN_ANSWERS_OVERALL) {
    return { studentId, status: "Belum Cukup Data", weakTopics: [], totalAnswers, correctAnswers, overallAccuracy };
  }

  // Perlu Pendampingan: materi lemah >= 2 ATAU (total >= 10 dan akurasi < 50%)
  if (
    weakTopics.length >= WEAK_STUDENT_TOPIC_COUNT ||
    (totalAnswers >= MIN_ANSWERS_OVERALL && overallAccuracy !== null && overallAccuracy < LOW_OVERALL_THRESHOLD)
  ) {
    return { studentId, status: "Perlu Pendampingan", weakTopics, totalAnswers, correctAnswers, overallAccuracy };
  }

  // Pantau: tepat 1 materi lemah
  if (weakTopics.length === 1) {
    return { studentId, status: "Pantau", weakTopics, totalAnswers, correctAnswers, overallAccuracy };
  }

  return { studentId, status: "Aman", weakTopics, totalAnswers, correctAnswers, overallAccuracy };
}

// ─────────────────────────────────────────────
// D-08: KPI
// ─────────────────────────────────────────────

export interface KpiResult {
  totalStudents: number;
  participationRate: number | null; // null jika tidak ada asesmen wajib terbuka di periode
  avgWajibAccuracy: number | null;
  needsAttentionCount: number;
  practiceSessionCount: number;      // jumlah sesi latihan (GUR-10)
  practiceStudentCount: number;      // jumlah siswa yang berlatih (GUR-10)
  openAssessmentCount: number;       // jumlah asesmen wajib terbuka di periode
}

export interface KpiInput {
  totalStudents: number;
  // Sesi WAJIB selesai dalam periode per studentId
  completedWajibSessionsByStudent: Map<number, number[]>; // studentId -> assessmentIds selesai
  // Semua jawaban sesi WAJIB dalam filter
  wajibAnswers: RawAnswer[];
  // Asesmen WAJIB yang opensAt dalam periode filter
  openAssessmentCount: number;
  needsAttentionCount: number;
  // GUR-10: sesi latihan dalam filter (dari kelas guru, semua sesi LATIHAN)
  practiceSessionCount: number;
  practiceStudentCount: number;
}

export function computeKpi(input: KpiInput): KpiResult {
  const {
    totalStudents,
    completedWajibSessionsByStudent,
    wajibAnswers,
    openAssessmentCount,
    needsAttentionCount,
    practiceSessionCount,
    practiceStudentCount,
  } = input;

  // Partisipasi: sesi WAJIB selesai / (asesmen wajib terbuka * jumlah siswa)
  const totalExpected = openAssessmentCount * totalStudents;
  let totalCompleted = 0;
  for (const sessions of completedWajibSessionsByStudent.values()) {
    totalCompleted += sessions.length;
  }
  const participationRate = totalExpected > 0 ? totalCompleted / totalExpected : null;

  // Rata-rata akurasi WAJIB
  const totalWajibAnswers = wajibAnswers.length;
  const correctWajibAnswers = wajibAnswers.filter((a) => a.isCorrect).length;
  const avgWajibAccuracy = totalWajibAnswers > 0 ? correctWajibAnswers / totalWajibAnswers : null;

  return {
    totalStudents,
    participationRate,
    avgWajibAccuracy,
    needsAttentionCount,
    practiceSessionCount,
    practiceStudentCount,
    openAssessmentCount,
  };
}

// ─────────────────────────────────────────────
// D-08: Skor pilar (rata-rata akurasi per pilar)
// ─────────────────────────────────────────────

export interface PillarScore {
  pillarCode: string;
  pillarName: string;
  totalAnswers: number;
  correctAnswers: number;
  accuracy: number | null; // null jika tidak ada data
}

export function computePillarScores(
  answers: RawAnswer[],
  pillars: { code: string; name: string }[],
  topicToPillar: Map<number, string>, // topicId -> pillarCode
): PillarScore[] {
  const pillarStats = new Map<string, { total: number; correct: number }>();

  for (const a of answers) {
    const pillarCode = topicToPillar.get(a.topicId);
    if (!pillarCode) continue;
    const s = pillarStats.get(pillarCode) ?? { total: 0, correct: 0 };
    s.total++;
    if (a.isCorrect) s.correct++;
    pillarStats.set(pillarCode, s);
  }

  return pillars.map((p) => {
    const s = pillarStats.get(p.code) ?? { total: 0, correct: 0 };
    return {
      pillarCode: p.code,
      pillarName: p.name,
      totalAnswers: s.total,
      correctAnswers: s.correct,
      accuracy: s.total > 0 ? s.correct / s.total : null,
    };
  });
}

// ─────────────────────────────────────────────
// D-08: Tren akurasi per asesmen WAJIB
// ─────────────────────────────────────────────

export interface TrendPoint {
  assessmentId: number;
  assessmentTitle: string;
  topicName: string | null;
  opensAt: Date;
  accuracy: number; // 0..1
  participantCount: number;
}

export interface RawAnswerWithSession {
  studentId: number;
  questionId: number;
  topicId: number;
  isCorrect: boolean;
  answeredAt: Date;
  sessionId: number;
  assessmentId: number | null; // dari session.assessmentId
}

export function computeTrendExtended(
  answers: RawAnswerWithSession[],
  assessments: RawAssessment[],
): TrendPoint[] {
  const assessmentStats = new Map<number, { total: number; correct: number; students: Set<number> }>();

  for (const a of answers) {
    if (a.assessmentId === null) continue;
    const s = assessmentStats.get(a.assessmentId) ?? { total: 0, correct: 0, students: new Set() };
    s.total++;
    if (a.isCorrect) s.correct++;
    s.students.add(a.studentId);
    assessmentStats.set(a.assessmentId, s);
  }

  const points: TrendPoint[] = [];
  for (const asm of assessments) {
    if (!asm.opensAt) continue;
    const stats = assessmentStats.get(asm.id);
    if (!stats || stats.total === 0) continue;
    points.push({
      assessmentId: asm.id,
      assessmentTitle: asm.title,
      topicName: asm.topicName,
      opensAt: asm.opensAt,
      accuracy: stats.correct / stats.total,
      participantCount: stats.students.size,
    });
  }

  // Urut berdasarkan opensAt
  return points.sort((a, b) => a.opensAt.getTime() - b.opensAt.getTime());
}

// ─────────────────────────────────────────────
// Decision Support: Distribusi Status Siswa (D-03)
// ─────────────────────────────────────────────

export interface StatusDistributionItem {
  status: StudentStatus;
  count: number;
  percentage: number; // 0..100
}

const STATUS_DISPLAY_ORDER: StudentStatus[] = [
  "Perlu Pendampingan",
  "Pantau",
  "Belum Cukup Data",
  "Aman",
];

/**
 * Menghitung distribusi 4 status siswa (D-03) dari hasil evaluasi sesi WAJIB.
 */
export function computeStatusDistribution(
  statuses: StudentStatus[],
): StatusDistributionItem[] {
  const counts = new Map<StudentStatus, number>();
  for (const status of STATUS_DISPLAY_ORDER) {
    counts.set(status, 0);
  }
  for (const status of statuses) {
    counts.set(status, (counts.get(status) ?? 0) + 1);
  }

  const total = statuses.length;
  return STATUS_DISPLAY_ORDER.map((status) => {
    const count = counts.get(status) ?? 0;
    const percentage = total > 0 ? Math.round((count / total) * 1000) / 10 : 0;
    return { status, count, percentage };
  });
}

// ─────────────────────────────────────────────
// Decision Support: Perbandingan Antar Kelas (D-01, D-03, D-08)
// ─────────────────────────────────────────────

export interface ClassComparisonItem {
  classId: number;
  className: string;
  studentCount: number;
  avgWajibAccuracy: number | null; // 0..1
  participationRate: number | null; // 0..1
  needsAttentionCount: number;
  watchCount: number;
}

/**
 * Membandingkan akurasi WAJIB, partisipasi WAJIB, dan jumlah siswa prioritas antar kelas.
 */
export function computeClassComparison(params: {
  classes: { id: number; name: string }[];
  students: { id: number; classId: number; status: StudentStatus }[];
  wajibAnswers: RawAnswer[];
  completedWajibSessionsByStudent: Map<number, number[]>;
  openAssessmentCount: number;
}): ClassComparisonItem[] {
  const {
    classes,
    students,
    wajibAnswers,
    completedWajibSessionsByStudent,
    openAssessmentCount,
  } = params;

  const studentToClass = new Map<number, number>();
  for (const s of students) {
    studentToClass.set(s.id, s.classId);
  }

  const answerStatsByClass = new Map<number, { total: number; correct: number }>();
  for (const a of wajibAnswers) {
    const classId = studentToClass.get(a.studentId);
    if (classId === undefined) continue;
    const prev = answerStatsByClass.get(classId) ?? { total: 0, correct: 0 };
    prev.total += 1;
    if (a.isCorrect) prev.correct += 1;
    answerStatsByClass.set(classId, prev);
  }

  return classes.map((cls) => {
    const classStudents = students.filter((s) => s.classId === cls.id);
    const studentCount = classStudents.length;

    const totalExpected = openAssessmentCount * studentCount;
    let totalCompleted = 0;
    let needsAttentionCount = 0;
    let watchCount = 0;

    for (const s of classStudents) {
      totalCompleted += completedWajibSessionsByStudent.get(s.id)?.length ?? 0;
      if (s.status === "Perlu Pendampingan") needsAttentionCount += 1;
      else if (s.status === "Pantau") watchCount += 1;
    }

    const ans = answerStatsByClass.get(cls.id);
    const avgWajibAccuracy =
      ans && ans.total > 0 ? ans.correct / ans.total : null;
    const participationRate =
      totalExpected > 0 ? totalCompleted / totalExpected : null;

    return {
      classId: cls.id,
      className: cls.name,
      studentCount,
      avgWajibAccuracy,
      participationRate,
      needsAttentionCount,
      watchCount,
    };
  });
}

// ─────────────────────────────────────────────
// Decision Support: Ringkasan Prioritas Intervensi (D-02, D-03)
// ─────────────────────────────────────────────

export interface PriorityInsight {
  hardTopicsCount: number;
  mediumTopicsCount: number;
  hardestTopic: {
    topicId: number;
    topicName: string;
    accuracy: number;
    category: "Sulit" | "Sedang";
  } | null;
  needsAttentionCount: number;
  watchCount: number;
  noDataCount: number;
  lowestClass: {
    classId: number;
    className: string;
    avgWajibAccuracy: number;
    needsAttentionCount: number;
  } | null;
}

/**
 * Menyusun ringkasan prioritas deterministik berbasis aturan D-02 & D-03.
 */
export function computePriorityInsight(params: {
  topicDifficulties: TopicDifficulty[];
  studentStatuses: StudentStatus[];
  classComparisons: ClassComparisonItem[];
}): PriorityInsight {
  const { topicDifficulties, studentStatuses, classComparisons } = params;

  const hardTopics = topicDifficulties.filter((t) => t.category === "Sulit");
  const mediumTopics = topicDifficulties.filter((t) => t.category === "Sedang");
  const actionableTopics = [...hardTopics, ...mediumTopics].filter(
    (t): t is TopicDifficulty & { accuracy: number; category: "Sulit" | "Sedang" } =>
      t.accuracy !== null,
  );
  actionableTopics.sort((a, b) => a.accuracy - b.accuracy);
  const firstActionable = actionableTopics[0] ?? null;

  let needsAttentionCount = 0;
  let watchCount = 0;
  let noDataCount = 0;
  for (const status of studentStatuses) {
    if (status === "Perlu Pendampingan") needsAttentionCount += 1;
    else if (status === "Pantau") watchCount += 1;
    else if (status === "Belum Cukup Data") noDataCount += 1;
  }

  const classesWithAcc = classComparisons.filter(
    (c): c is ClassComparisonItem & { avgWajibAccuracy: number } =>
      c.avgWajibAccuracy !== null,
  );
  let lowestClass: PriorityInsight["lowestClass"] = null;
  if (classComparisons.length >= 2 && classesWithAcc.length >= 2) {
    const sorted = [...classesWithAcc].sort(
      (a, b) => a.avgWajibAccuracy - b.avgWajibAccuracy,
    );
    const lowest = sorted[0];
    lowestClass = {
      classId: lowest.classId,
      className: lowest.className,
      avgWajibAccuracy: lowest.avgWajibAccuracy,
      needsAttentionCount: lowest.needsAttentionCount,
    };
  }

  return {
    hardTopicsCount: hardTopics.length,
    mediumTopicsCount: mediumTopics.length,
    hardestTopic: firstActionable
      ? {
          topicId: firstActionable.topicId,
          topicName: firstActionable.topicName,
          accuracy: firstActionable.accuracy,
          category: firstActionable.category,
        }
      : null,
    needsAttentionCount,
    watchCount,
    noDataCount,
    lowestClass,
  };
}

// ─────────────────────────────────────────────
// Ekspor CSV helper (D-09)
// ─────────────────────────────────────────────

/** Sanitasi sel CSV: awali dengan ' jika mulai dengan =, +, -, @ (formula injection) */
export function sanitizeCsvCell(value: string): string {
  if (/^[=+\-@]/.test(value)) return `'${value}`;
  return value;
}

/** Buat baris CSV dari array nilai; pisahkan dengan koma, kutip jika ada koma/newline */
export function toCsvRow(values: (string | number | null | undefined)[]): string {
  return values
    .map((v) => {
      const str = v === null || v === undefined ? "" : String(v);
      const sanitized = sanitizeCsvCell(str);
      // Kutip jika ada koma, tanda kutip, atau newline
      if (/[",\n\r]/.test(sanitized)) {
        return `"${sanitized.replace(/"/g, '""')}"`;
      }
      return sanitized;
    })
    .join(",");
}

/** Tambahkan BOM UTF-8 dan gabungkan baris CSV */
export function buildCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const BOM = "\uFEFF";
  const lines = [toCsvRow(headers), ...rows.map(toCsvRow)].join("\r\n");
  return BOM + lines;
}
