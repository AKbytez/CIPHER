"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Sidebar from "../../components/Sidebar.js";
import { getSecurityEvents } from "../../lib/api.js";

function SeverityBadge({ severity }) {
  const styles = { critical: "severity-critical", high: "severity-high", medium: "severity-medium", low: "severity-low", info: "severity-info" };
  return <span className={`severity-badge ${styles[severity] || styles.info}`}><span className="severity-dot" />{severity || "info"}</span>;
}

export default function SecurityEventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);

  const fetchEvents = useCallback(async () => {
    try {
      const data = await getSecurityEvents();
      setEvents(Array.isArray(data) ? data : []);
      setError("");
      setLastUpdated(new Date());
    } catch (err) {
      setError("Unable to connect to the CIPHER backend.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => {
    fetchEvents();
    const interval = setInterval(fetchEvents, 30000);
    return () => clearInterval(interval);
  }, [fetchEvents]);

  const filteredEvents = useMemo(() => events.filter((event) => {
    const matchesSeverity = severityFilter === "all" || event.severity === severityFilter;
    const query = search.toLowerCase();
    const matchesSearch = [event.event_type, event.source_ip, event.username, event.message, event.source_type]
      .filter(Boolean).some((value) => String(value).toLowerCase().includes(query));
    return matchesSeverity && matchesSearch;
  }), [events, search, severityFilter]);

  return (
    <main className="cipher-shell min-h-screen text-white">
      <div className="background-effects"><div className="ambient ambient-one" /><div className="ambient ambient-two" /><div className="ambient ambient-three" /><div className="background-grid" /><div className="floating-particles" /></div>
      <Sidebar eventCount={events.length} />
      <section className="main-content">
        <header className="topbar">
          <p className="text-xs text-slate-500">WORKSPACE / SECURITY EVENTS</p>
          <div className="flex items-center gap-5"><div className="flex items-center gap-2"><span className="live-dot" /><span className="text-sm text-emerald-400">Live monitoring</span></div><div className="profile"><div className="profile-avatar">A</div><span className="text-sm">Admin</span></div></div>
        </header>
        <div className="page-heading">
          <div><div className="flex items-center gap-2 mb-3"><span className="heading-line" /><span className="eyebrow">MONITORING CENTER</span></div><h1>Security <span>Events.</span></h1><p>Explore, filter, and investigate all collected security events.</p></div>
          <button onClick={fetchEvents} className="refresh-button"><span>↻</span> Refresh Data</button>
        </div>
        <section className="events-panel glass-panel">
          <div className="section-header"><div><div className="flex items-center gap-2"><span className="heading-line" /><span className="eyebrow">EVENT LOG</span></div><h2>Security Event Intelligence</h2><p>Complete visibility into your environment's security activity.</p></div><div className="event-total">{filteredEvents.length} / {events.length} EVENTS</div></div>
          <div className="event-controls"><input type="text" placeholder="Search IP, username, event type..." value={search} onChange={(e) => setSearch(e.target.value)} className="search-input" /><select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} className="filter-select"><option value="all">All severities</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option><option value="info">Info</option></select></div>
          <div className="overflow-x-auto"><table className="event-table"><thead><tr><th>EVENT TYPE</th><th>SEVERITY</th><th>SOURCE IP</th><th>USERNAME</th><th>DESCRIPTION</th></tr></thead><tbody>
            {loading ? <tr><td colSpan="5" className="empty-state">Loading security intelligence...</td></tr> : error ? <tr><td colSpan="5" className="empty-state text-red-400">{error}</td></tr> : filteredEvents.length === 0 ? <tr><td colSpan="5" className="empty-state">No matching security events found.</td></tr> : filteredEvents.map((event) => <tr key={event.id} onClick={() => setSelectedEvent(event)} className="cursor-pointer"><td><span className="event-name">{event.event_type}</span></td><td><SeverityBadge severity={event.severity} /></td><td className="ip-text">{event.source_ip || "N/A"}</td><td>{event.username || "N/A"}</td><td className="description-text">{event.message || "No description"}</td></tr>)}
          </tbody></table></div>
          <div className="table-footer"><span>Showing {filteredEvents.length} of {events.length} events</span><span>Last updated: {lastUpdated ? lastUpdated.toLocaleTimeString() : "Waiting..."}</span></div>
        </section>
        {selectedEvent && <div className="event-modal-overlay" onClick={() => setSelectedEvent(null)}><div className="event-modal" onClick={(e) => e.stopPropagation()}><div className="event-modal-header"><div><p className="eyebrow">SECURITY INTELLIGENCE</p><h2>Event Investigation</h2></div><button onClick={() => setSelectedEvent(null)} className="modal-close">✕</button></div><div className="modal-event-title"><h3>{selectedEvent.event_type}</h3><SeverityBadge severity={selectedEvent.severity} /></div><div className="modal-details-grid">
          <div><label>Event ID</label><p>{selectedEvent.id}</p></div><div><label>Source Type</label><p>{selectedEvent.source_type || "N/A"}</p></div><div><label>Source IP</label><p>{selectedEvent.source_ip || "N/A"}</p></div><div><label>Destination IP</label><p>{selectedEvent.destination_ip || "N/A"}</p></div><div><label>Username</label><p>{selectedEvent.username || "N/A"}</p></div><div><label>Source Name</label><p>{selectedEvent.source_name || "N/A"}</p></div><div><label>Event Time</label><p>{selectedEvent.event_time ? new Date(selectedEvent.event_time).toLocaleString() : "N/A"}</p></div><div><label>Ingested At</label><p>{selectedEvent.ingested_at ? new Date(selectedEvent.ingested_at).toLocaleString() : "N/A"}</p></div>
        </div><div className="modal-description"><label>Event Description</label><p>{selectedEvent.message || "No description available."}</p></div><div className="modal-description"><label>Raw Event Data</label><pre>{JSON.stringify(selectedEvent.raw_data ?? {}, null, 2)}</pre></div><div className="modal-footer"><span>CIPHER EVENT #{selectedEvent.id}</span><span>INVESTIGATION VIEW</span></div></div></div>}
        <footer className="dashboard-footer"><span>© 2026 CIPHER Security Intelligence</span><span>Powered by AI · Built for security</span></footer>
      </section>
    </main>
  );
}