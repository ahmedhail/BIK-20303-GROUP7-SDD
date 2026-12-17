// =====================================================================
// booking.js - SS3 Booking and Scheduling (SDD Section 5.1)
// BookingService, EligibilityService and SchedulerService
// =====================================================================

// Bookings in these states hold the equipment for their time window
const HOLDING_STATES = [
  "PENDING_SUPERVISOR",
  "PENDING_TECHNICIAN",
  "APPROVED",
  "ACTIVE",
  "OVERDUE",
];

// EligibilityService.validate - FR-02: the student needs a valid safety certificate
function validate(studentId, bookingEnd) {
  const certs = db.certificates.filter((c) => c.studentId === studentId);
  if (certs.length === 0) return "NO_CERTIFICATE";
  const latest = certs.sort((a, b) => b.expiry - a.expiry)[0];
  if (latest.status !== "VALID" || latest.expiry < bookingEnd)
    return "CERTIFICATE_EXPIRED_OR_REVOKED";
  return "OK";
}

// Bookings of one item that overlap the window [start, end)
function overlapping(equipmentId, start, end) {
  return db.bookings.filter(
    (b) =>
      b.equipmentId === equipmentId &&
      HOLDING_STATES.includes(b.status) &&
      b.start < end &&
      b.end > start,
  );
}

// BookingService.checkConflict - integrity rule "no double booking"
function checkConflict(equipmentId, start, end) {
  return overlapping(equipmentId, start, end).length > 0;
}

// Suggest the next start time with a free window of the same length
function nextFreeStart(equipmentId, start, end) {
  const length = end - start;
  let s = start;
  while (checkConflict(equipmentId, s, s + length)) {
    s = Math.max(...overlapping(equipmentId, s, s + length).map((b) => b.end));
  }
  return s;
}

// Equipment.isAvailable - bookable status and no overlapping booking
function isAvailable(eq, start, end) {
  return (
    !["UNDER_REPAIR", "MAINTENANCE_DUE", "RETIRED"].includes(eq.status) &&
    !checkConflict(eq.id, start, end)
  );
}

// BookingService.createBooking - FR-03, FR-04, FR-05
function createBooking(studentId, equipmentId, start, end, purpose) {
  const eq = findById("equipment", equipmentId);
  if (!(end > start) || start < now) fail("INVALID_PERIOD");
  if (!purpose.trim()) fail("PURPOSE_REQUIRED");
  if (["UNDER_REPAIR", "MAINTENANCE_DUE", "RETIRED"].includes(eq.status))
    fail("NOT_BOOKABLE");
  if ((end - start) / DAY > categoryOf(eq).maxLoanDays)
    fail("EXCEEDS_MAX_LOAN");
  const eligibility = validate(studentId, end);
  if (eligibility !== "OK") fail(eligibility);
  if (checkConflict(equipmentId, start, end)) fail("CONFLICT"); // re-checked inside the DB transaction

  const b = addBooking(
    nextId("bookings"),
    studentId,
    equipmentId,
    start,
    end,
    purpose.trim(),
    "PENDING_SUPERVISOR",
  );
  addSteps(b.id, "PENDING", "PENDING");
  const student = findById("users", studentId);
  notify(
    student.supervisorId,
    "APPROVAL",
    `New booking request #${b.id} from ${student.name}.`,
  );
  notify(
    studentId,
    "APPROVAL",
    `Booking #${b.id} submitted: waiting for your supervisor.`,
  );
  return b;
}

// BookingService.cancelBooking - only the owner, only before collection
function cancelBooking(bookingId, studentId) {
  const b = findById("bookings", bookingId);
  if (b.studentId !== studentId) fail("NOT_OWNER");
  if (
    !["PENDING_SUPERVISOR", "PENDING_TECHNICIAN", "APPROVED"].includes(b.status)
  )
    fail("CANNOT_CANCEL");
  b.status = "CANCELLED";
  const pass = passOf(b.id);
  if (pass) pass.status = "REVOKED";
}

// SchedulerService.runTimeEvents - runs every 15 minutes (A-15); here, whenever the demo clock moves
function runTimeEvents() {
  const events = [];
  for (const b of db.bookings) {
    const pass = passOf(b.id);
    if (b.status === "APPROVED" && pass && pass.validUntil < now) {
      // not collected in time
      b.status = "EXPIRED";
      pass.status = "EXPIRED";
      notify(
        b.studentId,
        "APPROVAL",
        `Booking #${b.id} expired: not collected in time.`,
      );
      events.push(`Booking #${b.id} expired`);
    }
    if (b.status === "ACTIVE" && b.end < now) {
      // late
      b.status = "OVERDUE";
      notify(
        b.studentId,
        "OVERDUE",
        `${equipmentOf(b).name} is overdue (booking #${b.id}). Fines apply.`,
      );
      events.push(`Booking #${b.id} is now overdue`);
    }
    if (b.status === "ACTIVE" && !b.reminded && b.end - now <= DAY) {
      // 24 h reminder
      notify(
        b.studentId,
        "RETURN_REMINDER",
        `Return ${equipmentOf(b).name} by ${formatTime(b.end)}.`,
      );
      b.reminded = true;
    }
  }
  for (const c of db.certificates) {
    if (c.status === "VALID" && c.expiry < now) {
      c.status = "EXPIRED";
      events.push(`Certificate ${c.ref} expired`);
    }
  }
  return events;
}
