"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { clearAuth, getUser, getGuestId, getToken } from "@/lib/auth";


const navGroups = [
  {
    label: "LEARNING",
    items: [
      ["Dashboard", "/", "⌂"],
      ["Explore Subjects", "/#subjects", "◈"],
      ["My Learning", "/my-learning", "▣"],
      ["Assessments", "/assessments", "▤"],
      ["Mixed Practice", "/mixed-practice", "⤨"],
      ["My Progress", "/progress", "▥"],
      ["Achievements", "/achievements", "♜"],
    ],
  },
  {
    label: "ACCOUNT",
    items: [
      ["Profile", "/profile", "♙"],
      ["Settings", "/settings", "⚙"],
    ],
  },
] as const;

type AvatarStyle = "girl" | "boy" | "neutral";

function Avatar({ style, small = false }: { style: AvatarStyle; small?: boolean }) {
  return <span className={`cc-avatar ${small ? "small" : ""} ${style}`} aria-label={`${style} avatar`}>{style === "girl" ? "👩🏻‍💻" : style === "boy" ? "👨🏻‍💻" : "🧑🏻‍💻"}</span>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [avatar, setAvatar] = useState<AvatarStyle>("neutral");
  const [name, setName] = useState("Learner");
  const [fullName, setFullName] = useState("Guest learner");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [hasNotifications, setHasNotifications] = useState(true);
  const [search, setSearch] = useState("");
  const [mobileNav, setMobileNav] = useState(false);

  useEffect(() => {
    const user = getUser();
    setName(user?.name?.split(" ")[0] || "Learner");
    setFullName(user?.name || "Guest learner");
    const stored = localStorage.getItem("cc-avatar-style") as AvatarStyle | null;
    if (stored === "girl" || stored === "boy" || stored === "neutral") setAvatar(stored);
  }, []);

  function signOut() {
    const token = getToken();
    if (token) api.logout().catch(() => undefined);
    clearAuth();
    router.replace("/login");
  }

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    if (href === "/#subjects") return pathname.startsWith("/subjects");
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  if (pathname === "/login") return <>{children}</>;
  if (!getToken() && !getGuestId() && typeof window !== "undefined") return <>{children}</>;

  return <div className="cc-app-shell">
    <aside className={`cc-sidebar ${mobileNav ? "open" : ""}`}>
      <Link href="/" className="cc-brand">
  <span className="cc-brand-mark">✧</span>
  <span>
    Cognora
    <small>Beyond Memorization</small>
    <small>Into Understanding</small>
  </span>
</Link>
      <div className="cc-profile-mini"><Avatar style={avatar}/><strong>{fullName}</strong><span>Engineering student</span></div>
      {navGroups.map((group) => <div className="cc-nav-group" key={group.label}><p>{group.label}</p>{group.items.map(([label, href, icon]) => <Link key={label} href={href} onClick={() => setMobileNav(false)} className={`cc-nav-link ${isActive(href) ? "active" : ""}`}><span>{icon}</span>{label}</Link>)}</div>)}
      <div className="cc-sidebar-bottom"><div className="cc-sidebar-promo"><span>🏆</span><strong>Keep going!</strong><small>Every concept you master takes you further.</small></div><button className="cc-signout" onClick={signOut}>↪ Sign out</button></div>
    </aside>
    <main className="cc-main">
      <header className="cc-topbar">
        <button className="cc-mobile-menu" onClick={() => setMobileNav(!mobileNav)} aria-label="Toggle navigation">☰</button>
        <div className="cc-search"><span>⌕</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search topics, concepts..." onKeyDown={(e) => { if (e.key === "Enter" && search.trim()) router.push(`/subjects?search=${encodeURIComponent(search)}`); }}/></div>
        <div className="cc-top-actions"><div className="cc-notification-wrap"><button className="cc-icon-button" aria-label="Notifications" onClick={() => setNotificationsOpen(!notificationsOpen)}>🔔{hasNotifications && <i/>}</button>{notificationsOpen && <div className="cc-notification-pop"><div className="cc-pop-head"><strong>Notifications</strong><button onClick={() => setHasNotifications(false)}>Mark all read</button></div><div className="cc-notice"><span>🎯</span><div><strong>Your next challenge is ready</strong><small>Continue practising your concepts.</small></div></div><div className="cc-notice"><span>📚</span><div><strong>Keep your learning moving</strong><small>Revisit a topic you studied recently.</small></div></div><Link href="/my-learning" onClick={() => setNotificationsOpen(false)}>View learning activity →</Link></div>}</div><Link href="/profile" className="cc-user-chip"><Avatar style={avatar} small/><span>{name}</span><small>⌄</small></Link></div>
      </header>
      <div className="cc-content">{children}</div>
    </main>
  </div>;
}
