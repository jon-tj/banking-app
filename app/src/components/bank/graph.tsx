import { useEffect, useState, type ReactNode } from "react";

import { byContribution, initials, shortWon, won, type Group, type Period, type View } from "@/lib/bank/core";

import { Avatar, hueStyle } from "./ui";

function useCompact() {
  const [compact, setCompact] = useState(() => typeof window !== "undefined" && window.innerWidth < 640);
  useEffect(() => {
    const on = () => setCompact(window.innerWidth < 640);
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return compact;
}

export function GroupGraph({ v, g, period, collapse, showOut }: { v: View; g: Group; period: Period; collapse: boolean; showOut: boolean }) {
  // Phones get a narrower canvas, so the text is not scaled down to nothing.
  const compact = useCompact();
  const me = v.me;
  const { rows, out, outCount } = v.groupFlows(g, period);
  const totalIn = rows.reduce((s, r) => s + r.amount, 0);
  const nodes = collapse
    ? v.collapseRows(rows)
    : rows.slice().sort((x, y) => Number(y.user === me) - Number(x.user === me) || y.amount - x.amount);

  const W = compact ? 420 : 680, cx = W / 2, cy = 200, RX = compact ? 145 : 235, RY = compact ? 165 : 160;
  const money = compact ? shortWon : won;
  const n = nodes.length;
  const span = n <= 2 ? 150 : Math.min(220, 60 + n * 30);
  const max = Math.max(1, ...nodes.map((d) => d.amount));
  const OR = compact ? 50 : 56, NR = compact ? 26 : 28;

  const arrow = (key: string, x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, w: number, cls: string, lbl: string) => {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const sx = x1 + ux * r1, sy = y1 + uy * r1, tx = x2 - ux * r2, ty = y2 - uy * r2;
    const hs = Math.max(9, w + 6), bx = tx - ux * hs, by = ty - uy * hs, px = -uy * hs * 0.6, py = ux * hs * 0.6;
    const mx = sx + (bx - sx) * 0.5, my = sy + (by - sy) * 0.5;
    const tw = lbl.length * 7.2 + 18;
    return (
      <g key={key} className={`edge ${cls}`}>
        <line x1={sx} y1={sy} x2={bx} y2={by} strokeWidth={w} />
        {!cls.includes("zero") && <line className="flow" x1={sx} y1={sy} x2={bx} y2={by} strokeWidth={Math.max(1.5, w * 0.35)} />}
        <polygon points={`${tx},${ty} ${bx + px},${by + py} ${bx - px},${by - py}`} />
        <g className="pill-g">
          <rect x={mx - tw / 2} y={my - 12} width={tw} height={24} rx={12} />
          <text x={mx} y={my + 4.5}>{lbl}</text>
        </g>
      </g>
    );
  };

  const edges: ReactNode[] = [];
  const circles: ReactNode[] = [];
  let top = cy - OR - 10, bottom = cy + OR + 10;
  nodes.forEach((d, i) => {
    const deg = n === 1 ? 90 : 90 + span / 2 - (i * span) / (n - 1);
    const rad = (deg * Math.PI) / 180;
    const x = cx + RX * Math.cos(rad), y = cy - RY * Math.sin(rad);
    const w = d.amount ? 2 + 9 * Math.sqrt(d.amount / max) : 1.5;
    const isMe = !d.others && d.user === me;
    const key = d.others ? "others" : d.user;
    edges.push(arrow(key, x, y, cx, cy, NR + 4, OR + 4, w, `${isMe ? "me" : ""} ${d.amount ? "" : "zero"}`, money(d.amount)));
    const share = totalIn ? Math.round((d.amount / totalIn) * 100) : 0;
    const name = d.others ? "Others" : isMe ? "You" : v.firstName(d.user);
    const sub = compact
      ? `${share}%`
      : d.others
        ? `${d.n} ${d.n === 1 ? "person" : "people"} · ${share}%`
        : `${d.count} contribution${d.count === 1 ? "" : "s"} · ${share}%`;
    const hue = d.others ? 220 : (v.user(d.user)?.hue ?? 220);
    const ini = d.others ? `+${d.n}` : initials(v.user(d.user)?.name);
    // Nodes above the centre get their label on top, so it never sits on their own edge.
    const above = y < cy - 40;
    const ny = above ? y - NR - 26 : y + NR + 18;
    top = Math.min(top, above ? ny - 18 : y - NR - 6);
    bottom = Math.max(bottom, above ? y + NR + 6 : ny + 24);
    circles.push(
      <g key={key} className={`node ${isMe ? "me" : ""} ${d.others ? "others" : ""}`} style={hueStyle(hue)}>
        <circle cx={x} cy={y} r={NR} />
        <text className="ini" x={x} y={y + 5}>{ini}</text>
        <text className="nm" x={x} y={ny}>{name}</text>
        <text className="sb" x={x} y={ny + 16}>{sub}</text>
      </g>,
    );
  });

  let outPart: ReactNode = null;
  if (showOut) {
    const py = Math.max(cy + 170, bottom + 40);
    bottom = py + 30;
    outPart = (
      <>
        {arrow("out", cx, cy, cx, py, OR + 4, 26, out ? 3 : 1.5, `outflow ${out ? "" : "zero"}`, money(out))}
        <g className="paynode">
          <rect x={cx - 88} y={py - 22} width={176} height={44} rx={14} />
          <text className="nm" x={cx} y={py - 1}>Payments out</text>
          <text className="sb" x={cx} y={py + 14}>{outCount} payment{outCount === 1 ? "" : "s"}</text>
        </g>
      </>
    );
  }

  return (
    <svg className="graph" viewBox={`0 ${top} ${W} ${bottom - top}`} role="img"
      aria-label={`Money flowing into ${g.name}: ${won(totalIn)} from ${rows.length} people`}>
      {edges}{outPart}{circles}
      <g className="owt-node">
        <circle cx={cx} cy={cy} r={OR} />
        <text className="cap" x={cx} y={cy - 14}>Group balance</text>
        <text className="bal" x={cx} y={cy + 8}>{money(v.groupBalance(g.id))}</text>
        <text className="cap" x={cx} y={cy + 27}>{money(totalIn)} in</text>
      </g>
    </svg>
  );
}

export function Breakdown({ v, g, period, restricted }: { v: View; g: Group; period: Period; restricted: boolean }) {
  let { rows } = v.groupFlows(g, period);
  const total = rows.reduce((s, r) => s + r.amount, 0);
  if (restricted) rows = v.collapseRows(rows);
  return (
    <table className="bd">
      <thead>
        <tr><th>Member</th><th className="num">Contributions</th><th className="num">Total in</th><th className="share">Share</th></tr>
      </thead>
      <tbody>
        {rows.slice().sort(byContribution).map((r) => {
          const pct = total ? (r.amount / total) * 100 : 0;
          const mine = r.user === v.me && !r.others;
          return (
            <tr key={r.others ? "others" : r.user} className={mine ? "me" : ""}>
              <td>
                <span className="bd-who">
                  {r.others ? (
                    <><span className="avatar sm more">+{r.n}</span> Other members <span className="muted small">private</span></>
                  ) : (
                    <>
                      <Avatar v={v} uid={r.user} size="sm" /> {v.user(r.user)?.name}
                      {mine && <span className="muted">(you)</span>}
                      {r.former && <span className="muted small">former</span>}
                    </>
                  )}
                </span>
              </td>
              <td className="num">{r.count}</td>
              <td className="num strong">{won(r.amount)}</td>
              <td className="share">
                <div className="share-cell">
                  <span className="sbar"><span style={{ width: `${pct}%`, ...hueStyle(r.others ? 220 : (v.user(r.user)?.hue ?? 220)) }} /></span>
                  <span className="small muted">{Math.round(pct)}%</span>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
