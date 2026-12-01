"use client";

import { useState } from "react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  ReferenceLine,
  PieChart,
  Pie,
} from "recharts";
import type {
  ClassComparisonItem,
  StatusDistributionItem,
} from "@/lib/analytics";

const DARK_TOOLTIP_STYLE = {
  borderRadius: "10px",
  border: "none",
  backgroundColor: "#0F172A",
  color: "#FFFFFF",
  fontSize: "12px",
} as const;

// ─── Warna pilar sesuai DESIGN.md ────────────────────────────────────────────
const PILLAR_COLORS: Record<string, string> = {
  KECAKAPAN: "#4338CA", // indigo-700
  ETIKA: "#4F46E5", // indigo-600
  KEAMANAN: "#6366F1", // indigo-500
  BUDAYA: "#818CF8", // indigo-400
};

const PILLAR_DOT_CLASSES: Record<string, string> = {
  KECAKAPAN: "bg-indigo-700",
  ETIKA: "bg-indigo-600",
  KEAMANAN: "bg-indigo-500",
  BUDAYA: "bg-indigo-400",
};

// ─── Grafik Skor Pilar (Flat & Interaktif: Legenda Kiri + Batang Kanan) ─────

interface PillarScore {
  pillarCode: string;
  pillarName: string;
  accuracy: number | null;
  totalAnswers?: number;
}

export function PillarChart({ scores }: { scores: PillarScore[] }) {
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const hasData = scores.some((s) => s.accuracy !== null);

  if (!scores.length || !hasData) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl bg-slate-50">
        <p className="text-sm text-slate-500">Belum ada data untuk periode ini.</p>
      </div>
    );
  }

  const data = scores.map((s) => ({
    name: s.pillarName,
    code: s.pillarCode,
    akurasi: s.accuracy !== null ? Math.round(s.accuracy * 100) : 0,
    hasValue: s.accuracy !== null,
    totalAnswers: s.totalAnswers ?? 0,
  }));

  return (
    <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-12">
      {/* Legenda interaktif di kiri */}
      <div className="space-y-1 md:col-span-5">
        {scores.map((s) => {
          const pct =
            s.accuracy !== null
              ? `${Math.round(s.accuracy * 100)}%`
              : "Belum ada data";
          const dotClass = PILLAR_DOT_CLASSES[s.pillarCode] ?? "bg-indigo-600";
          const isSelected = activeCode === s.pillarCode;
          const isDimmed = activeCode !== null && !isSelected;

          return (
            <button
              key={s.pillarCode}
              type="button"
              onClick={() =>
                setActiveCode((prev) =>
                  prev === s.pillarCode ? null : s.pillarCode,
                )
              }
              onMouseEnter={() => setActiveCode(s.pillarCode)}
              onMouseLeave={() => setActiveCode(null)}
              className={`flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isSelected
                  ? "bg-slate-100"
                  : isDimmed
                    ? "opacity-50 hover:bg-slate-50 hover:opacity-100"
                    : "hover:bg-slate-50"
              }`}
            >
              <span
                className={`mt-1 h-3.5 w-3.5 shrink-0 rounded-full transition-transform duration-150 ${dotClass} ${
                  isSelected ? "scale-110" : ""
                }`}
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">
                  {s.pillarName}
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {s.accuracy !== null
                    ? `Akurasi ${pct}: ${s.totalAnswers ?? 0} jawaban`
                    : "Belum ada data"}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Grafik batang di kanan */}
      <div className="md:col-span-7">
        <ResponsiveContainer width="100%" height={215}>
          <BarChart
            data={data}
            margin={{ top: 14, right: 8, left: -16, bottom: 0 }}
            barSize={32}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              vertical={false}
              stroke="#E2E8F0"
            />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: "#475569" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              tickFormatter={(v) => `${v}`}
              tick={{ fontSize: 11, fill: "#64748B" }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: "#F1F5F9" }}
              formatter={(value: number, _name, item) => [
                item?.payload?.hasValue ? `${value}%` : "Belum ada data",
                "Akurasi",
              ]}
              contentStyle={DARK_TOOLTIP_STYLE}
              itemStyle={{ color: "#FFFFFF" }}
              labelStyle={{ color: "#CBD5E1", fontWeight: 600 }}
            />
            <Bar dataKey="akurasi" radius={[8, 8, 0, 0]}>
              {data.map((entry) => {
                const isDimmed =
                  activeCode !== null && activeCode !== entry.code;
                return (
                  <Cell
                    key={entry.code}
                    fill={
                      entry.hasValue
                        ? (PILLAR_COLORS[entry.code] ?? "#4F46E5")
                        : "#E2E8F0"
                    }
                    fillOpacity={isDimmed ? 0.25 : 1}
                    className="cursor-pointer transition-opacity duration-150"
                    onClick={() =>
                      setActiveCode((prev) =>
                        prev === entry.code ? null : entry.code,
                      )
                    }
                  />
                );
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ─── Grafik Tren ─────────────────────────────────────────────────────────────

interface TrendPoint {
  assessmentId: number;
  assessmentTitle: string;
  topicName: string | null;
  opensAt: string; // ISO string (sudah diserialisasi dari Date)
  accuracy: number;
  participantCount: number;
}

function wrapAxisLabel(
  text: string,
  maxCharsPerLine = 14,
  maxLines = 2,
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxCharsPerLine) {
      current = candidate;
      continue;
    }

    if (lines.length === maxLines - 1) {
      const remaining = current ? `${current} ${word}` : word;
      const truncated =
        remaining.length > maxCharsPerLine
          ? `${remaining.slice(0, maxCharsPerLine - 1).trimEnd()}…`
          : remaining;
      lines.push(truncated);
      return lines;
    }

    if (current) {
      lines.push(current);
      current = word;
    } else {
      lines.push(`${word.slice(0, maxCharsPerLine - 1)}…`);
      current = "";
    }
  }

  if (current) {
    lines.push(
      current.length > maxCharsPerLine
        ? `${current.slice(0, maxCharsPerLine - 1).trimEnd()}…`
        : current,
    );
  }

  return lines.slice(0, maxLines);
}

interface CustomXAxisTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string };
}

function TrendXAxisTick({ x = 0, y = 0, payload }: CustomXAxisTickProps) {
  const raw = String(payload?.value ?? "");
  const lines = wrapAxisLabel(raw, 14, 2);

  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={0}
        y={0}
        dy={12}
        textAnchor="middle"
        fill="#475569"
        fontSize={10.5}
      >
        {lines.map((line, index) => (
          <tspan key={index} x={0} dy={index === 0 ? 0 : 13}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

export function TrendChart({ points }: { points: TrendPoint[] }) {
  if (!points.length) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl bg-slate-50">
        <p className="text-sm text-slate-500">
          Belum ada data tren untuk periode ini.
        </p>
      </div>
    );
  }

  const data = points.map((p) => ({
    name: p.topicName ?? p.assessmentTitle,
    akurasi: Math.round(p.accuracy * 100),
    peserta: p.participantCount,
    tanggal: new Date(p.opensAt).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
    }),
  }));

  return (
    <div className="space-y-2">
      <ResponsiveContainer width="100%" height={235}>
        <LineChart
          data={data}
          margin={{ top: 12, right: 24, left: -8, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis
            dataKey="name"
            tick={<TrendXAxisTick />}
            interval={0}
            padding={{ left: 28, right: 28 }}
            height={44}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 11, fill: "#64748B" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={(value: number, name: string) => [
              name === "akurasi" ? `${value}%` : value,
              name === "akurasi" ? "Akurasi" : "Peserta",
            ]}
            labelFormatter={(label, payload) => {
              const tanggal = payload?.[0]?.payload?.tanggal;
              return tanggal ? `Materi: ${label} (${tanggal})` : `Materi: ${label}`;
            }}
            contentStyle={DARK_TOOLTIP_STYLE}
            itemStyle={{ color: "#FFFFFF" }}
            labelStyle={{ color: "#CBD5E1", fontWeight: 600 }}
          />
          <ReferenceLine
            y={60}
            stroke="#FB7185"
            strokeDasharray="4 4"
            label={{
              value: "60%",
              position: "insideTopRight",
              fontSize: 10,
              fill: "#FB7185",
            }}
          />
          <ReferenceLine
            y={80}
            stroke="#34D399"
            strokeDasharray="4 4"
            label={{
              value: "80%",
              position: "insideTopRight",
              fontSize: 10,
              fill: "#34D399",
            }}
          />
          <Line
            type="monotone"
            dataKey="akurasi"
            stroke="#4F46E5"
            strokeWidth={2.5}
            dot={{ r: 4, fill: "#4F46E5" }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
      <p className="text-xs text-slate-500">
        ⚠ Setiap titik adalah materi yang berbeda. Perbedaan skor antar titik dipengaruhi
        tingkat kesulitan materi, bukan hanya perkembangan siswa.
      </p>
    </div>
  );
}

// ─── Grafik Distribusi Status Siswa (D-03) ───────────────────────────────────

const STATUS_META: Record<
  StatusDistributionItem["status"],
  { fill: string; dotClass: string; badgeClass: string }
> = {
  "Perlu Pendampingan": {
    fill: "#E11D48", // rose-600
    dotClass: "bg-rose-500",
    badgeClass: "text-rose-700",
  },
  Pantau: {
    fill: "#F59E0B", // amber-500
    dotClass: "bg-amber-400",
    badgeClass: "text-amber-700",
  },
  "Belum Cukup Data": {
    fill: "#94A3B8", // slate-400
    dotClass: "bg-slate-400",
    badgeClass: "text-slate-600",
  },
  Aman: {
    fill: "#10B981", // emerald-500
    dotClass: "bg-emerald-500",
    badgeClass: "text-emerald-700",
  },
};

/**
 * Diagram donat interaktif proporsi 4 status siswa (D-03) berdasarkan sesi WAJIB.
 */
export function StatusDistributionChart({
  items,
}: {
  items: StatusDistributionItem[];
}) {
  const [activeStatus, setActiveStatus] = useState<string | null>(null);
  const totalStudents = items.reduce((sum, item) => sum + item.count, 0);

  if (totalStudents === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl bg-slate-50">
        <p className="text-sm text-slate-500">Belum ada data untuk periode ini.</p>
      </div>
    );
  }

  const nonZeroItems = items.filter((i) => i.count > 0);
  const activeItem = activeStatus
    ? items.find((i) => i.status === activeStatus)
    : null;

  return (
    <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-12">
      <div className="relative mx-auto h-40 w-40 sm:col-span-5">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={nonZeroItems}
              dataKey="count"
              nameKey="status"
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={70}
              paddingAngle={nonZeroItems.length > 1 ? 2 : 0}
              stroke="none"
            >
              {nonZeroItems.map((entry) => {
                const isDimmed =
                  activeStatus !== null && activeStatus !== entry.status;
                return (
                  <Cell
                    key={entry.status}
                    fill={STATUS_META[entry.status].fill}
                    fillOpacity={isDimmed ? 0.25 : 1}
                    className="cursor-pointer transition-opacity duration-150"
                    onMouseEnter={() => setActiveStatus(entry.status)}
                    onMouseLeave={() => setActiveStatus(null)}
                    onClick={() =>
                      setActiveStatus((prev) =>
                        prev === entry.status ? null : entry.status,
                      )
                    }
                  />
                );
              })}
            </Pie>
            <Tooltip
              formatter={(value: number, name: string) => [
                `${value} siswa (${Math.round((value / totalStudents) * 1000) / 10}%)`,
                name,
              ]}
              contentStyle={DARK_TOOLTIP_STYLE}
              itemStyle={{ color: "#FFFFFF" }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-2xl font-bold tabular-nums text-slate-900">
            {activeItem ? activeItem.count : totalStudents}
          </span>
          <span className="max-w-[90px] truncate text-[11px] font-medium text-slate-500">
            {activeItem ? `${activeItem.percentage}%` : "Total Siswa"}
          </span>
        </div>
      </div>

      <div className="space-y-1.5 sm:col-span-7">
        {items.map((item) => {
          const meta = STATUS_META[item.status];
          const isSelected = activeStatus === item.status;
          const isDimmed = activeStatus !== null && !isSelected;

          return (
            <button
              key={item.status}
              type="button"
              onMouseEnter={() => setActiveStatus(item.status)}
              onMouseLeave={() => setActiveStatus(null)}
              onClick={() =>
                setActiveStatus((prev) =>
                  prev === item.status ? null : item.status,
                )
              }
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isSelected
                  ? "bg-slate-100"
                  : isDimmed
                    ? "opacity-50 hover:bg-slate-50 hover:opacity-100"
                    : "hover:bg-slate-50"
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`h-3 w-3 shrink-0 rounded-full ${meta.dotClass}`}
                />
                <span className="truncate text-xs font-semibold text-slate-800 sm:text-sm">
                  {item.status}
                </span>
              </div>
              <div className="flex shrink-0 items-baseline gap-1.5 tabular-nums">
                <span className={`text-sm font-bold ${meta.badgeClass}`}>
                  {item.count}
                </span>
                <span className="text-xs text-slate-500">
                  ({item.percentage}%)
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Grafik Perbandingan Antar Kelas (D-01, D-08) ────────────────────────────

/**
 * Diagram batang berkelompok membandingkan akurasi & partisipasi WAJIB antar kelas.
 */
export function ClassComparisonChart({
  items,
  isSingleClassFilter = false,
}: {
  items: ClassComparisonItem[];
  isSingleClassFilter?: boolean;
}) {
  const hasData = items.some(
    (item) => item.avgWajibAccuracy !== null || item.participationRate !== null,
  );

  if (!items.length || !hasData) {
    return (
      <div className="flex h-52 items-center justify-center rounded-xl bg-slate-50">
        <p className="text-sm text-slate-500">Belum ada data untuk periode ini.</p>
      </div>
    );
  }

  const chartData = items.map((item) => ({
    name: `Kelas ${item.className}`,
    akurasi:
      item.avgWajibAccuracy !== null
        ? Math.round(item.avgWajibAccuracy * 100)
        : 0,
    hasAkurasi: item.avgWajibAccuracy !== null,
    partisipasi:
      item.participationRate !== null
        ? Math.round(item.participationRate * 100)
        : 0,
    hasPartisipasi: item.participationRate !== null,
  }));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
          Akurasi Wajib (%)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
          Partisipasi Wajib (%)
        </span>
      </div>

      <ResponsiveContainer width="100%" height={205}>
        <BarChart
          data={chartData}
          margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
          barGap={6}
          barSize={28}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#E2E8F0"
          />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12, fill: "#334155", fontWeight: 600 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            domain={[0, 100]}
            ticks={[0, 25, 50, 75, 100]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 11, fill: "#64748B" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "#F1F5F9" }}
            formatter={(value: number, name: string, entry) => {
              if (name === "akurasi") {
                return [
                  entry?.payload?.hasAkurasi ? `${value}%` : "Belum ada data",
                  "Akurasi Wajib",
                ];
              }
              return [
                entry?.payload?.hasPartisipasi ? `${value}%` : "Belum ada data",
                "Partisipasi Wajib",
              ];
            }}
            contentStyle={DARK_TOOLTIP_STYLE}
            itemStyle={{ color: "#FFFFFF" }}
            labelStyle={{ color: "#CBD5E1", fontWeight: 600 }}
          />
          <ReferenceLine y={60} stroke="#FB7185" strokeDasharray="4 4" />
          <ReferenceLine y={80} stroke="#34D399" strokeDasharray="4 4" />
          <Bar dataKey="akurasi" fill="#4F46E5" radius={[6, 6, 0, 0]} />
          <Bar dataKey="partisipasi" fill="#0D9488" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <div
            key={item.classId}
            className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-slate-900">
                Kelas {item.className}
              </span>
              <span className="tabular-nums text-slate-500">
                {item.studentCount} siswa
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span className="font-semibold text-rose-700">
                Perlu Pendampingan: {item.needsAttentionCount}
              </span>
              <span className="font-semibold text-amber-700">
                Pantau: {item.watchCount}
              </span>
            </div>
          </div>
        ))}
      </div>

      {isSingleClassFilter && (
        <p className="text-xs text-slate-500">
          Menampilkan 1 kelas terfilter. Pilih &ldquo;Semua kelas saya&rdquo; di
          filter untuk membandingkan antar kelas.
        </p>
      )}
    </div>
  );
}
