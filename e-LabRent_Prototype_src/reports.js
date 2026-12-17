// =====================================================================
// reports.js - SS2 notifications and administration reports (SDD Section 5.6)
// NotificationService and ReportService
// =====================================================================

// NotificationService.notify - in-app message to one user (FR-14)
function notify(userId, type, message) {
  db.notifications.push({
    id: nextId("notifications"),
    userId,
    type,
    message,
    read: false,
    at: now,
  });
}

// NotificationService.notifyRole - message to every user with a role
function notifyRole(role, type, message) {
  db.users
    .filter((u) => u.role === role)
    .forEach((u) => notify(u.id, type, message));
}

function inMonth(time, year, month) {
  const d = new Date(time);
  return d.getFullYear() === year && d.getMonth() + 1 === month;
}

// ReportService.usageReport - FR-17: loans, hours and faults per item for one month
function usageReport(year, month) {
  return db.equipment
    .filter((e) => e.status !== "RETIRED")
    .map((e) => ({
      equipment: e.name,
      loans: db.bookings.filter(
        (b) =>
          b.equipmentId === e.id &&
          b.status === "CLOSED" &&
          inMonth(b.returnedAt, year, month),
      ).length,
      hours: db.usage
        .filter((u) => u.equipmentId === e.id && inMonth(u.at, year, month))
        .reduce((sum, u) => sum + u.hours, 0),
      faults: db.failures.filter(
        (f) => f.equipmentId === e.id && inMonth(f.at, year, month),
      ).length,
      risk: computeRisk(e).level,
    }))
    .sort((a, b) => b.hours - a.hours);
}

// ReportService.fineReport - FR-17: fines per category for one month
function fineReport(year, month) {
  return db.categories.map((c) => {
    const fines = db.fines.filter(
      (f) =>
        inMonth(f.at, year, month) &&
        categoryOf(equipmentOf(findById("bookings", f.bookingId))).id === c.id,
    );
    const total = (status) =>
      fines
        .filter((f) => !status || f.status === status)
        .reduce((sum, f) => sum + f.amount, 0);
    return {
      category: c.name,
      fines: fines.length,
      total: total(),
      paid: total("PAID"),
      unpaid: total("UNPAID"),
      waived: total("WAIVED"),
    };
  });
}

// ReportService.export - report rows as CSV text
function toCsv(rows) {
  const keys = Object.keys(rows[0]);
  return [
    keys.join(","),
    ...rows.map((r) => keys.map((k) => `"${r[k]}"`).join(",")),
  ].join("\n");
}
