import React, { useState, useEffect, useRef } from "react";
import "./App.css";

/* ---------- Static config ---------- */

const FOODS = [
  { name: "Carrot", emoji: "🥕", baseline: 18, idealTemp: 4, idealHumidity: 65 },
  { name: "Tomato", emoji: "🍅", baseline: 12, idealTemp: 10, idealHumidity: 70 },
  { name: "Lettuce", emoji: "🥬", baseline: 10, idealTemp: 2, idealHumidity: 60 },
  { name: "Grapes", emoji: "🍇", baseline: 14, idealTemp: 1, idealHumidity: 68 },
  { name: "Yogurt", emoji: "🥛", baseline: 12, idealTemp: 4, idealHumidity: 55 },
  { name: "Spinach", emoji: "🥗", baseline: 8, idealTemp: 2, idealHumidity: 62 },
  { name: "Banana", emoji: "🍌", baseline: 9, idealTemp: 13, idealHumidity: 60 },
  { name: "Fish", emoji: "🐟", baseline: 3, idealTemp: 1, idealHumidity: 50 },
];

const INITIAL_HISTORY = [
  { truck: "Truck A", food: "Carrot", emoji: "🥕", temp: 8, humidity: 65, days: 5, shelfLife: 6.9, status: "Safe" },
  { truck: "Truck B", food: "Tomato", emoji: "🍅", temp: 12, humidity: 70, days: 3, shelfLife: 1.8, status: "Unsafe" },
  { truck: "Truck C", food: "Lettuce", emoji: "🥬", temp: 5, humidity: 60, days: 4, shelfLife: 4.2, status: "Warning" },
  { truck: "Truck D", food: "Grapes", emoji: "🍇", temp: 10, humidity: 68, days: 6, shelfLife: 5.6, status: "Warning" },
];

const INITIAL_SENSOR = [
  { t: "10:21 PM", temp: 8.3, humidity: 64 },
  { t: "10:22 PM", temp: 8.1, humidity: 63 },
  { t: "10:23 PM", temp: 8.3, humidity: 64 },
  { t: "10:24 PM", temp: 8.4, humidity: 65 },
  { t: "10:25 PM", temp: 8.4, humidity: 65 },
];

const MAX_POINTS = 8;

/* ---------- Helpers ---------- */

function statusFromDays(days) {
  if (days >= 5) return "Safe";
  if (days >= 2) return "Warning";
  return "Unsafe";
}

function predictShelfLife({ foodName, temperature, humidity, daysInTransit }) {
  const food = FOODS.find((f) => f.name === foodName) ?? FOODS[0];
  const tempDelta = Math.max(0, temperature - food.idealTemp);
  const humidityDelta = Math.abs(humidity - food.idealHumidity);

  const tempFactor = Math.max(0.25, 1 - tempDelta * 0.055);
  const humidityFactor = Math.max(0.6, 1 - humidityDelta * 0.004);

  const raw = food.baseline * tempFactor * humidityFactor - daysInTransit;
  const remaining = Math.max(0, Math.round(raw * 10) / 10);

  return {
    remaining,
    status: statusFromDays(remaining),
    emoji: food.emoji,
    tempFactor,
    humidityFactor,
    daysInTransit,
  };
}

function nowLabel() {
  const d = new Date();
  return {
    date: d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }),
    time: d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", hour12: true }),
  };
}

function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v));
}

/* ---------- Temperature wave (now sharp-edged rectangular bars) ---------- */

function TemperatureWave({ data }) {
  const bars = data.slice(-5);
  const values = bars.map((d) => d.temp);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  return (
    <div className="wave-track">
      {bars.map((d, i) => {
        const pct = 45 + ((d.temp - min) / span) * 55;
        return (
          <div
            key={i}
            className="wave-bar"
            style={{ height: `${pct}%`, animationDelay: `${i * 0.18}s` }}
          >
            <span className="wave-bar-label">{d.temp}°C</span>
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Shelf-life trend chart ---------- */

function TrendChart({ startDays, remaining }) {
  const width = 300;
  const height = 130;
  const padX = 8;
  const padY = 14;
  const points = 6;
  const thresholdDays = 2;

  const maxVal = Math.max(startDays, thresholdDays * 1.6, 1);
  const yFor = (v) => padY + (height - padY * 2) * (1 - clamp(v, 0, maxVal) / maxVal);
  const xFor = (i) => padX + (i / (points - 1)) * (width - padX * 2);

  const series = Array.from({ length: points }, (_, i) => {
    const t = i / (points - 1);
    return startDays - (startDays - remaining) * t;
  });

  const path = series.map((v, i) => `${i === 0 ? "M" : "L"} ${xFor(i)} ${yFor(v)}`).join(" ");
  const lastX = xFor(points - 1);
  const lastY = yFor(series[points - 1]);
  const thresholdY = yFor(thresholdDays);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="trend-svg" role="img" aria-label="Predicted shelf life decay over remaining transit time">
      <line x1={padX} x2={width - padX} y1={thresholdY} y2={thresholdY} className="trend-threshold-line" />
      <text x={width - padX} y={thresholdY - 4} className="trend-threshold-label" textAnchor="end">Unsafe line</text>
      <path d={path} className="trend-line" />
      <circle cx={lastX} cy={lastY} r="4" className="trend-dot" />
      <text x={padX} y={height - 2} className="trend-axis-label">Day 0</text>
      <text x={width - padX} y={height - 2} className="trend-axis-label" textAnchor="end">Day 6</text>
    </svg>
  );
}

/* ---------- Reroute map ---------- */

function RerouteMap({ critical }) {
  return (
    <div className="map-wrap">
      <svg viewBox="0 0 300 150" className="map-svg" role="img" aria-label="Route map showing suggested reroute">
        {critical ? (
          <>
            <path d="M16,120 C80,96 110,48 175,40 C220,34 255,56 285,32" className="map-road" />
            <path d="M16,120 C80,96 110,48 175,40" className="map-road-active" />
            <circle cx="16" cy="120" r="6" className="map-pin map-pin-origin" />
            <text x="4" y="136" className="map-label">Origin</text>
            <circle cx="175" cy="40" r="7" className="map-pin map-pin-danger" />
            <text x="128" y="28" className="map-label map-label-danger">{critical.truck} (Unsafe)</text>
            <circle cx="225" cy="72" r="7" className="map-pin map-pin-safe" />
            <text x="180" y="92" className="map-label map-label-safe">Cold Storage Hub 3</text>
            <path d="M175,40 L225,72" className="map-reroute-line" />
          </>
        ) : (
          <>
            <path d="M16,120 C80,96 110,48 175,40 C220,34 255,56 285,32" className="map-road-active" />
            <circle cx="16" cy="120" r="6" className="map-pin map-pin-origin" />
            <text x="4" y="136" className="map-label">Origin</text>
            <circle cx="285" cy="32" r="7" className="map-pin map-pin-safe" />
            <text x="230" y="20" className="map-label map-label-safe">Destination</text>
          </>
        )}
      </svg>
    </div>
  );
}

/* ---------- Status pill ---------- */

function StatusPill({ status }) {
  const map = { Safe: "pill-safe", Warning: "pill-warning", Unsafe: "pill-unsafe" };
  return <span className={`pill ${map[status] ?? "pill-safe"}`}>{status}</span>;
}

/* ---------- Main App ---------- */

export default function App() {
  const [foodName, setFoodName] = useState("Carrot");
  const [temperature, setTemperature] = useState(8);
  const [humidity, setHumidity] = useState(65);
  const [daysInTransit, setDaysInTransit] = useState(5);

  const [result, setResult] = useState({
    food: "Carrot",
    emoji: "🥕",
    remaining: 6.9,
    status: "Warning",
    tempFactor: 0.78,
    humidityFactor: 0.98,
    daysInTransit: 5,
  });

  const [history, setHistory] = useState(INITIAL_HISTORY);
  const [sensorData, setSensorData] = useState(INITIAL_SENSOR);
  const [clock, setClock] = useState(nowLabel());
  const menuOpen = useRef(false);

  useEffect(() => {
    const id = setInterval(() => setClock(nowLabel()), 1000 * 30);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setSensorData((prev) => {
        const last = prev[prev.length - 1];
        const nextTemp = Math.round(clamp(last.temp + (Math.random() - 0.5) * 1.2, 2, 15) * 10) / 10;
        const nextHumidity = Math.round(clamp(last.humidity + (Math.random() - 0.5) * 3, 40, 90));
        const t = nowLabel().time;
        const next = [...prev, { t, temp: nextTemp, humidity: nextHumidity }];
        return next.length > MAX_POINTS ? next.slice(next.length - MAX_POINTS) : next;
      });
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const latestSensor = sensorData[sensorData.length - 1];

  function handlePredict(e) {
    e.preventDefault();
    const prediction = predictShelfLife({
      foodName,
      temperature: Number(temperature),
      humidity: Number(humidity),
      daysInTransit: Number(daysInTransit),
    });

    setResult({
      food: foodName,
      emoji: prediction.emoji,
      remaining: prediction.remaining,
      status: prediction.status,
      tempFactor: prediction.tempFactor,
      humidityFactor: prediction.humidityFactor,
      daysInTransit: prediction.daysInTransit,
    });

    setHistory((prev) => [
      {
        truck: `Truck ${String.fromCharCode(65 + (prev.length % 6))}`,
        food: foodName,
        emoji: prediction.emoji,
        temp: Number(temperature),
        humidity: Number(humidity),
        days: Number(daysInTransit),
        shelfLife: prediction.remaining,
        status: prediction.status,
      },
      ...prev,
    ]);
  }

  const criticalShipment = history.find((h) => h.status === "Unsafe");
  const safeCount = history.filter((h) => h.status === "Safe").length;
  const warningCount = history.filter((h) => h.status === "Warning").length;
  const unsafeCount = history.filter((h) => h.status === "Unsafe").length;
  const wasteAvoidedKg = safeCount * 40 + warningCount * 15;
  const valueSaved = wasteAvoidedKg * 86;
  const reroutesTriggered = unsafeCount;

  return (
    <div className="app">
      <header className="topbar">
        <button className="icon-btn" aria-label="Menu" onClick={() => (menuOpen.current = !menuOpen.current)}>
          <span className="hamburger" />
        </button>

        <div className="brand">
          <span className="brand-mark" aria-hidden="true">📦🌱</span>
          <div>
            <h1>Perishable Food Logistics Waste Predictor</h1>
            <p className="brand-sub">Smart Prediction &middot; Real-time Monitoring &middot; Reduce Food Waste 🌿🌿</p>
          </div>
        </div>

        <div className="clock-chip">
          <span>📅 {clock.date}</span>
          <span className="clock-sep">&middot;</span>
          <span>{clock.time}</span>
        </div>
      </header>

      {criticalShipment && (
        <div className="alert-banner">
          <span className="alert-dot" />
          <div className="alert-copy">
            <p className="alert-text">
              {criticalShipment.truck} ({criticalShipment.food} batch) crossed into Unsafe — {criticalShipment.shelfLife} days remaining
            </p>
            <p className="alert-sub">Driver notified. Rerouting suggested to Cold Storage Hub #3, 6.2 km away.</p>
          </div>
          <button className="alert-cta">View reroute →</button>
        </div>
      )}

      <main className="grid6">
        {/* Food Prediction */}
        <section className="card">
          <div className="card-head">
            <div className="badge badge-pink">📊</div>
            <div>
              <h2>Food Prediction</h2>
              <p className="muted">Remaining shelf life + why</p>
            </div>
          </div>

          <form className="form-row" onSubmit={handlePredict}>
            <label className="field">
              <span>Food</span>
              <select value={foodName} onChange={(e) => setFoodName(e.target.value)}>
                {FOODS.map((f) => (
                  <option key={f.name} value={f.name}>{f.emoji} {f.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Temp (°C)</span>
              <input type="number" value={temperature} onChange={(e) => setTemperature(e.target.value)} step="0.1" />
            </label>
            <label className="field">
              <span>Humidity (%)</span>
              <input type="number" value={humidity} onChange={(e) => setHumidity(e.target.value)} min="0" max="100" />
            </label>
            <label className="field">
              <span>Days in transit</span>
              <input type="number" value={daysInTransit} onChange={(e) => setDaysInTransit(e.target.value)} min="0" />
            </label>
            <button type="submit" className="predict-btn">🔮 Predict Shelf Life</button>
          </form>

          <div className="result-box">
            <p className="result-food">{result.emoji} {result.food}</p>
            <p className="result-days">{result.remaining} <span>days remaining</span></p>
            <StatusPill status={result.status} />

            <p className="factor-heading">Prediction factors</p>
            <div className="factor-row">
              <span className="factor-name">Temp deviation</span>
              <div className="factor-track"><div className="factor-fill factor-fill-pink" style={{ width: `${Math.round((1 - result.tempFactor) * 100)}%` }} /></div>
            </div>
            <div className="factor-row">
              <span className="factor-name">Humidity</span>
              <div className="factor-track"><div className="factor-fill factor-fill-blue" style={{ width: `${Math.round((1 - result.humidityFactor) * 100)}%` }} /></div>
            </div>
            <div className="factor-row">
              <span className="factor-name">Days in transit</span>
              <div className="factor-track"><div className="factor-fill factor-fill-purple" style={{ width: `${clamp(result.daysInTransit * 10, 5, 100)}%` }} /></div>
            </div>
          </div>
        </section>

        {/* IoT Monitoring */}
        <section className="card">
          <div className="card-head">
            <div className="badge badge-blue">🌡️</div>
            <div>
              <h2>IoT Monitoring</h2>
              <p className="muted">Real-time temp &amp; humidity</p>
            </div>
            <span className="live-chip">🟢 Live</span>
          </div>

          <div className="stat-row">
            <div className="stat-box">
              <p className="muted small">Temp</p>
              <p className="stat-value">{latestSensor.temp}°C</p>
            </div>
            <div className="stat-box">
              <p className="muted small">Humidity</p>
              <p className="stat-value">{latestSensor.humidity}%</p>
            </div>
            <div className="stat-box">
              <p className="muted small">Status</p>
              <p className="stat-value stat-online">Online</p>
            </div>
          </div>

          <p className="wave-heading">📈 Live temperature wave</p>
          <TemperatureWave data={sensorData} />
        </section>

        {/* Shelf-life forecast */}
        <section className="card">
          <div className="card-head">
            <div className="badge badge-purple">📉</div>
            <div>
              <h2>Shelf-life Forecast</h2>
              <p className="muted">Predicted decay vs. safe threshold</p>
            </div>
          </div>
          <TrendChart startDays={result.remaining + result.daysInTransit} remaining={result.remaining} />
        </section>

        {/* Reroute suggestion */}
        <section className="card">
          <div className="card-head">
            <div className="badge badge-green">🗺️</div>
            <div>
              <h2>{criticalShipment ? "Reroute Suggestion" : "Route Overview"}</h2>
              <p className="muted">{criticalShipment ? "Nearest safe drop-off point" : "No reroutes needed"}</p>
            </div>
          </div>
          <RerouteMap critical={criticalShipment} />
        </section>

        {/* Fleet overview */}
        <section className="card">
          <div className="card-head">
            <div className="badge badge-orange">🚚</div>
            <div>
              <h2>Fleet Overview</h2>
              <p className="muted">All active shipments</p>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Truck</th><th>Cargo</th><th>Shelf life</th><th>Status</th></tr>
              </thead>
              <tbody>
                {history.slice(0, 4).map((row, i) => (
                  <tr key={i}>
                    <td>{row.truck}</td>
                    <td>{row.emoji} {row.food}</td>
                    <td className="shelf-life-cell">{row.shelfLife} days</td>
                    <td><StatusPill status={row.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {criticalShipment && <p className="route-tag">1 reroute in progress</p>}
        </section>

        {/* Impact this week */}
        <section className="card">
          <div className="card-head">
            <div className="badge badge-pink">🌍</div>
            <div>
              <h2>Impact This Week</h2>
              <p className="muted">SDG 2 &amp; SDG 12 in numbers</p>
            </div>
          </div>
          <div className="impact-grid">
            <div className="impact-box">
              <p className="impact-num">{wasteAvoidedKg} kg</p>
              <p className="impact-label">Food waste avoided</p>
            </div>
            <div className="impact-box">
              <p className="impact-num">₹{valueSaved.toLocaleString("en-IN")}</p>
              <p className="impact-label">Inventory value saved</p>
            </div>
            <div className="impact-box">
              <p className="impact-num">{reroutesTriggered}</p>
              <p className="impact-label">Reroutes triggered</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}