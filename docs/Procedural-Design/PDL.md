# PDL Pseudocode: e-LabRent

Process Design Language (PDL) for the core modules of e-LabRent.
The full component design is in Section 5.0 of the SDD (`archive/`).

**Conventions:** keywords in CAPITALS · `←` assignment · `//` comment · `RAISE` stops the procedure with an error code.

| # | Module | Procedure |
|---|---|---|
| 1 | Login | `login` |
| 2 | Equipment booking | `createBooking` |
| 3 | Smart locker release (U1) | `validateScan` |
| 4 | Return, fine and risk check (U2) | `processReturn` |

---

## 1. Login

**Input:** email, password · **Output:** session or error

```text
PROCEDURE login(email, password)
    user ← findUserByEmail(email)
    IF user IS NULL OR user.isActive = FALSE THEN
        RETURN "INVALID_LOGIN"
    ENDIF
    IF hash(password) ≠ user.passwordHash THEN
        user.failedAttempts ← user.failedAttempts + 1
        RETURN "INVALID_LOGIN"
    ENDIF
    user.failedAttempts ← 0
    RETURN createSession(user)
END PROCEDURE
```

## 2. Equipment Booking

**Input:** student, equipment, start, end, purpose · **Output:** new booking (PENDING_SUPERVISOR) or error

```text
PROCEDURE createBooking(studentId, equipmentId, start, end, purpose)
    IF end ≤ start OR start < NOW THEN RAISE "INVALID_PERIOD" ENDIF
    IF purpose IS EMPTY THEN RAISE "PURPOSE_REQUIRED" ENDIF

    equipment ← findEquipment(equipmentId)
    IF equipment.status IN (UNDER_REPAIR, MAINTENANCE_DUE, RETIRED) THEN
        RAISE "NOT_BOOKABLE"
    ENDIF

    cert ← latestCertificate(studentId)
    IF cert IS NULL OR cert.status ≠ VALID OR cert.expiry < end THEN
        RAISE "CERTIFICATE_EXPIRED_OR_REVOKED"
    ENDIF

    IF overlappingBookings(equipmentId, start, end) > 0 THEN
        RAISE "CONFLICT"                      // no double booking
    ENDIF

    booking ← saveBooking(studentId, equipmentId, start, end, purpose, PENDING_SUPERVISOR)
    notify(student.supervisor, "New booking request")
    RETURN booking
END PROCEDURE
```

## 3. Smart Locker Release (U1)

**Input:** QR token, slot · **Output:** slot opens, or access denied

```text
PROCEDURE validateScan(token, slotId)
    pass ← findPassByToken(token)
    IF pass IS NULL OR signatureValid(token) = FALSE THEN
        logAccess(slotId, DENIED)
        RETURN "BAD_SIGNATURE"
    ENDIF
    IF pass.status ≠ ACTIVE THEN RETURN "PASS_USED_OR_EXPIRED" ENDIF
    IF NOW < pass.validFrom THEN RETURN "TOO_EARLY" ENDIF
    IF NOW > pass.validUntil THEN RETURN "EXPIRED" ENDIF

    attempts ← 0
    WHILE attempts < 2 AND unlock(slotId) = FALSE DO   // retry once
        attempts ← attempts + 1
    ENDWHILE
    IF attempts = 2 THEN
        notifyTechnician("Locker fault")
        RETURN "LOCKER_UNAVAILABLE"
    ENDIF

    booking ← findBooking(pass.bookingId)
    pass.status ← USED
    booking.status ← ACTIVE
    logAccess(slotId, RELEASE)
    RETURN "SLOT_OPEN"
END PROCEDURE
```

## 4. Return, Fine and Risk Check (U2)

**Input:** barcode, condition · **Output:** fine (if late), risk score, maintenance alert (if needed)

```text
PROCEDURE processReturn(barcode, condition)
    equipment ← findByBarcode(barcode)
    booking ← activeLoan(equipment)
    IF booking IS NULL THEN RAISE "NO_ACTIVE_LOAN" ENDIF

    // Fine: late hours rounded up to whole days × daily rate
    IF NOW > booking.end THEN
        days ← CEILING(hoursBetween(booking.end, NOW) / 24)
        createFine(booking, days × equipment.category.finePerDay)
    ENDIF

    // U2: update usage and compute the risk score
    equipment.hoursSinceService ← equipment.hoursSinceService + hoursUsed(booking)
    u ← MIN(equipment.hoursSinceService / hourThreshold, 1)
    f ← MIN(faultsInLast30Days(equipment) / faultThreshold, 1)
    score ← 100 × (0.5 × u + 0.5 × f)

    IF u = 1 OR f = 1 THEN
        raiseMaintenanceAlert(equipment, score)
    ENDIF

    IF condition = FAULTY THEN
        equipment.status ← UNDER_REPAIR       // corrective task created
    ELSE IF u = 1 OR f = 1 THEN
        equipment.status ← MAINTENANCE_DUE
    ELSE
        equipment.status ← AVAILABLE
    ENDIF

    booking.status ← CLOSED
    RETURN score
END PROCEDURE
```
