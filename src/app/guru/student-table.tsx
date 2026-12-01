"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import type { StudentStatus } from "@/lib/analytics";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface TeacherStudentRow {
  studentId: number;
  name: string;
  className: string;
  status: StudentStatus;
  weakTopics: string[];
  totalAnswers: number;
  overallAccuracy: number | null;
  wajibPoints: number;
  practiceSessions: number;
}

type StatusFilter = "ALL" | StudentStatus;

const STATUS_TABS: {
  key: StatusFilter;
  label: string;
  activeClass: string;
  idleClass: string;
}[] = [
  {
    key: "ALL",
    label: "Semua",
    activeClass: "bg-indigo-900 text-white",
    idleClass: "bg-slate-100 text-slate-700 hover:bg-slate-200/70",
  },
  {
    key: "Perlu Pendampingan",
    label: "Perlu Pendampingan",
    activeClass: "bg-rose-600 text-white",
    idleClass: "bg-rose-50 text-rose-700 hover:bg-rose-100",
  },
  {
    key: "Pantau",
    label: "Pantau",
    activeClass: "bg-amber-500 text-white",
    idleClass: "bg-amber-50 text-amber-800 hover:bg-amber-100",
  },
  {
    key: "Belum Cukup Data",
    label: "Belum Cukup Data",
    activeClass: "bg-slate-700 text-white",
    idleClass: "bg-slate-100 text-slate-600 hover:bg-slate-200/70",
  },
  {
    key: "Aman",
    label: "Aman",
    activeClass: "bg-emerald-600 text-white",
    idleClass: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
  },
];

/**
 * Tabel daftar siswa di dasbor guru dengan filter cepat status D-03,
 * pencarian lokal nama/materi lemah, dan tampilan alasan materi lemah.
 */
export function StudentTableCard({
  students,
  initialSearch = "",
}: {
  students: TeacherStudentRow[];
  initialSearch?: string;
}) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [query, setQuery] = useState(initialSearch);

  const counts = useMemo(() => {
    const map: Record<StatusFilter, number> = {
      ALL: students.length,
      "Perlu Pendampingan": 0,
      Pantau: 0,
      "Belum Cukup Data": 0,
      Aman: 0,
    };
    for (const s of students) {
      map[s.status] += 1;
    }
    return map;
  }, [students]);

  const visibleStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((row) => {
      if (statusFilter !== "ALL" && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.className.toLowerCase().includes(q) ||
        row.status.toLowerCase().includes(q) ||
        row.weakTopics.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [students, statusFilter, query]);

  return (
    <Card
      id="daftar-siswa"
      className="scroll-mt-20 rounded-2xl border-0 bg-white shadow-none"
    >
      <CardHeader className="space-y-3 pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="text-base font-bold text-slate-900">
            Daftar Siswa ({visibleStudents.length}
            {visibleStudents.length !== students.length
              ? ` dari ${students.length}`
              : ""}
            )
          </CardTitle>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari siswa atau materi lemah..."
              aria-label="Cari siswa atau materi lemah"
              className="h-9 w-full rounded-xl bg-slate-100 pr-8 pl-9 text-xs text-slate-900 transition-colors placeholder:text-slate-500 hover:bg-slate-200/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Hapus pencarian siswa"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Filter cepat berdasarkan status D-03 */}
        <div
          role="tablist"
          aria-label="Filter status siswa"
          className="flex flex-wrap items-center gap-2"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(tab.key)}
                className={cn(
                  "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
                  active ? tab.activeClass : tab.idleClass,
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[11px] leading-none tabular-nums",
                    active ? "bg-white/20 text-white" : "bg-white/80",
                  )}
                >
                  {counts[tab.key]}
                </span>
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent>
        {visibleStudents.length === 0 ? (
          <div className="rounded-xl bg-slate-50 p-6 text-center">
            <p className="text-sm font-medium text-slate-700">
              {students.length === 0
                ? "Belum ada siswa."
                : "Tidak ada siswa yang sesuai dengan filter ini."}
            </p>
            {(statusFilter !== "ALL" || query) && (
              <button
                type="button"
                onClick={() => {
                  setStatusFilter("ALL");
                  setQuery("");
                }}
                className="mt-2 inline-flex rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700 shadow-xs transition-colors hover:bg-indigo-50"
              >
                Tampilkan semua siswa
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-medium uppercase tracking-wide text-slate-500">
                  <th className="py-2.5 pr-4 pl-0 text-left whitespace-nowrap">
                    Nama
                  </th>
                  <th className="px-3 py-2.5 text-left whitespace-nowrap">
                    Kelas
                  </th>
                  <th className="px-3 py-2.5 text-left whitespace-nowrap">
                    Status
                  </th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">
                    Jawaban
                  </th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">
                    Akurasi
                  </th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">
                    Poin Wajib
                  </th>
                  <th className="px-3 py-2.5 text-right whitespace-nowrap">
                    Latihan
                  </th>
                  <th className="py-2.5 pr-0 pl-4 text-right whitespace-nowrap">
                    Detail
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleStudents.map((row) => (
                  <tr
                    key={row.studentId}
                    className="border-b border-slate-100/80 transition-colors last:border-0 hover:bg-slate-50"
                  >
                    <td className="max-w-[260px] py-3 pr-4 pl-0 lg:max-w-[340px]">
                      <p className="font-medium text-slate-900">{row.name}</p>
                      {row.weakTopics.length > 0 && (
                        <p
                          title={`Materi lemah: ${row.weakTopics.join(", ")}`}
                          className="mt-0.5 truncate text-xs text-rose-600"
                        >
                          Materi lemah: {row.weakTopics.join(", ")}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-slate-600">
                      {row.className}
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums text-slate-600">
                      {row.totalAnswers}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums text-slate-900">
                      {row.overallAccuracy !== null
                        ? `${(row.overallAccuracy * 100).toFixed(1)}%`
                        : "—"}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums text-slate-900">
                      {row.wajibPoints}
                    </td>
                    <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums text-slate-600">
                      {row.practiceSessions}
                    </td>
                    <td className="py-3 pr-0 pl-4 text-right whitespace-nowrap">
                      <Link href={`/guru/siswa/${row.studentId}`}>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="rounded-lg bg-slate-100 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 active:scale-95"
                        >
                          Lihat
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
