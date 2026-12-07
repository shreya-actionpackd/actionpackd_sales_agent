"use client";

import Link from "next/link";

export function EmptyState({ title, body, href, action }: { title: string; body: string; href: string; action: string }) {
  return (
    <article className="card" style={{ marginTop: 16 }}>
      <h2>{title}</h2>
      <p>{body}</p>
      <Link className="primary" href={href} style={{ textDecoration: "none", display: "inline-block" }}>
        {action}
      </Link>
    </article>
  );
}
