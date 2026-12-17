// =====================================================================
// approval.js - SS4 Approval Workflow and access pass (SDD Section 5.1)
// ApprovalService and PassService
// =====================================================================

// ApprovalService.recordDecision - FR-06, FR-07
function recordDecision(stepId, approverId, decision, remarks) {
  const step = findById("steps", stepId);
  const booking = findById("bookings", step.bookingId);
  const approver = findById("users", approverId);
  const student = findById("users", booking.studentId);

  if (step.decision !== "PENDING") fail("ALREADY_DECIDED");
  if (step.order === 1 && approverId !== student.supervisorId)
    fail("NOT_AUTHORISED");
  if (step.order === 2 && !["TECHNICIAN", "ADMIN"].includes(approver.role))
    fail("NOT_AUTHORISED");
  // Step 2 can only be decided after the supervisor approved step 1
  const step1 = db.steps.find(
    (s) => s.bookingId === booking.id && s.order === 1,
  );
  if (step.order === 2 && step1.decision !== "APPROVED") fail("OUT_OF_ORDER");
  if (decision === "REJECTED" && !remarks.trim()) fail("REMARKS_REQUIRED");

  step.decision = decision;
  step.remarks = remarks.trim();
  step.by = approverId;
  step.at = now;

  if (decision === "REJECTED") {
    booking.status = "REJECTED";
    notify(
      booking.studentId,
      "APPROVAL",
      `Booking #${booking.id} rejected: ${step.remarks}`,
    );
  } else if (step.order === 1) {
    booking.status = "PENDING_TECHNICIAN";
    notifyRole(
      "TECHNICIAN",
      "APPROVAL",
      `Request #${booking.id} awaiting final approval.`,
    );
  } else {
    booking.status = "APPROVED";
    generatePass(booking.id);
    notify(
      booking.studentId,
      "APPROVAL",
      `Booking #${booking.id} approved: confirmation and QR pass are ready.`,
    );
    notifyRole(
      "TECHNICIAN",
      "LOCKER",
      `Load ${equipmentOf(booking).name} into the locker for booking #${booking.id}.`,
    );
  }
}

// Stand-in for HMAC-SHA256 with the server's secret key (DD-04).
// Any change to the nonce or booking gives a different signature.
function sign(text) {
  let h = 7;
  for (const ch of "SERVER_SECRET|" + text)
    h = (h * 31 + ch.charCodeAt(0)) % 1000000007;
  return h.toString(36);
}

// PassService.generatePass - QR token = random nonce + "." + signature; valid start-30 min to start+2 h (A-14)
function generatePass(bookingId) {
  const booking = findById("bookings", bookingId);
  const nonce = Math.random().toString(36).slice(2, 12);
  const pass = {
    id: nextId("passes"),
    bookingId,
    status: "ACTIVE",
    validFrom: booking.start - 30 * 60 * 1000,
    validUntil: booking.start + 2 * HOUR,
  };
  pass.token = nonce + "." + sign(nonce + "|" + bookingId);
  db.passes.push(pass);
  return pass;
}

// PassService.verifyToken - checks signature, status and time window
function verifyToken(token) {
  const [nonce, signature] = token.trim().split(".");
  if (!nonce || !signature) return { ok: false, reason: "MALFORMED" };
  const pass = db.passes.find((p) => p.token.startsWith(nonce + "."));
  if (!pass) return { ok: false, reason: "UNKNOWN_PASS" };
  if (sign(nonce + "|" + pass.bookingId) !== signature)
    return { ok: false, reason: "BAD_SIGNATURE" };
  if (pass.status !== "ACTIVE")
    return { ok: false, reason: "PASS_" + pass.status };
  if (now < pass.validFrom) return { ok: false, reason: "TOO_EARLY" };
  if (now > pass.validUntil) return { ok: false, reason: "EXPIRED" };
  return { ok: true, pass, booking: findById("bookings", pass.bookingId) };
}
