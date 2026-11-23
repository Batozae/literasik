import { Suspense } from "react";
import Link from "next/link";
import { requireStudent } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  calculateLevel,
  LEVEL_THRESHOLDS,
  POINTS_PRACTICE_DAILY_CAP,
} from "@/lib/scoring";
import { isTopicUnlockedForPractice } from "@/lib/assessment-rules";
import { formatWibDateTime, getWibDate } from "@/lib/schedule";
import { startRecommendedPracticeAction } from "@/app/siswa/actions";
import { LiterasikOwl } from "@/components/literasik-owl";
import { StatusBadge, type StatusType } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Trophy,
  Award,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Lock,
  Play,
  Clock,
  Sparkles,
  RotateCcw,
  Footprints,
  Target,
  CalendarCheck,
  Compass,
  Zap,
  Laptop,
  Scale,
  ShieldCheck,
  Globe,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const BADGE_VISUALS: Record<
  string,
  {
    icon: LucideIcon;
    medalBg: string;
    ribbonClass: string;
    cardBg: string;
    dateText: string;
  }
> = {
  LANGKAH_PERTAMA: {
    icon: Footprints,
    medalBg: "bg-linear-to-br from-sky-400 to-sky-600 text-white",
    ribbonClass: "fill-sky-700",
    cardBg: "border-sky-100 bg-sky-50/75 hover:bg-sky-50",
    dateText: "text-sky-700",
  },
  TELITI: {
    icon: Target,
    medalBg: "bg-linear-to-br from-emerald-400 to-emerald-600 text-white",
    ribbonClass: "fill-emerald-700",
    cardBg: "border-emerald-100 bg-emerald-50/75 hover:bg-emerald-50",
    dateText: "text-emerald-700",
  },
  KONSISTEN: {
    icon: CalendarCheck,
    medalBg: "bg-linear-to-br from-amber-300 to-amber-500 text-amber-950",
    ribbonClass: "fill-amber-600",
    cardBg: "border-amber-100 bg-amber-50/75 hover:bg-amber-50",
    dateText: "text-amber-800",
  },
  PENJELAJAH: {
    icon: Compass,
    medalBg: "bg-linear-to-br from-violet-400 to-violet-600 text-white",
    ribbonClass: "fill-violet-700",
    cardBg: "border-violet-100 bg-violet-50/75 hover:bg-violet-50",
    dateText: "text-violet-700",
  },
  RAJIN_BERLATIH: {
    icon: Zap,
    medalBg: "bg-linear-to-br from-orange-400 to-orange-600 text-white",
    ribbonClass: "fill-orange-700",
    cardBg: "border-orange-100 bg-orange-50/75 hover:bg-orange-50",
    dateText: "text-orange-700",
  },
  TUNTAS_KECAKAPAN: {
    icon: Laptop,
    medalBg: "bg-linear-to-br from-indigo-500 to-indigo-700 text-white",
    ribbonClass: "fill-indigo-800",
    cardBg: "border-indigo-100 bg-indigo-50/75 hover:bg-indigo-50",
    dateText: "text-indigo-700",
  },
  TUNTAS_ETIKA: {
    icon: Scale,
    medalBg: "bg-linear-to-br from-teal-400 to-teal-600 text-white",
    ribbonClass: "fill-teal-700",
    cardBg: "border-teal-100 bg-teal-50/75 hover:bg-teal-50",
    dateText: "text-teal-700",
  },
  TUNTAS_KEAMANAN: {
    icon: ShieldCheck,
    medalBg: "bg-linear-to-br from-cyan-400 to-cyan-600 text-white",
    ribbonClass: "fill-cyan-700",
    cardBg: "border-cyan-100 bg-cyan-50/75 hover:bg-cyan-50",
    dateText: "text-cyan-700",
  },
  TUNTAS_BUDAYA: {
    icon: Globe,
    medalBg: "bg-linear-to-br from-rose-400 to-rose-600 text-white",
    ribbonClass: "fill-rose-700",
    cardBg: "border-rose-100 bg-rose-50/75 hover:bg-rose-50",
    dateText: "text-rose-700",
  },
};

const DEFAULT_BADGE_VISUAL = {
  icon: Award,
  medalBg: "bg-linear-to-br from-amber-300 to-amber-500 text-amber-950",
  ribbonClass: "fill-amber-600",
  cardBg: "border-amber-100 bg-amber-50/75 hover:bg-amber-50",
  dateText: "text-amber-800",
};

const PILLAR_VISUALS: Record<
  string,
  {
    icon: LucideIcon;
    barClass: string;
    badgeClass: string;
    iconClass: string;
  }
> = {
  KECAKAPAN: {
    icon: Laptop,
    barClass: "bg-indigo-600",
    badgeClass: "bg-indigo-50 text-indigo-700",
    iconClass: "text-indigo-600",
  },
  ETIKA: {
    icon: Scale,
    barClass: "bg-teal-600",
    badgeClass: "bg-teal-50 text-teal-700",
    iconClass: "text-teal-600",
  },
  KEAMANAN: {
    icon: ShieldCheck,
    barClass: "bg-sky-600",
    badgeClass: "bg-sky-50 text-sky-700",
    iconClass: "text-sky-600",
  },
  BUDAYA: {
    icon: Globe,
    barClass: "bg-violet-600",
    badgeClass: "bg-violet-50 text-violet-700",
    iconClass: "text-violet-600",
  },
};

async function SiswaHomeContent() {
  const user = await requireStudent();
  const now = new Date();

  const [
    profile,
    pointEvents,
    allBadges,
    studentBadges,
    studentSessions,
    pillars,
    finishedWajibAnswers,
  ] = await Promise.all([
    prisma.studentProfile.findUnique({
      where: { userId: user.id },
      include: { class: true },
    }),
    prisma.pointEvent.findMany({
      where: { studentId: user.id },
    }),
    prisma.badge.findMany({
      orderBy: { id: "asc" },
    }),
    prisma.studentBadge.findMany({
      where: { studentId: user.id },
      include: { badge: true },
    }),
    prisma.assessmentSession.findMany({
      where: { studentId: user.id, kind: "WAJIB" },
    }),
    prisma.pillar.findMany({
      orderBy: { id: "asc" },
    }),
    prisma.answer.findMany({
      where: {
        studentId: user.id,
        session: {
          kind: "WAJIB",
          finishedAt: { not: null },
        },
      },
      select: {
        isCorrect: true,
        question: {
          select: {
            topic: {
              select: {
                pillar: { select: { code: true } },
              },
            },
          },
        },
      },
    }),
  ]);

  if (!profile) {
    return (
      <div className="rounded-xl bg-white p-6 text-center text-sm text-slate-600">
        Profil siswa tidak ditemukan.
      </div>
    );
  }

  const totalPoints = pointEvents.reduce((sum, e) => sum + e.points, 0);
  const wajibPoints = pointEvents
    .filter((e) => e.type === "WAJIB_ANSWER" || e.type === "WAJIB_BONUS")
    .reduce((sum, e) => sum + e.points, 0);
  const todayWib = getWibDate(now);
  const todayPracticePoints = pointEvents
    .filter(
      (e) => e.type === "LATIHAN_ANSWER" && getWibDate(e.createdAt) === todayWib,
    )
    .reduce((sum, e) => sum + e.points, 0);
  const dailyPracticePercent = Math.min(
    100,
    Math.round((todayPracticePoints / POINTS_PRACTICE_DAILY_CAP) * 100),
  );
  const levelInfo = calculateLevel(totalPoints);
  const maxLevel = LEVEL_THRESHOLDS.length;
  const practicePoints = Math.max(0, totalPoints - wajibPoints);
  const currentLevelEarnedExp =
    levelInfo.totalPoints - levelInfo.currentLevelThreshold;
  const currentLevelRangeExp =
    levelInfo.nextLevelThreshold !== null
      ? levelInfo.nextLevelThreshold - levelInfo.currentLevelThreshold
      : 0;

  const earnedBadgeMap = new Map(
    studentBadges.map((sb) => [sb.badge.code, sb.awardedAt]),
  );

  const [activeWajibAssessments, recommendedAssessments, gradeTopics] =
    await Promise.all([
      prisma.assessment.findMany({
        where: {
          gradeLevel: profile.class.gradeLevel,
          type: "WAJIB",
          isActive: true,
        },
        include: {
          sourceTopic: { include: { pillar: true } },
          questions: {
            include: {
              question: { include: { topic: { include: { pillar: true } } } },
            },
          },
        },
        orderBy: { opensAt: "asc" },
      }),
      prisma.assessment.findMany({
        where: {
          gradeLevel: profile.class.gradeLevel,
          type: "LATIHAN",
          isActive: true,
          OR: [
            { targetClasses: { none: {} } },
            { targetClasses: { some: { classId: profile.classId } } },
          ],
        },
        include: {
          sourceTopic: { include: { pillar: true } },
          questions: {
            select: { question: { select: { topicId: true } } },
          },
        },
        orderBy: { id: "desc" },
      }),
      prisma.topic.findMany({
        where: { gradeLevel: profile.class.gradeLevel },
        select: {
          id: true,
          questions: { where: { isActive: true }, select: { id: true } },
        },
      }),
    ]);

  // Penguasaan 4 pilar pribadi siswa (murni dari sesi WAJIB selesai, D-01/D-11)
  const pillarStats = new Map<string, { total: number; correct: number }>();
  for (const ans of finishedWajibAnswers) {
    const code = ans.question.topic.pillar.code;
    const prev = pillarStats.get(code) ?? { total: 0, correct: 0 };
    prev.total += 1;
    if (ans.isCorrect) prev.correct += 1;
    pillarStats.set(code, prev);
  }
  const pillarMastery = pillars.map((p) => {
    const stat = pillarStats.get(p.code);
    const accuracyPct =
      stat && stat.total > 0
        ? Math.round((stat.correct / stat.total) * 100)
        : null;
    return {
      code: p.code,
      name: p.name,
      total: stat?.total ?? 0,
      accuracyPct,
    };
  });
  const answeredPillars = pillarMastery.filter(
    (p): p is typeof p & { accuracyPct: number } => p.accuracyPct !== null,
  );
  const weakestPillar =
    answeredPillars.length > 0
      ? [...answeredPillars].sort((a, b) => a.accuracyPct - b.accuracyPct)[0]
      : null;

  // Evaluasi keterbukaan materi latihan sesuai D-04 untuk rekomendasi guru di Beranda
  const unlockedTopicIds = new Set<number>();
  for (const topic of gradeTopics) {
    const relatedWajib = activeWajibAssessments.filter(
      (a) =>
        a.sourceTopicId === topic.id ||
        a.questions.some((q) => q.question.topicId === topic.id),
    );
    if (
      topic.questions.length > 0 &&
      isTopicUnlockedForPractice(relatedWajib, now)
    ) {
      unlockedTopicIds.add(topic.id);
    }
  }
  const visibleRecommendations = recommendedAssessments
    .filter((asm) => {
      if (asm.questions.length === 0) return false;
      const topicIds = [
        ...new Set([
          ...(asm.sourceTopicId ? [asm.sourceTopicId] : []),
          ...asm.questions.map((q) => q.question.topicId),
        ]),
      ];
      return topicIds.every((id) => unlockedTopicIds.has(id));
    })
    .slice(0, 2);

  const remainingBadges = Math.max(0, allBadges.length - studentBadges.length);

  const sessionMap = new Map(studentSessions.map((s) => [s.assessmentId, s]));

  const completedWajibCount = activeWajibAssessments.filter((a) => {
    const s = sessionMap.get(a.id);
    if (s?.finishedAt) return true;
    if (s && a.closesAt && now >= a.closesAt) return true;
    return false;
  }).length;

  const ongoingAssessment = activeWajibAssessments.find((a) => {
    const s = sessionMap.get(a.id);
    if (s?.finishedAt) return false;
    if (!a.opensAt || !a.closesAt) return false;
    return now >= a.opensAt && now < a.closesAt;
  });

  // Ringkasan 3 asesmen wajib terbaru/terdekat untuk panel kiri
  const previewAssessments = [...activeWajibAssessments]
    .reverse()
    .slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Banner Asesmen Sedang Berlangsung (jika ada) */}
      {ongoingAssessment && (
        <div className="relative overflow-hidden rounded-2xl bg-white p-5 pl-6">
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-sky-500" />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-white">
                <Play className="h-5 w-5" />
              </div>
              <div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-sky-700">
                  <Clock className="h-3.5 w-3.5" /> Asesmen Sedang Berlangsung
                </span>
                <h2 className="text-lg font-bold text-slate-900">
                  {ongoingAssessment.title}
                </h2>
                <p className="text-xs text-slate-500">
                  Tutup pada: {formatWibDateTime(ongoingAssessment.closesAt!)}
                </p>
              </div>
            </div>
            <Link
              href={
                sessionMap.get(ongoingAssessment.id)
                  ? `/siswa/sesi/${sessionMap.get(ongoingAssessment.id)!.id}`
                  : `/siswa/asesmen`
              }
            >
              <Button
                size="sm"
                className="w-full gap-1 rounded-xl bg-indigo-900 px-4 font-semibold text-white transition-all hover:bg-indigo-800 active:scale-95 sm:w-auto"
              >
                {sessionMap.get(ongoingAssessment.id)
                  ? "Lanjutkan Pengerjaan"
                  : "Mulai Kerjakan"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Baris 1: 4 Kartu Ringkasan KPI Flat Colorful */}
      <section aria-labelledby="siswa-kpi-heading">
        <h1 id="siswa-kpi-heading" className="sr-only">
          Ringkasan Ruang Belajar {user.name}
        </h1>
        <div className="grid grid-cols-2 gap-2 sm:gap-4 xl:grid-cols-4">
          <Link
            href="#progres-level"
            className="group relative block overflow-hidden rounded-2xl bg-white p-3.5 pl-4.5 transition-colors hover:bg-teal-50/40 active:scale-[0.99] sm:p-4 sm:pl-6"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1.5 bg-teal-500 transition-all group-hover:w-2"
            />
            <div className="flex items-center justify-between gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500 text-white transition-transform group-hover:scale-105 sm:h-12 sm:w-12">
                <Sparkles className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0 text-right">
                <p className="text-xs font-medium text-slate-500">Level Kamu</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 sm:text-2xl">
                  Level {levelInfo.level}
                  <span className="text-xs font-semibold text-slate-400 sm:text-sm">
                    {" "}
                    / {maxLevel}
                  </span>
                </p>
                <p className="truncate text-xs text-slate-500">
                  {levelInfo.nextLevelThreshold !== null
                    ? `${levelInfo.progressPercent}% menuju Level ${levelInfo.level + 1}`
                    : "Level maksimum tercapai"}
                </p>
              </div>
            </div>
          </Link>

          <Link
            href="/siswa/peringkat"
            className="group relative block overflow-hidden rounded-2xl bg-white p-3.5 pl-4.5 transition-colors hover:bg-amber-50/40 active:scale-[0.99] sm:p-4 sm:pl-6"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1.5 bg-amber-400 transition-all group-hover:w-2"
            />
            <div className="flex items-center justify-between gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-slate-950 transition-transform group-hover:scale-105 sm:h-12 sm:w-12">
                <Trophy className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0 text-right">
                <p className="text-xs font-medium text-slate-500">Total Poin</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 sm:text-2xl">
                  {totalPoints}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {wajibPoints} poin peringkat
                </p>
              </div>
            </div>
          </Link>

          <Link
            href="#koleksi-lencana"
            className="group relative block overflow-hidden rounded-2xl bg-white p-3.5 pl-4.5 transition-colors hover:bg-violet-50/40 active:scale-[0.99] sm:p-4 sm:pl-6"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1.5 bg-violet-500 transition-all group-hover:w-2"
            />
            <div className="flex items-center justify-between gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500 text-white transition-transform group-hover:scale-105 sm:h-12 sm:w-12">
                <Award className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0 text-right">
                <p className="text-xs font-medium text-slate-500">Lencana</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 sm:text-2xl">
                  {studentBadges.length} / {allBadges.length}
                </p>
                <p className="truncate text-xs text-slate-500">Lencana terbuka</p>
              </div>
            </div>
          </Link>

          <Link
            href="/siswa/asesmen"
            className="group relative block overflow-hidden rounded-2xl bg-white p-3.5 pl-4.5 transition-colors hover:bg-sky-50/40 active:scale-[0.99] sm:p-4 sm:pl-6"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1.5 bg-sky-500 transition-all group-hover:w-2"
            />
            <div className="flex items-center justify-between gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500 text-white transition-transform group-hover:scale-105 sm:h-12 sm:w-12">
                <BookOpen className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div className="min-w-0 text-right">
                <p className="text-xs font-medium text-slate-500">Asesmen Wajib</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-slate-900 sm:text-2xl">
                  {completedWajibCount} / {activeWajibAssessments.length}
                </p>
                <p className="truncate text-xs text-slate-500">Selesai dikerjakan</p>
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* Baris 2: Kemajuan Level & Jadwal Asesmen Wajib (sejajar 2 kolom) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Kartu Progres Level */}
        <Card
          id="progres-level"
          className="flex h-full scroll-mt-20 flex-col rounded-2xl border-0 bg-white shadow-none"
        >
          <CardHeader className="pb-1">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-bold text-slate-900">
                Kemajuan Level
              </CardTitle>
              <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold tabular-nums text-teal-700">
                Level {levelInfo.level} / {maxLevel}
              </span>
            </div>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center justify-between gap-2 text-xs text-slate-600">
                <span>Progres EXP</span>
                <span className="font-semibold tabular-nums text-slate-900">
                  {levelInfo.nextLevelThreshold !== null
                    ? `${levelInfo.pointsToNext} EXP lagi ke Level ${levelInfo.level + 1}`
                    : `Level Maksimum (${maxLevel})`}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-teal-500 transition-all duration-500"
                  style={{ width: `${levelInfo.progressPercent}%` }}
                />
              </div>

              {/* Detail EXP di bawah bar EXP */}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                <span className="font-semibold text-slate-800">
                  {levelInfo.nextLevelThreshold !== null
                    ? `${levelInfo.totalPoints} / ${levelInfo.nextLevelThreshold} EXP`
                    : `${levelInfo.totalPoints} EXP (Maks. Level ${maxLevel})`}
                </span>
                <span className="text-slate-500">
                  {levelInfo.nextLevelThreshold !== null
                    ? `Level ${levelInfo.level}: ${currentLevelEarnedExp} / ${currentLevelRangeExp} EXP (${levelInfo.progressPercent}%)`
                    : "100% · Level Maksimum"}
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold tabular-nums">
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-700">
                  Asesmen Wajib: {wajibPoints} EXP
                </span>
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-teal-700">
                  Latihan Mandiri: {practicePoints} EXP
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
              <Link
                href="/siswa/latihan"
                className="flex items-center justify-center gap-1.5 rounded-xl bg-teal-50 px-3 py-2.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100"
              >
                <Zap className="h-3.5 w-3.5 text-teal-600" />
                <span>Latihan</span>
              </Link>
              <Link
                href="/siswa/peringkat"
                className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-500" />
                <span>Peringkat</span>
              </Link>
              <Link
                href="/siswa/riwayat"
                className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-50 px-3 py-2.5 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100"
              >
                <RotateCcw className="h-3.5 w-3.5 text-sky-600" />
                <span>Riwayat</span>
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Kartu Ringkasan Jadwal Asesmen Wajib */}
        <Card className="flex h-full flex-col rounded-2xl border-0 bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
            <CardTitle className="text-base font-bold text-slate-900">
              Jadwal Asesmen Wajib
            </CardTitle>
            <Link
              href="/siswa/asesmen"
              className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-600 hover:text-white"
            >
              Lihat Semua
            </Link>
          </CardHeader>
          <CardContent className="flex-1">
            {previewAssessments.length === 0 ? (
              <p className="text-sm text-slate-500">
                Belum ada asesmen wajib untuk angkatanmu.
              </p>
            ) : (
              <div className="space-y-1">
                {previewAssessments.map((a) => {
                  const session = sessionMap.get(a.id);
                  let status: StatusType = "Dijadwalkan";
                  if (
                    session?.finishedAt ||
                    (session && a.closesAt && now >= a.closesAt)
                  ) {
                    status = "Selesai";
                  } else if (session && !session.finishedAt) {
                    status = "Berlangsung";
                  } else if (a.opensAt && a.closesAt) {
                    if (now < a.opensAt) status = "Dijadwalkan";
                    else if (now < a.closesAt) status = "Berlangsung";
                    else status = "Terlewat";
                  }

                  const href =
                    status === "Selesai" && session
                      ? `/siswa/hasil/${session.id}`
                      : status === "Berlangsung" && session
                        ? `/siswa/sesi/${session.id}`
                        : "/siswa/asesmen";

                  return (
                    <Link
                      key={a.id}
                      href={href}
                      className="-mx-3 block rounded-xl px-3 py-2 transition-colors hover:bg-slate-50"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {a.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {a.opensAt ? formatWibDateTime(a.opensAt) : "Segera"}
                          </p>
                        </div>
                        <StatusBadge status={status} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Baris 3: Penguasaan 4 Pilar & Latihan Rekomendasi Guru (sejajar 2 kolom) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Kartu Penguasaan 4 Pilar Pribadi (murni dari sesi WAJIB selesai) */}
        <Card className="flex h-full flex-col rounded-2xl border-0 bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-base font-bold text-slate-900">
              Penguasaan 4 Pilar Kamu
            </CardTitle>
            <Link
              href="/siswa/latihan"
              className="inline-flex items-center rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 transition-colors hover:bg-teal-600 hover:text-white"
            >
              Asah di Latihan
            </Link>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-3">
            <div className="space-y-3">
              {pillarMastery.map((p) => {
                const visual = PILLAR_VISUALS[p.code] ?? PILLAR_VISUALS.KECAKAPAN;
                const PillarIcon = visual.icon;

                return (
                  <div key={p.code} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                        <PillarIcon className={cn("h-3.5 w-3.5", visual.iconClass)} />
                        <span>{p.name}</span>
                      </span>
                      {p.accuracyPct !== null ? (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums",
                            visual.badgeClass,
                          )}
                        >
                          {p.accuracyPct}% ({p.total} soal)
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-400">
                          Belum ada data
                        </span>
                      )}
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          p.accuracyPct !== null ? visual.barClass : "bg-slate-200",
                        )}
                        style={{ width: `${p.accuracyPct ?? 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {weakestPillar && (
              <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
                {weakestPillar.accuracyPct < 80
                  ? `Yuk terus asah pilar ${weakestPillar.name} (${weakestPillar.accuracyPct}%) lewat latihan mandiri agar makin percaya diri!`
                  : `Keren! Semua pilar yang sudah kamu kerjakan berada di atas 80%. Pertahankan konsistensimu!`}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Kartu Rekomendasi Latihan Guru & Kuota Poin Latihan Harian (ASM-05, D-05) */}
        <Card className="flex h-full flex-col rounded-2xl border-0 bg-white shadow-none">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-base font-bold text-slate-900">
              Latihan &amp; Rekomendasi Guru
            </CardTitle>
            <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold tabular-nums text-amber-800">
              {todayPracticePoints} / {POINTS_PRACTICE_DAILY_CAP} poin hari ini
            </span>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-500"
                  style={{ width: `${dailyPracticePercent}%` }}
                />
              </div>

              {visibleRecommendations.length === 0 ? (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-3">
                  <p className="text-xs leading-relaxed text-slate-600">
                    Belum ada rekomendasi khusus dari guru. Kamu tetap bisa
                    berlatih mandiri pada materi yang sudah terbuka!
                  </p>
                  <Link
                    href="/siswa/latihan"
                    className="shrink-0 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-700"
                  >
                    Buka
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  {visibleRecommendations.map((asm) => (
                    <div
                      key={asm.id}
                      className="flex items-center justify-between gap-3 rounded-xl bg-teal-50/70 px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-teal-700">
                          <Sparkles className="h-3 w-3" /> Rekomendasi Guru
                        </span>
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {asm.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {asm.questions.length} soal
                          {asm.sourceTopic
                            ? ` · Pilar ${asm.sourceTopic.pillar.name}`
                            : ""}
                        </p>
                      </div>
                      <form
                        action={startRecommendedPracticeAction.bind(null, asm.id)}
                      >
                        <Button
                          type="submit"
                          size="sm"
                          className="shrink-0 gap-1 rounded-lg bg-teal-600 px-3 text-xs font-semibold text-white hover:bg-teal-700 active:scale-95"
                        >
                          <span>Mulai</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Button>
                      </form>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Link
              href="/siswa/latihan"
              className="inline-flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-teal-50 hover:text-teal-700"
            >
              <span>Lihat semua materi latihan mandiri</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Baris 4: Koleksi 9 Lencana Flat Colorful (lebar penuh, grid 3x3 simetris) */}
      <Card
        id="koleksi-lencana"
        className="scroll-mt-20 rounded-2xl border-0 bg-white shadow-none"
      >
        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-1">
          <CardTitle className="text-base font-bold text-slate-900">
            Koleksi Lencana
          </CardTitle>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            {studentBadges.length} dari {allBadges.length} Terbuka
          </span>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {allBadges.map((badge) => {
              const isEarned = earnedBadgeMap.has(badge.code);
              const awardedAt = earnedBadgeMap.get(badge.code);
              const visual = BADGE_VISUALS[badge.code] ?? DEFAULT_BADGE_VISUAL;
              const BadgeIcon = visual.icon;

              return (
                <div
                  key={badge.id}
                  className={cn(
                    "group flex flex-col items-center rounded-2xl border p-5 text-center transition-all duration-200",
                    isEarned
                      ? `${visual.cardBg} hover:-translate-y-0.5`
                      : "border-dashed border-slate-200 bg-slate-50/90 opacity-80",
                  )}
                >
                  {/* Medali Lencana Fisik (pita kembar + pinggiran ganda + jahitan emboss) */}
                  <div className="relative mb-5 flex flex-col items-center">
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 80 34"
                      className="pointer-events-none absolute -bottom-3.5 h-8 w-20"
                    >
                      <polygon
                        points="18,0 35,0 26,34 15,26 6,31"
                        className={isEarned ? visual.ribbonClass : "fill-slate-300"}
                      />
                      <polygon
                        points="45,0 62,0 74,31 65,26 54,34"
                        className={isEarned ? visual.ribbonClass : "fill-slate-300"}
                      />
                    </svg>

                    <div
                      className={cn(
                        "relative z-10 flex h-16 w-16 items-center justify-center rounded-full ring-4 ring-white transition-transform duration-200 group-hover:scale-105",
                        isEarned
                          ? `${visual.medalBg} shadow-md`
                          : "bg-slate-200 text-slate-400",
                      )}
                    >
                      <div
                        className={cn(
                          "flex h-12 w-12 items-center justify-center rounded-full border-2 border-dashed",
                          isEarned
                            ? "border-white/65 bg-white/15"
                            : "border-slate-300 bg-slate-100/70",
                        )}
                      >
                        <BadgeIcon className="h-6 w-6" />
                      </div>

                      <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white shadow-xs">
                        {isEarned ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <Lock className="h-3 w-3 text-slate-400" />
                        )}
                      </span>
                    </div>
                  </div>

                  <h3
                    className={cn(
                      "text-sm font-bold leading-snug",
                      isEarned ? "text-slate-900" : "text-slate-500",
                    )}
                  >
                    {badge.name}
                  </h3>
                  <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-600">
                    {badge.description}
                  </p>

                  <div className="mt-3">
                    {isEarned && awardedAt ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold shadow-2xs",
                          visual.dateText,
                        )}
                      >
                        Terbuka · {formatWibDateTime(awardedAt)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/75 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                        <Lock className="h-3 w-3" />
                        <span>Terkunci</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Strip penyemangat bersama maskot LiterasikOwl */}
          <div className="relative flex flex-col gap-3 overflow-hidden rounded-2xl bg-indigo-50 p-4 pl-5 sm:flex-row sm:items-center sm:justify-between">
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1.5 bg-indigo-600"
            />
            <div className="flex items-center gap-3.5">
              <LiterasikOwl
                size="sm"
                withBackdrop
                mood={remainingBadges === 0 ? "celebrate" : "happy"}
              />
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-indigo-950">
                  {remainingBadges === 0
                    ? "Semua Lencana Terbuka!"
                    : "Ayo Lengkapi Koleksimu!"}
                </h3>
                <p className="text-xs leading-relaxed text-slate-600">
                  {remainingBadges === 0
                    ? "Hebat! Kamu telah membuka seluruh koleksi lencana Literasik."
                    : `${remainingBadges} lencana lagi menantimu. Terus selesaikan asesmen wajib dan latihan mandiri!`}
                </p>
              </div>
            </div>

            {remainingBadges > 0 && (
              <Link
                href="/siswa/latihan"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-800"
              >
                <span>Mulai Berlatih</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function SiswaHomePage() {
  return (
    <Suspense fallback={<div className="text-sm text-slate-500">Memuat beranda...</div>}>
      <SiswaHomeContent />
    </Suspense>
  );
}
