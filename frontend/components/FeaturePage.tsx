import Link from "next/link";
import type { ReactNode } from "react";
export function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="cc-page-heading"><div><p className="cc-eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>{action}</div>;
}
export function EmptyPanel({ icon, title, description, href = "/subjects", action = "Explore subjects" }: { icon: string; title: string; description: string; href?: string; action?: string }) {
  return <div className="cc-empty-panel"><span>{icon}</span><h3>{title}</h3><p>{description}</p><Link href={href} className="cc-primary-button">{action} →</Link></div>;
}
