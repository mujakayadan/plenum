import type { Meeting } from "@/lib/meet";
import type { roster } from "@/lib/roles";
export function MapView({
  meeting,
  roles,
  chair,
}: {
  meeting: Meeting | undefined;
  roles: ReturnType<typeof roster>;
  chair: string;
}) {
  const rows = Math.ceil(roles.length / 2),
    height = rows * 82 + 18,
    center = height / 2;
  const state =
    meeting?.status === "collecting"
      ? "Assessing"
      : meeting?.status === "complete"
        ? meeting.mode === "simulation"
          ? "Illustration"
          : "Submitted"
        : "Standby";
  return (
    <div className="map">
      <svg
        viewBox={`0 0 630 ${height}`}
        role="img"
        aria-label={`Plenum executive seats · ${state}`}
      >
        <title>Departments report to the chair</title>
        {roles.map((r, i) => {
          const x = i % 2 ? 508 : 122,
            y = 50 + Math.floor(i / 2) * 82;
          return (
            <g key={r.name}>
              <path
                d={`M315 ${center} L${x} ${y}`}
                stroke="#93ad9c"
                strokeWidth="1.7"
                strokeDasharray={meeting?.status === "collecting" ? "5 4" : undefined}
              />
              <rect
                x={x - 102}
                y={y - 32}
                width="204"
                height="64"
                rx="13"
                fill="white"
                stroke="#c3d4c7"
              />
              <circle cx={x - 81} cy={y} r="13" fill="#dfefdc" />
              <text x={x - 81} y={y + 5} textAnchor="middle" fill="#265644">
                {r.name[0]}
              </text>
              <text x={x - 56} y={y - 2} fill="#173c32">
                {r.name}
              </text>
              <text className="sub" x={x - 56} y={y + 16} fill="#5c706b">
                {meeting && !meeting.seats.includes(r.name)
                  ? "Standby"
                  : meeting?.status === "collecting" && meeting.sealed.includes(r.name)
                    ? "Sealed"
                    : state}
              </text>
            </g>
          );
        })}
        <rect x="242" y={center - 31} width="146" height="62" rx="31" fill="#123d35" />
        <text x="315" y={center - 4} fill="#fff" textAnchor="middle">
          Chair
        </text>
        <text className="sub" x="315" y={center + 14} fill="#d9f4af" textAnchor="middle">
          {chair}
        </text>
      </svg>
    </div>
  );
}
