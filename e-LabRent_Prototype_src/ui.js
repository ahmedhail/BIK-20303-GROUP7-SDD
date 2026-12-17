// =====================================================================
// ui.js - SS1 User Interface: the 21 screens of SDD Section 6.0
// Each screen is a function that returns HTML. Buttons call the
// action functions in app.js, which call the services.
// =====================================================================

// ---- formatting helpers -----------------------------------------------

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const two = (n) => String(n).padStart(2, "0");

function formatTime(t) {
  const d = new Date(t);
  return `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}, ${two(d.getHours())}:${two(d.getMinutes())}`;
}
function formatDate(t) {
  const d = new Date(t);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
function toInputValue(t) {
  // for <input type="datetime-local">
  const d = new Date(t);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
}
const money = (n) => "RM" + n.toFixed(2);
const nameOf = (userId) => findById("users", userId).name;

// Status badge: colour by meaning (green ok, amber waiting, red problem, blue in progress)
const BADGE_COLOUR = {
  ok: [
    "AVAILABLE",
    "APPROVED",
    "VALID",
    "PAID",
    "COMPLETED",
    "PASS",
    "LOW",
    "UNLOCKED",
    "SUCCESS",
    "ACTIVE_PASS",
  ],
  warn: [
    "RESERVED",
    "MAINTENANCE_DUE",
    "PENDING_SUPERVISOR",
    "PENDING_TECHNICIAN",
    "ACKNOWLEDGED",
    "OPEN",
    "MEDIUM",
    "OCCUPIED",
  ],
  bad: [
    "UNDER_REPAIR",
    "OVERDUE",
    "REJECTED",
    "REVOKED",
    "UNPAID",
    "NEW",
    "FAIL",
    "HIGH",
    "FAULT",
    "FAILED",
  ],
  info: ["IN_USE", "ACTIVE", "SCHEDULED", "IN_PROGRESS"],
};
function badge(status) {
  const colour =
    Object.keys(BADGE_COLOUR).find((k) => BADGE_COLOUR[k].includes(status)) ||
    "mute";
  const text = status.replace(/_/g, " ").toLowerCase();
  return `<span class="badge ${colour}">${text}</span>`;
}
const U1 = '<span class="badge u1">U1 smart locker</span>';
const U2 = '<span class="badge u2">U2 predictive</span>';

// ---- layout helpers ---------------------------------------------------

function header(id, title, operations, extra = "") {
  return (
    `<div class="top"><div><span class="screen-id">${id}</span><h1>${title}</h1>
    <p class="ops">SDD operations: ${operations}</p></div><div class="row">${extra}</div></div>` +
    messages()
  );
}
function messages() {
  let html = "";
  if (session.error)
    html += `<div class="alert bad"><b>${session.error}</b>: ${MESSAGES[session.error] || ""}</div>`;
  if (session.message) html += `<div class="alert ok">${session.message}</div>`;
  return html;
}
function card(title, body) {
  return `<div class="card">${title ? `<h3>${title}</h3>` : ""}${body}</div>`;
}
function table(headings, rows) {
  if (rows.length === 0) return '<p class="muted">Nothing to show.</p>';
  return (
    `<table><tr>${headings.map((h) => `<th>${h}</th>`).join("")}</tr>` +
    rows
      .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
      .join("") +
    "</table>"
  );
}
function options(list, selected) {
  return list
    .map(
      ([value, label]) =>
        `<option value="${value}" ${value == selected ? "selected" : ""}>${label}</option>`,
    )
    .join("");
}
function button(label, action, style = "") {
  return `<button class="${style}" onclick="${action}">${label}</button>`;
}
function kpis(items) {
  return `<div class="grid">${items.map(([label, value]) => card("", `<div class="kpi">${value}</div><div class="muted">${label}</div>`)).join("")}</div>`;
}

// Booking progress: Submitted > Supervisor > Technician > Collected > Returned
function tracker(b) {
  if (["REJECTED", "CANCELLED", "EXPIRED"].includes(b.status))
    return `<div class="track"><span class="done">Submitted</span><span class="stop">${b.status.toLowerCase()}</span></div>`;
  const steps = [
    "Submitted",
    "Supervisor",
    "Technician",
    "Collected",
    "Returned",
  ];
  const reached = {
    PENDING_SUPERVISOR: 1,
    PENDING_TECHNICIAN: 2,
    APPROVED: 3,
    ACTIVE: 4,
    OVERDUE: 4,
    CLOSED: 5,
  }[b.status];
  return `<div class="track">${steps.map((s, i) => `<span class="${i < reached ? "done" : i === reached ? "now" : ""}">${s}</span>`).join("")}</div>`;
}

// A QR-style picture made from the token (a real system would draw a standard QR code)
function qrPicture(token) {
  let seed = parseInt(sign(token), 36) % 65537,
    cells = "";
  for (let y = 0; y < 21; y++)
    for (let x = 0; x < 21; x++) {
      seed = (seed * 75 + 74) % 65537; // simple pseudo-random sequence
      const corner = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13);
      const cx = x % 14,
        cy = y % 14;
      const dark = corner
        ? cx === 0 ||
          cx === 6 ||
          cy === 0 ||
          cy === 6 ||
          (cx > 1 && cx < 5 && cy > 1 && cy < 5)
        : seed % 2;
      if (dark) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    }
  return `<svg viewBox="-1 -1 23 23" width="180" height="180" class="qr"><rect x="-1" y="-1" width="23" height="23" fill="#fff"/><g fill="#06222e">${cells}</g></svg>`;
}

// ---- the screens -------------------------------------------------------

const me = () => findById("users", session.userId);
const SCREENS = {};

SCREENS["UI-01"] = () =>
  header("UI-01", "Sign in", "User.login") +
  `<div class="two">
  ${card(
    "Account",
    `
    <label>Email <input id="email" type="email" value="${session.form.email || ""}"></label>
    <label>Password <input id="password" type="password"></label>
    ${button("Sign in", "doLogin()", "primary")}
    <p class="muted">Sample accounts use the password <b>demo123</b>.</p>`,
  )}
  ${card(
    "Sample accounts",
    table(
      ["Name", "Role", ""],
      db.users.map((u) => [
        `${u.name}<div class="muted">${u.email}</div>`,
        badge(u.role),
        button("Use", `quickLogin(${u.id})`),
      ]),
    ),
  )}
</div>`;

SCREENS["UI-02"] = () => {
  const mine = db.bookings.filter((b) => b.studentId === me().id);
  const current = mine.filter((b) =>
    [
      "ACTIVE",
      "OVERDUE",
      "APPROVED",
      "PENDING_SUPERVISOR",
      "PENDING_TECHNICIAN",
    ].includes(b.status),
  );
  const unpaid = db.fines.filter(
    (f) =>
      findById("bookings", f.bookingId).studentId === me().id &&
      f.status === "UNPAID",
  );
  const cert = db.certificates
    .filter((c) => c.studentId === me().id)
    .sort((a, b) => b.expiry - a.expiry)[0];
  const latest = db.notifications
    .filter((n) => n.userId === me().id)
    .slice(-4)
    .reverse();
  return (
    header(
      "UI-02",
      "Hello, " + me().name.split(" ")[0],
      "validate",
      button("Book equipment", "go('UI-03')", "primary"),
    ) +
    kpis([
      [
        "On loan",
        mine.filter((b) => ["ACTIVE", "OVERDUE"].includes(b.status)).length,
      ],
      [
        "Approved, to collect",
        mine.filter((b) => b.status === "APPROVED").length,
      ],
      [
        "Waiting for approval",
        mine.filter((b) => b.status.startsWith("PENDING")).length,
      ],
      ["Unpaid fines", money(unpaid.reduce((s, f) => s + f.amount, 0))],
    ]) +
    `<div class="two">${card(
      "Current and upcoming",
      current
        .map(
          (b) => `<div class="item">
          <div class="row spread"><b>${equipmentOf(b).name}</b>${badge(b.status)}</div>
          <div class="muted">#${b.id} · ${formatTime(b.start)} → ${formatTime(b.end)}</div>${tracker(b)}</div>`,
        )
        .join("") || '<p class="muted">Nothing booked.</p>',
    )}
      ${card(
        "Safety certificate",
        `<p>${cert.ref} ${badge(cert.status)}<br><span class="muted">Valid until ${formatDate(cert.expiry)}</span></p>
          <h3>Latest notifications</h3>${latest.map((n) => `<p>${badge(n.type)} ${n.message}</p>`).join("") || '<p class="muted">None.</p>'}`,
      )}</div>`
  );
};

SCREENS["UI-03"] = () => {
  const search = (session.form.search || "").toLowerCase();
  const list = db.equipment.filter(
    (e) =>
      e.status !== "RETIRED" &&
      (e.name.toLowerCase().includes(search) ||
        e.barcode.toLowerCase().includes(search)),
  );
  return (
    header("UI-03", "Equipment catalogue", "Equipment.isAvailable") +
    card(
      "",
      `<label>Search by name or barcode <input id="search" value="${session.form.search || ""}" onchange="doSearch()"></label>`,
    ) +
    `<div class="grid">${list
      .map((e) =>
        card(
          "",
          `<div class="row spread"><b>${e.name}</b>${badge(e.status)}</div>
        <p class="muted">${e.barcode} · ${categoryOf(e).name}<br>${findById("labs", e.labId).name}</p>
        ${button("Details and availability", `go('UI-04', ${e.id})`)}`,
        ),
      )
      .join("")}</div>`
  );
};

SCREENS["UI-04"] = () => {
  const e = findById("equipment", session.param),
    cat = categoryOf(e);
  const upcoming = db.bookings
    .filter((b) => b.equipmentId === e.id && HOLDING_STATES.includes(b.status))
    .sort((a, b) => a.start - b.start);
  const bookable = !["UNDER_REPAIR", "MAINTENANCE_DUE", "RETIRED"].includes(
    e.status,
  );
  return (
    header(
      "UI-04",
      e.name,
      "checkConflict",
      (bookable
        ? button("Book this item", `go('UI-05', ${e.id})`, "primary")
        : "") + button("Back", "go('UI-03')"),
    ) +
    `<div class="two">${card(
      "Details",
      table(
        ["", ""],
        [
          ["Status", badge(e.status)],
          ["Barcode", e.barcode],
          ["Lab", findById("labs", e.labId).name],
          ["Category", cat.name],
          [
            "Late fine",
            money(cat.finePerDay) + " per day (part days round up)",
          ],
          ["Longest loan", cat.maxLoanDays + " days"],
        ],
      ),
    )}
      ${card(
        "Already booked",
        table(
          ["Booking", "From", "Until"],
          upcoming.map((b) => [
            "#" + b.id,
            formatTime(b.start),
            formatTime(b.end),
          ]),
        ),
      )}</div>`
  );
};

function windowCheck(equipmentId, start, end) {
  if (!(end > start)) return "";
  return checkConflict(equipmentId, start, end)
    ? `<div class="alert warn">This window is already booked. Next free start: ${formatTime(nextFreeStart(equipmentId, start, end))}.</div>`
    : '<div class="alert ok">This window is free.</div>';
}

SCREENS["UI-05"] = () => {
  const e = findById("equipment", session.param),
    f = session.form;
  return (
    header(
      "UI-05",
      "Book " + e.name,
      "createBooking, validate, checkConflict",
      button("Back", `go('UI-04', ${e.id})`),
    ) +
    `<div class="two">${card(
      "Request",
      `
        <label>Start <input id="start" type="datetime-local" value="${f.start || ""}" onchange="checkWindow()"></label>
        <label>End <input id="end" type="datetime-local" value="${f.end || ""}" onchange="checkWindow()"></label>
        <label>Purpose <textarea id="purpose" rows="3">${f.purpose || ""}</textarea></label>
        <div id="windowCheck">${windowCheck(e.id, Date.parse(f.start), Date.parse(f.end))}</div>${button("Submit request", "submitBooking()", "primary")}`,
    )}
      ${card(
        "What happens next",
        `<p>1. Your safety certificate is checked.<br>2. Your supervisor approves, then a lab technician or administrator.<br>
        3. You receive a confirmation and a QR pass, valid from 30 minutes before the start until 2 hours after.<br>
        4. Scan the pass at the smart locker to collect the item.</p>
        <p class="muted">Category limit: ${categoryOf(e).maxLoanDays} days · Late fine ${money(categoryOf(e).finePerDay)} per day.</p>`,
      )}</div>`
  );
};

SCREENS["UI-06"] = () => {
  const mine = db.bookings
    .filter((b) => b.studentId === me().id)
    .sort((a, b) => b.id - a.id);
  const open = mine.filter((b) => b.status !== "CLOSED"),
    closed = mine.filter((b) => b.status === "CLOSED");
  return (
    header("UI-06", "My bookings", "cancelBooking") +
    open
      .map((b) =>
        card(
          `#${b.id} · ${equipmentOf(b).name} ${badge(b.status)}`,
          `<p class="muted">${formatTime(b.start)} → ${formatTime(b.end)} · ${b.purpose}</p>${tracker(b)}<div class="row">
         ${passOf(b.id) && passOf(b.id).status === "ACTIVE" ? button("QR pass and confirmation", `go('UI-07', ${b.id})`, "primary") : ""}
         ${["PENDING_SUPERVISOR", "PENDING_TECHNICIAN", "APPROVED"].includes(b.status) ? button("Cancel", `doCancel(${b.id})`, "danger") : ""}</div>`,
        ),
      )
      .join("") +
    card(
      "History",
      table(
        ["Booking", "Equipment", "Returned", "Fine"],
        closed.map((b) => [
          "#" + b.id,
          equipmentOf(b).name,
          formatTime(b.returnedAt),
          fineOf(b.id)
            ? money(fineOf(b.id).amount) + " " + badge(fineOf(b.id).status)
            : "-",
        ]),
      ),
    )
  );
};

SCREENS["UI-07"] = () => {
  const b = findById("bookings", session.param),
    pass = passOf(b.id),
    student = findById("users", b.studentId);
  const steps = db.steps.filter((s) => s.bookingId === b.id);
  return (
    header(
      "UI-07",
      "Approval confirmation",
      "generatePass",
      button("Save as PDF / print", "window.print()", "primary") +
        button("Back", "go('UI-06')"),
    ) +
    `<div class="two">${card(
      "",
      `<div class="center">${U1} ${badge(pass.status)}<br>${qrPicture(pass.token)}
          <p><b>Valid ${formatTime(pass.validFrom)} → ${formatTime(pass.validUntil)}</b></p>
          <p class="muted">Token: ${pass.token}<br>The code holds a random value and a signature only, no personal data. It works once.</p></div>`,
    )}
      ${card(
        "e-LabRent approval confirmation",
        table(
          ["", ""],
          [
            ["Booking", "#" + b.id + " " + badge(b.status)],
            ["Student", `${student.name} (${student.matric})`],
            [
              "Equipment",
              `${equipmentOf(b).name}<br><span class="muted">${equipmentOf(b).barcode}</span>`,
            ],
            ["Period", formatTime(b.start) + " → " + formatTime(b.end)],
            ["Purpose", b.purpose],
            ["Collect at", "Smart locker LCK-G2-01, Block G, Level 2 lobby"],
          ],
        ) +
          "<h3>Approval history</h3>" +
          table(
            ["Step", "Decision", "By"],
            steps.map((s) => [
              s.order === 1 ? "Supervisor" : "Technician / admin",
              badge(s.decision),
              s.by
                ? `${nameOf(s.by)}<div class="muted">${formatTime(s.at)} ${s.remarks}</div>`
                : "",
            ]),
          ),
      )}</div>`
  );
};

SCREENS["UI-08"] = () => {
  const mine = db.fines.filter(
    (f) => findById("bookings", f.bookingId).studentId === me().id,
  );
  return (
    header("UI-08", "My fines", "computeFine") +
    card(
      "",
      `<p class="muted">Fine = overdue days × category daily rate; overdue hours round up to whole days. Pay at the faculty counter.</p>` +
        table(
          ["Booking", "Equipment", "Overdue", "Amount", "Status"],
          mine.map((f) => {
            const b = findById("bookings", f.bookingId);
            return [
              "#" + b.id,
              equipmentOf(b).name,
              `${f.overdueHours} h → ${Math.ceil(f.overdueHours / 24)} day(s)`,
              money(f.amount),
              badge(f.status),
            ];
          }),
        ),
    )
  );
};

SCREENS["UI-09"] = () => {
  const mine = db.notifications
    .filter((n) => n.userId === session.userId)
    .reverse();
  return (
    header(
      "UI-09",
      "Notifications",
      "notify, notifyRole",
      button("Mark all read", "markAllRead()"),
    ) +
    card(
      "",
      mine
        .map(
          (
            n,
          ) => `<div class="item ${n.read ? "muted" : ""}"><div class="row spread">${badge(n.type)}<span class="muted">${formatTime(n.at)}</span></div>
        ${n.read ? "" : "<b>New · </b>"}${n.message}</div>`,
        )
        .join("") || '<p class="muted">No notifications yet.</p>',
    )
  );
};

// Steps waiting for the signed-in approver
function approvalQueue() {
  return db.steps.filter((s) => {
    const b = findById("bookings", s.bookingId);
    if (s.decision !== "PENDING" || !b.status.startsWith("PENDING"))
      return false;
    if (me().role === "SUPERVISOR")
      return (
        s.order === 1 && findById("users", b.studentId).supervisorId === me().id
      );
    return s.order === 2 && b.status === "PENDING_TECHNICIAN";
  });
}

SCREENS["UI-10"] = () =>
  header("UI-10", "Approval queue", "routeRequest") +
  card(
    me().role === "SUPERVISOR"
      ? "Step 1: requests from your students"
      : "Step 2: requests approved by the supervisor",
    table(
      ["Request", "Student", "Equipment", "Period", ""],
      approvalQueue().map((s) => {
        const b = findById("bookings", s.bookingId);
        return [
          `#${b.id}<br>${badge(b.status)}`,
          nameOf(b.studentId),
          equipmentOf(b).name,
          formatTime(b.start) + "<br>→ " + formatTime(b.end),
          button("Review", `go('UI-11', ${s.id})`, "primary"),
        ];
      }),
    ),
  );

SCREENS["UI-11"] = () => {
  const s = findById("steps", session.param),
    b = findById("bookings", s.bookingId),
    student = findById("users", b.studentId);
  const eligibility = validate(b.studentId, b.end);
  const conflict = overlapping(b.equipmentId, b.start, b.end).some(
    (x) => x.id !== b.id,
  );
  return (
    header(
      "UI-11",
      "Request #" + b.id,
      "recordDecision, validate",
      button("Back", "go('UI-10')"),
    ) +
    `<div class="two">${card(
      "Request",
      table(
        ["", ""],
        [
          ["Student", `${student.name} (${student.matric})`],
          [
            "Equipment",
            equipmentOf(b).name + " " + badge(equipmentOf(b).status),
          ],
          ["Period", formatTime(b.start) + " → " + formatTime(b.end)],
          ["Purpose", b.purpose],
          [
            "Eligibility",
            eligibility === "OK" ? badge("VALID") : badge(eligibility),
          ],
          ["Conflicts", conflict ? badge("FAIL") : "None"],
        ],
      ),
    )}
      ${card(
        `Your decision (step ${s.order})`,
        `<label>Remarks <span class="muted">(required to reject)</span>
          <textarea id="remarks" rows="3"></textarea></label><div class="row">
          ${button("Approve", `decide(${s.id}, 'APPROVED')`, "primary")}${button("Reject", `decide(${s.id}, 'REJECTED')`, "danger")}</div>`,
      )}</div>`
  );
};

function slotGrid(withButtons) {
  return `<div class="slots">${db.slots
    .map(
      (
        s,
      ) => `<div class="slot ${s.status}"><b>${two(s.no)}</b>${badge(s.status)}
    <div class="muted">${s.equipmentId ? findById("equipment", s.equipmentId).name : ""}</div>
    ${withButtons && s.status === "UNLOCKED" ? button("Closed, item in", `doorClosed(${s.id}, true)`) + button("Closed, empty", `doorClosed(${s.id}, false)`) : ""}
    ${withButtons && s.status === "FAULT" ? button("Reset (self-test OK)", `doResetSlot(${s.id})`) : ""}</div>`,
    )
    .join("")}</div>`;
}

SCREENS["UI-12"] = () => {
  const r = session.scanResult;
  const passes = db.passes
    .filter((p) => ["ACTIVE", "USED"].includes(p.status))
    .slice(-6)
    .reverse();
  let kiosk;
  if (r && r.ok)
    kiosk = `<div class="alert ok"><div class="big">Slot ${two(r.slot.no)} is open</div>
      Take ${equipmentOf(r.booking).name} and close the door. Due ${formatTime(r.booking.end)}.</div>${button("Door closed", `doorClosed(${r.slot.id}, false)`, "primary")}`;
  else if (r)
    kiosk = `<div class="alert bad"><div class="big">${r.reason === "LOCKER_UNAVAILABLE" ? "Locker not responding" : "Access denied"}</div>
      ${r.reason}: ${MESSAGES[r.reason] || ""}</div>${button("Try again", "tryAgain()")}`;
  else
    kiosk = `<div class="big">Scan your QR pass</div>
      <label>Slot you are standing at <select id="slot">${options(
        db.slots.map((s) => [s.id, "Slot " + two(s.no)]),
        3,
      )}</select></label>
      <label>Pass (stands in for the phone held to the scanner) <select id="pass">${options(
        passes
          .map((p) => {
            const b = findById("bookings", p.bookingId);
            return [
              p.token,
              `#${b.id} ${nameOf(b.studentId).split(" ")[0]} · ${equipmentOf(b).name} (${p.status.toLowerCase()})`,
            ];
          })
          .concat([["typed", "Type a token…"]]),
      )}</select></label>
      <label>Token (only for "Type a token") <input id="typedToken" placeholder="Change one character to test a forged pass"></label>
      <label class="check"><input type="checkbox" id="offline" ${controllerOffline ? "checked" : ""}> Simulate controller not responding</label>
      ${button("Scan", "scan()", "primary")}`;
  return (
    header(
      "UI-12",
      "Smart locker kiosk",
      "validateScan, verifyToken, sendUnlock, onDoorEvent",
      U1,
    ) +
    `<div class="two">${card("", `<div class="center"><p class="muted">LCK-G2-01 · Block G, Level 2 lobby ${badge("ONLINE")}</p>${kiosk}</div>`)}
      ${card(
        "Slots",
        slotGrid(false) +
          "<h3>Access log</h3>" +
          table(
            ["Time", "Slot", "Event", "Result"],
            db.accessLogs
              .slice(-6)
              .reverse()
              .map((l) => [
                formatTime(l.at),
                l.slotId ? two(l.slotId) : "desk",
                l.event,
                badge(l.result) + " " + l.reason,
              ]),
          ),
      )}</div>`
  );
};

SCREENS["UI-13"] = () => {
  const toLoad = db.bookings.filter(
    (b) => b.status === "APPROVED" && equipmentOf(b).status === "AVAILABLE",
  );
  const freeSlots = db.slots
    .filter((s) => s.status === "LOCKED")
    .map((s) => [s.id, "Slot " + two(s.no)]);
  return (
    header("UI-13", "Locker loading", "loadSlot, onDoorEvent", U1) +
    `<div class="two">${card(
      "Approved bookings to load",
      toLoad
        .map(
          (b) => `<div class="item"><b>#${b.id} ${equipmentOf(b).name}</b>
        <div class="muted">${nameOf(b.studentId)} · pickup from ${formatTime(passOf(b.id).validFrom)}</div>
        <div class="row"><select id="slotFor${b.id}">${options(freeSlots)}</select>${button("Open slot and load", `loadItem(${b.id})`, "primary")}</div></div>`,
        )
        .join("") ||
        '<p class="muted">No approved bookings are waiting to be loaded.</p>',
    )}
      ${card("Locker LCK-G2-01", slotGrid(true))}</div>`
  );
};

SCREENS["UI-14"] = () => {
  const r = session.returnResult,
    f = session.form;
  const onLoan = db.bookings.filter((b) =>
    ["ACTIVE", "OVERDUE"].includes(b.status),
  );
  return (
    header(
      "UI-14",
      "Return processing",
      "processReturn, computeFine, recordUsage, evaluate",
    ) +
    `<div class="two">${card(
      "Scan the returned item",
      `
        <label>Asset barcode <input id="barcode" value="${f.barcode || ""}" placeholder="FSKTM-EQ-0000"></label>
        <p class="muted">On loan now: ${onLoan.map((b) => button(equipmentOf(b).barcode, `pickBarcode('${equipmentOf(b).barcode}')`, "small")).join(" ") || "none"}</p>
        <label>Condition <select id="condition">${options(
          [
            ["GOOD", "Good"],
            ["FAULTY", "Faulty"],
          ],
          f.condition,
        )}</select></label>
        <label>Severity (if faulty) <select id="severity">${options(
          [
            ["", "-"],
            ["LOW", "Low"],
            ["MEDIUM", "Medium"],
            ["HIGH", "High"],
          ],
          f.severity,
        )}</select></label>
        <label>Fault description (if faulty) <textarea id="description" rows="2">${f.description || ""}</textarea></label>
        ${button("Process return", "doReturn()", "primary")}`,
    )}
      ${card(
        "Result",
        !r
          ? '<p class="muted">Process a return to see the fine, usage and risk score here.</p>'
          : `<p><b>${r.eq.name}</b> · booking #${r.booking.id} ${badge(r.booking.status)}</p>` +
              table(
                ["", ""],
                [
                  ["Usage recorded", r.hours + " h"],
                  [
                    "Late fine",
                    r.fine
                      ? `${money(r.fine.amount)} <span class="muted">(${r.fine.overdueHours} h late → ${Math.ceil(r.fine.overdueHours / 24)} day × ${money(categoryOf(r.eq).finePerDay)})</span>`
                      : "None, returned on time",
                  ],
                  [
                    "Risk score " + U2,
                    `<b>${r.risk.score}</b> ${badge(r.risk.level)}`,
                  ],
                  [
                    "Alert",
                    r.risk.alertRaised
                      ? badge("NEW") + " Maintenance alert raised"
                      : "No new alert",
                  ],
                  ["Equipment now", badge(r.eq.status)],
                  ...(r.task
                    ? [["Task", `Corrective task #${r.task.id} created`]]
                    : []),
                ],
              ),
      )}</div>`
  );
};

SCREENS["UI-15"] = () => {
  const alerts = db.alerts.filter((a) => a.status !== "CLOSED");
  const tasks = db.tasks.filter((t) =>
    ["OPEN", "IN_PROGRESS"].includes(t.status),
  );
  const ranked = db.equipment
    .filter((e) => e.status !== "RETIRED")
    .map((e) => ({ e, r: computeRisk(e) }))
    .sort((a, b) => b.r.score - a.r.score);
  return (
    header("UI-15", "Maintenance dashboard", "evaluate, createTask") +
    kpis([
      ["Open alerts", alerts.length],
      [
        "Maintenance due",
        db.equipment.filter((e) => e.status === "MAINTENANCE_DUE").length,
      ],
      [
        "Under repair",
        db.equipment.filter((e) => e.status === "UNDER_REPAIR").length,
      ],
      ["Open tasks", tasks.length],
    ]) +
    `<div class="two">${card(
      "Predictive alerts " + U2,
      alerts
        .map((a) => {
          const e = findById("equipment", a.equipmentId),
            s = findById("riskScores", a.scoreId);
          return `<div class="item"><div class="row spread"><b>${e.name}</b>${badge(a.status)}</div>
          <div class="muted">Score ${s.score} ${badge(s.level)} · ${a.reason}</div>${button("Risk detail", `go('UI-17', ${e.id})`)}</div>`;
        })
        .join("") || '<p class="muted">No open alerts.</p>',
    )}
      ${card(
        "Tasks",
        tasks
          .map(
            (
              t,
            ) => `<div class="item"><div class="row spread"><b>#${t.id} ${findById("equipment", t.equipmentId).name}</b>${badge(t.status)}</div>
          <div class="muted">${t.type.toLowerCase()} · due ${formatDate(t.due)}</div>${button("Open checklist", `go('UI-16', ${t.id})`)}</div>`,
          )
          .join("") || '<p class="muted">No open tasks.</p>',
      )}</div>` +
    card(
      "Risk by item",
      ranked
        .map(
          ({
            e,
            r,
          }) => `<div class="row bar-row">${button(e.name, `go('UI-17', ${e.id})`, "small name")}
        <div class="bar"><i class="${r.level}" style="width:${r.score}%"></i></div><span>${r.score} ${badge(r.level)}</span></div>`,
        )
        .join(""),
    )
  );
};

SCREENS["UI-16"] = () => {
  const t = findById("tasks", session.param) || db.tasks[db.tasks.length - 1];
  const e = findById("equipment", t.equipmentId),
    items = db.checklist.filter((c) => c.taskId === t.id);
  const source = t.failureId
    ? "Fault: " + findById("failures", t.failureId).description
    : t.alertId
      ? "Predictive alert " + U2
      : "Manual";
  return (
    header(
      "UI-16",
      `Task #${t.id}: ${e.name}`,
      "startTask, completeTask",
      `<select id="taskPicker" onchange="go('UI-16', +this.value)">${options(
        db.tasks.map((x) => [
          x.id,
          `#${x.id} ${findById("equipment", x.equipmentId).name} (${x.status.toLowerCase()})`,
        ]),
        t.id,
      )}</select>`,
    ) +
    `<div class="two">${card(
      "Checklist",
      table(
        ["Item", "Result", ""],
        items.map((i) => [
          i.text,
          badge(i.result),
          t.status === "IN_PROGRESS"
            ? button("Pass", `setResult(${i.id}, 'PASS')`, "small") +
              button("Fail", `setResult(${i.id}, 'FAIL')`, "small danger")
            : "",
        ]),
      ) +
        `<div class="row">${t.status === "OPEN" ? button("Start task", `doStartTask(${t.id})`, "primary") : ""}
           ${t.status === "IN_PROGRESS" ? button("Complete task", `doCompleteTask(${t.id})`, "primary") : ""}</div>`,
    )}
      ${card(
        "Task",
        table(
          ["", ""],
          [
            ["Status", badge(t.status)],
            ["Type", t.type.toLowerCase()],
            ["Equipment", e.name + " " + badge(e.status)],
            ["Source", source],
            ["Assigned to", t.assignedTo ? nameOf(t.assignedTo) : "-"],
            ["Due", formatDate(t.due)],
            ["Hours since service", e.hoursSinceService + " h"],
          ],
        ) +
          '<p class="muted">Completing the last open task resets hours since service and makes the item available.</p>',
      )}</div>`
  );
};

SCREENS["UI-17"] = () => {
  const e = findById("equipment", session.param) || db.equipment[0],
    cat = categoryOf(e),
    r = computeRisk(e);
  const alert = db.alerts.find(
    (a) => a.equipmentId === e.id && a.status !== "CLOSED",
  );
  const faults = db.failures
    .filter((f) => f.equipmentId === e.id)
    .sort((a, b) => b.at - a.at);
  return (
    header(
      "UI-17",
      "Equipment risk",
      "evaluate, computeRisk, countRecentFailures, logFault",
      U2 +
        `<select id="equipmentPicker" onchange="go('UI-17', +this.value)">${options(
          db.equipment
            .filter((x) => x.status !== "RETIRED")
            .map((x) => [x.id, x.name]),
          e.id,
        )}</select>`,
    ) +
    `<div class="two">${card(
      `${e.name} ${badge(e.status)}`,
      `<div class="row"><div class="gauge">${r.score}</div><div>${badge(r.level)}<div class="muted">risk score = 100 × (0.5u + 0.5f)</div></div></div>
        <p>Usage since service: ${e.hoursSinceService} of ${cat.hourThreshold} h → u = ${r.u.toFixed(2)}</p><div class="bar"><i style="width:${r.u * 100}%"></i></div>
        <p>Faults in last ${cat.faultWindowDays} days: ${r.faults} of ${cat.faultThreshold} → f = ${r.f.toFixed(2)}</p><div class="bar"><i style="width:${r.f * 100}%"></i></div>
        ${
          alert
            ? `<div class="alert bad"><b>Alert ${badge(alert.status)}</b> ${alert.reason}</div><div class="row">
            ${alert.status === "NEW" ? button("Acknowledge", `acknowledge(${alert.id})`) : ""}
            ${db.tasks.some((t) => t.alertId === alert.id) ? '<span class="muted">Preventive task created.</span>' : button("Schedule preventive task", `schedule(${alert.id})`, "primary")}</div>`
            : `<p class="muted">${r.crossed ? "A threshold is crossed: an alert is raised at the next evaluation." : "No threshold crossed."}</p>`
        }`,
    )}
      ${card(
        "Fault history",
        table(
          ["Date", "Fault", "Severity"],
          faults.map((f) => [
            formatDate(f.at),
            f.description,
            badge(f.severity),
          ]),
        ) +
          `<h3>Log a fault</h3><label>Severity <select id="faultSeverity">${options(
            [
              ["", "-"],
              ["LOW", "Low"],
              ["MEDIUM", "Medium"],
              ["HIGH", "High"],
            ],
          )}</select></label>
           <label>Description <input id="faultText"></label>${button("Log fault", `doLogFault(${e.id})`)}`,
      )}</div>`
  );
};

SCREENS["UI-18"] = () =>
  header("UI-18", "Equipment", "manageEquipment, retireEquipment") +
  card(
    "",
    table(
      [
        "Equipment",
        "Barcode",
        "Category",
        "Lab",
        "Status",
        "Hours since service",
        "",
      ],
      db.equipment.map((e) => [
        e.name,
        e.barcode,
        categoryOf(e).name,
        findById("labs", e.labId).name,
        badge(e.status),
        e.hoursSinceService,
        ["AVAILABLE", "UNDER_REPAIR"].includes(e.status)
          ? button("Retire", `retire(${e.id})`, "small danger")
          : "",
      ]),
    ),
  ) +
  card(
    "Add equipment",
    `<div class="grid"><label>Name <input id="newName"></label><label>Asset barcode <input id="newBarcode" placeholder="FSKTM-EQ-0300"></label>
      <label>Category <select id="newCategory">${options(db.categories.map((c) => [c.id, c.name]))}</select></label>
      <label>Lab <select id="newLab">${options(db.labs.map((l) => [l.id, l.name]))}</select></label></div>${button("Add", "addEquipment()", "primary")}`,
  );

const PARAMETERS = [
  ["finePerDay", "Fine per day (RM)"],
  ["maxLoanDays", "Longest loan (days)"],
  ["hourThreshold", "Hour threshold (U2)"],
  ["faultThreshold", "Fault threshold"],
  ["faultWindowDays", "Fault window (days)"],
];
SCREENS["UI-19"] = () =>
  header("UI-19", "Categories and parameters", "setParameters") +
  card(
    "",
    '<p class="muted">Policy values are data, not code: changes apply to the next booking, return and risk evaluation.</p>' +
      table(
        ["Category", ...PARAMETERS.map((p) => p[1]), ""],
        db.categories.map((c) => [
          `<b>${c.name}</b>`,
          ...PARAMETERS.map(
            ([key]) =>
              `<input class="number" id="${key}${c.id}" type="number" value="${c[key]}">`,
          ),
          button("Save", `saveCategory(${c.id})`, "small primary"),
        ]),
      ),
  );

SCREENS["UI-20"] = () =>
  header("UI-20", "Safety certificates", "validate") +
  card(
    "",
    table(
      ["Student", "Certificate", "Expires", "Status", ""],
      db.certificates.map((c) => [
        nameOf(c.studentId),
        c.ref,
        formatDate(c.expiry),
        badge(c.status),
        c.status === "VALID"
          ? button("Revoke", `revoke(${c.id})`, "small danger")
          : "",
      ]),
    ),
  ) +
  card(
    "Record a certificate",
    `<div class="grid"><label>Student <select id="certStudent">${options(db.users.filter((u) => u.role === "STUDENT").map((u) => [u.id, u.name]))}</select></label>
      <label>Reference <input id="certRef" placeholder="FSKTM-SC-2026-0100"></label><label>Expiry date <input id="certExpiry" type="date"></label></div>
      ${button("Save certificate", "addCertificate()", "primary")}`,
  );

SCREENS["UI-21"] = () => {
  const [year, month] = (session.form.month || "2026-12")
    .split("-")
    .map(Number);
  const usage = usageReport(year, month),
    fines = fineReport(year, month);
  const maxHours = Math.max(1, ...usage.map((u) => u.hours));
  const sum = (key) => fines.reduce((s, f) => s + f[key], 0);
  return (
    header(
      "UI-21",
      "Monthly reports",
      "usageReport, fineReport, export",
      `<select id="month" onchange="pickMonth()">${options(
        [
          ["2026-11", "Nov 2026"],
          ["2026-12", "Dec 2026"],
        ],
        session.form.month || "2026-12",
      )}</select>`,
    ) +
    kpis([
      ["Usage hours", usage.reduce((s, u) => s + u.hours, 0).toFixed(1)],
      ["Loans closed", usage.reduce((s, u) => s + u.loans, 0)],
      ["Fines issued", money(sum("total"))],
      ["Collected", money(sum("paid"))],
    ]) +
    card(
      "Equipment usage",
      usage
        .map(
          (
            u,
          ) => `<div class="row bar-row"><span class="name">${u.equipment}</span>
        <div class="bar"><i style="width:${(u.hours / maxHours) * 100}%"></i></div><span>${u.hours.toFixed(1)} h</span></div>`,
        )
        .join("") +
        table(
          ["Equipment", "Loans", "Hours", "Faults", "Risk now"],
          usage.map((u) => [
            u.equipment,
            u.loans,
            u.hours.toFixed(1),
            u.faults,
            badge(u.risk),
          ]),
        ) +
        `<div class="row">${button("Copy CSV", "copyCsv('usage')", "small")}${button("Download CSV", "downloadCsv('usage')", "small")}</div>`,
    ) +
    card(
      "Fine collection",
      table(
        ["Category", "Fines", "Total", "Paid", "Unpaid", "Waived"],
        fines
          .map((f) => [
            f.category,
            f.fines,
            money(f.total),
            money(f.paid),
            money(f.unpaid),
            money(f.waived),
          ])
          .concat([
            [
              "<b>Total</b>",
              "",
              money(sum("total")),
              money(sum("paid")),
              money(sum("unpaid")),
              money(sum("waived")),
            ],
          ]),
      ) +
        `<div class="row">${button("Copy CSV", "copyCsv('fines')", "small")}${button("Download CSV", "downloadCsv('fines')", "small")}</div>`,
    ) +
    (session.csv
      ? card("CSV", `<textarea rows="8">${session.csv}</textarea>`)
      : "")
  );
};
