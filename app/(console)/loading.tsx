export default function Loading() {
  return (
    <div className="grid" aria-busy="true" aria-live="polite">
      <div className="skel" style={{ height: 42, width: 280 }} />
      <div className="skel" style={{ height: 18, width: 420 }} />
      <div className="grid kpis">
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="skel" style={{ height: 96 }} />
        ))}
      </div>
      <div className="grid cards-2">
        <div className="skel" style={{ height: 240 }} />
        <div className="skel" style={{ height: 240 }} />
      </div>
    </div>
  );
}
