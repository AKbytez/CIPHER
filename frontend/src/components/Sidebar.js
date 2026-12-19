"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { icon: "⌂", label: "Overview", href: "/" },
  { icon: "◈", label: "Security Events", href: "/events" },
  { icon: "⌁", label: "Threat Intelligence", href: "#" },
  { icon: "◎", label: "AI Analyst", href: "#" },
  { icon: "▤", label: "Reports", href: "#" },
  { icon: "⚙", label: "Settings", href: "#" },
];

export default function Sidebar({ eventCount = 0 }) {
  const pathname = usePathname();
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon"><span>✧</span></div>
        <div><h1>CIPHER</h1><p>AI SECURITY INTELLIGENCE</p></div>
      </div>
      <div className="sidebar-section">
        <p className="sidebar-heading">WORKSPACE</p>
        <nav className="space-y-2">
          {navigation.map((item) => {
            const active = item.href !== "#" && pathname === item.href;
            return (
              <Link key={item.label} href={item.href}
                onClick={(e) => { if (item.href === "#") e.preventDefault(); }}
                className={`nav-item ${active ? "nav-active" : ""}`}>
                <span className="nav-icon">{item.icon}</span>
                <span>{item.label}</span>
                {item.label === "Security Events" && eventCount > 0 && <span className="nav-count">{eventCount}</span>}
              </Link>
            );
          })}
        </nav>
      </div>
      <div className="sidebar-bottom">
        <div className="system-status"><span className="live-dot" /><span>System Operational</span></div>
        <p className="text-xs text-slate-500 mt-3">CIPHER v1.0.0</p>
        <p className="text-xs text-slate-600 mt-1">AI-powered threat monitoring</p>
      </div>
    </aside>
  );
}