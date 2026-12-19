"use client";

/** Dernier recours : le gabarit lui-même n'a pas pu s'afficher (base de données injoignable par exemple). */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="fr">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", fontFamily: "Helvetica, Arial, sans-serif", color: "#0f172a" }}>
        <div style={{ maxWidth: 480, padding: 24 }}>
          <p style={{ fontSize: 26, margin: 0 }}><b style={{ color: "#0a55ff" }}>IP</b>VIRAL</p>
          <h1 style={{ fontSize: 32, lineHeight: 1.15 }}>Le site est momentanément indisponible.</h1>
          <p style={{ fontSize: 17, lineHeight: 1.6 }}>Nous relançons le service. Réessayez dans une minute.</p>
          <button onClick={reset} style={{ background: "#0a55ff", color: "#fff", border: 0, borderRadius: 10, padding: "14px 22px", fontSize: 16, fontWeight: 700 }}>Réessayer</button>
        </div>
      </body>
    </html>
  );
}
