/**
 * DashboardCard is the shared chrome wrapper for Nexus Retro panels and cards.
 * It keeps page sections visually consistent while staying simple to reuse.
 */
export default function DashboardCard({
  title,
  eyebrow,
  action,
  children,
  className = ""
}) {
  return (
    <section className={`shell-card ${className}`.trim()}>
      {(title || eyebrow || action) && (
        <header className="shell-card-header">
          <div className="shell-card-copy">
            {eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}
            {title ? <h2>{title}</h2> : null}
          </div>
          {action ? <div className="shell-card-action">{action}</div> : null}
        </header>
      )}
      {children}
    </section>
  );
}
