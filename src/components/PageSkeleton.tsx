/**
 * Esqueleto mostrado NA HORA do clique (loading.tsx), enquanto a página carrega.
 * O Next pré-carrega este esqueleto junto com os links visíveis.
 */
export function PageSkeleton({ kind, title }: { kind: "grid" | "list" | "profile" | "plain"; title?: string }) {
  return (
    <main className="sk-page" aria-busy="true" aria-label="Carregando">
      <header className="topbar">
        <span className="wordmark">dc<b>you</b></span>
        <span className="sk sk-pill" />
      </header>

      {kind === "profile" ? (
        <section className="sk-profile">
          <div className="sk-col">
            {[0, 1, 2].map((i) => <div key={i} className="sk sk-card" style={{ height: 120 }} />)}
          </div>
          <div className="sk sk-card sk-main">
            <div className="sk sk-banner" />
            <div className="sk sk-avatar" />
            <div className="sk sk-line" style={{ width: "45%", height: 30 }} />
            <div className="sk sk-line" style={{ width: "30%" }} />
            <div className="sk sk-line" style={{ width: "70%" }} />
          </div>
        </section>
      ) : (
        <section className="sk-wrap">
          {title ? <h1 className="sk-title">{title}</h1> : <div className="sk sk-line" style={{ width: 220, height: 56 }} />}
          <div className="sk sk-line" style={{ width: "40%" }} />
          {kind === "grid" && (
            <div className="sk-grid">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className="sk sk-card" style={{ height: 230, animationDelay: `${i * 60}ms` }} />
              ))}
            </div>
          )}
          {kind === "list" && (
            <div className="sk-list">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="sk sk-card" style={{ height: 120, animationDelay: `${i * 80}ms` }} />
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
