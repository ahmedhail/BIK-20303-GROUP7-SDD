// =====================================================================
// locker.js - SS7 Smart Locker Integration, upgrade U1 (SDD Section 5.2)
// LockerGateway talks to the locker controller over its API.
// =====================================================================

let controllerOffline = false; // demo switch: "Simulate controller not responding"

// LockerGateway.sendUnlock - asks the controller to open a slot; true when it acknowledges
function sendUnlock(slotId) {
  return !controllerOffline;
}

// LockerGateway.logAccess - every locker event is recorded (FR-15)
function logAccess(slotId, event, result, reason = "") {
  db.accessLogs.push({ slotId, event, result, reason, at: now });
}

// LockerGateway.validateScan - student scans the QR pass at the kiosk (SD-03)
function validateScan(token, slotId) {
  const slot = findById("slots", slotId);
  const check = verifyToken(token);
  if (!check.ok) {
    logAccess(slotId, "DENIED", "FAILED", check.reason);
    return { ok: false, reason: check.reason };
  }
  const { pass, booking } = check;
  if (slot.status !== "OCCUPIED" || slot.equipmentId !== booking.equipmentId) {
    logAccess(slotId, "DENIED", "FAILED", "WRONG_SLOT");
    return { ok: false, reason: "WRONG_SLOT" };
  }
  if (!sendUnlock(slotId)) {
    slot.status = "FAULT";
    logAccess(slotId, "FAULT", "FAILED", "NO_ACK");
    notifyRole("TECHNICIAN", "LOCKER", `Locker fault at slot ${slot.no}.`);
    return { ok: false, reason: "LOCKER_UNAVAILABLE" };
  }
  slot.status = "UNLOCKED";
  slot.equipmentId = null;
  pass.status = "USED";
  booking.status = "ACTIVE";
  booking.releasedAt = now;
  equipmentOf(booking).status = "IN_USE";
  logAccess(slotId, "RELEASE", "SUCCESS");
  notify(
    booking.studentId,
    "LOCKER",
    `${equipmentOf(booking).name} released. Due ${formatTime(booking.end)}.`,
  );
  return { ok: true, slot, booking };
}

// LockerGateway.loadSlot - technician places an approved item in an empty slot (DD-08: item becomes RESERVED)
function loadSlot(slotId, bookingId) {
  const slot = findById("slots", slotId);
  const booking = findById("bookings", bookingId);
  if (booking.status !== "APPROVED") fail("NOT_APPROVED");
  if (slot.status !== "LOCKED") fail("SLOT_BUSY");
  if (!sendUnlock(slotId)) {
    slot.status = "FAULT";
    fail("LOCKER_UNAVAILABLE");
  }
  slot.status = "UNLOCKED";
  slot.equipmentId = booking.equipmentId;
  equipmentOf(booking).status = "RESERVED";
  logAccess(slotId, "LOAD", "SUCCESS");
}

// LockerGateway.onDoorEvent - the door sensor reports the door closed
function onDoorEvent(slotId, itemInside) {
  const slot = findById("slots", slotId);
  if (slot.status === "UNLOCKED")
    slot.status = itemInside ? "OCCUPIED" : "LOCKED";
}

// Technician clears a faulty slot after a successful self-test
function resetSlot(slotId) {
  const slot = findById("slots", slotId);
  slot.status = "LOCKED";
  slot.equipmentId = null;
  logAccess(slotId, "RESET", "SUCCESS");
}
