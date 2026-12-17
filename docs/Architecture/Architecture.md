# e-LabRent Architecture (SDD Section 3.1)

> Taken from the final SDD. The package diagram is also in this folder as `Package-Diagram.png`.

### 3.1.1 Architectural Style

e-LabRent uses a **layered architecture** with a **data-centred repository** at the bottom. Layers communicate by call-and-return: each layer calls only layers below it (and packages in the same layer).

| Layer | Responsibility | Main components |
|---|---|---|
| Presentation | Role-specific web screens and input validation. | Student, Supervisor, Technician and Admin interfaces |
| Application (service) | Business rules and workflows: eligibility, conflicts, approval, fines, risk scoring, time-based events. | EligibilityService, BookingService, ApprovalService, PassService, SchedulerService, ReturnService, FineService, PredictiveEngine, MaintenanceService, ReportService, NotificationService |
| Integration (inside the application tier) | Isolates external devices behind an interface. | LockerGateway (adapter for the Locker Controller) |
| Data (repository) | Persistence of all entities in one relational database through repository classes. | Repository classes, relational database |

The reasons for this choice, and the alternatives that were rejected, are in Section 3.3.

### 3.1.2 Subsystem Decomposition

The system is divided into eight subsystems. SS7 and SS8 contain the two upgrades, so baseline subsystems are not modified when upgrade logic changes.

| ID | Subsystem | Responsibility | Functions | Depends on |
|---|---|---|---|---|
| SS1 | User & Access Management | Login, role-based access, student profiles, safety certificate validation. | FR-01, FR-02 | None |
| SS2 | Equipment Catalogue & Administration | Equipment records, categories, labs, searchable catalogue with availability, state changes, administrative parameters. | FR-03, FR-08, FR-17 | SS1 |
| SS3 | Booking & Approval | Booking requests, conflict check, multi-level approval, PDF confirmation, QR access pass, time-based booking events (SchedulerService). | FR-04 to FR-07 | SS1, SS2, SS6 |
| SS4 | Return & Fine Management | Barcode return, condition recording, late-return fine computation. | FR-09, FR-10 | SS2, SS3, SS5, SS6, SS7, SS8 |
| SS5 | Maintenance Management | Fault logs, corrective and preventive tasks, checklists, technician dashboard. | FR-11, FR-12 | SS2, SS6 |
| SS6 | Notification & Reporting | In-app and email notifications, monthly usage and fine reports. | FR-13, FR-14 | SS2 |
| SS7 | Smart Locker Integration (U1) | QR pass validation at the locker, unlock command, locker slot state, access logging, adapter to the Locker Controller. | FR-15 | SS2, SS3, SS6 |
| SS8 | Predictive Maintenance (U2) | Usage and failure accumulation, risk score, maintenance alerts. | FR-16 | SS2, SS5, SS6 |

### 3.1.3 Subsystem Data Flow Diagram

The DFD shows how data moves between actors, processes and data stores. Level 0 gives the system boundary; Level 1 shows the main processes, which map to the subsystems above.

![Figure 3.1](../../diagrams/Figure%203.1%20Level%200%20Context%20DFD.png)

**Figure 3.1: Level 0 Context DFD**

Note. The Student–Locker interaction is carried by the Locker Controller (the student scans the QR pass at the locker, which sends the QR scan payload to the system).

| External entity | Data into the system | Data out of the system |
|---|---|---|
| Student | Login details, catalogue search request, booking request, cancellation | Catalogue and availability, booking status, PDF confirmation, QR access pass, fines, notifications |
| Supervisor | Approval or rejection decision with remarks | Pending approval queue, request details |
| Lab Technician | Approval decision, barcode scan and condition, fault report, checklist results, alert acknowledgement | Pending approvals, maintenance dashboard, tasks, maintenance alerts |
| Lab Administrator | Equipment records, fine rates, thresholds, approval rules, safety certificate records, report requests | Monthly usage and fine collection reports, equipment status |
| Locker Controller | QR scan payload, slot and door status | Unlock command, slot status request |

![Figure 3.2](../../diagrams/Figure%203.2%20Level%201%20Subsystem%20DFD.png)

**Figure 3.2: Level 1 Subsystem DFD**

Note. Yellow = Upgrade 1 (U1); blue = Upgrade 2 (U2). A double border means the same external entity is drawn again to avoid crossing flows. Flow names are shortened; the full data lists are in the Level 0 table. Notification requests are not drawn as separate arrows: process 8.0 reads the stores that hold the triggering data (D3, D5, D7).

**Mapping of Level 1 processes to subsystems and requirements**

| Process | Subsystem | Requirements |
|---|---|---|
| 1.0 Manage Users and Eligibility | SS1 User & Access Management | FR-01, FR-02 |
| 2.0 Manage Equipment Catalogue | SS2 Equipment Catalogue & Administration | FR-03, FR-08, FR-17 |
| 3.0 Process Booking and Approval | SS3 Booking & Approval | FR-04 to FR-07 |
| 4.0 Release and Return Equipment (U1) | SS7 Smart Locker Integration (release) and SS4 Return & Fine Management (return) | FR-15, FR-09 |
| 5.0 Compute Fines | SS4 Return & Fine Management | FR-10 |
| 6.0 Manage Maintenance | SS5 Maintenance Management | FR-11, FR-12 |
| 7.0 Predict Maintenance (U2) | SS8 Predictive Maintenance | FR-16 |
| 8.0 Generate Reports and Notifications | SS6 Notification & Reporting | FR-13, FR-14 |

**Data stores and the ERD entities they hold (Section 4.0)**

| Data store | Entities (Figure 4.1) | Used by processes |
|---|---|---|
| D1 Users and Certificates | USER, STUDENT_PROFILE, SAFETY_CERTIFICATE | 1.0 |
| D2 Equipment | EQUIPMENT, EQUIPMENT_CATEGORY, LAB | 2.0 |
| D3 Bookings and Approvals | BOOKING, APPROVAL_STEP | 3.0, 4.0, 8.0 |
| D4 Access Passes and Log (U1) | ACCESS_PASS, ACCESS_LOG, LOCKER, LOCKER_SLOT | 3.0, 4.0 |
| D5 Fines | FINE | 5.0, 8.0 |
| D6 Maintenance Tasks, Failure Log | MAINTENANCE_TASK, CHECKLIST_ITEM, FAILURE_LOG | 6.0, 7.0 |
| D7 Usage and Risk Scores (U2) | USAGE_RECORD, RISK_SCORE, MAINTENANCE_ALERT | 7.0, 8.0 |
| D8 Notifications | NOTIFICATION | 8.0 |

### 3.1.4 Package Diagram

Packages group classes by layer. Dependencies never point upward and there are no cycles, which keeps the presentation layer independent of data storage details.

| Package | Layer | Contents | Depends on |
|---|---|---|---|
| ui.student, ui.supervisor, ui.technician, ui.admin | Presentation | Screens and controllers for each role | service.* |
| service.user | Application | EligibilityService, authentication | model, repository |
| service.catalog | Application | Equipment search, state management | model, repository |
| service.booking | Application | BookingService, ApprovalService, PassService, SchedulerService | service.user, service.catalog, service.notification, model, repository |
| service.returns | Application | ReturnService, FineService | service.booking, service.catalog, service.maintenance, service.predictive, integration.iot, service.notification |
| service.maintenance | Application | MaintenanceService, checklists | service.catalog, service.notification, model, repository |
| service.notification | Application | NotificationService, ReportService | model, repository |
| integration.iot (U1) | Application (integration adapter) | LockerGateway, locker access logging | service.booking, service.catalog, service.notification, model, repository |
| service.predictive (U2) | Application | PredictiveEngine, risk scoring, alerts | service.catalog, service.maintenance, service.notification, model, repository |
| model | Domain | All entity classes | None |
| repository | Data | Repository classes and database access | model |

![Figure 3.3](../../diagrams/Figure%203.3%20Package%20Diagram.png)

**Figure 3.3: Package Diagram**

Note. Dashed arrows are dependencies. Yellow = Upgrade 1 (U1); blue = Upgrade 2 (U2). Every package in the application layer also uses repository and model (drawn once for the whole layer). integration.iot is placed in the application layer because it calls service.booking; a lower layer must not call an upper one.
