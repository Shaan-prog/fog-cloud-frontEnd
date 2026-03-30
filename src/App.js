import React, { useEffect, useMemo, useRef, useState } from "react";

const API_BASE = process.env.REACT_APP_API_BASE_URL || "http://fog-node-backend-env.eba-mvpshump.eu-west-1.elasticbeanstalk.com";

const POLL_MS = Number(process.env.REACT_APP_POLL_MS || 10000); // 5s default (set 1000 locally if you want)

// ---------- animated number ----------
function useAnimatedNumber(target, durationMs = 550) {
  const [value, setValue] = useState(target ?? 0);
  const prevRef = useRef(target ?? 0);

  useEffect(() => {
    const to = typeof target === "number" && !Number.isNaN(target) ? target : 0;
    const from = typeof prevRef.current === "number" ? prevRef.current : 0;

    const start = performance.now();
    let raf = 0;

    function tick(now) {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (to - from) * eased;
      setValue(current);
      if (t < 1) raf = requestAnimationFrame(tick);
      else prevRef.current = to;
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return value;
}

function fmt(value, decimals = 2) {
  if (value === null || value === undefined) return "--";
  if (typeof value !== "number" || Number.isNaN(value)) return "--";
  return value.toFixed(decimals);
}

function MetricCard({ title, emoji, value, unit, accent }) {
  const animated = useAnimatedNumber(typeof value === "number" ? value : 0);
  const display = typeof value === "number" ? fmt(animated, 2) : "--";

  return (
    <div className="card" style={{ ["--accent"]: accent }}>
      <div className="cardTop">
        <div className="emoji">{emoji}</div>
        <div>
          <div className="title">{title}</div>
          <div className="subtitle">Live rolling average</div>
        </div>
      </div>

      <div className="valueRow">
        <div className="value">{display}</div>
        <div className="unit">{unit}</div>
      </div>

      <div className="glow" />
    </div>
  );
}

function FiveHourSummary() {
  const summary = {
    window: "Last 5 hours",
    temperature_avg: 73.84,
    vibration_avg: 0.29,
    pressure_avg: 2.12,
    rpm_avg: 1589.4,
  };

  return (
    <div className="wideCard">
      <div className="wideTop">
        <div>
          <div className="wideTitle">📊 {summary.window} — Average Readings</div>
          <div className="wideSub">Hard-coded demo values (will be computed later)</div>
        </div>
        <div className="wideChip">5h window</div>
      </div>

      <div className="wideGrid">
        <MiniStat label="🌡️ Temperature" value={`${summary.temperature_avg.toFixed(2)} °C`} />
        <MiniStat label="📳 Vibration" value={`${summary.vibration_avg.toFixed(2)} g`} />
        <MiniStat label="🧯 Pressure" value={`${summary.pressure_avg.toFixed(2)} bar`} />
        <MiniStat label="⚙️ RPM" value={`${summary.rpm_avg.toFixed(1)} rpm`} />
      </div>
    </div>
  );
}

function MiniStat({ label, value }) {
  return (
    <div className="miniStat">
      <div className="miniLabel">{label}</div>
      <div className="miniValue">{value}</div>
    </div>
  );
}

function EmptyEquipmentState() {
  return (
    <div className="emptyWrap">
      <div className="emptyCard">
        <div className="emptyAnim" aria-hidden="true">
          <div className="ring ring1" />
          <div className="ring ring2" />
          <div className="plug">
            <div className="plugTop" />
            <div className="plugPins">
              <span />
              <span />
            </div>
            <div className="plugCable" />
          </div>
        </div>

        <div className="emptyText">
          <h2 className="emptyTitle">Please connect the equipment to run this dashboard..</h2>
          <p className="emptySub">
            No live readings detected yet. Start the simulator (or connect the machine) and we’ll
            begin monitoring automatically.
          </p>

          <div className="emptyHints">
            <div className="hint">
              <span className="hintDot" />
              Ensure the device is sending to <span className="mono">/sensor-data</span>
            </div>
            <div className="hint">
              <span className="hintDot" />
              Then refresh will happen automatically (polling every 1s)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let timerId;

    async function tick() {
      try {
        setErr("");
        const res = await fetch(`${API_BASE}/aggregate?last_n=20`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        setData(json);
      } catch (e) {
        setErr(String(e));
      } finally {
        timerId = setTimeout(tick, POLL_MS);
      }
    }

    tick();
    return () => clearTimeout(timerId);
  }, []);

  const metrics = useMemo(() => {
    if (!data || data.count === 0) return null;
    return [
      { title: "Temperature (avg)", emoji: "🌡️", value: data.temperature_avg, unit: "°C", accent: "#ff5c7a" },
      { title: "Vibration (avg)", emoji: "📳", value: data.vibration_avg, unit: "g", accent: "#7c5cff" },
      { title: "Pressure (avg)", emoji: "🧯", value: data.pressure_avg, unit: "bar", accent: "#22c55e" },
      { title: "RPM (avg)", emoji: "⚙️", value: data.rpm_avg, unit: "rpm", accent: "#f59e0b" },
    ];
  }, [data]);

  return (
    <div className="page">
      <style>{css}</style>

      <header className="header">
        <div className="headerText">
          <h1 className="heading">Critical Tool Monitoring System</h1>
          <p className="tagline">Fog analytics running locally • Updated every second</p>
        </div>

        <div className="pulseBadge" title="Live polling indicator">
          <span className="dot" />
          LIVE
        </div>
      </header>

      {err && (
        <div className="errorBox">
          <b>Error:</b> {err}
        </div>
      )}

      {!data ? (
        <p className="muted">Loading…</p>
      ) : data.count === 0 ? (
        <EmptyEquipmentState />
      ) : (
        <>
          <div className="grid">
            {metrics.map((m) => (
              <MetricCard key={m.title} {...m} />
            ))}
          </div>

          <FiveHourSummary />
        </>
      )}
    </div>
  );
}

const css = `
:root {
  --bg0: #070a12;
  --bg1: #0b1220;
  --text: rgba(255,255,255,0.92);
  --muted: rgba(255,255,255,0.65);
}

* { box-sizing: border-box; }

.page{
  min-height: 100vh;
  width: 100%;
  padding: 34px 34px 50px;
  background:
    radial-gradient(1200px 600px at 10% 0%, rgba(124,92,255,0.18), transparent 60%),
    radial-gradient(900px 500px at 90% 10%, rgba(255,92,122,0.16), transparent 60%),
    linear-gradient(180deg, var(--bg0), var(--bg1));
  color: var(--text);
  font-family: system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, Arial, "Apple Color Emoji","Segoe UI Emoji";
  max-width: 1280px;
  margin: 0 auto;
}

.header{
  display:flex;
  align-items:flex-start;
  justify-content:space-between;
  gap: 18px;
  margin-bottom: 22px;
}

.heading{
  margin: 0;
  font-size: clamp(30px, 3.2vw, 44px);
  letter-spacing: 0.2px;
  background: linear-gradient(90deg, #ffffff, rgba(255,255,255,0.72));
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: slideIn 650ms ease-out both;
}

.tagline{
  margin: 10px 0 0;
  color: var(--muted);
  font-size: 15px;
  animation: fadeUp 700ms ease-out both;
  animation-delay: 70ms;
}

.pulseBadge{
  display:flex;
  align-items:center;
  gap: 10px;
  padding: 11px 14px;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.06);
  color: rgba(255,255,255,0.85);
  font-weight: 800;
  letter-spacing: 0.7px;
  user-select: none;
}

.dot{
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 0 0 rgba(34,197,94,0.45);
  animation: pulse 1.2s infinite;
}

.errorBox{
  background: rgba(255, 80, 80, 0.10);
  border: 1px solid rgba(255, 80, 80, 0.35);
  color: rgba(255,255,255,0.92);
  padding: 12px 14px;
  border-radius: 12px;
  margin: 14px 0;
}

.muted{ color: var(--muted); }

.grid{
  display:grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  margin-top: 18px;
}

@media (max-width: 820px){
  .page{ padding: 24px 16px 40px; }
  .grid{ grid-template-columns: 1fr; }
}

/* metric cards */
.card{
  position: relative;
  overflow: hidden;
  border-radius: 18px;
  padding: 20px 20px 18px;
  min-height: 140px;
  border: 1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.04);
  backdrop-filter: blur(10px);
  transform: translateY(0);
  animation: cardIn 550ms ease-out both;
}

.card:hover{
  transform: translateY(-3px);
  border-color: rgba(255,255,255,0.18);
}

.cardTop{
  display:flex;
  gap: 14px;
  align-items:center;
}

.emoji{
  font-size: 30px;
  filter: drop-shadow(0 10px 18px rgba(0,0,0,0.35));
}

.title{
  font-weight: 900;
  letter-spacing: 0.2px;
  font-size: 16px;
}

.subtitle{
  font-size: 12px;
  color: var(--muted);
  margin-top: 3px;
}

.valueRow{
  display:flex;
  align-items:baseline;
  gap: 12px;
  margin-top: 16px;
}

.value{
  font-size: 46px;
  line-height: 1;
  font-weight: 950;
  letter-spacing: 0.3px;
}

.unit{
  color: rgba(255,255,255,0.70);
  font-size: 14px;
  font-weight: 800;
}

.glow{
  position:absolute;
  inset: -40px -40px auto auto;
  width: 220px;
  height: 220px;
  background: radial-gradient(circle at 30% 30%, var(--accent), transparent 65%);
  opacity: 0.55;
  pointer-events:none;
  transform: rotate(15deg);
  filter: blur(2px);
}

/* bottom wide card */
.wideCard{
  margin-top: 22px;
  border-radius: 18px;
  padding: 18px 18px 16px;
  border: 1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.035);
  backdrop-filter: blur(10px);
  overflow: hidden;
  position: relative;
}

.wideCard:before{
  content:"";
  position:absolute;
  inset: -60px -60px auto auto;
  width: 320px;
  height: 320px;
  background: radial-gradient(circle at 30% 30%, rgba(59,130,246,0.22), transparent 60%);
  filter: blur(2px);
  transform: rotate(12deg);
  pointer-events:none;
}

.wideTop{
  display:flex;
  justify-content:space-between;
  align-items:flex-start;
  gap: 14px;
}

.wideTitle{
  font-weight: 950;
  letter-spacing: 0.2px;
  font-size: 16px;
}

.wideSub{
  margin-top: 4px;
  color: var(--muted);
  font-size: 12px;
}

.wideChip{
  border: 1px solid rgba(255,255,255,0.14);
  background: rgba(255,255,255,0.06);
  padding: 8px 10px;
  border-radius: 999px;
  font-weight: 850;
  color: rgba(255,255,255,0.86);
  white-space: nowrap;
}

.wideGrid{
  margin-top: 14px;
  display:grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  position: relative;
  z-index: 1;
}

@media (max-width: 820px){
  .wideGrid{ grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

.miniStat{
  padding: 12px 12px;
  border-radius: 14px;
  border: 1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.03);
}

.miniLabel{
  color: rgba(255,255,255,0.70);
  font-size: 12px;
  font-weight: 800;
}

.miniValue{
  margin-top: 6px;
  font-size: 20px;
  font-weight: 950;
}

/* empty equipment state */
.emptyWrap{
  margin-top: 18px;
  min-height: calc(100vh - 170px);
  display:flex;
  align-items:center;
  justify-content:center;
}

.emptyCard{
  width: min(920px, 100%);
  border-radius: 18px;
  padding: 22px 20px;
  border: 1px solid rgba(255,255,255,0.10);
  background: rgba(255,255,255,0.03);
  backdrop-filter: blur(10px);
  display:flex;
  gap: 18px;
  align-items:center;
  overflow:hidden;
  position: relative;
}

.emptyCard:before{
  content:"";
  position:absolute;
  inset: -120px auto auto -120px;
  width: 320px;
  height: 320px;
  background: radial-gradient(circle at 30% 30%, rgba(124,92,255,0.22), transparent 60%);
  filter: blur(2px);
  pointer-events:none;
}

.emptyAnim{
  position: relative;
  width: 170px;
  height: 170px;
  flex: 0 0 auto;
  display:flex;
  align-items:center;
  justify-content:center;
}

.ring{
  position:absolute;
  inset: 10px;
  border-radius: 999px;
  border: 2px solid rgba(255,255,255,0.10);
}

.ring1{
  animation: spin 3.4s linear infinite;
  border-top-color: rgba(124,92,255,0.55);
  border-right-color: rgba(255,92,122,0.35);
}

.ring2{
  inset: 26px;
  animation: spin 2.2s linear infinite reverse;
  border-left-color: rgba(34,197,94,0.45);
  border-bottom-color: rgba(245,158,11,0.35);
}

.plug{
  position: relative;
  width: 76px;
  height: 92px;
  border-radius: 16px;
  border: 1px solid rgba(255,255,255,0.14);
  background: rgba(255,255,255,0.06);
  box-shadow: 0 14px 30px rgba(0,0,0,0.35);
  animation: floaty 2.4s ease-in-out infinite;
}

.plugTop{
  position:absolute;
  inset: 10px 10px auto 10px;
  height: 18px;
  border-radius: 12px;
  background: linear-gradient(90deg, rgba(255,255,255,0.12), rgba(255,255,255,0.04));
}

.plugPins{
  position:absolute;
  inset: auto 0 18px 0;
  display:flex;
  justify-content:center;
  gap: 12px;
}

.plugPins span{
  display:block;
  width: 8px;
  height: 18px;
  border-radius: 8px;
  background: rgba(255,255,255,0.38);
}

.plugCable{
  position:absolute;
  left: 50%;
  bottom: -30px;
  width: 10px;
  height: 32px;
  transform: translateX(-50%);
  border-radius: 999px;
  background: rgba(255,255,255,0.12);
}

.emptyText{
  position: relative;
  z-index: 1;
}

.emptyTitle{
  margin: 0;
  font-size: clamp(20px, 2.2vw, 28px);
  letter-spacing: 0.2px;
}

.emptySub{
  margin: 10px 0 0;
  color: var(--muted);
  line-height: 1.5;
  max-width: 580px;
}

.emptyHints{
  margin-top: 14px;
  display:flex;
  flex-direction:column;
  gap: 8px;
  color: rgba(255,255,255,0.72);
  font-size: 13px;
}

.hint{
  display:flex;
  align-items:center;
  gap: 10px;
}

.hintDot{
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: rgba(255,255,255,0.25);
}

.mono{
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
  padding: 2px 6px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.06);
}

@media (max-width: 820px){
  .emptyCard{ flex-direction: column; text-align:center; }
}

@keyframes pulse {
  0% { box-shadow: 0 0 0 0 rgba(34,197,94,0.45); }
  70% { box-shadow: 0 0 0 10px rgba(34,197,94,0); }
  100% { box-shadow: 0 0 0 0 rgba(34,197,94,0); }
}

@keyframes slideIn {
  from { opacity: 0; transform: translateY(-6px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes fadeUp {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes cardIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

@keyframes floaty {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-7px); }
}
`;