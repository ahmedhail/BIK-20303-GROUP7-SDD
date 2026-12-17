// =====================================================================
// maintenance.js - SS6 Maintenance Management (SDD Section 5.4)
// MaintenanceService: tasks, checklists and fault records
// =====================================================================

const CHECKLISTS = {
  CORRECTIVE: [
    "Reproduce fault",
    "Repair or replace part",
    "Functional test",
    "Safety check",
  ],
  PREVENTIVE: [
    "Clean and inspect",
    "Calibrate",
    "Check wear parts",
    "Functional test",
  ],
};

// MaintenanceService.createTask - a task with its checklist (FR-12)
function createTask(equipmentId, type, failureId, alertId) {
  const task = {
    id: nextId("tasks"),
    equipmentId,
    failureId,
    alertId,
    type,
    assignedTo: null,
    status: "OPEN",
    due: now + (type === "CORRECTIVE" ? 3 : 7) * DAY,
  };
  db.tasks.push(task);
  for (const text of CHECKLISTS[type])
    db.checklist.push({
      id: nextId("checklist"),
      taskId: task.id,
      text,
      result: "PENDING",
    });
  notifyRole(
    "TECHNICIAN",
    "MAINTENANCE",
    `New ${type.toLowerCase()} task #${task.id} for ${findById("equipment", equipmentId).name}.`,
  );
  return task;
}

// MaintenanceService.logFault - technician reports a fault outside a return (FR-11)
function logFault(equipmentId, description, severity) {
  const eq = findById("equipment", equipmentId);
  if (!description.trim() || !severity) fail("FAULT_DETAILS_REQUIRED");
  const failure = {
    id: nextId("failures"),
    equipmentId,
    description: description.trim(),
    severity,
    at: now,
  };
  db.failures.push(failure);
  if (["AVAILABLE", "MAINTENANCE_DUE"].includes(eq.status))
    eq.status = "UNDER_REPAIR";
  return createTask(equipmentId, "CORRECTIVE", failure.id, null);
}

// MaintenanceService.startTask
function startTask(taskId, technicianId) {
  const task = findById("tasks", taskId);
  if (task.status !== "OPEN") fail("NOT_OPEN");
  task.status = "IN_PROGRESS";
  task.assignedTo = technicianId;
  const eq = findById("equipment", task.equipmentId);
  if (eq.status === "MAINTENANCE_DUE") eq.status = "UNDER_REPAIR";
  if (task.alertId) findById("alerts", task.alertId).status = "SCHEDULED";
}

// MaintenanceService.completeTask - every checklist item must PASS (FR-13)
function completeTask(taskId) {
  const task = findById("tasks", taskId);
  const items = db.checklist.filter((c) => c.taskId === taskId);
  if (task.status !== "IN_PROGRESS") fail("NOT_IN_PROGRESS");
  if (items.some((i) => i.result === "PENDING")) fail("CHECKLIST_INCOMPLETE");
  if (items.some((i) => i.result === "FAIL")) fail("CHECKLIST_FAILED");
  task.status = "COMPLETED";
  if (task.alertId) findById("alerts", task.alertId).status = "CLOSED";
  const eq = findById("equipment", task.equipmentId);
  eq.hoursSinceService = 0;
  const stillOpen = db.tasks.some(
    (t) =>
      t.equipmentId === eq.id && ["OPEN", "IN_PROGRESS"].includes(t.status),
  );
  if (!stillOpen) eq.status = "AVAILABLE";
}

// MaintenanceService.countRecentFailures - used by the predictive engine (U2)
function countRecentFailures(equipmentId, days) {
  return db.failures.filter(
    (f) => f.equipmentId === equipmentId && f.at >= now - days * DAY,
  ).length;
}
