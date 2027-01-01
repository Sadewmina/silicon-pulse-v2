export default function SectionDivider({ code, label }) {
  return (
    <div className="pcb-section-break" aria-hidden="true">
      <div className="container pcb-section-break-inner">
        <span className="pcb-break-trace left" />
        <span className="pcb-break-via" />
        <span className="pcb-break-badge">
          <span className="pcb-break-code">{code}</span>
          {label && (
            <>
              <span className="pcb-break-slash">//</span>
              <span className="pcb-break-label">{label}</span>
            </>
          )}
        </span>
        <span className="pcb-break-via" />
        <span className="pcb-break-trace right" />
      </div>
    </div>
  );
}
