"use client";

import { useEffect, useMemo, useState } from "react";
import { getSecurityEvents, runDetection, getDashboardStats } from "../lib/api.js";
import AlertsPanel from "../components/dashboard/AlertsPanel.js";
import Link from "next/link";
import Sidebar from "../components/Sidebar.js";

function StatCard({ label, value, icon, color, description }) {
  return (
    <div className={`stat-card glass-panel stat-${color}`}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        <div className="stat-icon">{icon}</div>
      </div>

      <div className="stat-value">{value}</div>

      <div className="stat-bottom">
        <span className="stat-indicator" />
        <span>{description}</span>
      </div>
    </div>
  );
}
function SeverityBadge({ severity }) {
  const styles = {
    critical: "severity-critical",
    high: "severity-high",
    medium: "severity-medium",
    low: "severity-low",
    info: "severity-info",
  };

  return (
    <span className={`severity-badge ${styles[severity] || styles.info}`}>
      <span className="severity-dot" />
      {severity || "info"}
    </span>
  );
}

export default function Home() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [activeNav, setActiveNav] = useState("Overview");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [stats, setStats] = useState({
    total_events: 0,
    critical_threats: 0,
    high_risk_events: 0,
    medium_risk_events: 0
  });

  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");

  useEffect(() => {
    fetchEvents();

    const interval = setInterval(fetchEvents, 30000);

    return () => clearInterval(interval);
  }, []);

  async function fetchEvents() {
    try {
      const data = await getSecurityEvents();
      setEvents(data);
      setError(null);
      setLastUpdated(new Date());
    } catch (err) {
      setError("Unable to connect to the CIPHER backend.");
    } finally {
      setLoading(false);
    }
  }


  useEffect(() => {
    fetchDashboardStats();

    const interval = setInterval(() => {
      fetchDashboardStats();
    }, 10000);

    return () => clearInterval(interval);
  }, []);
  async function fetchDashboardStats() { // Now we need to call this function when the dashboard loads. For this we'll use the useEffect hook to call it once when the component mounts.
    try {
      setStatsError("");

      const data = await getDashboardStats();

      setStats(data);
    } catch (error) {
      setStatsError(error.message);
    } finally {
      setStatsLoading(false);
    }
  }
  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      const matchesSeverity =
        severityFilter === "all" ||
        event.severity === severityFilter;

      const query = search.toLowerCase();

      const matchesSearch = [
        event.event_type,
        event.source_ip,
        event.username,
        event.message,
        event.source_type,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));

      return matchesSeverity && matchesSearch;
    });
  }, [events, search, severityFilter]);

  // Sort events by newest first and display only the latest 10
  const latestEvents = useMemo(() => {
    return [...filteredEvents]
      .sort((a, b) => {
        const dateA = new Date(a.event_time).getTime();
        const dateB = new Date(b.event_time).getTime();

        if (Number.isNaN(dateA) || Number.isNaN(dateB)) {
          return Number(b.id) - Number(a.id);
        }

        return dateB - dateA;
      })
      .slice(0, 10);
  }, [filteredEvents]);

  const highCount = events.filter(
    (event) => event.severity === "high"
  ).length;

  const criticalCount = events.filter(
    (event) => event.severity === "critical"
  ).length;

  const mediumCount = events.filter(
    (event) => event.severity === "medium"
  ).length;

  return (
    <main className="cipher-shell min-h-screen text-white">

      {/* Animated background */}
      <div className="background-effects">
        <div className="ambient ambient-one" />
        <div className="ambient ambient-two" />
        <div className="ambient ambient-three" />
        <div className="background-grid" />
        <div className="floating-particles" />
      </div>

      <Sidebar eventCount={events.length} />

      {/* Main content */}
      <section className="main-content">

        {/* Top navigation */}
        <header className="topbar">
          <div>
            <p className="text-xs text-slate-500">
              WORKSPACE / {activeNav.toUpperCase()}
            </p>
          </div>

          <div className="flex items-center gap-5">
            <div className="flex items-center gap-2">
              <span className="live-dot" />
              <span className="text-sm text-emerald-400">
                Live monitoring
              </span>
            </div>

            <div className="profile">
              <div className="profile-avatar">A</div>
              <span className="text-sm">Admin</span>
            </div>
          </div>
        </header>

        {/* Heading */}
        <div className="page-heading">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="heading-line" />
              <span className="eyebrow">
                SECURITY OPERATIONS CENTER
              </span>
            </div>

            <h1>
              Security <span>Intelligence.</span>
            </h1>

            <p>
              Monitor threats. Detect anomalies. Stay ahead.
            </p>
          </div>

          <button
            onClick={fetchEvents}
            className="refresh-button"
          >
            <span>↻</span> Refresh Data
          </button>
        </div>

        {/* AI monitoring visual */}
        <section className="hero-panel glass-panel">

          <div className="hero-copy">
            <div className="ai-label">
              <span className="ai-label-dot" />
              CIPHER AI CORE
            </div>

            <h2>
              Your security.
              <br />
              <span>Intelligently protected.</span>
            </h2>

            <p>
              CIPHER continuously monitors security events
              and helps identify suspicious activities
              across your environment.
            </p>

            <div className="hero-status">
              <span className="live-dot" />
              Monitoring system activity
            </div>
          </div>

          {/* Animated AI orb */}
          <div className="orb-container">
            <div className="orb-ring ring-one" />
            <div className="orb-ring ring-two" />
            <div className="orb-ring ring-three" />

            <div className="orb-core">
              <div className="orb-inner">
                <span>✧</span>
              </div>
            </div>

            <div className="orb-particle particle-one" />
            <div className="orb-particle particle-two" />
            <div className="orb-particle particle-three" />

            <div className="orb-caption">
              <span className="live-dot" />
              AI CORE ACTIVE
            </div>
          </div>

          <div className="hero-decoration">
            <span>01</span>
            <span>INTELLIGENCE ENGINE</span>
          </div>
        </section>

        {/* Statistics */}
        <section className="stats-grid">

          <StatCard
            label="Total Events"
            value={statsLoading ? "..." : stats.total_events}
            icon="◈"
            color="blue"
            description="Events collected"
          />

          <StatCard
            label="Critical Threats"
            value={statsLoading ? "..." : stats.critical_threats}
            icon="✕"
            color="red"
            description="Immediate investigation"
          />

          <StatCard
            label="High-Risk Events"
            value={statsLoading ? "..." : stats.high_risk_events}
            icon="⚠"
            color="orange"
            description="Elevated security risk"
          />

          <StatCard
            label="Medium-Risk Events"
            value={statsLoading ? "..." : stats.medium_risk_events}
            icon="◎"
            color="amber"
            description="Requires monitoring"
          />

        </section>
        <AlertsPanel onDetectionComplete={fetchDashboardStats} />
        {/* Event monitoring */}
        <section className="events-panel glass-panel">

          <div className="section-header">
            <div>
              <div className="flex items-center gap-2">
                <span className="heading-line" />
                <span className="eyebrow">
                  MONITORING
                </span>
              </div>

              <h2>Security Event Intelligence</h2>

              <p>
                Real-time visibility into your security events.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <div className="event-total">
                {filteredEvents.length} EVENTS
              </div>
            </div>
          </div>

          {/* Search and filters */}
          <div className="event-controls">

            <input
              type="text"
              placeholder="Search IP, username, event type..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="search-input"
            />

            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="filter-select"
            >
              <option value="all">All severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
              <option value="info">Info</option>
            </select>
          </div>

          {/* Event table */}
          <div className="overflow-x-auto">
            <table className="event-table">
              <thead>
                <tr>
                  <th>EVENT TYPE</th>
                  <th>SEVERITY</th>
                  <th>SOURCE IP</th>
                  <th>USERNAME</th>
                  <th>DESCRIPTION</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="5" className="empty-state">
                      Loading security intelligence...
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan="5" className="empty-state text-red-400">
                      {error}
                    </td>
                  </tr>
                ) : filteredEvents.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="empty-state">
                      No matching security events found.
                    </td>
                  </tr>
                ) : (
                  latestEvents.map((event) => (
                    <tr
                      key={event.id}
                      onClick={() => setSelectedEvent(event)}
                      className="cursor-pointer"
                    >
                      <td>
                        <span className="event-name">
                          {event.event_type}
                        </span>
                      </td>

                      <td>
                        <SeverityBadge
                          severity={event.severity}
                        />
                      </td>

                      <td className="ip-text">
                        {event.source_ip || "N/A"}
                      </td>

                      <td>
                        {event.username || "N/A"}
                      </td>

                      <td className="description-text">
                        {event.message || "No description"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {/* From Uiverse.io by adamgiebl - https://uiverse.io/adamgiebl/new-bird-34
    MIT License, Copyright (c) adamgiebl (Adam Giebl) */}

          <Link
            href="/events"
            className="group relative flex h-[2.8em] items-center overflow-hidden rounded-[0.9em] border-0 bg-[#a370f0] py-[0.35em] pl-[1.2em] pr-[3.3em] text-[14px] font-medium tracking-[0.05em] text-white shadow-[inset_0_0_1.6em_-0.6em_#714da6] transition-all duration-300 hover:brightness-110 w-1/5 m-auto my-5"
          >
            View All Events

            <span className="absolute right-[0.3em] flex h-[2.2em] w-[2.2em] items-center justify-center rounded-[0.7em] bg-white text-[#7b52b9] shadow-[0.1em_0.1em_0.6em_0.2em_#7b52b9] transition-all duration-300 group-hover:w-[calc(100%-0.6em)] group-active:scale-95">
              <svg
                height="24"
                width="24"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
                className="w-[1.1em] transition-transform duration-300 group-hover:translate-x-[0.1em]"
              >
                <path d="M0 0h24v24H0z" fill="none" />
                <path
                  d="M16.172 11l-5.364-5.364 1.414-1.414L20 12l-7.778 7.778-1.414-1.414L16.172 13H4v-2z"
                  fill="currentColor"
                />
              </svg>
            </span>
          </Link>

          <div className="table-footer">
            <span>
              Showing {latestEvents.length} of {filteredEvents.length} matching events
            </span>

            <span>
              Last updated:{" "}
              {lastUpdated
                ? lastUpdated.toLocaleTimeString()
                : "Waiting..."}
            </span>
          </div>

        </section>

        {selectedEvent && (
          <div
            className="event-modal-overlay"
            onClick={() => setSelectedEvent(null)}
          >
            <div
              className="event-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="event-modal-header">
                <div>
                  <p className="eyebrow">SECURITY INTELLIGENCE</p>
                  <h2>Event Investigation</h2>
                </div>

                <button
                  onClick={() => setSelectedEvent(null)}
                  className="modal-close"
                >
                  ✕
                </button>
              </div>

              <div className="modal-event-title">
                <h3>{selectedEvent.event_type}</h3>
                <SeverityBadge severity={selectedEvent.severity} />
              </div>

              <div className="modal-details-grid">

                <div>
                  <label>Event ID</label>
                  <p>{selectedEvent.id}</p>
                </div>

                <div>
                  <label>Source Type</label>
                  <p>{selectedEvent.source_type || "N/A"}</p>
                </div>

                <div>
                  <label>Source IP</label>
                  <p>{selectedEvent.source_ip || "N/A"}</p>
                </div>

                <div>
                  <label>Destination IP</label>
                  <p>{selectedEvent.destination_ip || "N/A"}</p>
                </div>

                <div>
                  <label>Username</label>
                  <p>{selectedEvent.username || "N/A"}</p>
                </div>

                <div>
                  <label>Source Name</label>
                  <p>{selectedEvent.source_name || "N/A"}</p>
                </div>

                <div>
                  <label>Event Time</label>
                  <p>
                    {selectedEvent.event_time
                      ? new Date(selectedEvent.event_time).toLocaleString()
                      : "N/A"}
                  </p>
                </div>

                <div>
                  <label>Ingested At</label>
                  <p>
                    {selectedEvent.ingested_at
                      ? new Date(selectedEvent.ingested_at).toLocaleString()
                      : "N/A"}
                  </p>
                </div>

              </div>

              <div className="modal-description">
                <label>Event Description</label>
                <p>{selectedEvent.message || "No description available."}</p>
              </div>

              <div className="modal-description">
                <label>Raw Event Data</label>

                <pre>
                  {JSON.stringify(selectedEvent.raw_data, null, 2)}
                </pre>
              </div>

              <div className="modal-footer">
                <span> CIPHER EVENT #{selectedEvent.id}</span>
                <span> INVESTIGATION VIEW</span>
              </div>

            </div>
          </div>
        )}

        {/* Bottom information */}
        <footer className="dashboard-footer">
          <span>© 2026 CIPHER Security Intelligence</span>
          <span>Powered by AI · Built for security</span>
        </footer>

      </section>


    </main>
  );
}