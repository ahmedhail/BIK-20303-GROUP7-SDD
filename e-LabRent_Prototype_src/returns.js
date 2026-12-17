// =====================================================================
// returns.js - SS5 Return and Fine Management (SDD Section 5.3)
// ReturnService and FineService
// =====================================================================

// FineService.computeFine - FR-10: overdue hours rounded up to whole days x category daily rate
function computeFine(booking) {
  if (booking.returnedAt <= booking.end) return null;
  const overdueHours = Math.ceil((booking.returnedAt - booking.end) / HOUR);
  const days = Math.ceil(overdueHours / 24);
  const fine = {
    id: nextId("fines"),
    bookingId: booking.id,
    overdueHours,
    amount: days * categoryOf(equipmentOf(booking)).finePerDay,
    status: "UNPAID",
    at: now,
  };
  db.fines.push(fine);
  notify(
    booking.studentId,
    "FINE",
    `Late return fine RM${fine.amount.toFixed(2)} for booking #${booking.id}.`,
  );
  return fine;
}

// ReturnService.processReturn - technician scans the item back in (SD-04)
function processReturn(barcode, condition, severity, description) {
  const eq = db.equipment.find((e) => e.barcode === barcode.trim());
  if (!eq) fail("UNKNOWN_BARCODE");
  const booking = db.bookings.find(
    (b) => b.equipmentId === eq.id && ["ACTIVE", "OVERDUE"].includes(b.status),
  );
  if (!booking) fail("NO_ACTIVE_LOAN");
  if (condition === "FAULTY" && (!severity || !description.trim()))
    fail("FAULT_DETAILS_REQUIRED");

  booking.returnedAt = now;
  const fine = computeFine(booking);
  const hours = Math.round(((now - booking.releasedAt) / HOUR) * 10) / 10;
  recordUsage(eq, booking.id, hours); // U2 input

  let task = null;
  if (condition === "FAULTY") {
    const failure = {
      id: nextId("failures"),
      equipmentId: eq.id,
      description: description.trim(),
      severity,
      at: now,
    };
    db.failures.push(failure);
    eq.status = "UNDER_REPAIR";
    task = createTask(eq.id, "CORRECTIVE", failure.id, null);
  }
  const risk = evaluate(eq); // U2: always evaluated
  if (condition === "GOOD" && eq.status !== "MAINTENANCE_DUE")
    eq.status = "AVAILABLE";
  booking.status = "CLOSED";
  logAccess(null, "RETURN", "SUCCESS");
  return { eq, booking, fine, hours, risk, task };
}
