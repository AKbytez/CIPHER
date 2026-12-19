"use client";

import { useEffect, useMemo, useState } from "react";
import { getAlerts, updateAlertStatus, runDetection, runMLAnalysis } from "../../lib/api.js";

const PAGE_SIZE = 10;
const FALLBACK = "#94a3b8";

const SEVERITY = {
    critical: { color: "#f43f5e", rank: 0 },
    high: { color: "#fb923c", rank: 1 },
    medium: { color: "#facc15", rank: 2 },
    low: { color: "#2dd4bf", rank: 3 },
    info: { color: "#38bdf8", rank: 4 },
};

const STATUS = {
    new: { label: "New", color: "#22d3ee" },
    investigating: { label: "Investigating", color: "#a5b4fc" },
    resolved: { label: "Resolved", color: "#2dd4bf" },
};

const sevKey = (a) => a.severity?.toLowerCase();
const stKey = (a) => a.status?.toLowerCase();
const isOpen = (a) => stKey(a) !== "resolved";

function timeAgo(date) {
    const timestamp = new Date(date).getTime();

    if (!date || !Number.isFinite(timestamp)) return "–";
    const mins = Math.floor(Math.max(0, Date.now() - new Date(date)) / 60000);
    if (mins < 1) return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    return `${Math.floor(hours / 24)}d ago`;
}

function pageList(cur, total) {
    const pages = [...new Set([1, total, cur - 1, cur, cur + 1])]
        .filter((p) => p >= 1 && p <= total)
        .sort((a, b) => a - b);
    const out = [];
    pages.forEach((p, i) => {
        if (i && p - pages[i - 1] > 1) out.push(`gap-${p}`);
        out.push(p);
    });
    return out;
}

function Status({ status }) {
    const s = STATUS[status?.toLowerCase()];
    const color = s?.color || FALLBACK;
    return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color }}>
            <i className="h-[7px] w-[7px] rounded-full" style={{ background: color }} />
            {s?.label || status || "Unknown"}
        </span>
    );
}

function SeverityPill({ severity }) {
    const key = severity?.toLowerCase();
    const color = SEVERITY[key]?.color || FALLBACK;

    const backgrounds = {
        critical: "rgba(244, 63, 94, 0.16)",
        high: "rgba(251, 146, 60, 0.16)",
        medium: "rgba(250, 204, 21, 0.15)",
        low: "rgba(45, 212, 191, 0.15)",
        info: "rgba(56, 189, 248, 0.15)",
    };

    return (
        <span
            className="inline-flex w-fit items-center rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide"
            style={{
                color,
                background: backgrounds[key] || "rgba(148,163,184,.12)",
                borderColor: `${color}55`,
            }}
        >
            {severity || "info"}
        </span>
    );
}

function DetectionSourceBadge({ ruleId }) {
    const isML = ruleId?.startsWith("CIPHER-ML-");

    return (
        <span
            className={`inline-flex w-fit items-center rounded-md border px-2 py-0.5 text-[9px] font-bold tracking-wider ${isML
                ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-300"
                : "border-violet-400/30 bg-violet-400/10 text-violet-300"
                }`}
        >
            {isML ? "ML DETECTED" : "RULE BASED"}
        </span>
    );
}

/*
 * Optional props:
 *   onViewEvent(eventId)  - e.g. filter the events table to that event
 *   onAskAnalyst(alert)   - e.g. open the AI Analyst with this alert
 *   onDetectionComplete - e.g. refresh dashboard statistics
 */
export default function AlertsPanel({ onViewEvent, onAskAnalyst, onDetectionComplete }) {
    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [tab, setTab] = useState("open");
    const [sevFilter, setSevFilter] = useState("all");
    const [search, setSearch] = useState("");
    const [sort, setSort] = useState("severity");
    const [page, setPage] = useState(1);
    const [selected, setSelected] = useState(new Set());
    const [activeId, setActiveId] = useState(null);
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);
    const [updatingId, setUpdatingId] = useState(null);
    const [scanning, setScanning] = useState(false);
    const [mlScanning, setMlScanning] = useState(false);

    const [scanResult, setScanResult] = useState(null);
    const [mlScanResult, setMlScanResult] = useState(null);

    const [scanError, setScanError] = useState("");
    const [mlScanError, setMlScanError] = useState("");

    async function fetchAlerts() {
        try {
            const data = await getAlerts();
            setAlerts(data);
            setSelected((previous) => {
                const validIds = new Set(data.map((alert) => alert.id));

                return new Set(
                    [...previous].filter((id) => validIds.has(id))
                );
            });
            setError("");
        } catch (err) {
            setError("Unable to load security alerts.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchAlerts();
        const interval = setInterval(fetchAlerts, 10000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (!scanResult) return;
        const t = setTimeout(() => setScanResult(null), 8000);
        return () => clearTimeout(t);
    }, [scanResult]);

    useEffect(() => {
        if (!mlScanResult) return;
        const t = setTimeout(() => setMlScanResult(null), 8000);
        return () => clearTimeout(t);
    }, [mlScanResult]);

    // Changing a filter starts again from page 1 with nothing selected
    useEffect(() => {
        setPage(1);
        setSelected(new Set());
    }, [tab, sevFilter, search, sort]);

    async function handleStatusChange(alertId, status) {
        setUpdatingId(alertId);

        try {
            await updateAlertStatus(alertId, status);
            await fetchAlerts();
        } catch (err) {
            setError("Unable to update alert status.");
        } finally {
            setUpdatingId(null);
        }
    }

    async function handleRunDetection() {
        try {
            setScanning(true);
            setScanError("");
            setScanResult(null);

            const result = await runDetection();

            setScanResult(result);

            // Refresh alerts to display newly generated alerts
            await fetchAlerts();
            if (onDetectionComplete) {
                await onDetectionComplete();
            }

        } catch (error) {
            setScanError(error.message || "Detection scan failed.");
        } finally {
            setScanning(false);
        }
    }

    async function handleRunMLAnalysis() {
        try {
            setMlScanning(true);
            setMlScanError("");
            setMlScanResult(null);

            const result = await runMLAnalysis();

            setMlScanResult(result);

            // Refresh alerts after ML analysis
            await fetchAlerts();

            // Refresh dashboard statistics
            if (onDetectionComplete) {
                await onDetectionComplete();
            }

        } catch (error) {
            setMlScanError(
                error.message || "ML analysis failed."
            );
        } finally {
            setMlScanning(false);
        }
    }

    async function bulkUpdate(status) {
        setBusy(true);
        try {
            await Promise.all([...selected].map((id) => updateAlertStatus(id, status)));
            setSelected(new Set());
            await fetchAlerts();
        } catch (err) {
            setError("Unable to update the selected alerts.");
        } finally {
            setBusy(false);
        }
    }

    async function copyText(text) {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch (err) {
            /* clipboard unavailable */
        }
    }

    const counts = useMemo(
        () => ({
            open: alerts.filter(isOpen).length,
            investigating: alerts.filter((a) => stKey(a) === "investigating").length,
            resolved: alerts.filter((a) => stKey(a) === "resolved").length,
            all: alerts.length,
        }),
        [alerts]
    );

    const criticalOpen = alerts.filter((a) => isOpen(a) && sevKey(a) === "critical").length;

    const tabAlerts = useMemo(
        () =>
            alerts.filter(
                (a) => tab === "all" || (tab === "open" ? isOpen(a) : stKey(a) === tab)
            ),
        [alerts, tab]
    );

    const sevCounts = useMemo(() => {
        const c = {};
        tabAlerts.forEach((a) => {
            c[sevKey(a)] = (c[sevKey(a)] || 0) + 1;
        });
        return c;
    }, [tabAlerts]);

    const visible = useMemo(() => {
        const q = search.trim().toLowerCase();
        return tabAlerts
            .filter(
                (a) =>
                    (sevFilter === "all" || sevKey(a) === sevFilter) &&
                    (!q ||
                        [a.title, a.rule_id, a.source_ip, a.description].some((v) =>
                            String(v ?? "").toLowerCase().includes(q)
                        ))
            )
            .sort((a, b) => {
                const byTime = new Date(b.created_at || 0) - new Date(a.created_at || 0);
                if (sort === "newest") return byTime;
                const rank = (x) => SEVERITY[sevKey(x)]?.rank ?? 9;
                return rank(a) - rank(b) || byTime;
            });
    }, [tabAlerts, sevFilter, search, sort]);

    const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
    const currentPage = Math.min(page, totalPages);
    const start = (currentPage - 1) * PAGE_SIZE;
    const pageRows = visible.slice(start, start + PAGE_SIZE);

    const activeAlert = alerts.find((a) => a.id === activeId);
    const allOnPage = pageRows.length > 0 && pageRows.every((a) => selected.has(a.id));

    const toggle = (id) =>
        setSelected((prev) => {
            const next = new Set(prev);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });

    const toggleAll = () =>
        setSelected((prev) => {
            const next = new Set(prev);
            pageRows.forEach((a) => (allOnPage ? next.delete(a.id) : next.add(a.id)));
            return next;
        });

    // Narrower grid when the drawer is open so the title column keeps its room
    const gridCols = activeAlert
        ? "grid-cols-[28px_88px_minmax(0,1fr)_105px] lg:grid-cols-[28px_92px_minmax(0,1fr)_125px_120px] 2xl:grid-cols-[28px_96px_110px_minmax(0,1fr)_145px_135px_85px]"
        : "grid-cols-[28px_88px_minmax(0,1fr)_105px] lg:grid-cols-[28px_96px_110px_minmax(0,1fr)_145px_135px_85px]";

    const wideCol = activeAlert ? "hidden 2xl:block" : "hidden lg:block";

    if (loading) {
        return <div className="p-6 text-gray-400">Loading security alerts...</div>;
    }

    const tabs = [
        ["open", "Open"],
        ["investigating", "Investigating"],
        ["resolved", "Resolved"],
        ["all", "All"],
    ];

    return (
        <div className="flex flex-col items-start gap-5 lg:flex-row">
            {/* ---------------- List ---------------- */}
            <section className="w-full min-w-0 flex-1 overflow-hidden rounded-2xl border border-slate-400/15 bg-[#0b1120]">
                <div className="flex items-start justify-between px-6 pt-5">
                    <div>
                        <div className="flex items-center gap-4">
                            <h2 className="text-xl font-semibold text-white">
                                Security Alerts
                            </h2>

                            <div className="flex flex-wrap items-center gap-2">

                                {/* Rule-based detection */}
                                <button
                                    onClick={handleRunDetection}
                                    disabled={scanning || mlScanning}
                                    className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-xs font-semibold text-violet-300 transition hover:bg-violet-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {scanning ? "Scanning..." : "Run Detection"}
                                </button>

                                {/* Machine learning detection */}
                                <button
                                    onClick={handleRunMLAnalysis}
                                    disabled={mlScanning || scanning}
                                    className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {mlScanning ? "Analyzing..." : "Run ML Analysis"}
                                </button>

                            </div>
                        </div>

                        <p className="mt-1.5 text-[13px] text-slate-400">
                            Threats identified by CIPHER detection engine
                        </p>
                    </div>

                    <div className="flex gap-2 text-xs font-semibold">
                        {criticalOpen > 0 && (
                            <span className="rounded-full bg-rose-500/10 px-3 py-1.5 text-rose-400">
                                {criticalOpen} critical
                            </span>
                        )}
                        <span className="rounded-full bg-slate-400/10 px-3 py-1.5 text-slate-400">
                            {counts.open} open
                        </span>
                    </div>
                </div>

                {/* Scan result bar */}
                {scanResult && (
                    <div
                        role="status"
                        className="mx-6 mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-cyan-400/25 bg-cyan-400/[0.06] px-4 py-2.5 text-[13px]"
                    >
                        <span className="flex items-center gap-2 font-semibold text-cyan-300">
                            <span aria-hidden="true">✓</span>
                            Scan completed
                        </span>

                        <span className="hidden h-4 w-px bg-slate-400/20 sm:block" />

                        <span className="text-slate-400">
                            Events scanned
                            <b className="ml-1.5 text-white">{scanResult.total_events_scanned}</b>
                        </span>

                        <span className="text-slate-400">
                            New alerts
                            <b className="ml-1.5 text-cyan-300">{scanResult.alerts_created}</b>
                        </span>

                        <span className="text-slate-400">
                            Duplicates skipped
                            <b className="ml-1.5 text-slate-200">{scanResult.duplicate_alerts_skipped}</b>
                        </span>

                        <button
                            type="button"
                            onClick={() => setScanResult(null)}
                            className="ml-auto text-xs text-slate-400 hover:text-white"
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                {/* ML Scan Result */}
                {mlScanResult && (
                    <div
                        role="status"
                        className="mx-6 mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-cyan-400/25 bg-cyan-400/[0.06] px-4 py-3 text-[13px]"
                    >
                        <span className="font-semibold text-cyan-300">
                            ✓ ML Analysis Completed
                        </span>

                        <span className="text-slate-400">
                            Observations:
                            <b className="ml-1.5 text-white">
                                {mlScanResult.total_observations}
                            </b>
                        </span>

                        <span className="text-slate-400">
                            Anomalies:
                            <b className="ml-1.5 text-rose-400">
                                {mlScanResult.anomalies_detected}
                            </b>
                        </span>

                        <span className="text-slate-400">
                            New alerts:
                            <b className="ml-1.5 text-cyan-300">
                                {mlScanResult.alerts_created}
                            </b>
                        </span>

                        <span className="text-slate-400">
                            Updated:
                            <b className="ml-1.5 text-white">
                                {mlScanResult.alerts_updated}
                            </b>
                        </span>

                        <span className="text-slate-400">
                            Unchanged:
                            <b className="ml-1.5 text-white">
                                {mlScanResult.alerts_unchanged}
                            </b>
                        </span>

                        <button
                            type="button"
                            onClick={() => setMlScanResult(null)}
                            className="ml-auto text-xs text-slate-400 hover:text-white"
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                {/* ML Scan Error */}
                {mlScanError && (
                    <div
                        role="alert"
                        className="mx-6 mt-4 flex items-center justify-between gap-4 rounded-lg border border-rose-500/25 bg-rose-500/[0.06] px-4 py-2.5 text-[13px] text-rose-400"
                    >
                        <span>{mlScanError}</span>

                        <button
                            type="button"
                            onClick={() => setMlScanError("")}
                            className="text-xs text-slate-400 hover:text-white"
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                {/* Scan error bar */}
                {scanError && (
                    <div
                        role="alert"
                        className="mx-6 mt-4 flex items-center justify-between gap-4 rounded-lg border border-rose-500/25 bg-rose-500/[0.06] px-4 py-2.5 text-[13px] text-rose-400"
                    >
                        <span>{scanError}</span>
                        <button
                            type="button"
                            onClick={() => setScanError("")}
                            className="text-xs text-slate-400 hover:text-white"
                        >
                            Dismiss
                        </button>
                    </div>
                )}
                {/* Tabs */}
                <div className="mt-2 flex border-b border-slate-400/10 px-6">
                    {tabs.map(([key, label]) => (
                        <button
                            key={key}
                            type="button"
                            onClick={() => setTab(key)}
                            className={`mr-6 border-b-2 py-3 text-sm font-medium transition ${tab === key
                                ? "border-cyan-400 text-white"
                                : "border-transparent text-slate-400 hover:text-slate-200"
                                }`}
                        >
                            {label}
                            <span className="ml-1.5 rounded-full bg-slate-400/15 px-2 py-0.5 text-[11px] text-slate-300">
                                {counts[key]}
                            </span>
                        </button>
                    ))}
                </div>

                {/* Search, severity chips, sort */}
                <div className="flex flex-wrap items-center gap-2.5 px-6 py-4">
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search title, ID, IP..."
                        aria-label="Search alerts"
                        className="w-64 rounded-lg border border-slate-400/20 bg-[#0a0e17] px-3 py-2 text-[13px] text-slate-200 outline-none focus:border-cyan-400"
                    />

                    {["all", ...Object.keys(SEVERITY)].map((key) => {
                        const active = sevFilter === key;
                        const n = key === "all" ? tabAlerts.length : sevCounts[key] || 0;
                        return (
                            <button
                                key={key}
                                type="button"
                                onClick={() => setSevFilter(key)}
                                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition ${active
                                    ? "border-indigo-500/45 bg-indigo-500/15 text-white"
                                    : "border-slate-400/20 text-slate-400 hover:text-slate-200"
                                    }`}
                            >
                                {key !== "all" && (
                                    <i
                                        className="h-[7px] w-[7px] rounded-full"
                                        style={{ background: SEVERITY[key].color }}
                                    />
                                )}
                                {key} {n}
                            </button>
                        );
                    })}

                    <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value)}
                        aria-label="Sort alerts"
                        className="ml-auto rounded-lg border border-slate-400/20 bg-[#0a0e17] px-3 py-2 text-[13px] text-slate-200 outline-none focus:border-cyan-400"
                    >
                        <option value="severity">Sort: Severity, newest</option>
                        <option value="newest">Sort: Newest first</option>
                    </select>
                </div>

                {error && <p className="px-6 pb-3 text-sm text-rose-400">{error}</p>}

                {/* Bulk action bar */}
                {selected.size > 0 && (
                    <div className="flex items-center gap-3 border-y border-indigo-500/25 bg-indigo-500/[0.14] px-6 py-2.5 text-[13px] text-white">
                        <b>{selected.size} selected</b>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => bulkUpdate("investigating")}
                            className="rounded-lg border border-slate-400/25 px-3 py-1.5 font-semibold hover:bg-white/5 disabled:opacity-50"
                        >
                            Mark investigating
                        </button>
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => bulkUpdate("resolved")}
                            className="rounded-lg border border-teal-400/40 px-3 py-1.5 font-semibold text-teal-300 hover:bg-teal-400/10 disabled:opacity-50"
                        >
                            Resolve
                        </button>
                        <button
                            type="button"
                            onClick={() => setSelected(new Set())}
                            className="px-2 py-1.5 text-slate-400 hover:text-white"
                        >
                            Clear
                        </button>
                    </div>
                )}

                {/* Column headings */}
                <div
                    className={`grid ${gridCols} h-10 items-center gap-3 border-b border-slate-400/15 px-[18px] text-[11px] font-semibold uppercase tracking-[1.4px] text-slate-400`}
                >
                    <input
                        type="checkbox"
                        aria-label="Select all alerts on this page"
                        checked={allOnPage}
                        onChange={toggleAll}
                        className="h-4 w-4 accent-indigo-500"
                    />
                    <span>Severity</span>
                    <span className={wideCol}>ID</span>
                    <span>Alert</span>
                    <span className="hidden lg:block">Source IP</span>
                    <span>Status</span>
                    <span className={`${wideCol} text-right`}>Time</span>
                </div>

                {/* Rows */}
                {visible.length === 0 ? (
                    <p className="py-12 text-center text-sm text-slate-500">
                        {alerts.length === 0
                            ? "No security alerts found."
                            : "No alerts match your filters."}
                    </p>
                ) : (
                    pageRows.map((alert) => {
                        const color = SEVERITY[sevKey(alert)]?.color || FALLBACK;
                        return (
                            <div
                                key={alert.id}
                                onClick={() => setActiveId(alert.id)}
                                className={`grid ${gridCols} min-h-[64px] cursor-pointer items-center gap-4 border-b border-slate-400/[0.08] px-5 py-2 text-[13px] transition hover:bg-slate-400/5 ${alert.id === activeId ? "bg-indigo-500/[0.13]" : ""
                                    } ${isOpen(alert) ? "" : "opacity-60"}`}
                                style={{ boxShadow: `inset 3px 0 0 ${color}` }}
                            >
                                <input
                                    type="checkbox"
                                    aria-label={`Select ${alert.rule_id || alert.id}`}
                                    checked={selected.has(alert.id)}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={() => toggle(alert.id)}
                                    className="h-4 w-4 accent-indigo-500"
                                />
                                <SeverityPill severity={alert.severity} />





                                <span className={`${wideCol} font-mono text-xs text-slate-400`}>
                                    {alert.rule_id}
                                </span>
                                <div className="min-w-0 flex flex-col justify-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => setActiveId(alert.id)}
                                        className="truncate text-left font-medium text-slate-200"
                                    >
                                        {alert.title}
                                    </button>

                                    <DetectionSourceBadge ruleId={alert.rule_id} />
                                </div>
                                <span className="hidden font-mono text-xs text-cyan-300 lg:block">
                                    {alert.source_ip || "Unknown"}
                                </span>
                                <Status status={alert.status} />
                                <span
                                    className={`${wideCol} text-right text-xs text-slate-400`}
                                    title={
                                        alert.created_at
                                            ? new Date(alert.created_at).toLocaleString()
                                            : ""
                                    }
                                >
                                    {timeAgo(alert.created_at)}
                                </span>
                            </div>
                        );
                    })
                )}

                {/* Pagination */}
                {visible.length > 0 && (
                    <div className="flex items-center justify-between px-6 py-4 text-xs text-slate-400">
                        <span>
                            Showing {start + 1}–{Math.min(start + PAGE_SIZE, visible.length)} of{" "}
                            {visible.length} alerts
                        </span>
                        <div className="flex gap-1.5">
                            <button
                                type="button"
                                aria-label="Previous page"
                                disabled={currentPage === 1}
                                onClick={() => setPage(currentPage - 1)}
                                className="h-8 min-w-8 rounded-lg border border-slate-400/20 hover:text-white disabled:opacity-40"
                            >
                                ‹
                            </button>
                            {pageList(currentPage, totalPages).map((p) =>
                                typeof p === "number" ? (
                                    <button
                                        key={p}
                                        type="button"
                                        onClick={() => setPage(p)}
                                        className={`h-8 min-w-8 rounded-lg border text-[13px] ${p === currentPage
                                            ? "border-indigo-500/50 bg-indigo-500/20 text-white"
                                            : "border-slate-400/20 hover:text-white"
                                            }`}
                                    >
                                        {p}
                                    </button>
                                ) : (
                                    <span key={p} className="px-1 py-1.5">…</span>
                                )
                            )}
                            <button
                                type="button"
                                aria-label="Next page"
                                disabled={currentPage === totalPages}
                                onClick={() => setPage(currentPage + 1)}
                                className="h-8 min-w-8 rounded-lg border border-slate-400/20 hover:text-white disabled:opacity-40"
                            >
                                ›
                            </button>
                        </div>
                    </div>
                )}
            </section>

            {/* ---------------- Detail drawer ---------------- */}
            {/* ---------------- Detail drawer overlay ---------------- */}
            {activeAlert && (
                <div
                    className="fixed inset-0 z-[100] flex justify-end bg-black/60 backdrop-blur-sm"
                    onClick={() => setActiveId(null)}
                >
                    <aside
                        role="dialog"
                        aria-modal="true"
                        aria-label="Alert investigation details"
                        onClick={(e) => e.stopPropagation()}
                        className="h-full w-full max-w-[420px] overflow-y-auto border-l border-slate-400/20 bg-[#0e1628] p-6 shadow-2xl shadow-black/50 animate-in slide-in-from-right duration-200"
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <SeverityPill severity={activeAlert.severity} />
                                <DetectionSourceBadge ruleId={activeAlert.rule_id} />

                                <span className="font-mono text-xs text-slate-400">
                                    {activeAlert.rule_id}
                                </span>
                            </div>

                            <button
                                type="button"
                                aria-label="Close details"
                                onClick={() => setActiveId(null)}
                                className="h-8 w-8 rounded-lg border border-slate-400/20 text-slate-400 hover:bg-white/5 hover:text-white"
                            >
                                ✕
                            </button>
                        </div>

                        <h3 className="mb-2 mt-5 text-xl font-bold tracking-tight text-white">
                            {activeAlert.title}
                        </h3>

                        <p className="text-sm leading-relaxed text-slate-400">
                            {activeAlert.description}
                        </p>

                        <div className="my-5 flex gap-2.5">
                            {stKey(activeAlert) === "resolved" ? (
                                <button
                                    type="button"
                                    onClick={() => handleStatusChange(activeAlert.id, "new")}
                                    className="flex-1 rounded-lg border border-slate-400/25 py-2.5 text-[13px] font-semibold text-slate-200 hover:bg-white/5"
                                >
                                    Reopen
                                </button>
                            ) : (
                                <>
                                    {stKey(activeAlert) === "new" && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleStatusChange(activeAlert.id, "investigating")
                                            }
                                            className="flex-1 rounded-lg border border-slate-400/25 py-2.5 text-[13px] font-semibold text-slate-200 hover:bg-white/5"
                                        >
                                            Acknowledge
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        onClick={() => handleStatusChange(activeAlert.id, "resolved")}
                                        className="flex-1 rounded-lg bg-cyan-400 py-2.5 text-[13px] font-semibold text-[#04202a] hover:bg-cyan-300"
                                    >
                                        Resolve
                                    </button>
                                </>
                            )}
                        </div>

                        <dl className="grid grid-cols-2 gap-x-5 gap-y-4 border-y border-slate-400/15 py-4 text-[13px]">
                            <div>
                                <dt className="text-[10px] font-semibold uppercase tracking-[1.4px] text-slate-400">
                                    Source IP
                                </dt>
                                <dd className="mt-1.5 font-mono text-cyan-300">
                                    {activeAlert.source_ip || "Unknown"}
                                </dd>
                            </div>

                            <div>
                                <dt className="text-[10px] font-semibold uppercase tracking-[1.4px] text-slate-400">
                                    Status
                                </dt>
                                <dd className="mt-1.5">
                                    <Status status={activeAlert.status} />
                                </dd>
                            </div>

                            <div>
                                <dt className="text-[10px] font-semibold uppercase tracking-[1.4px] text-slate-400">
                                    Related event
                                </dt>
                                <dd className="mt-1.5 text-slate-200">
                                    {onViewEvent ? (
                                        <button
                                            type="button"
                                            onClick={() => onViewEvent(activeAlert.event_id)}
                                            className="text-cyan-300 hover:underline"
                                        >
                                            #{activeAlert.event_id} · View event →
                                        </button>
                                    ) : (
                                        `#${activeAlert.event_id}`
                                    )}
                                </dd>
                            </div>

                            <div>
                                <dt className="text-[10px] font-semibold uppercase tracking-[1.4px] text-slate-400">
                                    Detected
                                </dt>
                                <dd className="mt-1.5 text-slate-200">
                                    {activeAlert.created_at
                                        ? new Date(activeAlert.created_at).toLocaleString()
                                        : "Date unavailable"}
                                </dd>
                            </div>
                        </dl>

                        <div className="mt-5 rounded-xl border border-cyan-400/25 bg-cyan-400/[0.07] p-4">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-semibold uppercase tracking-[1.4px] text-cyan-300">
                                    Recommended action
                                </span>

                                {activeAlert.recommendation && (
                                    <button
                                        type="button"
                                        onClick={() => copyText(activeAlert.recommendation)}
                                        className="rounded-md border border-slate-400/25 px-2.5 py-1 text-xs text-slate-200 hover:bg-white/5"
                                    >
                                        {copied ? "Copied" : "Copy"}
                                    </button>
                                )}
                            </div>

                            <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                                {activeAlert.recommendation || "No recommendation available."}
                            </p>
                        </div>

                        {onAskAnalyst && (
                            <button
                                type="button"
                                onClick={() => onAskAnalyst(activeAlert)}
                                className="mt-5 w-full rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-500 py-3 text-sm font-semibold text-white hover:opacity-90"
                            >
                                Ask AI Analyst about this alert
                            </button>
                        )}
                    </aside>
                </div>
            )}
        </div>
    );
}