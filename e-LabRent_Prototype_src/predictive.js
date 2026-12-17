// =====================================================================
// predictive.js - SS8 Predictive Maintenance, upgrade U2 (SDD Section 5.5)
// PredictiveEngine
// =====================================================================

// PredictiveEngine.recordUsage - adds the hours of one loan
function recordUsage(eq, bookingId, hours) {
  db.usage.push({ equipmentId: eq.id, bookingId, hours, at: now });
  eq.hoursSinceService += hours;
}

// PredictiveEngine.computeRisk - score = 100 x (0.5u + 0.5f), both parts capped at 1
function computeRisk(eq) {
  const cat = categoryOf(eq);
  const faults = countRecentFailures(eq.id, cat.faultWindowDays);
  const u = Math.min(eq.hoursSinceService / cat.hourThreshold, 1);
  const f = Math.min(faults / cat.faultThreshold, 1);
  const score = Math.round(100 * (0.5 * u + 0.5 * f) * 100) / 100;
  const level = score >= 75 ? "HIGH" : score >= 50 ? "MEDIUM" : "LOW";
  const crossed =
    eq.hoursSinceService >= cat.hourThreshold || faults >= cat.faultThreshold;
  return { u, f, faults, score, level, crossed };
}

// PredictiveEngine.evaluate - saves a RiskScore; raises an alert when a threshold is crossed
function evaluate(eq) {
  const r = computeRisk(eq);
  const saved = {
    id: nextId("riskScores"),
    equipmentId: eq.id,
    u: r.u,
    f: r.f,
    score: r.score,
    level: r.level,
    at: now,
  };
  db.riskScores.push(saved);

  const openAlert = db.alerts.some(
    (a) => a.equipmentId === eq.id && a.status !== "CLOSED",
  );
  saved.alertRaised = r.crossed && !openAlert;
  if (saved.alertRaised) {
    const cat = categoryOf(eq);
    const reasons = [];
    if (eq.hoursSinceService >= cat.hourThreshold)
      reasons.push(
        `hours since service ${eq.hoursSinceService} ≥ ${cat.hourThreshold}`,
      );
    if (r.faults >= cat.faultThreshold)
      reasons.push(
        `${r.faults} faults in ${cat.faultWindowDays} days ≥ ${cat.faultThreshold}`,
      );
    db.alerts.push({
      id: nextId("alerts"),
      equipmentId: eq.id,
      scoreId: saved.id,
      status: "NEW",
      at: now,
      reason: reasons.join(" and "),
    });
    if (eq.status !== "UNDER_REPAIR") eq.status = "MAINTENANCE_DUE";
    notifyRole(
      "TECHNICIAN",
      "MAINTENANCE",
      `${eq.name}: risk ${r.score} (${r.level}). Maintenance due.`,
    );
  }
  return saved;
}
