# e-LabRent Procedural Design: PDL (SDD Section 5.0)

> Taken from the final SDD. Each procedure is the processing logic of one class operation.

This section gives the procedural design of every operation in Figures 3.4 and 3.4b, written in Procedural Description Language (PDL). Control-class operations are given in full in Sections 5.1 to 5.6, grouped by subsystem; entity-class operations, which mostly read or set a value, are summarised in Section 5.7. Conventions: keywords in UPPER CASE; ← is assignment; LOCAL declares local data; BEGIN TRANSACTION … COMMIT is one atomic database unit that is rolled back if RAISE is reached; RAISE Error(code) returns an error to the caller; NOW is the server time; // starts a comment. Status values are the ENUM values of Section 4.2.

## 5.1 Booking and Approval Components (SS1, SS3)

These operations implement eligibility, booking, conflict prevention, two-level approval and the access pass (FR-02, FR-04 to FR-08). The conflict check is repeated inside the insert transaction with the equipment row locked, so two simultaneous requests for the same slot cannot both succeed.

**EligibilityService.validate (FR-02)**

```text
PROCEDURE validate(studentId : INT, bookingEnd : DATETIME) RETURNS EligibilityResult
  LOCAL student : StudentProfile ; cert : SafetyCertificate
  student ← repository.findStudent(studentId)
  IF student IS NULL OR student.user.isActive = FALSE THEN
      RETURN EligibilityResult(FALSE, "ACCOUNT_INACTIVE")
  ENDIF
  cert ← repository.getLatestCertificate(studentId)          // latest by expiry_date
  IF cert IS NULL THEN RETURN EligibilityResult(FALSE, "NO_CERTIFICATE") ENDIF
  IF cert.isValid(DATE(bookingEnd)) = FALSE THEN
      RETURN EligibilityResult(FALSE, "CERTIFICATE_EXPIRED_OR_REVOKED")
  ENDIF
  RETURN EligibilityResult(TRUE, NULL)
END PROCEDURE
```

**BookingController.submitBooking (FR-04)**

```text
PROCEDURE submitBooking(studentId, equipmentId, start, end, purpose) RETURNS BookingResult
  LOCAL b : Booking
  TRY
      b ← bookingService.createBooking(studentId, equipmentId, start, end, purpose)
      RETURN BookingResult(OK, b.id, NULL)
  CATCH Error e                                               // e.g. CONFLICT, NOT_BOOKABLE
      RETURN BookingResult(FAILED, NULL, e.code)
  ENDTRY
END PROCEDURE
```

**BookingService.createBooking (FR-04, FR-05)**

```text
PROCEDURE createBooking(studentId, equipmentId, start, end, purpose) RETURNS Booking
  LOCAL eq : Equipment ; elig : EligibilityResult ; b : Booking
  IF end <= start OR start < NOW THEN RAISE Error("INVALID_PERIOD") ENDIF
  IF purpose IS EMPTY THEN RAISE Error("PURPOSE_REQUIRED") ENDIF
  eq ← repository.findEquipment(equipmentId)
  IF eq IS NULL THEN RAISE Error("EQUIPMENT_NOT_FOUND") ENDIF
  IF eq.status IN {UNDER_REPAIR, MAINTENANCE_DUE, RETIRED} THEN RAISE Error("NOT_BOOKABLE") ENDIF
  IF DAYS(end - start) > eq.category.maxLoanDays THEN RAISE Error("EXCEEDS_MAX_LOAN") ENDIF
  elig ← eligibilityService.validate(studentId, end)
  IF elig.ok = FALSE THEN RAISE Error(elig.reason) ENDIF
  BEGIN TRANSACTION
      repository.lockEquipmentRow(equipmentId)                // serialises competing requests
      IF checkConflict(equipmentId, start, end) THEN RAISE Error("CONFLICT") ENDIF
      b ← NEW Booking(studentId, equipmentId, start, end, purpose,
                      status ← PENDING_SUPERVISOR, submittedAt ← NOW)
      repository.save(b)
      repository.save(NEW ApprovalStep(b.id, 1, SUPERVISOR, decision ← PENDING))
      repository.save(NEW ApprovalStep(b.id, 2, TECHNICIAN_ADMIN, decision ← PENDING))
  COMMIT
  approvalService.routeRequest(b)
  notificationService.notify(studentId, APPROVAL, "Booking " + b.id + " submitted")
  RETURN b
END PROCEDURE
```

**BookingService.checkConflict (FR-05)**

```text
PROCEDURE checkConflict(equipmentId : INT, start : DATETIME, end : DATETIME) RETURNS BOOLEAN
  CONSTANT BLOCKING ← {PENDING_SUPERVISOR, PENDING_TECHNICIAN, APPROVED, ACTIVE, OVERDUE}
  RETURN repository.countBookings(equipment_id = equipmentId AND status IN BLOCKING
                                  AND start_datetime < end AND end_datetime > start) > 0
END PROCEDURE
```

**BookingService.cancelBooking (FR-04)**

```text
PROCEDURE cancelBooking(bookingId : INT, studentId : INT)
  LOCAL b : Booking ; p : AccessPass
  b ← repository.findBooking(bookingId)
  IF b.studentId <> studentId THEN RAISE Error("NOT_OWNER") ENDIF
  IF b.status NOT IN {PENDING_SUPERVISOR, PENDING_TECHNICIAN, APPROVED} THEN RAISE Error("CANNOT_CANCEL") ENDIF
  b.cancel()
  p ← repository.findPass(bookingId)
  IF p IS NOT NULL THEN p.revoke() ENDIF
  IF b.equipment.status = RESERVED THEN                      // item already in a locker
      notificationService.notifyRole(TECHNICIAN, LOCKER, "Unload booking " + b.id)
  ENDIF
END PROCEDURE
```

**ApprovalService.routeRequest (FR-06)**

```text
PROCEDURE routeRequest(b : Booking)
  IF b.status = PENDING_SUPERVISOR THEN
      notificationService.notify(b.student.supervisorId, APPROVAL, "New request " + b.id)
  ELSE IF b.status = PENDING_TECHNICIAN THEN
      notificationService.notifyRole(TECHNICIAN, APPROVAL, "Request " + b.id + " awaiting approval")
      notificationService.notifyRole(ADMIN, APPROVAL, "Request " + b.id + " awaiting approval")
  ENDIF
END PROCEDURE
```

**ApprovalService.recordDecision (FR-06, FR-07)**

```text
PROCEDURE recordDecision(stepId, approverId, decision, remarks)
  LOCAL step : ApprovalStep ; b : Booking ; approver : User
  step ← repository.findStep(stepId) ; b ← step.booking ; approver ← repository.findUser(approverId)
  IF step.decision <> PENDING THEN RAISE Error("ALREADY_DECIDED") ENDIF
  IF step.stepOrder = 1 AND approverId <> b.student.supervisorId THEN RAISE Error("NOT_AUTHORISED") ENDIF
  IF step.stepOrder = 2 THEN
      IF approver.role NOT IN {TECHNICIAN, ADMIN} THEN RAISE Error("NOT_AUTHORISED") ENDIF
      IF repository.findStep(b.id, 1).decision <> APPROVED THEN RAISE Error("OUT_OF_ORDER") ENDIF
  ENDIF
  IF decision = REJECTED AND remarks IS EMPTY THEN RAISE Error("REMARKS_REQUIRED") ENDIF
  BEGIN TRANSACTION
      step.record(decision, remarks, approver)                // decidedAt ← NOW
      IF decision = REJECTED THEN b.advance(REJECTED)
      ELSE IF step.stepOrder = 1 THEN b.advance(PENDING_TECHNICIAN)
      ELSE b.advance(APPROVED) ENDIF
  COMMIT
  IF b.status = REJECTED THEN
      notificationService.notify(b.studentId, APPROVAL, "Request rejected: " + remarks)
  ELSE IF b.status = PENDING_TECHNICIAN THEN
      routeRequest(b)
  ELSE                                                        // APPROVED
      passService.generatePass(b.id) ; passService.buildConfirmationPdf(b.id)
      notificationService.notify(b.studentId, APPROVAL, "Approved: PDF and QR pass available")
      notificationService.notifyRole(TECHNICIAN, LOCKER, "Load item for booking " + b.id)
  ENDIF
END PROCEDURE
```

**PassService.generatePass and buildConfirmationPdf (FR-07, U1)**

```text
PROCEDURE generatePass(bookingId : INT) RETURNS AccessPass
  CONSTANT EARLY ← 30 MINUTES, LATE ← 2 HOURS                 // A-14
  LOCAL b : Booking ; p : AccessPass ; nonce, sig : BYTES
  b ← repository.findBooking(bookingId)
  IF b.status <> APPROVED THEN RAISE Error("NOT_APPROVED") ENDIF
  IF repository.findPass(bookingId) IS NOT NULL THEN RAISE Error("PASS_EXISTS") ENDIF
  p ← NEW AccessPass(bookingId, validFrom ← b.startDateTime - EARLY, validUntil ← b.startDateTime + LATE)
  nonce ← RANDOM_BYTES(16)
  sig ← HMAC_SHA256(SERVER_SECRET, nonce || bookingId || p.validUntil)
  p.qrToken ← BASE64URL(nonce) + "." + BASE64URL(sig)        // no personal data in the QR code
  p.status ← ACTIVE ; p.issuedAt ← NOW
  repository.save(p)
  RETURN p
END PROCEDURE

PROCEDURE buildConfirmationPdf(bookingId : INT) RETURNS STRING
  LOCAL b : Booking ; p : AccessPass ; doc : PdfDocument
  b ← repository.findBooking(bookingId) ; p ← repository.findPass(bookingId)
  doc ← NEW PdfDocument("e-LabRent Approval Confirmation")
  doc.add(b.id, b.student.matricNo, b.student.user.fullName, b.equipment.name, b.equipment.assetBarcode,
          b.startDateTime, b.endDateTime, b.purpose, repository.findSteps(bookingId))
  doc.add(QR_IMAGE(p.qrToken), "Valid " + p.validFrom + " to " + p.validUntil)
  p.confirmationPdfPath ← storage.save(doc, "confirmations/" + bookingId + ".pdf")
  repository.save(p)
  RETURN p.confirmationPdfPath
END PROCEDURE
```

**PassService.verifyToken (U1)**

```text
PROCEDURE verifyToken(token : STRING, now : DATETIME) RETURNS VerifyResult
  LOCAL parts : LIST ; p : AccessPass ; b : Booking ; expected : BYTES
  parts ← SPLIT(token, ".")
  IF COUNT(parts) <> 2 THEN RETURN Deny("MALFORMED") ENDIF
  p ← repository.findPassByToken(token)
  IF p IS NULL THEN RETURN Deny("UNKNOWN_PASS") ENDIF
  b ← p.booking
  expected ← HMAC_SHA256(SERVER_SECRET, BASE64URL_DECODE(parts[1]) || b.id || p.validUntil)
  IF CONSTANT_TIME_EQUALS(expected, BASE64URL_DECODE(parts[2])) = FALSE THEN RETURN Deny("BAD_SIGNATURE") ENDIF
  IF p.status <> ACTIVE THEN RETURN Deny("PASS_" + p.status) ENDIF           // USED, EXPIRED, REVOKED
  IF now < p.validFrom THEN RETURN Deny("TOO_EARLY") ENDIF
  IF now > p.validUntil THEN RETURN Deny("EXPIRED") ENDIF
  IF b.status <> APPROVED THEN RETURN Deny("BOOKING_" + b.status) ENDIF
  RETURN Allow(p, b)
END PROCEDURE
```

**SchedulerService.runTimeEvents (FR-08, FR-14; every 15 minutes, A-15)**

```text
PROCEDURE runTimeEvents(now : DATETIME)
  LOCAL p : AccessPass
  FOR EACH b IN repository.findBookings(status = APPROVED) DO                 // uncollected bookings
      p ← repository.findPass(b.id)
      IF p IS NOT NULL AND p.validUntil < now THEN
          b.advance(EXPIRED) ; p.status ← EXPIRED
          notificationService.notify(b.studentId, APPROVAL, "Booking " + b.id + " expired (not collected)")
          IF b.equipment.status = RESERVED THEN
              notificationService.notifyRole(TECHNICIAN, LOCKER, "Unload booking " + b.id)
          ENDIF
      ENDIF
  ENDFOR
  FOR EACH b IN repository.findBookings(status = ACTIVE) DO
      IF b.endDateTime < now THEN
          b.advance(OVERDUE) ; notificationService.notify(b.studentId, OVERDUE, "Equipment overdue: fines apply")
      ELSE IF b.reminderSentAt IS NULL AND b.endDateTime - now <= 24 HOURS THEN
          notificationService.notify(b.studentId, RETURN_REMINDER, "Return due " + b.endDateTime)
          b.reminderSentAt ← now
      ENDIF
  ENDFOR
  FOR EACH c IN repository.findCertificates(status = VALID) DO
      IF c.expiryDate < DATE(now) THEN c.status ← EXPIRED ENDIF
  ENDFOR
END PROCEDURE
```

## 5.2 Smart Locker Components (Upgrade U1, SS7)

LockerGateway is the only component that knows the locker protocol (A-08). Every scan, load, release, return and fault is written to ACCESS_LOG. If the controller does not acknowledge an unlock within 5 seconds after one retry, the slot goes to FAULT and the booking stays APPROVED so the student can try again.

**LockerGateway.validateScan (FR-15)**

```text
PROCEDURE validateScan(token : STRING, lockerId : INT, slotId : INT) RETURNS ScanResult
  LOCAL r : VerifyResult ; slot : LockerSlot
  r ← passService.verifyToken(token, NOW)
  IF r.allowed = FALSE THEN
      logAccess(slotId, NULL, NULL, DENIED, FAILED, r.reason) ; RETURN ScanResult(DENIED, r.reason)
  ENDIF
  slot ← repository.findSlot(slotId)
  IF slot.lockerId <> lockerId OR slot.status <> OCCUPIED OR slot.equipmentId <> r.booking.equipmentId THEN
      logAccess(slotId, r.pass.id, r.booking.studentId, DENIED, FAILED, "WRONG_SLOT")
      RETURN ScanResult(DENIED, "WRONG_SLOT")
  ENDIF
  IF sendUnlock(slotId) = FALSE THEN
      slot.setStatus(FAULT)
      logAccess(slotId, r.pass.id, r.booking.studentId, FAULT, FAILED, "NO_ACK")
      notificationService.notifyRole(TECHNICIAN, LOCKER, "Locker fault at slot " + slotId)
      RETURN ScanResult(ERROR, "LOCKER_UNAVAILABLE")
  ENDIF
  BEGIN TRANSACTION
      slot.setStatus(UNLOCKED) ; slot.assign(NULL)
      r.booking.advance(ACTIVE) ; r.booking.releasedAt ← NOW
      r.booking.equipment.changeStatus(IN_USE)
      r.pass.markUsed()
      logAccess(slotId, r.pass.id, r.booking.studentId, RELEASE, SUCCESS, NULL)
  COMMIT
  notificationService.notify(r.booking.studentId, LOCKER, "Equipment released. Due " + r.booking.endDateTime)
  RETURN ScanResult(OK, NULL)
END PROCEDURE
```

**LockerGateway.sendUnlock and loadSlot (FR-15)**

```text
PROCEDURE sendUnlock(slotId : INT) RETURNS BOOLEAN
  CONSTANT TIMEOUT ← 5 SECONDS, MAX_TRIES ← 2
  LOCAL slot : LockerSlot ; resp : Response ; tries : INT ← 0
  slot ← repository.findSlot(slotId)
  REPEAT
      tries ← tries + 1
      resp ← ILockerController(slot.locker).unlock(slot.slotNo, UUID())     // HTTPS, signed command
      IF resp.ok AND resp.status = "UNLOCKED" THEN RETURN TRUE ENDIF
  UNTIL tries = MAX_TRIES
  RETURN FALSE
END PROCEDURE

PROCEDURE loadSlot(slotId : INT, bookingId : INT, technicianId : INT)
  LOCAL slot : LockerSlot ; b : Booking
  slot ← repository.findSlot(slotId) ; b ← repository.findBooking(bookingId)
  IF b.status <> APPROVED THEN RAISE Error("NOT_APPROVED") ENDIF
  IF slot.status <> LOCKED THEN RAISE Error("SLOT_BUSY") ENDIF
  IF sendUnlock(slotId) = FALSE THEN slot.setStatus(FAULT) ; RAISE Error("LOCKER_UNAVAILABLE") ENDIF
  slot.setStatus(UNLOCKED) ; slot.assign(b.equipmentId)
  b.equipment.changeStatus(RESERVED)                           // DD-08
  logAccess(slotId, NULL, technicianId, LOAD, SUCCESS, NULL)   // door-closed event then sets OCCUPIED
END PROCEDURE
```

**LockerGateway.onDoorEvent, readStatus and logAccess (FR-15)**

```text
PROCEDURE onDoorEvent(slotId : INT, itemPresent : BOOLEAN)
  LOCAL slot ← repository.findSlot(slotId)
  IF slot.status <> UNLOCKED THEN RETURN ENDIF                 // ignore stray events
  IF itemPresent THEN slot.setStatus(OCCUPIED) ELSE slot.setStatus(LOCKED) ENDIF
END PROCEDURE

PROCEDURE readStatus(lockerId : INT) RETURNS LockerStatus
  LOCAL locker : Locker ; resp : Response
  locker ← repository.findLocker(lockerId)
  resp ← ILockerController(locker).getStatus()                 // 5 s timeout
  IF resp.ok = FALSE THEN locker.status ← OFFLINE ; RETURN OFFLINE ENDIF
  FOR EACH s IN resp.slots DO
      IF s.state = "FAULT" AND repository.findSlot(lockerId, s.slotNo).status <> FAULT THEN
          repository.findSlot(lockerId, s.slotNo).setStatus(FAULT)
          logAccess(s.slotId, NULL, NULL, FAULT, FAILED, "CONTROLLER_REPORTED")
      ENDIF
  ENDFOR
  locker.status ← ONLINE ; RETURN ONLINE
END PROCEDURE

PROCEDURE logAccess(slotId, passId, userId, eventType, result, reason)
  repository.save(NEW AccessLog(slotId, passId, userId, eventType, result, reason, eventTime ← NOW))
END PROCEDURE
```

## 5.3 Return and Fine Components (SS4)

ReturnService is the coordinator (facade) for a return. Usage is always recorded and the risk score is always re-evaluated, also after a faulty return, because failures are one of the two inputs of Upgrade U2.

**ReturnService.processReturn (FR-09, FR-10, FR-11, FR-16)**

```text
PROCEDURE processReturn(barcode, condition, severity, faultDescription, technicianId) RETURNS ReturnResult
  LOCAL eq : Equipment ; b : Booking ; fine : Fine ; risk : RiskScore ; failure : FailureLog ; hours : DECIMAL
  eq ← repository.findEquipmentByBarcode(barcode)
  IF eq IS NULL THEN RAISE Error("UNKNOWN_BARCODE") ENDIF
  b ← repository.findBooking(equipment_id = eq.id AND status IN {ACTIVE, OVERDUE})
  IF b IS NULL THEN RAISE Error("NO_ACTIVE_LOAN") ENDIF
  IF condition = FAULTY AND (faultDescription IS EMPTY OR severity IS NULL) THEN
      RAISE Error("FAULT_DETAILS_REQUIRED")
  ENDIF
  BEGIN TRANSACTION
      b.actualReturnAt ← NOW ; b.advance(RETURNED)
      fine ← fineService.computeFine(b.id)                         // NULL if on time
      hours ← ROUND(HOURS(b.actualReturnAt - b.releasedAt), 1)     // A-13
      predictiveEngine.recordUsage(eq.id, b.id, hours)
      IF condition = FAULTY THEN
          failure ← NEW FailureLog(eq.id, b.id, technicianId, faultDescription, severity, reportedAt ← NOW)
          repository.save(failure)
          eq.changeStatus(UNDER_REPAIR)
          maintenanceService.createTask(eq.id, CORRECTIVE, failure.id, NULL)
      ENDIF
      risk ← predictiveEngine.evaluate(eq.id)                        // always
      IF condition = GOOD AND eq.status <> MAINTENANCE_DUE THEN eq.changeStatus(AVAILABLE) ENDIF
      lockerGateway.logAccess(NULL, NULL, technicianId, RETURN, SUCCESS, NULL)
      b.advance(CLOSED)
  COMMIT
  IF fine IS NOT NULL THEN notificationService.notify(b.studentId, FINE, "Late return fine RM" + fine.amount) ENDIF
  RETURN ReturnResult(b.id, fine, risk)
END PROCEDURE
```

**FineService.computeFine (FR-10)**

```text
PROCEDURE computeFine(bookingId : INT) RETURNS Fine           // NULL when returned on time
  LOCAL b : Booking ; f : Fine ; overdueHours, days : INT
  b ← repository.findBooking(bookingId)
  IF b.actualReturnAt IS NULL OR b.actualReturnAt <= b.endDateTime THEN RETURN NULL ENDIF
  f ← repository.findFine(bookingId)
  IF f IS NOT NULL THEN RETURN f ENDIF                             // idempotent
  overdueHours ← CEILING(HOURS(b.actualReturnAt - b.endDateTime))
  days ← CEILING(overdueHours / 24)
  f ← NEW Fine(bookingId, overdueHours, amount ← days * b.equipment.category.getFineRate(),
               status ← UNPAID, computedAt ← NOW)
  repository.save(f)
  RETURN f                                    // e.g. 26 h late at RM5.00/day → 2 days → RM10.00
END PROCEDURE
```

## 5.4 Maintenance Components (SS5)

Maintenance tasks are created from faults (corrective) or predictive alerts (preventive) and carry a default checklist. A task can only be completed when every checklist item has passed; completing the last open task resets the usage counter and makes the item available again.

**MaintenanceService.createTask and logFault (FR-11)**

```text
PROCEDURE createTask(equipmentId, type, failureId, alertId) RETURNS MaintenanceTask
  CONSTANT CHECKLIST ← {CORRECTIVE: ["Reproduce fault", "Repair or replace part", "Functional test", "Safety check"],
                        PREVENTIVE: ["Clean and inspect", "Calibrate", "Check wear parts", "Functional test"],
                        ROUTINE:    ["Visual inspection", "Functional test"]}
  LOCAL t : MaintenanceTask
  t ← NEW MaintenanceTask(equipmentId, failureId, alertId, type, status ← OPEN, createdAt ← NOW,
                          dueDate ← TODAY + (3 IF type = CORRECTIVE ELSE 7) DAYS)
  repository.save(t)
  FOR EACH d IN CHECKLIST[type] DO t.addChecklistItem(d) ENDFOR
  notificationService.notifyRole(TECHNICIAN, MAINTENANCE, "New " + type + " task #" + t.id)
  RETURN t
END PROCEDURE

PROCEDURE logFault(equipmentId, description, severity, reporterId) RETURNS FailureLog
  LOCAL eq : Equipment ; fl : FailureLog
  eq ← repository.findEquipment(equipmentId)
  IF eq.status = RETIRED THEN RAISE Error("RETIRED") ENDIF
  fl ← NEW FailureLog(equipmentId, NULL, reporterId, description, severity, reportedAt ← NOW)
  repository.save(fl)
  IF eq.status IN {AVAILABLE, MAINTENANCE_DUE} THEN eq.changeStatus(UNDER_REPAIR) ENDIF
  createTask(equipmentId, CORRECTIVE, fl.id, NULL)
  RETURN fl                        // no call to U2: the baseline does not depend on the upgrades
END PROCEDURE
```

**MaintenanceService.startTask, completeTask and countRecentFailures (FR-11, FR-12, FR-16)**

```text
PROCEDURE startTask(taskId : INT, technicianId : INT)
  LOCAL t ← repository.findTask(taskId)
  IF t.status <> OPEN THEN RAISE Error("NOT_OPEN") ENDIF
  t.assignedTo ← technicianId ; t.start()
  IF t.equipment.status = MAINTENANCE_DUE THEN t.equipment.changeStatus(UNDER_REPAIR) ENDIF
  IF t.alertId IS NOT NULL THEN t.alert.schedule(TODAY) ENDIF
END PROCEDURE

PROCEDURE completeTask(taskId : INT)
  LOCAL t ← repository.findTask(taskId) ; eq ← t.equipment
  IF t.status <> IN_PROGRESS THEN RAISE Error("NOT_IN_PROGRESS") ENDIF
  IF EXISTS i IN t.checklist WHERE i.result = PENDING THEN RAISE Error("CHECKLIST_INCOMPLETE") ENDIF
  IF EXISTS i IN t.checklist WHERE i.result = FAIL THEN RAISE Error("CHECKLIST_FAILED") ENDIF
  BEGIN TRANSACTION
      t.complete()
      IF t.failureId IS NOT NULL THEN t.failure.resolve() ENDIF
      IF t.alertId IS NOT NULL THEN t.alert.status ← CLOSED ENDIF
      eq.hoursSinceService ← 0
      IF repository.openTaskCount(eq.id) = 0 THEN eq.changeStatus(AVAILABLE) ENDIF
  COMMIT
END PROCEDURE

PROCEDURE countRecentFailures(equipmentId : INT, days : INT) RETURNS INT
  RETURN repository.countFailures(equipment_id = equipmentId AND reported_at >= NOW - days DAYS)
END PROCEDURE
```

## 5.5 Predictive Maintenance Components (Upgrade U2, SS8)

Usage hours are accumulated at every return and the risk score is evaluated from usage since the last service (u) and recent faults (f). Worked example: 102.3 hours since service against a threshold of 100 gives u = 1.00; 1 fault against a threshold of 3 gives f = 0.33; score = 100 × (0.5 × 1.00 + 0.5 × 0.33) = 66.67, which is MEDIUM, and because the hour threshold was crossed an alert is raised and the item becomes Maintenance Due.

**PredictiveEngine.recordUsage (FR-16)**

```text
PROCEDURE recordUsage(equipmentId : INT, bookingId : INT, hours : DECIMAL)
  LOCAL eq ← repository.findEquipment(equipmentId)
  IF hours < 0 THEN hours ← 0 ENDIF
  repository.save(NEW UsageRecord(equipmentId, bookingId, hours, recordedAt ← NOW))
  eq.totalUsageHours ← eq.totalUsageHours + hours
  eq.hoursSinceService ← eq.hoursSinceService + hours
  repository.save(eq)
END PROCEDURE
```

**PredictiveEngine.evaluate and computeRisk (FR-16)**

```text
PROCEDURE evaluate(equipmentId : INT) RETURNS RiskScore
  LOCAL eq : Equipment ; cat : EquipmentCategory ; faults : INT ; u, f : DECIMAL ; rs : RiskScore
  eq ← repository.findEquipment(equipmentId) ; cat ← eq.category
  faults ← maintenanceService.countRecentFailures(equipmentId, cat.faultWindowDays)
  u ← MIN(eq.hoursSinceService / cat.usageHourThreshold, 1)
  f ← MIN(faults / cat.faultThreshold, 1)
  rs ← NEW RiskScore(equipmentId, u, f, score ← computeRisk(u, f), computedAt ← NOW)
  rs.riskLevel ← rs.classify()
  repository.save(rs)                                              // one row per evaluation
  IF (eq.hoursSinceService >= cat.usageHourThreshold OR faults >= cat.faultThreshold)
     AND repository.openAlertExists(equipmentId) = FALSE THEN
      repository.save(NEW MaintenanceAlert(equipmentId, rs.id, status ← NEW,
                      triggerReason ← DESCRIBE(eq.hoursSinceService, faults, cat)))
      IF eq.status <> UNDER_REPAIR THEN eq.changeStatus(MAINTENANCE_DUE) ENDIF
      notificationService.notifyRole(TECHNICIAN, MAINTENANCE, eq.name + " risk " + rs.score + " " + rs.riskLevel)
  ENDIF
  RETURN rs
END PROCEDURE

PROCEDURE computeRisk(u : DECIMAL, f : DECIMAL) RETURNS DECIMAL
  CONSTANT W_U ← 0.5, W_F ← 0.5                                    // A-10, configurable
  RETURN ROUND(100 * (W_U * u + W_F * f), 2)
END PROCEDURE
```

## 5.6 Notification and Reporting Components (SS6)

Notifications are always stored in-app; e-mail is attempted as well, and an e-mail failure never blocks the business transaction that caused it.

**NotificationService.notify and notifyRole (FR-14)**

```text
PROCEDURE notify(userId : INT, type : NotificationType, message : STRING)
  LOCAL u ← repository.findUser(userId)
  IF u IS NULL OR u.isActive = FALSE THEN RETURN ENDIF
  repository.save(NEW Notification(userId, type, message, IN_APP, isRead ← FALSE, createdAt ← NOW))
  IF emailService.send(u.email, "[e-LabRent] " + type, message) THEN
      repository.save(NEW Notification(userId, type, message, EMAIL, isRead ← TRUE, createdAt ← NOW))
  ENDIF
END PROCEDURE

PROCEDURE notifyRole(role : Role, type : NotificationType, message : STRING)
  FOR EACH u IN repository.findUsers(role = role AND isActive = TRUE) DO notify(u.id, type, message) ENDFOR
END PROCEDURE
```

**ReportService.usageReport, fineReport and export (FR-13)**

```text
PROCEDURE usageReport(month : YearMonth) RETURNS Report
  LOCAL rows ← EMPTY LIST
  FOR EACH eq IN repository.findEquipment(status <> RETIRED) DO
      rows.add(eq.name, eq.category.categoryName, eq.lab.labName,
               COUNT(Booking WHERE equipment = eq AND status = CLOSED AND actualReturnAt IN month),
               SUM(UsageRecord.hoursUsed WHERE equipment = eq AND recordedAt IN month),
               COUNT(FailureLog WHERE equipment = eq AND reportedAt IN month),
               latest RiskScore(eq).riskLevel)
  ENDFOR
  RETURN Report("Monthly Equipment Usage " + month, rows SORTED BY hours DESC)
END PROCEDURE

PROCEDURE fineReport(month : YearMonth) RETURNS Report
  LOCAL fines ← repository.findFines(computedAt IN month)
  RETURN Report("Fine Collection " + month, fines GROUPED BY category WITH COUNT(*), SUM(amount),
                SUM(amount WHERE status = PAID), SUM(amount WHERE status = UNPAID), SUM(amount WHERE status = WAIVED))
END PROCEDURE

PROCEDURE export(report : Report, format : Format) RETURNS File
  IF format = PDF THEN RETURN pdfWriter.render(report)
  ELSE IF format = CSV THEN RETURN csvWriter.render(report)
  ELSE RAISE Error("UNSUPPORTED_FORMAT") ENDIF
END PROCEDURE
```

## 5.7 Entity Class Operations

Entity-class operations enforce the state rules of Section 3.2.3 and simple data rules. Role classes (Student, Supervisor, LabTechnician, LabAdmin) only delegate to the services above. Boundary classes are described with their screens in Section 6.3; ILockerController is implemented by the locker hardware; Repository contains data access only.

| Class | Operation | PDL summary |
|---|---|---|
| AccessPass | generate(booking) | RETURN passService.generatePass(booking.id) |
| AccessPass | markUsed() | IF status = ACTIVE THEN status ← USED ENDIF |
| AccessPass | revoke() | IF status = ACTIVE THEN status ← REVOKED ENDIF |
| AccessPass | verify(token, now) | RETURN token = qrToken AND status = ACTIVE AND validFrom <= now <= validUntil |
| ApprovalStep | record(decision, remarks, approver) | decision ← decision; remarks ← remarks; approverId ← approver.id; decidedAt ← NOW |
| Booking | advance(newStatus) | IF (status, newStatus) NOT IN booking statechart (Fig 3.10) THEN RAISE Error("ILLEGAL_TRANSITION"); status ← newStatus |
| Booking | cancel() | advance(CANCELLED) |
| Booking | hasConflict() | RETURN bookingService.checkConflict(equipmentId, startDateTime, endDateTime) |
| Booking | isOverdue(now) | RETURN status = ACTIVE AND now > endDateTime |
| ChecklistItem | recordResult(result, remarks) | self.result ← result; self.remarks ← remarks |
| Equipment | changeStatus(newStatus) | IF (status, newStatus) NOT IN equipment statechart (Fig 3.9) THEN RAISE Error("ILLEGAL_TRANSITION"); status ← newStatus |
| Equipment | isAvailable(start, end) | RETURN status NOT IN {UNDER_REPAIR, MAINTENANCE_DUE, RETIRED} AND NOT bookingService.checkConflict(id, start, end) |
| EquipmentCategory | getFineRate() | RETURN fineRatePerDay |
| FailureLog | resolve() | resolvedAt ← NOW |
| Fine | markPaid() | IF status = UNPAID THEN status ← PAID; paidAt ← NOW ENDIF |
| Fine | waive() | IF status = UNPAID THEN status ← WAIVED ENDIF |
| LabAdmin | generateReport(type, month) | RETURN reportService.usageReport(month) IF type = USAGE ELSE reportService.fineReport(month) |
| LabAdmin | manageEquipment() | Create, edit or deactivate EQUIPMENT records through the repository (asset_barcode must be unique) |
| LabAdmin | retireEquipment(equipmentId) | IF an ACTIVE or OVERDUE booking exists THEN RAISE Error("IN_USE"); equipment.changeStatus(RETIRED) |
| LabAdmin | setParameters(categoryId) | IF any rate, limit or threshold <= 0 THEN RAISE Error("INVALID_VALUE"); repository.save(category) |
| LabTechnician | decide(stepId, decision, remarks) | approvalService.recordDecision(stepId, id, decision, remarks) |
| LabTechnician | loadLockerSlot(slotId, bookingId) | lockerGateway.loadSlot(slotId, bookingId, id) |
| LabTechnician | logFault(equipmentId, description, severity) | maintenanceService.logFault(equipmentId, description, severity, id) |
| LabTechnician | processReturn(barcode, condition) | returnService.processReturn(barcode, condition, severity, description, id)   // severity and description from the return form |
| Locker | getStatus() | RETURN lockerGateway.readStatus(lockerId) |
| LockerSlot | assign(equipmentId) | self.equipmentId ← equipmentId   // NULL empties the slot |
| LockerSlot | setStatus(newStatus) | IF (status, newStatus) NOT IN locker slot statechart (Fig 3.11) THEN RAISE Error("ILLEGAL_TRANSITION"); status ← newStatus |
| MaintenanceAlert | acknowledge(userId) | IF status = NEW THEN status ← ACKNOWLEDGED; acknowledgedBy ← userId ENDIF |
| MaintenanceAlert | schedule(dueDate) | IF status IN {NEW, ACKNOWLEDGED} THEN status ← SCHEDULED ENDIF |
| MaintenanceTask | addChecklistItem(description) | item ← NEW ChecklistItem(id, description, result ← PENDING); repository.save(item); RETURN item |
| MaintenanceTask | complete() | status ← COMPLETED; completedAt ← NOW |
| MaintenanceTask | start() | IF status = OPEN THEN status ← IN_PROGRESS ENDIF |
| Notification | markRead() | isRead ← TRUE |
| RiskScore | classify() | IF score >= 75 THEN RETURN HIGH ELSE IF score >= 50 THEN RETURN MEDIUM ELSE RETURN LOW |
| SafetyCertificate | isValid(onDate) | RETURN status = VALID AND expiryDate >= onDate |
| Student | cancelBooking(bookingId) | bookingService.cancelBooking(bookingId, id) |
| Student | submitBooking(equipmentId, start, end, purpose) | RETURN bookingController.submitBooking(id, equipmentId, start, end, purpose) |
| Student | viewFines() | RETURN repository.findFines(booking.studentId = id) |
| Supervisor | decide(stepId, decision, remarks) | approvalService.recordDecision(stepId, id, decision, remarks) |
| Supervisor | viewApprovalQueue() | RETURN repository.findSteps(stepOrder = 1 AND decision = PENDING AND booking.student.supervisorId = id) |
| User | login(email, password) | u ← findUserByEmail(email); IF u IS NULL OR NOT VERIFY_HASH(password, u.passwordHash) OR NOT u.isActive THEN RAISE Error("INVALID_LOGIN"); RETURN NEW Session(u.id, u.role) |
| User | logout() | session.invalidate() |
| User | updateProfile(fullName, email) | IF email used by another user THEN RAISE Error("EMAIL_TAKEN"); self.fullName ← fullName; self.email ← email |
