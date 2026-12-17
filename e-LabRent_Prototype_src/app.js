// =====================================================================
// app.js - controller: navigation, demo clock and the button actions.
// Each action reads the form, calls one service function and redraws.
// =====================================================================

// Rule codes and the message the user sees
const MESSAGES = {
  INVALID_LOGIN: "Email or password is incorrect.",
  INVALID_PERIOD:
    "The end must be after the start, and the start cannot be in the past.",
  PURPOSE_REQUIRED: "Please state the purpose of the booking.",
  NOT_BOOKABLE: "This item is under repair, due for maintenance or retired.",
  EXCEEDS_MAX_LOAN: "The booking is longer than this category allows.",
  NO_CERTIFICATE:
    "No safety certificate is on record. Attend the lab safety briefing first.",
  CERTIFICATE_EXPIRED_OR_REVOKED:
    "Your safety certificate is expired or revoked for this booking period.",
  CONFLICT: "Another booking already holds this item in that window.",
  NOT_OWNER: "Only the student who made the booking can cancel it.",
  CANNOT_CANCEL: "This booking can no longer be cancelled.",
  ALREADY_DECIDED: "This step was already decided.",
  NOT_AUTHORISED: "You are not authorised to decide this step.",
  REMARKS_REQUIRED: "Remarks are required when rejecting.",
  OUT_OF_ORDER: "Step 2 can only be decided after the supervisor approves.",
  NOT_APPROVED: "The booking is not approved.",
  SLOT_BUSY: "Choose an empty, locked slot.",
  LOCKER_UNAVAILABLE:
    "The locker did not respond. Try again or ask the technician.",
  MALFORMED: "The QR code could not be read.",
  UNKNOWN_PASS: "This pass is not recognised.",
  BAD_SIGNATURE: "The pass signature is invalid (tampered or copied).",
  PASS_USED: "This pass was already used.",
  PASS_EXPIRED: "This pass has expired.",
  PASS_REVOKED: "This pass was revoked.",
  TOO_EARLY:
    "Too early: the pass is valid from 30 minutes before the booking starts.",
  EXPIRED: "The pickup window has ended.",
  WRONG_SLOT: "This pass is for a different slot.",
  UNKNOWN_BARCODE: "No equipment has this barcode.",
  NO_ACTIVE_LOAN: "This item has no active loan.",
  FAULT_DETAILS_REQUIRED:
    "For a faulty return, choose a severity and describe the fault.",
  NOT_OPEN: "Only an open task can be started.",
  NOT_IN_PROGRESS: "Start the task first.",
  CHECKLIST_INCOMPLETE: "Every checklist item needs a result.",
  CHECKLIST_FAILED: "A checklist item failed: repair again or retire the item.",
  INVALID_VALUE: "Values must be filled in and greater than zero.",
  IN_USE: "The item is on loan and cannot be retired now.",
  BARCODE_TAKEN: "That barcode is already used.",
};

// Menu for each role: [screen, label]
const MENU = {
  STUDENT: [
    ["UI-02", "Dashboard"],
    ["UI-03", "Equipment catalogue"],
    ["UI-06", "My bookings"],
    ["UI-08", "My fines"],
    ["UI-09", "Notifications"],
  ],
  SUPERVISOR: [
    ["UI-10", "Approval queue"],
    ["UI-09", "Notifications"],
  ],
  TECHNICIAN: [
    ["UI-10", "Approval queue"],
    ["UI-13", "Locker loading"],
    ["UI-14", "Return processing"],
    ["UI-15", "Maintenance dashboard"],
    ["UI-16", "Tasks and checklists"],
    ["UI-17", "Equipment risk"],
    ["UI-09", "Notifications"],
  ],
  ADMIN: [
    ["UI-10", "Approval queue"],
    ["UI-18", "Equipment"],
    ["UI-19", "Categories and parameters"],
    ["UI-20", "Safety certificates"],
    ["UI-21", "Monthly reports"],
    ["UI-09", "Notifications"],
  ],
  KIOSK: [["UI-12", "Locker kiosk"]],
  GUEST: [["UI-01", "Sign in"]],
};

let session = {};
const $ = (id) => document.getElementById(id);

// ---- drawing ---------------------------------------------------------

function render() {
  const role = session.kiosk ? "KIOSK" : session.userId ? me().role : "GUEST";
  const unread = db.notifications.filter(
    (n) => n.userId === session.userId && !n.read,
  ).length;
  $("clock").textContent = formatTime(now);
  $("role").value = session.kiosk ? "KIOSK" : session.userId || "GUEST";
  $("menu").innerHTML =
    MENU[role]
      .map(
        ([id, label]) =>
          `<button class="${session.screen === id ? "on" : ""}" onclick="go('${id}')">${label}
     <small>${id === "UI-09" && unread ? `<b class="count">${unread}</b>` : id}</small></button>`,
      )
      .join("") +
    (role === "GUEST" || role === "KIOSK"
      ? ""
      : `<button onclick="switchRole('GUEST')">Sign out <small>UI-01</small></button>`);
  $("screen").innerHTML = SCREENS[session.screen]();
}

// Open a screen; param is the id of the booking, step, equipment or task to show
function go(screen, param) {
  session.screen = screen;
  session.param = param;
  session.error = null;
  session.message = null;
  session.csv = null;
  if (screen !== "UI-05" && screen !== "UI-14") session.form = {};
  render();
}

// Run one service call; a rule code thrown by fail() becomes the error box
function attempt(action, successMessage) {
  try {
    action();
    session.error = null;
    if (successMessage) session.message = successMessage;
  } catch (e) {
    session.error = e.message;
    session.message = null;
  }
  render();
}

// ---- demo bar: role switcher and clock ---------------------------------

function switchRole(value) {
  session = { form: {} };
  if (value === "KIOSK") {
    session.kiosk = true;
    go("UI-12");
  } else if (value === "GUEST") go("UI-01");
  else quickLogin(Number(value));
}
function advanceClock(hours) {
  setClock(now + hours * HOUR);
}
function jumpTo(value) {
  // "day-hour-minute" in December 2026
  const [day, hour, minute] = value.split("-").map(Number);
  setClock(T(12, day, hour, minute));
}
function setClock(time) {
  if (time <= now) return;
  now = time;
  const events = runTimeEvents();
  render();
  if (events.length) session.message = events.join(" · ");
  render();
}
function resetDemo() {
  loadSampleData();
  switchRole("GUEST");
}

// ---- UI-01 login --------------------------------------------------------

function quickLogin(userId) {
  session = { form: {}, userId };
  go(MENU[me().role][0][0]);
}
function doLogin() {
  const user = db.users.find(
    (u) => u.email === $("email").value.trim().toLowerCase(),
  );
  if (!user || $("password").value !== "demo123") {
    session.form.email = $("email").value;
    session.error = "INVALID_LOGIN";
    return render();
  }
  quickLogin(user.id);
}

// ---- student: UI-03 to UI-09 ----------------------------------------------

function doSearch() {
  session.form.search = $("search").value;
  render();
}
// UI-05: when the dates change, show at once whether the window is free (only the message box is redrawn)
function checkWindow() {
  session.form = {
    start: $("start").value,
    end: $("end").value,
    purpose: $("purpose").value,
  };
  $("windowCheck").innerHTML = windowCheck(
    session.param,
    Date.parse(session.form.start),
    Date.parse(session.form.end),
  );
}
function submitBooking() {
  checkWindow();
  const f = session.form;
  attempt(() => {
    const b = createBooking(
      session.userId,
      session.param,
      Date.parse(f.start),
      Date.parse(f.end),
      f.purpose,
    );
    go("UI-06");
    session.message = `Booking #${b.id} submitted: waiting for supervisor approval.`;
  });
}
function doCancel(bookingId) {
  attempt(
    () => cancelBooking(bookingId, session.userId),
    `Booking #${bookingId} cancelled.`,
  );
}
function markAllRead() {
  db.notifications
    .filter((n) => n.userId === session.userId)
    .forEach((n) => {
      n.read = true;
    });
  render();
}

// ---- approvers: UI-11 -----------------------------------------------------

function decide(stepId, decision) {
  const bookingId = findById("steps", stepId).bookingId;
  attempt(() => {
    recordDecision(stepId, session.userId, decision, $("remarks").value);
    go("UI-10");
    session.message = `Request #${bookingId} ${decision.toLowerCase()}. Booking is now ${findById("bookings", bookingId).status.replace(/_/g, " ").toLowerCase()}.`;
  });
}

// ---- locker: UI-12 and UI-13 (U1) -------------------------------------------

function scan() {
  controllerOffline = $("offline").checked;
  const token =
    $("pass").value === "typed" ? $("typedToken").value : $("pass").value;
  session.scanResult = validateScan(token, Number($("slot").value));
  render();
}
function tryAgain() {
  session.scanResult = null;
  render();
}
function doorClosed(slotId, itemInside) {
  onDoorEvent(slotId, itemInside);
  session.scanResult = null;
  render();
}
function loadItem(bookingId) {
  const slotId = Number($("slotFor" + bookingId).value);
  controllerOffline = false;
  attempt(
    () => loadSlot(slotId, bookingId),
    `Slot ${two(slotId)} opened: place the item and close the door.`,
  );
}
function doResetSlot(slotId) {
  resetSlot(slotId);
  render();
}

// ---- returns and maintenance: UI-14 to UI-17 ---------------------------------

function pickBarcode(code) {
  session.form.barcode = code;
  render();
}
function doReturn() {
  session.form = {
    barcode: $("barcode").value,
    condition: $("condition").value,
    severity: $("severity").value,
    description: $("description").value,
  };
  const f = session.form;
  attempt(() => {
    session.returnResult = processReturn(
      f.barcode,
      f.condition,
      f.severity,
      f.description,
    );
    session.form = {};
  });
}
function acknowledge(alertId) {
  findById("alerts", alertId).status = "ACKNOWLEDGED";
  render();
}
function schedule(alertId) {
  const alert = findById("alerts", alertId);
  const task = createTask(alert.equipmentId, "PREVENTIVE", null, alertId);
  alert.status = "SCHEDULED";
  go("UI-16", task.id);
  session.message = `Preventive task #${task.id} created.`;
  render();
}
function doStartTask(taskId) {
  attempt(() => startTask(taskId, session.userId), "Task started.");
}
function setResult(itemId, result) {
  findById("checklist", itemId).result = result;
  session.error = null;
  render();
}
function doCompleteTask(taskId) {
  attempt(
    () => completeTask(taskId),
    "Task completed: the item is available again.",
  );
}
function doLogFault(equipmentId) {
  attempt(
    () => logFault(equipmentId, $("faultText").value, $("faultSeverity").value),
    "Fault logged: corrective task created.",
  );
}

// ---- administrator: UI-18 to UI-21 -----------------------------------------

function retire(equipmentId) {
  attempt(() => {
    const e = findById("equipment", equipmentId);
    if (
      db.bookings.some(
        (b) =>
          b.equipmentId === e.id && ["ACTIVE", "OVERDUE"].includes(b.status),
      )
    )
      fail("IN_USE");
    e.status = "RETIRED";
  }, "Equipment retired.");
}
function addEquipment() {
  attempt(() => {
    const name = $("newName").value.trim(),
      barcode = $("newBarcode").value.trim();
    if (!name || !barcode) fail("INVALID_VALUE");
    if (db.equipment.some((e) => e.barcode === barcode)) fail("BARCODE_TAKEN");
    db.equipment.push({
      id: nextId("equipment"),
      name,
      barcode,
      categoryId: Number($("newCategory").value),
      labId: Number($("newLab").value),
      status: "AVAILABLE",
      hoursSinceService: 0,
    });
  }, "Equipment added.");
}
function saveCategory(categoryId) {
  attempt(() => {
    const category = findById("categories", categoryId);
    for (const [key] of PARAMETERS) {
      const value = Number($(key + categoryId).value);
      if (!(value > 0)) fail("INVALID_VALUE");
      category[key] = value;
    }
  }, "Parameters saved.");
}
function revoke(certificateId) {
  findById("certificates", certificateId).status = "REVOKED";
  render();
}
function addCertificate() {
  attempt(() => {
    const ref = $("certRef").value.trim(),
      expiry = $("certExpiry").value;
    if (!ref || !expiry) fail("INVALID_VALUE");
    db.certificates.push({
      id: nextId("certificates"),
      studentId: Number($("certStudent").value),
      ref,
      expiry: Date.parse(expiry + "T23:59"),
      status: "VALID",
    });
  }, "Certificate recorded.");
}
function pickMonth() {
  session.form.month = $("month").value;
  render();
}
function reportCsv(kind) {
  const [year, month] = (session.form.month || "2026-12")
    .split("-")
    .map(Number);
  return toCsv(
    kind === "usage" ? usageReport(year, month) : fineReport(year, month),
  );
}
function copyCsv(kind) {
  session.csv = reportCsv(kind);
  navigator.clipboard?.writeText(session.csv).catch(() => {});
  render();
}
function downloadCsv(kind) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([reportCsv(kind)], { type: "text/csv" }),
  );
  link.download = `e-LabRent_${kind}_report.csv`;
  link.click();
}

// ---- start ------------------------------------------------------------------

loadSampleData();
switchRole("GUEST");
