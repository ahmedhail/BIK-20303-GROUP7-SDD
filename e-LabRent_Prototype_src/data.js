// =====================================================================
// data.js - sample data and small helpers shared by every module.
// In the real system this data lives in the database (SDD Section 4.0).
// Here it is kept in memory; the Reset button reloads it.
// =====================================================================

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Build a timestamp in 2026: T(month, day, hour, minute)
function T(month, day, hour, minute = 0) {
  return new Date(2026, month - 1, day, hour, minute).getTime();
}

let db; // all tables
let now; // the demo clock

function loadSampleData() {
  now = T(12, 16, 9); // Wed 16 Dec 2026, 09:00

  db = {
    users: [
      {
        id: 1,
        name: "Aina Sofea binti Rahim",
        email: "aina@student.uthm.edu.my",
        role: "STUDENT",
        matric: "AI230145",
        supervisorId: 4,
      },
      {
        id: 2,
        name: "Tan Mei Ling",
        email: "meiling@student.uthm.edu.my",
        role: "STUDENT",
        matric: "AI230201",
        supervisorId: 4,
      },
      {
        id: 3,
        name: "Daniel Hakim",
        email: "daniel@student.uthm.edu.my",
        role: "STUDENT",
        matric: "AI230088",
        supervisorId: 4,
      },
      {
        id: 4,
        name: "Dr. Rahman bin Ali",
        email: "rahman@uthm.edu.my",
        role: "SUPERVISOR",
      },
      {
        id: 5,
        name: "En. Hafiz Osman",
        email: "hafiz@uthm.edu.my",
        role: "TECHNICIAN",
      },
      {
        id: 6,
        name: "Pn. Siti Aminah",
        email: "siti@uthm.edu.my",
        role: "ADMIN",
      },
    ],
    certificates: [
      {
        id: 1,
        studentId: 1,
        ref: "FSKTM-SC-2025-0412",
        expiry: T(3, 31, 0) + 365 * DAY,
        status: "VALID",
      },
      {
        id: 2,
        studentId: 2,
        ref: "FSKTM-SC-2026-0031",
        expiry: T(1, 31, 0) + 365 * DAY,
        status: "VALID",
      },
      {
        id: 3,
        studentId: 3,
        ref: "FSKTM-SC-2025-0377",
        expiry: T(11, 30, 0),
        status: "VALID",
      }, // expired 30 Nov
    ],
    labs: [
      { id: 1, name: "Networking Lab (G1)" },
      { id: 2, name: "Electronics Lab (G2)" },
      { id: 3, name: "Embedded Systems Lab (G3)" },
    ],
    // Policy values are data, not code (SDD DD-05). Admin edits them in UI-19.
    categories: [
      {
        id: 1,
        name: "Low value",
        finePerDay: 2,
        maxLoanDays: 3,
        hourThreshold: 150,
        faultThreshold: 3,
        faultWindowDays: 30,
      },
      {
        id: 2,
        name: "Medium value",
        finePerDay: 5,
        maxLoanDays: 7,
        hourThreshold: 100,
        faultThreshold: 3,
        faultWindowDays: 30,
      },
      {
        id: 3,
        name: "High value",
        finePerDay: 10,
        maxLoanDays: 2,
        hourThreshold: 80,
        faultThreshold: 2,
        faultWindowDays: 30,
      },
    ],
    equipment: [
      {
        id: 1,
        name: "Oscilloscope DSO-X 2002A",
        barcode: "FSKTM-EQ-0042",
        categoryId: 2,
        labId: 2,
        status: "IN_USE",
        hoursSinceService: 96,
      },
      {
        id: 2,
        name: "Logic Analyzer LA-16",
        barcode: "FSKTM-EQ-0057",
        categoryId: 2,
        labId: 2,
        status: "IN_USE",
        hoursSinceService: 40,
      },
      {
        id: 3,
        name: "Cisco Router 2901 Kit",
        barcode: "FSKTM-EQ-0103",
        categoryId: 3,
        labId: 1,
        status: "RESERVED",
        hoursSinceService: 30,
      },
      {
        id: 4,
        name: "Raspberry Pi 4 Kit",
        barcode: "FSKTM-EQ-0211",
        categoryId: 1,
        labId: 3,
        status: "AVAILABLE",
        hoursSinceService: 20,
      },
      {
        id: 5,
        name: "Arduino Mega Starter Kit",
        barcode: "FSKTM-EQ-0215",
        categoryId: 1,
        labId: 3,
        status: "AVAILABLE",
        hoursSinceService: 60,
      },
      {
        id: 6,
        name: "Function Generator AFG-2225",
        barcode: "FSKTM-EQ-0061",
        categoryId: 2,
        labId: 2,
        status: "UNDER_REPAIR",
        hoursSinceService: 104,
      },
      {
        id: 7,
        name: "Thermal Camera FLIR C5",
        barcode: "FSKTM-EQ-0130",
        categoryId: 3,
        labId: 1,
        status: "MAINTENANCE_DUE",
        hoursSinceService: 82,
      },
      {
        id: 8,
        name: "Digital Multimeter UT61E",
        barcode: "FSKTM-EQ-0019",
        categoryId: 1,
        labId: 2,
        status: "AVAILABLE",
        hoursSinceService: 12,
      },
      {
        id: 9,
        name: "Bench Power Supply PS-305",
        barcode: "FSKTM-EQ-0007",
        categoryId: 1,
        labId: 2,
        status: "RETIRED",
        hoursSinceService: 0,
      },
    ],
    // Smart locker LCK-G2-01 (U1): six slots. Slot 3 holds booking #1021, slot 6 is faulty.
    slots: [1, 2, 3, 4, 5, 6].map((n) => ({
      id: n,
      no: n,
      status: n === 3 ? "OCCUPIED" : n === 6 ? "FAULT" : "LOCKED",
      equipmentId: n === 3 ? 3 : null,
    })),
    bookings: [],
    steps: [],
    passes: [],
    fines: [],
    accessLogs: [],
    failures: [],
    usage: [],
    riskScores: [],
    alerts: [],
    tasks: [],
    checklist: [],
    notifications: [],
  };

  // Past bookings, used by the reports (UI-21): [student, equipment, month, day, startHour, endHour, hoursLate]
  const history = [
    [1, 4, 11, 3, 9, 13, 0],
    [2, 1, 11, 5, 10, 15, 2],
    [1, 5, 11, 9, 14, 17, 0],
    [3, 2, 11, 12, 9, 12, 26],
    [2, 3, 11, 16, 10, 14, 0],
    [1, 1, 11, 19, 9, 16, 5],
    [2, 8, 11, 24, 13, 17, 0],
    [3, 7, 11, 26, 10, 13, 0],
    [1, 2, 12, 1, 9, 13, 0],
    [2, 4, 12, 3, 14, 18, 30],
    [1, 6, 12, 7, 9, 12, 0],
    [3, 1, 12, 9, 10, 15, 4],
    [2, 5, 12, 11, 9, 11, 0],
  ];
  history.forEach(([sid, eid, m, d, h1, h2, late], i) => {
    const b = addBooking(
      1001 + i,
      sid,
      eid,
      T(m, d, h1),
      T(m, d, h2),
      "Lab coursework",
      "CLOSED",
    );
    b.releasedAt = b.start;
    b.returnedAt = b.end + late * HOUR;
    addSteps(b.id, "APPROVED", "APPROVED");
    db.usage.push({
      equipmentId: eid,
      bookingId: b.id,
      hours: (b.returnedAt - b.start) / HOUR,
      at: b.returnedAt,
    });
    if (late) {
      const rate = categoryOf(findById("equipment", eid)).finePerDay;
      db.fines.push({
        id: db.fines.length + 1,
        bookingId: b.id,
        overdueHours: late,
        amount: Math.ceil(late / 24) * rate,
        status: ["PAID", "UNPAID", "WAIVED", "PAID", "UNPAID"][i % 5],
        at: b.returnedAt,
      });
    }
  });

  // The situation on the demo morning
  let b = addBooking(
    1019,
    1,
    1,
    T(12, 16, 8, 30),
    T(12, 16, 12, 30),
    "FYP signal measurements",
    "ACTIVE",
  );
  b.releasedAt = b.start;
  addSteps(1019, "APPROVED", "APPROVED");
  b = addBooking(
    1020,
    2,
    2,
    T(12, 16, 8),
    T(12, 16, 12),
    "Digital systems lab 4",
    "ACTIVE",
  );
  b.releasedAt = b.start;
  addSteps(1020, "APPROVED", "APPROVED");
  addBooking(
    1021,
    2,
    3,
    T(12, 17, 9),
    T(12, 17, 13),
    "Routing protocols assignment",
    "APPROVED",
  );
  addSteps(1021, "APPROVED", "APPROVED");
  generatePass(1021);
  addBooking(
    1022,
    1,
    4,
    T(12, 16, 14),
    T(12, 16, 17),
    "IoT sensor prototype",
    "PENDING_TECHNICIAN",
  );
  addSteps(1022, "APPROVED", "PENDING");
  addBooking(
    1023,
    2,
    1,
    T(12, 18, 10),
    T(12, 18, 12),
    "Signals lab practice",
    "APPROVED",
  );
  addSteps(1023, "APPROVED", "APPROVED");
  generatePass(1023);
  addBooking(
    1025,
    2,
    5,
    T(12, 16, 15),
    T(12, 16, 18),
    "Microcontroller mini project",
    "PENDING_SUPERVISOR",
  );
  addSteps(1025, "PENDING", "PENDING");

  db.accessLogs.push({
    slotId: 3,
    event: "LOAD",
    result: "SUCCESS",
    reason: "",
    at: T(12, 16, 8, 10),
  });
  db.accessLogs.push({
    slotId: 6,
    event: "FAULT",
    result: "FAILED",
    reason: "Door sensor",
    at: T(12, 15, 17),
  });

  db.failures.push({
    id: 1,
    equipmentId: 1,
    description: "Channel 2 probe intermittent",
    severity: "LOW",
    at: T(12, 2, 14),
  });
  db.failures.push({
    id: 2,
    equipmentId: 6,
    description: "No output on CH1 above 10 MHz",
    severity: "HIGH",
    at: T(12, 10, 12),
  });
  db.failures.push({
    id: 3,
    equipmentId: 7,
    description: "Image freezes after 5 minutes",
    severity: "MEDIUM",
    at: T(11, 25, 15),
  });
  db.failures.push({
    id: 4,
    equipmentId: 7,
    description: "Battery drains quickly",
    severity: "MEDIUM",
    at: T(12, 8, 11),
  });

  db.tasks.push({
    id: 1,
    equipmentId: 6,
    failureId: 2,
    alertId: null,
    type: "CORRECTIVE",
    assignedTo: 5,
    status: "IN_PROGRESS",
    due: T(12, 13, 0),
  });
  [
    "Reproduce fault",
    "Repair or replace part",
    "Functional test",
    "Safety check",
  ].forEach((text, i) =>
    db.checklist.push({
      id: i + 1,
      taskId: 1,
      text,
      result: i < 2 ? "PASS" : "PENDING",
    }),
  );

  db.riskScores.push({
    id: 1,
    equipmentId: 7,
    u: 1,
    f: 1,
    score: 100,
    level: "HIGH",
    at: T(12, 15, 12),
  });
  db.alerts.push({
    id: 1,
    equipmentId: 7,
    scoreId: 1,
    status: "NEW",
    at: T(12, 15, 12),
    reason: "hours since service 82 ≥ 80 and 2 faults in 30 days ≥ 2",
  });

  runTimeEvents();
}

// ---- small helpers used everywhere ------------------------------------

function findById(table, id) {
  return db[table].find((row) => row.id === id);
}
function nextId(table) {
  return Math.max(0, ...db[table].map((row) => row.id || 0)) + 1;
}
function categoryOf(eq) {
  return findById("categories", eq.categoryId);
}
function equipmentOf(booking) {
  return findById("equipment", booking.equipmentId);
}
function passOf(bookingId) {
  return db.passes.find((p) => p.bookingId === bookingId);
}
function fineOf(bookingId) {
  return db.fines.find((f) => f.bookingId === bookingId);
}

// Business rules report a problem by throwing its rule code, e.g. fail('CONFLICT').
function fail(code) {
  throw new Error(code);
}

function addBooking(id, studentId, equipmentId, start, end, purpose, status) {
  const b = {
    id,
    studentId,
    equipmentId,
    start,
    end,
    purpose,
    status,
    releasedAt: null,
    returnedAt: null,
    reminded: false,
  };
  db.bookings.push(b);
  return b;
}

// Every booking has two approval steps: 1 = supervisor, 2 = technician or admin
function addSteps(bookingId, step1, step2) {
  db.steps.push({
    id: nextId("steps"),
    bookingId,
    order: 1,
    decision: step1,
    remarks: "",
    by: null,
    at: null,
  });
  db.steps.push({
    id: nextId("steps"),
    bookingId,
    order: 2,
    decision: step2,
    remarks: "",
    by: null,
    at: null,
  });
}
