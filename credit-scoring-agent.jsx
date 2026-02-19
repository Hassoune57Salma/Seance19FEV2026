import { useState, useEffect, useRef } from "react";

// ── Palette & constants ──────────────────────────────────────────────────────
const PALETTE = {
  bg: "#0a0f1e",
  surface: "#111827",
  surfaceHover: "#1a2235",
  border: "#1e2d45",
  accent: "#00d4aa",
  accentSoft: "rgba(0,212,170,0.12)",
  accentGlow: "rgba(0,212,170,0.35)",
  danger: "#ff4d6d",
  dangerSoft: "rgba(255,77,109,0.12)",
  warning: "#ffb547",
  warningSoft: "rgba(255,181,71,0.12)",
  text: "#e8f0fe",
  textMuted: "#8899bb",
  textDim: "#4a5a7a",
  gold: "#f5c542",
  blue: "#4895ef",
};

// ── Scoring engine ────────────────────────────────────────────────────────────
function computeScore(data) {
  let score = 300;
  const factors = [];

  // Income vs charges ratio
  const netIncome = data.income - data.charges;
  const incomeRatio = netIncome / data.income;
  if (incomeRatio > 0.5) { score += 120; factors.push({ label: "Capacité d'épargne", impact: +120, type: "positive" }); }
  else if (incomeRatio > 0.3) { score += 70; factors.push({ label: "Capacité d'épargne", impact: +70, type: "positive" }); }
  else if (incomeRatio > 0.1) { score += 20; factors.push({ label: "Capacité d'épargne", impact: +20, type: "neutral" }); }
  else { score -= 40; factors.push({ label: "Capacité d'épargne insuffisante", impact: -40, type: "negative" }); }

  // Debt-to-income ratio
  const dti = data.debt / (data.income * 12);
  if (dti < 0.1) { score += 100; factors.push({ label: "Ratio dette/revenus faible", impact: +100, type: "positive" }); }
  else if (dti < 0.3) { score += 50; factors.push({ label: "Ratio dette/revenus modéré", impact: +50, type: "positive" }); }
  else if (dti < 0.5) { score += 10; factors.push({ label: "Ratio dette/revenus élevé", impact: +10, type: "neutral" }); }
  else { score -= 60; factors.push({ label: "Surendettement détecté", impact: -60, type: "negative" }); }

  // Payment history
  const paymentScores = { excellent: 150, good: 80, fair: 20, poor: -80 };
  const paymentImpacts = { excellent: "positive", good: "positive", fair: "neutral", poor: "negative" };
  score += paymentScores[data.paymentHistory];
  factors.push({ label: "Historique de paiement", impact: paymentScores[data.paymentHistory], type: paymentImpacts[data.paymentHistory] });

  // Employment stability
  const empScores = { permanent: 90, contract: 40, freelance: 20, unemployed: -100 };
  const empImpacts = { permanent: "positive", contract: "positive", freelance: "neutral", unemployed: "negative" };
  score += empScores[data.employment];
  factors.push({ label: "Stabilité emploi", impact: empScores[data.employment], type: empImpacts[data.employment] });

  // Age factor
  if (data.age >= 30 && data.age <= 55) { score += 30; factors.push({ label: "Profil d'âge optimal", impact: +30, type: "positive" }); }
  else if (data.age < 25) { score -= 20; factors.push({ label: "Profil jeune (risque modéré)", impact: -20, type: "neutral" }); }

  // Marital status
  if (data.marital === "married") { score += 20; factors.push({ label: "Situation familiale stable", impact: +20, type: "positive" }); }

  // Banking history
  const bankScores = { long: 50, medium: 25, short: 0, none: -30 };
  if (bankScores[data.bankHistory] !== 0) {
    score += bankScores[data.bankHistory];
    factors.push({ label: "Ancienneté bancaire", impact: bankScores[data.bankHistory], type: bankScores[data.bankHistory] > 0 ? "positive" : "negative" });
  }

  // Clamp to 300–850
  score = Math.min(850, Math.max(300, score));

  let risk, recommendation, color, emoji;
  if (score >= 750) { risk = "Très faible"; recommendation = "APPROUVER"; color = PALETTE.accent; emoji = "✅"; }
  else if (score >= 650) { risk = "Faible"; recommendation = "APPROUVER"; color = PALETTE.accent; emoji = "✅"; }
  else if (score >= 550) { risk = "Modéré"; recommendation = "RÉVISER"; color = PALETTE.warning; emoji = "⚠️"; }
  else if (score >= 450) { risk = "Élevé"; recommendation = "REFUSER"; color = PALETTE.danger; emoji = "❌"; }
  else { risk = "Très élevé"; recommendation = "REFUSER"; color = PALETTE.danger; emoji = "❌"; }

  const maxCredit = Math.max(0, Math.round((score - 300) / 550 * netIncome * 48 / 10000) * 10000);
  const monthlyPayment = maxCredit > 0 ? Math.round(maxCredit * 0.025) : 0;
  const interestRate = score >= 750 ? 4.5 : score >= 650 ? 6.5 : score >= 550 ? 9.5 : 14.5;

  return { score, risk, recommendation, color, emoji, factors, maxCredit, monthlyPayment, interestRate, netIncome };
}

// ── Gauge component ──────────────────────────────────────────────────────────
function ScoreGauge({ score, color, animate }) {
  const canvasRef = useRef(null);
  const [displayScore, setDisplayScore] = useState(300);

  useEffect(() => {
    if (!animate) return;
    let start = 300;
    const end = score;
    const duration = 1200;
    const startTime = performance.now();
    const step = (now) => {
      const t = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayScore(Math.round(start + (end - start) * eased));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [score, animate]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const W = canvas.width, H = canvas.height;
    const cx = W / 2, cy = H * 0.72;
    const R = W * 0.38;
    ctx.clearRect(0, 0, W, H);

    // Background arc
    ctx.beginPath();
    ctx.arc(cx, cy, R, Math.PI, 0, false);
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 18;
    ctx.lineCap = "round";
    ctx.stroke();

    // Colored zone arcs
    const zones = [
      { from: 300, to: 449, color: "#ff4d6d" },
      { from: 450, to: 549, color: "#ff8c42" },
      { from: 550, to: 649, color: "#ffb547" },
      { from: 650, to: 749, color: "#a8d8ea" },
      { from: 750, to: 850, color: "#00d4aa" },
    ];
    zones.forEach(z => {
      const startAngle = Math.PI + (z.from - 300) / 550 * Math.PI;
      const endAngle = Math.PI + (z.to - 300) / 550 * Math.PI;
      ctx.beginPath();
      ctx.arc(cx, cy, R, startAngle, endAngle, false);
      ctx.strokeStyle = z.color + "44";
      ctx.lineWidth = 18;
      ctx.stroke();
    });

    // Progress arc
    const progress = (displayScore - 300) / 550;
    const endAngle = Math.PI + progress * Math.PI;
    const grad = ctx.createLinearGradient(cx - R, cy, cx + R, cy);
    grad.addColorStop(0, "#ff4d6d");
    grad.addColorStop(0.5, "#ffb547");
    grad.addColorStop(1, "#00d4aa");
    ctx.beginPath();
    ctx.arc(cx, cy, R, Math.PI, endAngle, false);
    ctx.strokeStyle = color;
    ctx.lineWidth = 18;
    ctx.lineCap = "round";
    ctx.stroke();

    // Needle dot
    const angle = Math.PI + progress * Math.PI;
    const nx = cx + R * Math.cos(angle);
    const ny = cy + R * Math.sin(angle);
    ctx.beginPath();
    ctx.arc(nx, ny, 9, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 20;
    ctx.fill();
    ctx.shadowBlur = 0;
  }, [displayScore, color]);

  return (
    <div style={{ textAlign: "center", position: "relative" }}>
      <canvas ref={canvasRef} width={280} height={160} style={{ width: "100%", maxWidth: 280 }} />
      <div style={{ marginTop: -30, fontSize: 52, fontWeight: 900, color, fontFamily: "'DM Mono', monospace", letterSpacing: -2, textShadow: `0 0 30px ${color}88` }}>
        {displayScore}
      </div>
      <div style={{ fontSize: 11, color: PALETTE.textMuted, letterSpacing: 3, textTransform: "uppercase", marginTop: 4 }}>Score de Crédit</div>
      <div style={{ display: "flex", justifyContent: "space-between", padding: "0 20px", marginTop: 8 }}>
        <span style={{ fontSize: 11, color: PALETTE.danger }}>300</span>
        <span style={{ fontSize: 11, color: PALETTE.textDim }}>Faible → Excellent</span>
        <span style={{ fontSize: 11, color: PALETTE.accent }}>850</span>
      </div>
    </div>
  );
}

// ── Factor bar ───────────────────────────────────────────────────────────────
function FactorBar({ factor, delay }) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => {
      setWidth(Math.abs(factor.impact) / 1.5);
    }, delay);
    return () => clearTimeout(t);
  }, [factor, delay]);

  const color = factor.type === "positive" ? PALETTE.accent : factor.type === "negative" ? PALETTE.danger : PALETTE.warning;
  const sign = factor.impact > 0 ? "+" : "";

  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: PALETTE.text }}>{factor.label}</span>
        <span style={{ fontSize: 12, fontWeight: 700, color, fontFamily: "'DM Mono', monospace" }}>{sign}{factor.impact} pts</span>
      </div>
      <div style={{ background: PALETTE.border, borderRadius: 4, height: 6, overflow: "hidden" }}>
        <div style={{
          height: "100%",
          width: `${width}%`,
          background: color,
          borderRadius: 4,
          boxShadow: `0 0 8px ${color}88`,
          transition: "width 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)",
        }} />
      </div>
    </div>
  );
}

// ── Simulation slider ─────────────────────────────────────────────────────────
function SimulationPanel({ baseScore, formData }) {
  const [amount, setAmount] = useState(50000);
  const [duration, setDuration] = useState(24);
  const rate = baseScore >= 750 ? 4.5 : baseScore >= 650 ? 6.5 : baseScore >= 550 ? 9.5 : 14.5;
  const monthlyRate = rate / 100 / 12;
  const monthly = amount * monthlyRate / (1 - Math.pow(1 + monthlyRate, -duration));
  const total = monthly * duration;
  const totalInterest = total - amount;
  const dti = monthly / formData.income * 100;
  const dtiOk = dti < 33;

  return (
    <div style={{ background: PALETTE.surface, borderRadius: 16, padding: 24, border: `1px solid ${PALETTE.border}` }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: PALETTE.accent, letterSpacing: 2, textTransform: "uppercase", marginBottom: 20 }}>
        🧮 Simulateur de Remboursement
      </div>
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ fontSize: 12, color: PALETTE.textMuted }}>Montant demandé</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: PALETTE.text, fontFamily: "'DM Mono', monospace" }}>{amount.toLocaleString("fr-MA")} MAD</span>
        </div>
        <input type="range" min={10000} max={500000} step={5000} value={amount} onChange={e => setAmount(+e.target.value)}
          style={{ width: "100%", accentColor: PALETTE.accent }} />
      </div>
      <div style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <span style={{ fontSize: 12, color: PALETTE.textMuted }}>Durée</span>
          <span style={{ fontSize: 14, fontWeight: 700, color: PALETTE.text, fontFamily: "'DM Mono', monospace" }}>{duration} mois</span>
        </div>
        <input type="range" min={6} max={84} step={6} value={duration} onChange={e => setDuration(+e.target.value)}
          style={{ width: "100%", accentColor: PALETTE.accent }} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {[
          { label: "Mensualité", value: `${Math.round(monthly).toLocaleString("fr-MA")} MAD`, highlight: true },
          { label: "Taux appliqué", value: `${rate}%`, color: PALETTE.gold },
          { label: "Coût total", value: `${Math.round(total).toLocaleString("fr-MA")} MAD`, color: PALETTE.textMuted },
          { label: "Intérêts totaux", value: `${Math.round(totalInterest).toLocaleString("fr-MA")} MAD`, color: PALETTE.danger },
        ].map(item => (
          <div key={item.label} style={{ background: PALETTE.bg, borderRadius: 10, padding: 12, border: item.highlight ? `1px solid ${PALETTE.accentSoft}` : `1px solid ${PALETTE.border}` }}>
            <div style={{ fontSize: 10, color: PALETTE.textDim, letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }}>{item.label}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: item.color || (item.highlight ? PALETTE.accent : PALETTE.text), fontFamily: "'DM Mono', monospace" }}>{item.value}</div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 14, padding: "10px 14px", borderRadius: 10, background: dtiOk ? PALETTE.accentSoft : PALETTE.dangerSoft, border: `1px solid ${dtiOk ? PALETTE.accentGlow : PALETTE.danger}44` }}>
        <span style={{ fontSize: 12, color: dtiOk ? PALETTE.accent : PALETTE.danger }}>
          {dtiOk ? "✅" : "⚠️"} Taux d'effort : <strong>{dti.toFixed(1)}%</strong> du revenu mensuel {dtiOk ? "(acceptable)" : "(dépasse le seuil de 33%)"}
        </span>
      </div>
    </div>
  );
}

// ── Alert badge ───────────────────────────────────────────────────────────────
function AlertBadge({ result }) {
  const alerts = [];
  if (result.score < 450) alerts.push({ msg: "🚨 Client à risque très élevé — surveillance renforcée requise", color: PALETTE.danger });
  if (result.netIncome < 3000) alerts.push({ msg: "⚠️ Revenu net insuffisant pour les engagements courants", color: PALETTE.warning });
  if (result.factors.find(f => f.label.includes("Surendettement"))) alerts.push({ msg: "⚠️ Ratio dette/revenus critique — risque de défaut élevé", color: PALETTE.warning });
  if (alerts.length === 0 && result.score >= 700) alerts.push({ msg: "✅ Profil sain — candidat prioritaire pour les offres premium", color: PALETTE.accent });

  return (
    <div>
      {alerts.map((a, i) => (
        <div key={i} style={{ padding: "10px 14px", borderRadius: 10, background: `${a.color}18`, border: `1px solid ${a.color}44`, marginBottom: 8 }}>
          <span style={{ fontSize: 12, color: a.color }}>{a.msg}</span>
        </div>
      ))}
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function CreditScoringAgent() {
  const [step, setStep] = useState("form"); // form | result
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState("score");
  const [form, setForm] = useState({
    // Identity
    name: "", age: 35, marital: "single",
    // Financial
    income: 8000, charges: 3000, debt: 20000,
    employment: "permanent",
    // Banking
    paymentHistory: "good", bankHistory: "medium",
  });

  const upd = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const analyze = () => {
    setLoading(true);
    setTimeout(() => {
      setResult(computeScore(form));
      setStep("result");
      setLoading(false);
    }, 1800);
  };

  const reset = () => { setStep("form"); setResult(null); setActiveTab("score"); };

  const inputStyle = {
    background: PALETTE.bg, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: "10px 14px",
    color: PALETTE.text, fontSize: 14, outline: "none", width: "100%", transition: "border-color 0.2s",
    fontFamily: "inherit",
  };
  const labelStyle = { fontSize: 11, color: PALETTE.textMuted, letterSpacing: 1.5, textTransform: "uppercase", marginBottom: 6, display: "block" };
  const sectionTitle = { fontSize: 11, fontWeight: 700, color: PALETTE.accent, letterSpacing: 3, textTransform: "uppercase", marginBottom: 14, marginTop: 4 };

  const SelectField = ({ label, field, options }) => (
    <div>
      <label style={labelStyle}>{label}</label>
      <select value={form[field]} onChange={e => upd(field, e.target.value)}
        style={{ ...inputStyle, cursor: "pointer" }}>
        {options.map(o => <option key={o.value} value={o.value} style={{ background: PALETTE.surface }}>{o.label}</option>)}
      </select>
    </div>
  );

  const NumberField = ({ label, field, min, max, prefix }) => (
    <div>
      <label style={labelStyle}>{label}</label>
      <div style={{ position: "relative" }}>
        {prefix && <span style={{ position: "absolute", left: 14, top: "50%", transform: "translateY(-50%)", color: PALETTE.textDim, fontSize: 13 }}>{prefix}</span>}
        <input type="number" value={form[field]} onChange={e => upd(field, +e.target.value)} min={min} max={max}
          style={{ ...inputStyle, paddingLeft: prefix ? 32 : 14 }} />
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: PALETTE.bg, fontFamily: "'Sora', 'Segoe UI', sans-serif", color: PALETTE.text, padding: "20px 16px" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;600;700;900&family=DM+Mono:wght@400;500;700&display=swap');
        * { box-sizing: border-box; }
        input[type=range] { height: 4px; border-radius: 4px; cursor: pointer; }
        input:focus, select:focus { border-color: ${PALETTE.accent} !important; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: ${PALETTE.bg}; } ::-webkit-scrollbar-thumb { background: ${PALETTE.border}; }
        .tab-btn { transition: all 0.2s; }
        .tab-btn:hover { opacity: 0.9; }
        @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.5; } }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }
        .fadeUp { animation: fadeUp 0.5s ease forwards; }
      `}</style>

      {/* Header */}
      <div style={{ maxWidth: 880, margin: "0 auto 24px", display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{ width: 44, height: 44, borderRadius: 12, background: `linear-gradient(135deg, ${PALETTE.accent}, ${PALETTE.blue})`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, boxShadow: `0 0 20px ${PALETTE.accentGlow}` }}>🏦</div>
        <div>
          <div style={{ fontSize: 20, fontWeight: 900, letterSpacing: -0.5 }}>CréditSense <span style={{ color: PALETTE.accent }}>AI</span></div>
          <div style={{ fontSize: 11, color: PALETTE.textDim, letterSpacing: 1.5, textTransform: "uppercase" }}>Agent d'Évaluation de Solvabilité</div>
        </div>
        {step === "result" && (
          <button onClick={reset} style={{ marginLeft: "auto", background: "transparent", border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: "8px 16px", color: PALETTE.textMuted, fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>
            ← Nouvelle analyse
          </button>
        )}
      </div>

      {/* Loading overlay */}
      {loading && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(10,15,30,0.9)", zIndex: 100, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 20 }}>
          <div style={{ width: 56, height: 56, borderRadius: "50%", border: `3px solid ${PALETTE.border}`, borderTopColor: PALETTE.accent, animation: "spin 0.8s linear infinite" }} />
          <div style={{ color: PALETTE.accent, fontSize: 14, letterSpacing: 2, textTransform: "uppercase" }}>Analyse IA en cours…</div>
          <div style={{ color: PALETTE.textDim, fontSize: 12 }}>Évaluation multi-critères · Calcul du score · Génération des recommandations</div>
        </div>
      )}

      <div style={{ maxWidth: 880, margin: "0 auto" }}>

        {/* ── FORM ─────────────────────────────────────────────── */}
        {step === "form" && (
          <div className="fadeUp" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>

            {/* Identity */}
            <div style={{ background: PALETTE.surface, borderRadius: 18, padding: 24, border: `1px solid ${PALETTE.border}` }}>
              <div style={sectionTitle}>👤 Informations personnelles</div>
              <div style={{ display: "grid", gap: 14 }}>
                <div>
                  <label style={labelStyle}>Nom complet</label>
                  <input value={form.name} onChange={e => upd("name", e.target.value)} placeholder="Ex: Ahmed Benali" style={inputStyle} />
                </div>
                <NumberField label="Âge" field="age" min={18} max={80} />
                <SelectField label="Situation familiale" field="marital" options={[
                  { value: "single", label: "Célibataire" },
                  { value: "married", label: "Marié(e)" },
                  { value: "divorced", label: "Divorcé(e)" },
                  { value: "widowed", label: "Veuf/Veuve" },
                ]} />
                <SelectField label="Situation professionnelle" field="employment" options={[
                  { value: "permanent", label: "CDI / Fonctionnaire" },
                  { value: "contract", label: "CDD / Contractuel" },
                  { value: "freelance", label: "Indépendant / Auto-entrepreneur" },
                  { value: "unemployed", label: "Sans emploi" },
                ]} />
              </div>
            </div>

            {/* Financial */}
            <div style={{ background: PALETTE.surface, borderRadius: 18, padding: 24, border: `1px solid ${PALETTE.border}` }}>
              <div style={sectionTitle}>💰 Situation financière</div>
              <div style={{ display: "grid", gap: 14 }}>
                <NumberField label="Revenu mensuel net (MAD)" field="income" min={0} max={200000} prefix="﷼" />
                <NumberField label="Charges mensuelles (MAD)" field="charges" min={0} max={200000} prefix="﷼" />
                <NumberField label="Dette totale existante (MAD)" field="debt" min={0} max={2000000} prefix="﷼" />
                <div style={{ padding: "12px 14px", borderRadius: 10, background: PALETTE.bg, border: `1px solid ${PALETTE.border}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontSize: 12, color: PALETTE.textMuted }}>Revenu disponible estimé</span>
                    <span style={{ fontSize: 14, fontWeight: 700, color: form.income - form.charges > 0 ? PALETTE.accent : PALETTE.danger, fontFamily: "'DM Mono', monospace" }}>
                      {(form.income - form.charges).toLocaleString("fr-MA")} MAD
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Banking */}
            <div style={{ background: PALETTE.surface, borderRadius: 18, padding: 24, border: `1px solid ${PALETTE.border}` }}>
              <div style={sectionTitle}>🏦 Historique bancaire</div>
              <div style={{ display: "grid", gap: 14 }}>
                <SelectField label="Historique de paiement" field="paymentHistory" options={[
                  { value: "excellent", label: "Excellent — Aucun impayé" },
                  { value: "good", label: "Bon — Retards minimes" },
                  { value: "fair", label: "Moyen — Quelques retards" },
                  { value: "poor", label: "Mauvais — Incidents multiples" },
                ]} />
                <SelectField label="Ancienneté bancaire" field="bankHistory" options={[
                  { value: "long", label: "Plus de 5 ans" },
                  { value: "medium", label: "2 à 5 ans" },
                  { value: "short", label: "Moins de 2 ans" },
                  { value: "none", label: "Nouveau client / Sans compte" },
                ]} />
                <div style={{ padding: "12px 14px", borderRadius: 10, background: PALETTE.accentSoft, border: `1px solid ${PALETTE.accentGlow}` }}>
                  <div style={{ fontSize: 11, color: PALETTE.accent, lineHeight: 1.6 }}>
                    🔒 Données chiffrées · Conformité RGPD · Usage analytique uniquement
                  </div>
                </div>
              </div>
            </div>

            {/* CTA */}
            <div style={{ gridColumn: "1 / -1" }}>
              <button onClick={analyze} disabled={loading}
                style={{ width: "100%", padding: "16px 32px", borderRadius: 14, background: `linear-gradient(135deg, ${PALETTE.accent}, ${PALETTE.blue})`, border: "none", color: "#0a0f1e", fontSize: 15, fontWeight: 800, fontFamily: "inherit", cursor: "pointer", letterSpacing: 1, textTransform: "uppercase", boxShadow: `0 0 40px ${PALETTE.accentGlow}`, transition: "transform 0.2s, box-shadow 0.2s" }}
                onMouseEnter={e => e.target.style.transform = "translateY(-2px)"}
                onMouseLeave={e => e.target.style.transform = "translateY(0)"}
              >
                ⚡ Lancer l'Analyse IA
              </button>
            </div>
          </div>
        )}

        {/* ── RESULT ───────────────────────────────────────────── */}
        {step === "result" && result && (
          <div className="fadeUp">

            {/* Tabs */}
            <div style={{ display: "flex", gap: 6, marginBottom: 20, background: PALETTE.surface, borderRadius: 14, padding: 6, border: `1px solid ${PALETTE.border}` }}>
              {[
                { id: "score", label: "📊 Score" },
                { id: "factors", label: "🔍 Facteurs" },
                { id: "recommendation", label: "📋 Recommandation" },
                { id: "simulation", label: "🧮 Simulation" },
              ].map(tab => (
                <button key={tab.id} className="tab-btn" onClick={() => setActiveTab(tab.id)}
                  style={{ flex: 1, padding: "10px 8px", borderRadius: 10, border: "none", background: activeTab === tab.id ? `linear-gradient(135deg, ${PALETTE.accent}22, ${PALETTE.blue}22)` : "transparent", color: activeTab === tab.id ? PALETTE.accent : PALETTE.textMuted, fontSize: 12, fontWeight: activeTab === tab.id ? 700 : 400, fontFamily: "inherit", cursor: "pointer", borderBottom: activeTab === tab.id ? `2px solid ${PALETTE.accent}` : "2px solid transparent" }}>
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Tab: Score */}
            {activeTab === "score" && (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
                <div style={{ background: PALETTE.surface, borderRadius: 18, padding: 24, border: `1px solid ${result.color}44`, boxShadow: `0 0 30px ${result.color}18`, textAlign: "center" }}>
                  <ScoreGauge score={result.score} color={result.color} animate={true} />
                  <div style={{ marginTop: 16, display: "inline-block", padding: "8px 20px", borderRadius: 20, background: `${result.color}22`, border: `1px solid ${result.color}66`, color: result.color, fontSize: 14, fontWeight: 700, letterSpacing: 1 }}>
                    {result.emoji} {result.recommendation} — Risque {result.risk}
                  </div>
                  {form.name && <div style={{ marginTop: 12, color: PALETTE.textMuted, fontSize: 13 }}>Client : <strong style={{ color: PALETTE.text }}>{form.name}</strong></div>}
                </div>
                <div style={{ display: "grid", gap: 12, alignContent: "start" }}>
                  {[
                    { label: "Score obtenu", value: `${result.score} / 850`, color: result.color, big: true },
                    { label: "Niveau de risque", value: result.risk, color: result.color },
                    { label: "Revenu net disponible", value: `${result.netIncome.toLocaleString("fr-MA")} MAD`, color: PALETTE.accent },
                    { label: "Crédit max estimé", value: `${result.maxCredit.toLocaleString("fr-MA")} MAD`, color: PALETTE.gold },
                    { label: "Taux d'intérêt applicable", value: `${result.interestRate}%`, color: PALETTE.blue },
                  ].map(item => (
                    <div key={item.label} style={{ background: PALETTE.surface, borderRadius: 14, padding: 16, border: `1px solid ${PALETTE.border}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 12, color: PALETTE.textMuted }}>{item.label}</span>
                      <span style={{ fontSize: item.big ? 20 : 14, fontWeight: 800, color: item.color, fontFamily: "'DM Mono', monospace" }}>{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab: Factors */}
            {activeTab === "factors" && (
              <div style={{ background: PALETTE.surface, borderRadius: 18, padding: 24, border: `1px solid ${PALETTE.border}` }}>
                <div style={sectionTitle}>Analyse des Facteurs d'Influence</div>
                <div style={{ marginBottom: 16, padding: "10px 14px", borderRadius: 10, background: PALETTE.bg, fontSize: 12, color: PALETTE.textMuted }}>
                  Le score de base est <strong style={{ color: PALETTE.text }}>300 pts</strong>. Les facteurs ci-dessous ont modifié ce score pour atteindre <strong style={{ color: result.color }}>{result.score} pts</strong>.
                </div>
                {result.factors.map((f, i) => <FactorBar key={i} factor={f} delay={i * 100} />)}
              </div>
            )}

            {/* Tab: Recommendation */}
            {activeTab === "recommendation" && (
              <div style={{ display: "grid", gap: 16 }}>
                <div style={{ background: PALETTE.surface, borderRadius: 18, padding: 24, border: `1px solid ${result.color}44` }}>
                  <div style={sectionTitle}>Décision de Crédit</div>
                  <div style={{ padding: "20px 24px", borderRadius: 14, background: `${result.color}18`, border: `2px solid ${result.color}55`, textAlign: "center", marginBottom: 20 }}>
                    <div style={{ fontSize: 32, marginBottom: 8 }}>{result.emoji}</div>
                    <div style={{ fontSize: 22, fontWeight: 900, color: result.color, letterSpacing: 1 }}>DÉCISION : {result.recommendation}</div>
                    <div style={{ fontSize: 13, color: PALETTE.textMuted, marginTop: 6 }}>
                      Score {result.score}/850 · Risque {result.risk} · Taux {result.interestRate}%
                    </div>
                  </div>
                  <AlertBadge result={result} />
                </div>
                <div style={{ background: PALETTE.surface, borderRadius: 18, padding: 24, border: `1px solid ${PALETTE.border}` }}>
                  <div style={sectionTitle}>Conditions Recommandées</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    {[
                      { label: "Montant max autorisé", value: result.maxCredit > 0 ? `${result.maxCredit.toLocaleString("fr-MA")} MAD` : "Non éligible" },
                      { label: "Mensualité max estimée", value: result.monthlyPayment > 0 ? `${result.monthlyPayment.toLocaleString("fr-MA")} MAD` : "—" },
                      { label: "Taux annuel applicable", value: `${result.interestRate}%` },
                      { label: "Durée maximale suggérée", value: result.score >= 650 ? "60 mois" : result.score >= 550 ? "36 mois" : "24 mois" },
                      { label: "Garantie recommandée", value: result.score >= 700 ? "Standard" : result.score >= 550 ? "Co-débiteur" : "Hypothèque" },
                      { label: "Révision dossier", value: result.score >= 650 ? "Non requise" : "Obligatoire" },
                    ].map(item => (
                      <div key={item.label} style={{ background: PALETTE.bg, borderRadius: 10, padding: "12px 14px", border: `1px solid ${PALETTE.border}` }}>
                        <div style={{ fontSize: 10, color: PALETTE.textDim, letterSpacing: 1, textTransform: "uppercase", marginBottom: 4 }}>{item.label}</div>
                        <div style={{ fontSize: 13, fontWeight: 700, color: PALETTE.text }}>{item.value}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tab: Simulation */}
            {activeTab === "simulation" && <SimulationPanel baseScore={result.score} formData={form} />}
          </div>
        )}
      </div>

      {/* Footer */}
      <div style={{ maxWidth: 880, margin: "24px auto 0", textAlign: "center", fontSize: 11, color: PALETTE.textDim, letterSpacing: 1 }}>
        CréditSense AI · Conforme aux normes Bank Al-Maghrib · Données traitées localement · Usage interne uniquement
      </div>
    </div>
  );
}
