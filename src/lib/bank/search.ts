/** validateSearch for optional string params, e.g. strSearch("from", "to"). */
export function strSearch<K extends string>(...keys: K[]) {
  return (s: Record<string, unknown>): { [P in K]?: string } => {
    const out: Record<string, string> = {};
    for (const k of keys) {
      const v = s[k];
      if (typeof v === "string" && v) out[k] = v;
      else if (typeof v === "number") out[k] = String(v);
    }
    return out as { [P in K]?: string };
  };
}

/** head() for a page: title, description and their share-card twins. */
export function pageHead(title: string, description: string) {
  const full = `${title} · FBD Bank`;
  return {
    meta: [
      { title: full },
      { name: "description", content: description },
      { property: "og:title", content: full },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
