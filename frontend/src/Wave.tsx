const CRISTA = 'M0 22C120 0 240 0 360 22S600 44 720 22 960 0 1080 22 1320 44 1440 22V400H0Z';

// Duas ondas em velocidades diferentes; "level" vai de 0 (vazio) a 1 (cheio).
export function Water({ level }: { level: number }) {
  return (
    <div className="agua" aria-hidden="true" style={{ transform: `translateY(${Math.round((1 - level) * 100)}%)` }}>
      {['funda', 'rasa'].map((nome) => (
        <svg key={nome} className={nome} viewBox="0 0 1440 400" preserveAspectRatio="none">
          <path d={CRISTA} />
        </svg>
      ))}
    </div>
  );
}
