> Markdown version of the final SDD (v1.0). The submitted report is in `archive/`. Diagrams are in `diagrams/` and their editable draw.io files in `project-files/`.

**UNIVERSITI TUN HUSSEIN ONN MALAYSIA**

**FACULTY OF COMPUTER SCIENCE AND INFORMATION TECHNOLOGY (FSKTM)**

**BIK20303: SOFTWARE DESIGN**

**SEMESTER SESSION: I 2026/2027**

**SOFTWARE DESIGN DOCUMENT**

**FSKTM Lab Equipment Reservation & Maintenance System (e-LabRent)**

Final Software Design Document (Sections 1.0 to 8.0)

**Group 7 (SmartLab Solutions) · Section 2**

**Lecturer:** Dr. Nur Liyana Binti Sulaiman

| Member Name | Matric No. |
|---|---|
| ABDULMAJEED ABDULLAH AHMED BA HADI | AI250042 |
| AHMED HAIL SAGHEER AHMED AL-WESABI | AI250034 |
| ABDEREHMAN IDRIS JEMAL | AI250032 |
| FALAK JUNEJO | AI250017 |

| Document Information |  |
|---|---|
| Document ID | SDD-eLabRent-01 |
| Version / Status | 1.0 / Final |
| Date of Issue | 14 December 2026 |
| Issuing Organisation | SmartLab Solutions, FSKTM, Universiti Tun Hussein Onn Malaysia |
| Baseline | Approved Baseline Case Study Project #2 (e-LabRent) |
| Standard | Adapted IEEE Std 1016-2009 (Software Design Descriptions) |
| Scope | See Section 1.2 |
| Context | See Section 2.2 |
| Summary | See Section 1.3 |
| Design languages | UML 2.5.1, Data Flow Diagram (Gane-Sarson), Entity Relationship Diagram, PDL. See the viewpoint table in Section 1.3. |
| References and glossary | See Sections 1.4 and 1.5 |

**Change History**

| Version | Date | Author | Description of Change |
|---|---|---|---|
| 0.1 | 15/11/2026 | SmartLab Solutions | Initial draft of Sections 1.0 to 4.0 for the 1st Review. |
| 0.2 | 1/12/2026 | SmartLab Solutions | Revisions after 1st Review: all diagrams redrawn or corrected and made consistent with the tables; Figure 3.4b (service-layer classes) and Section 4.2.21 (operations dictionary) added; SchedulerService, Reserved-on-locker-load rule, assumptions A-14 and A-15, design decisions DD-08 and DD-09 and schema changes (BOOKING.released_at, BOOKING.reminder_sent_at, ACCESS_LOG) added. Deviation from the proposal recorded: FailureLog is a baseline entity shared with U2 (DD-07) and RiskScore was added to U2. |
| 1.0 | 10/12/2026 | SmartLab Solutions | Final SDD: added Section 5.0 (component design in PDL), 6.0 (human interface design with prototype screens), 7.0 (requirements matrix) and 8.0 (test cases, prototype, team contribution); front matter updated. |

**Table of Contents**

# 1.0 Introduction

## 1.1 Purpose

In this Software Design Document we describe the architecture, behaviour and data design for our proposed software application called the FSKTM Lab Equipment Reservation & Maintenance System e-LabRent. We translate the requirements stated in our approved project proposal into several different types of design models which will be passed on to the developers of the system. We also document the rationale behind some important design decisions made during the development process. We provide the component logic in PDL, along with other documents such as the human interface design, the requirements traceability matrix and the design verification test cases. To get more insights into how the application would behave, we have created an interactive prototype for you to try out.

We follow the structure laid down in the IEEE Std 1016-2009, modified slightly by the course (see Appendix A from your project instruction manual). All design models were made using  and their respective editable sources are included with this document.

**Intended audience and stakeholder concerns**

| Stakeholder | Main design concerns | Addressed in |
|---|---|---|
| Students (borrowers) | Simple booking, clear approval status, transparent fines, easy equipment pick-up | 2.0, 3.2.2, 3.2.3 |
| Supervisors | Fast, auditable approval of student requests | 3.2.2 (SD-02), 3.2.3 |
| Lab technicians | Reliable equipment state, return inspection, maintenance planning and early failure warnings | 3.2.3, 4.1 |
| Lab administrators | Control of equipment records, fine rates, thresholds and monthly reports | 2.3, 4.1 |
| Developers and testers | A modular, low-coupling structure with precise data definitions | 3.1, 3.3, 4.0 |
| Course lecturers and assessors | Conformance to the SDD template, completeness of models, originality of the two upgrades | 1.2, 3.0, 4.0 |

## 1.2 Scope

Manual (paper-based) process to e-LabRent that enables students to book an item of FSKTM laboratory equipment at a particular time-slot subject to approval by a supervisor/lab staff.

Release and return of equipment, penalty fines for late returns, feeding back faults into a maintenance workflow.

**Goals and objectives**

- Prevent double-booking by checking every request against existing bookings in real time.
- Allow only students with a valid lab safety training certificate to borrow equipment.

- Give every booking a traceable, time-stamped, multi-level approval history.
- Track the state of every equipment item (Available, Reserved, In Use, Maintenance Due, Under Repair, Retired) automatically.

- Calculate late-return fines consistently from configurable rates.
- Reduce equipment downtime by detecting items that need preventive maintenance before they fail.

**Benefits**

Less administrative work for lab staff, fewer disputes about availability and fines, safer equipment use, better equipment lifespan, and data for planning purchases and maintenance.

**In scope:** booking and approval, eligibility checks, equipment catalogue and state tracking, return processing, fines, fault and maintenance management, notifications, monthly reports, and the two upgraded features below.

**Out of scope:** online payment of fines (fines are recorded and settled at the faculty counter), locker hardware firmware, integration with the central UTHM identity system, and native mobile apps (the interface is a responsive web application).

**Upgraded features (new in this project)**

The two upgrades are non-trivial: each one changes the data design, the behavioural models and the component logic, as required by the project instruction manual.

| Upgrade | What it adds | Data Design impact | Behavioural Design impact | Component Design impact (Section 5.0) |
|---|---|---|---|---|
| U1: IoT Smart Locker Key Release via QR Code | Approved students scan a QR access pass at a smart locker. The system validates the pass and sends an unlock command. Every release and return is logged. | New entities: LOCKER, LOCKER_SLOT, ACCESS_PASS, ACCESS_LOG | SD-03 sequence diagram; locker slot statechart; new transitions in the booking and equipment statecharts (Reserved on locker load) | PDL for PassService.verifyToken(), LockerGateway.validateScan(), sendUnlock(), loadSlot(), onDoorEvent() and logAccess() |
| U2: Predictive Maintenance Alert Module | The system accumulates usage hours and fault counts per item, computes a risk score and alerts technicians when thresholds are crossed. | New entities: USAGE_RECORD, RISK_SCORE, MAINTENANCE_ALERT; extra attributes on EQUIPMENT and EQUIPMENT_CATEGORY | SD-04 sequence diagram; new Maintenance Due state in the equipment statechart | PDL for PredictiveEngine.recordUsage(), evaluate(), computeRisk(), RiskScore.classify() and MaintenanceService.countRecentFailures() |

## 1.3 Overview

The table below shows how this document is organised and which IEEE 1016 design viewpoint each part uses.

| Section | Content | IEEE 1016 viewpoint | Models |
|---|---|---|---|
| 1.0 Introduction | Purpose, scope, overview, references, definitions | Identification | - |
| 2.0 System Overview | Context, actors, functions, environment, assumptions | Context | Use case diagram |
| 3.1 Architectural Design | Architectural style, subsystems, package structure | Composition, Dependency | Subsystem DFD, Package diagram |
| 3.2 Decomposition Description | Classes, interactions and states | Logical, Interaction, State dynamics | Class, Sequence, Statechart diagrams |
| 3.3 Design Rationale | Architectural trade-offs and design decisions | Design rationale (4.8) | - |
| 4.0 Data Design | Persistent data model and data dictionary | Information | ERD |
| 5.0 Component Design | Processing logic of every control-class operation | Algorithm | PDL |
| 6.0 Human Interface Design | Screens, screen objects and actions | Interface | Prototype screens |
| 7.0 Requirements Matrix | Traceability from FR-01..FR-17 to design | - | - |
| 8.0 Appendices | Test cases, prototype, team contribution | - | - |

**Design viewpoints and design languages**

In accordance with IEEE Std 1016-2009 all design views shall be governed by exactly one design viewpoint as specified by the SDD (Clauses 4.4, 4.5 and 4.9).

The table below specifies these viewpoints that have been used within this SDD including those required by IEEE Std 1016-2009. Each of the design languages listed in the table is either a published standard or a well-established notation.

| Viewpoint (IEEE clause) | Design concerns | Design elements | Design language and source | Reason for selection and checks |
|---|---|---|---|---|
| Context (5.2) | System boundary; services offered to each actor; information exchanged with the environment. | Actors, services (use cases), information flows. | UML use case diagram (OMG UML 2.5.1 [7]); Level 0 context DFD in Gane-Sarson notation [8]. | Fixes the boundary with the Locker Controller and shows what each role can do. Check: every flow in the Level 0 table appears in Level 1. |
| Composition (5.3) | How the system is divided into subsystems; where the two upgrades fit. | Subsystems SS1 to SS8, processes, data stores; composition and use relationships. | Level 1 DFD, Gane-Sarson notation [8]; subsystem table. | Gives the high-level partition asked for in Section 3.1 and isolates U1 and U2. Check: each Level 1 process maps to a subsystem and every FR is allocated. |
| Dependency (5.5) | Interconnection between parts; impact of change; build order. | Packages and subsystems; uses relationships. | UML package diagram [7]; dependency tables. | Shows that dependencies never point upward and have no cycle, and that the baseline never uses the upgrades. Check: the dependency tables. |
| Logical (5.4) | Static structure of entity and control classes and their relationships. | Classes, attributes, operations, associations, generalization. | UML class diagram [7]. | Object-oriented decomposition chosen in Section 3.2: entity classes (Figure 3.4) and control, boundary and adapter classes (Figure 3.4b). Check: every class attribute appears in the data dictionary. |
| Interaction (5.10) | How objects collaborate in booking, approval, release and return. | Objects, messages, alternatives. | UML sequence diagram [7]. | Shows the order of calls in SD-01 to SD-04. Check: every message is a typed operation of a class in Figure 3.4 or 3.4b (listed in Section 4.2.21). |
| State dynamics (5.11) | Lifecycle rules of equipment, booking and locker slot. | States, events, guards, transitions, actions. | UML state machine diagram [7]. | The state rules drive FR-08 and both upgrades. Check: every state appears as an ENUM value in the data dictionary. |
| Information (5.6) | Persistent data, its constraints and access. | Entities, attributes, keys, relationships, constraints. | Entity relationship diagram (crow's-foot notation, after Chen [9]); data dictionary. | One relational database holds all data (DD-01). Check: every entity has a primary key and every foreign key resolves. |
| Patterns use (5.7) | Reuse of architectural styles and design patterns. | Layered style, repository, adapter (LockerGateway). | Text with UML class and package diagrams [7]. | Explained in Sections 3.1.1 and 3.3.2. Check: each pattern names a class or package. |
| Algorithm (5.12) and Interface (5.8) | Processing logic of each operation; screens and interfaces. | Operations, pseudocode, screens. | PDL (pseudocode); interactive prototype screens. | Section 5.0 gives PDL for every control-class operation; Section 6.0 gives the screens. Check: every operation in the sequence diagrams has PDL, and every FR has a screen (Section 7.0). |

Not selected: Structure (5.9) is covered by the Logical view, and Resource (5.13) is not used because the proposal gives no performance or resource-contention requirement. Both can be added if such a requirement appears.

**Design elements and authorship**

Each element’s name, type and purpose can be found in Clause 4.6.

The design entities are the subsystems SS1 through SS8 described in Section 3.1.2, the packages described in (3.1.4), the classes described in (3.2.1), the states described in (3.2.3) and the data entities described in (4.2).

The type of each element is indicated by the heading of its corresponding table or diagram. The purpose of each element is described in the Responsibility, Contents or Description column as appropriate. Element types have been consistently applied throughout this specification.

The authors of all the design elements are the SmartLab Solutions team members listed on the cover page in Clause 4.6.2.4.

**Summary**

The e-LabRent application uses a layered web system with a single shared relational database. This system contains 8 different subsystems (from SS1 to SS8), each representing a specific feature of this application, which manages 20 different data entities.

The baseline provides functionality related to: eligibility, booking, multi level approvals, equipment status tracking, return, fines, maintenance and notifications & reports. Upgrade #1 – smart locker adds a subsystem (SS7) and four entities. Upgrade #2 – predictive maintenance adds a subsystem (SS8) and three entities. Each upgrade release is provided as a separate package. Only the Return Coordinator component contained inside the baseline’s subsystem SS4 (called ReturnService) makes use of these two upgrades. No other component from the baseline subsystem relies on such upgrades.

## 1.4 Reference Material

- [1] IEEE Std 1016-2009, IEEE Standard for Information Technology: Systems Design: Software Design Descriptions. IEEE, 2009.
- [2] Budgen, D. Software Design, 2nd ed. Addison-Wesley, 2003.

- [3] Parnas, D. L. On the criteria to be used in decomposing systems into modules. Communications of the ACM, 15(12), 1972.
- [4] FSKTM. BIK20303/BIE20203 Software Design: Project IPO Specifications (Sections A to C), Semester I 2026/2027.

- [5] FSKTM. BIK20303/BIE20203 Group Project Instruction Manual & Assessment Rubric, Semester I 2026/2027.
- [6] SmartLab Solutions. e-LabRent Project Proposal Form (IPO Specification), Section 2, 2026.

- [7] Object Management Group. OMG Unified Modeling Language (OMG UML), Version 2.5.1, formal/17-12-05, December 2017.
- [8] Gane, C., and Sarson, T. Structured Systems Analysis: Tools and Techniques. Prentice Hall, 1979.

- [9] Chen, P. P.-S. The entity-relationship model: toward a unified view of data. ACM Transactions on Database Systems, 1(1), 1976.

## 1.5 Definitions and Acronyms

| Term | Definition |
|---|---|
| Access Pass | A digital QR code, issued after final approval, that is valid for one booking and one time window. |
| Booking | A request to use one equipment item for a given start and end time. |
| Design concern | An area of interest in the design, raised by a stakeholder (IEEE 1016). |
| Design entity | An element of a design view that is distinct from other elements, such as a subsystem, package, class or table. |
| Design view | A representation of the design that addresses a set of design concerns from one design viewpoint. |
| Design viewpoint | The specification of the elements and conventions used to build a design view. |
| DFD | Data Flow Diagram. |
| e-LabRent | FSKTM Lab Equipment Reservation & Maintenance System. |
| ERD | Entity Relationship Diagram. |
| FSKTM | Faculty of Computer Science and Information Technology, UTHM. |
| IEEE 1016 | IEEE Std 1016-2009, the standard for software design descriptions. |
| IoT | Internet of Things: networked physical devices, here the smart lockers. |
| Locker Controller | The device that operates the smart locker doors and accepts unlock commands from the system. |
| PDL | Procedural Description Language (pseudocode). |
| QR Code | Quick Response code, a two-dimensional barcode. |
| RBAC | Role-Based Access Control. |
| Risk Score | A value from 0 to 100 that estimates how urgently an equipment item needs maintenance. |
| SchedulerService | Component that fires time-based events every 15 minutes: pass expiry, overdue detection, return reminders and certificate expiry (A-15). |
| SDD | Software Design Document. |
| UML | Unified Modeling Language. |
| UTHM | Universiti Tun Hussein Onn Malaysia. |

# 2.0 System Overview

## 2.1 Background and Problem Statement

Shared Equipment – FSKTM has several labs which provide shared equipment, including measuring instruments, development boards and networking devices. Current Process – To borrow equipment, students must fill in a form requesting each piece of equipment they require and get their supervisor’s signature. The lab staff then check if each device is available and whether there are any conflicts between items requested. Lab staff currently keep track of this manually using paper-based systems resulting in issues including double-bookings, lost forms, lack of record of who holds which item, inconsistency of late-return policies and only reactive maintenance (i.e., maintenance performed once things break).

Solution – e-LabRent introduces a single point-of-contact online solution managing equipment records and controlling how equipment can be released/returned based on user eligibility, previous approvals and other factors. Usage/fault data helps inform better planned maintenance. Please see Section 2.6 for some key facts we were unable to verify.

## 2.2 System Context

e-LabRent is used by four human roles and interacts with one external device. Role-based access control limits each role to its own screens and operations.

| Actor | Type | Main interactions with the system |
|---|---|---|
| Student | Human | Browses the catalogue, submits and cancels bookings, receives the PDF confirmation and QR pass, picks up and returns equipment, views fines and notifications. |
| Supervisor | Human | Reviews and approves or rejects the student requests assigned to them, with remarks. |
| Lab Technician | Human | Gives final approval together with the admin, loads locker slots, processes returns by barcode scan, logs faults, performs maintenance tasks and checklists, acknowledges maintenance alerts. |
| Lab Administrator | Human | Manages equipment records, categories, fine rates and thresholds; gives final approval; generates monthly usage and fine reports; retires equipment. |
| Locker Controller | External system | Receives unlock commands, reports door and slot status, and sends QR scan data to the system. |

![Figure 2.1](../diagrams/Figure%202.1%20Use%20Case%20Diagram.png)

**Figure 2.1: Use Case Diagram of e-LabRent**

## 2.3 Functional Overview

The functions below are derived from the Input-Process-Output specification in the proposal. They are numbered so that Section 7.0 (requirements matrix) can trace each one to design components, data and screens.

| ID | Function | Description | Primary actor(s) |
|---|---|---|---|
| FR-01 | Authenticate and authorise users | Log in and restrict functions by role. | All |
| FR-02 | Validate eligibility | Check matric number and that the safety training certificate is valid and unexpired. | Student |
| FR-03 | Equipment catalogue | Search and filter equipment by category, lab, date and availability state. | Student |
| FR-04 | Submit booking request | Enter equipment, date, time slot and purpose. | Student |
| FR-05 | Booking conflict check | Reject overlapping bookings for the same item. | System |
| FR-06 | Multi-level approval | Route the request to the supervisor, then to the lab technician or admin, and record each decision with a timestamp. | Supervisor, Technician, Admin |
| FR-07 | Approval documents | Generate the PDF approval confirmation and the digital QR access pass. | System |
| FR-08 | Equipment state tracking | Update equipment state automatically on locker loading, release, return, fault and maintenance events; time-based booking events (pass expiry, overdue) are fired by SchedulerService. | System |
| FR-09 | Return processing | Close the booking by scanning the equipment barcode and recording its condition. | Technician |
| FR-10 | Late-return fines | Compute the fine from overdue time and the category rate, and record it against the student. | System |
| FR-11 | Fault and maintenance management | Log faults, create maintenance tasks from checklists, and track them to completion. | Technician |
| FR-12 | Maintenance dashboard | Show open faults, equipment under repair and upcoming maintenance tasks. | Technician |
| FR-13 | Monthly reports | Produce exportable equipment usage and fine collection reports. | Admin |
| FR-14 | Notifications | Send approval results, return reminders, overdue and fine alerts, and maintenance alerts. | System |
| FR-15 | U1: Smart locker key release | Validate the QR pass at the locker, send the unlock command, log every release and return. | Student, Locker Controller |
| FR-16 | U2: Predictive maintenance | Accumulate usage and failure data, compute a risk score and alert technicians at thresholds. | System, Technician |
| FR-17 | Administrative data management | Maintain equipment master records, categories, fine rates, approval rules and thresholds. | Admin |

## 2.4 Operating Environment and Design Constraints

- **Platform:** web application used from desktop and mobile browsers; central relational database server.
- **Integration:** the Locker Controller is reached through a secure network interface (assumed REST over HTTPS); the interface is hidden behind a single gateway component so the hardware can change without affecting other subsystems.

- **Security:** passwords stored as salted hashes; QR tokens signed so they cannot be forged or reused outside their time window; all approval and access events are logged.
- **Business constraints (from the proposal):** one active booking per equipment item per time slot; only certified students may book; supervisor approval is required before release.

- **Tools: all models in draw.io; interactive prototype as an HTML/CSS/JavaScript web page (Appendix B).**

## 2.5 Summary of Upgraded Features

**U1: IoT Smart Locker Key Release.** After final approval the student scans the QR pass at the locker. The system checks that the pass belongs to the user, is inside its approved time window and has approved status. If valid, it unlocks the assigned slot and logs the event. Return events are logged the same way.

**U2: Predictive Maintenance.** Each return adds usage hours and each fault adds to the failure history. When an item crosses a threshold (default 100 usage hours since the last service, or 3 faults within 30 days), the system calculates a risk score and raises a maintenance alert to the lab technician.

## 2.6 Assumptions and Missing Data Disclosure

The proposal does not provide organisational details such as policies, rates and hardware. The assumptions below were made so the design could proceed. Each one names the source and method needed to verify it. Values marked (assumed value) are design assumptions to be confirmed with FSKTM before implementation.

| ID | Missing information | Design assumption | Verification source and elicitation method |
|---|---|---|---|
| A-01 | Where safety certificate data comes from | The lab administrator records each student's certificate (reference, issue date, expiry date) in e-LabRent. No link to a central training system. | FSKTM lab safety officer; interview and sample of current certificate records. |
| A-02 | Login method | Local accounts with role-based access. Single sign-on with UTHM is out of scope. | UTHM ICT Centre; interview about SSO availability and effort. |
| A-03 | Student-supervisor relationship | Every student has exactly one supervisor, stored on the student profile. | Faculty academic office; review of supervisor allocation lists. |
| A-04 | Approval chain | Two sequential levels: (1) Supervisor, (2) Lab Technician or Lab Administrator. A rejection at any level ends the request. | Lab administrators; interview and review of current paper forms. |
| A-05 | Fine policy (assumed value) | Fine = overdue days (rounded up) x daily rate of the equipment category, for example RM2, RM5 and RM10 per day for small, medium and high-value equipment. No grace period. | Faculty administration; review of the lab regulations and interview. |
| A-06 | Booking rules (assumed value) | Bookings are made in hourly slots within lab opening hours, with a maximum loan period set per category (default 7 days). | Lab administrators; observation of current usage and policy document. |
| A-07 | Equipment identification | Every item has a unique asset barcode already attached or to be attached. | Lab technicians; physical inspection and asset register. |
| A-08 | Locker hardware interface | The locker controller accepts an authenticated unlock command and reports slot status over HTTPS. Hardware is simulated in the prototype. | Locker vendor datasheet and API documentation; technical meeting. |
| A-09 | Locker loading | A lab technician places approved equipment in a locker slot before the booking starts. The slot is assigned to the booking. | Lab technicians; walkthrough of the current hand-over process. |
| A-10 | Predictive thresholds and weights (assumed value) | Thresholds: 100 usage hours since last service or 3 faults in 30 days. Risk Score = 100 x (0.5 x U + 0.5 x F), where U = min(hours / hour threshold, 1) and F = min(faults / fault threshold, 1). Levels: 75 and above High, 50 to 74 Medium, below 50 Low. Equipment in Maintenance Due cannot receive new bookings. | Equipment manuals and technician experience; review of past repair records. |
| A-11 | Notification channels | In-app and email notifications only. SMS is out of scope. | Faculty ICT; check of the available email service. |
| A-12 | Return scanning | The lab technician scans the equipment barcode at the return desk or the locker barcode reader, and records the condition. | Lab technicians; process observation. |
| A-13 | Usage hours | Hours used = time from locker release to return scan, rounded to one decimal place. | Lab technicians and administrators; confirm the preferred measure. |
| A-14 | QR pass validity window (assumed value) | The pass is valid from 30 minutes before the booking start until 2 hours after the start. If the item is not collected in that window the booking becomes Expired and the item is unloaded. | Lab administrators; interview about collection practice. |
| A-15 | Time-based processing (assumed value) | A scheduler runs every 15 minutes to expire uncollected bookings, mark overdue loans, send return reminders 24 hours before the end time and expire safety certificates. | Faculty ICT and lab administrators; confirm the acceptable delay. |

# 3.0 System Architecture

## 3.1 Architectural Design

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

![Figure 3.1](../diagrams/Figure%203.1%20Level%200%20Context%20DFD.png)

**Figure 3.1: Level 0 Context DFD**

Note. The Student–Locker interaction is carried by the Locker Controller (the student scans the QR pass at the locker, which sends the QR scan payload to the system).

| External entity | Data into the system | Data out of the system |
|---|---|---|
| Student | Login details, catalogue search request, booking request, cancellation | Catalogue and availability, booking status, PDF confirmation, QR access pass, fines, notifications |
| Supervisor | Approval or rejection decision with remarks | Pending approval queue, request details |
| Lab Technician | Approval decision, barcode scan and condition, fault report, checklist results, alert acknowledgement | Pending approvals, maintenance dashboard, tasks, maintenance alerts |
| Lab Administrator | Equipment records, fine rates, thresholds, approval rules, safety certificate records, report requests | Monthly usage and fine collection reports, equipment status |
| Locker Controller | QR scan payload, slot and door status | Unlock command, slot status request |

![Figure 3.2](../diagrams/Figure%203.2%20Level%201%20Subsystem%20DFD.png)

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

![Figure 3.3](../diagrams/Figure%203.3%20Package%20Diagram.png)

**Figure 3.3: Package Diagram**

Note. Dashed arrows are dependencies. Yellow = Upgrade 1 (U1); blue = Upgrade 2 (U2). Every package in the application layer also uses repository and model (drawn once for the whole layer). integration.iot is placed in the application layer because it calls service.booking; a lower layer must not call an upper one.

## 3.2 Decomposition Description

The decomposition is object-oriented and is modelled in draw.io as two class diagrams (entity classes in Figure 3.4; control, boundary and adapter classes in Figure 3.4b), four sequence diagrams and three statecharts. Every message in the sequence diagrams is a typed operation of a class in Figure 3.4 or 3.4b, and all operations with their parameters are listed in Section 4.2.21.

### 3.2.1 Class Diagram

**Entity classes**

| Class | Responsibility | Key attributes | Key operations |
|---|---|---|---|
| User (abstract) | Account and authentication | userId, fullName, email, passwordHash, role, isActive | login(), logout(), updateProfile() |
| Student | Borrower with a matric number and supervisor | matricNo, programme, yearOfStudy, supervisor | submitBooking(equipmentId, start, end, purpose), cancelBooking(bookingId), viewFines() |
| Supervisor | First-level approver | (inherits User) | viewApprovalQueue(), decide(stepId, decision, remarks) |
| LabTechnician | Second-level approver, return and maintenance work | (inherits User) | decide(stepId, decision, remarks), processReturn(barcode, condition), logFault(equipmentId, description, severity), loadLockerSlot(slotId, bookingId) |
| LabAdmin | Second-level approver, data and report management | (inherits User) | manageEquipment(), setParameters(), generateReport(type, month), retireEquipment(equipmentId) |
| SafetyCertificate | Proof of lab safety training | certificateId, certificateRef, issueDate, expiryDate, status | isValid(onDate) |
| Lab | A laboratory that holds equipment and lockers | labId, labName, location | - |
| EquipmentCategory | Rules shared by a group of equipment | categoryName, fineRatePerDay, maxLoanDays, usageHourThreshold, faultThreshold, faultWindowDays | getFineRate() |
| Equipment | A borrowable item with a lifecycle state | equipmentId, assetBarcode, name, status, totalUsageHours, hoursSinceService | changeStatus(newStatus), isAvailable(start, end) |
| Booking | Request to use equipment for a time window | bookingId, startDateTime, endDateTime, purpose, status, releasedAt, actualReturnAt, reminderSentAt | hasConflict(), advance(), cancel(), isOverdue(now) |
| ApprovalStep | One level of approval for a booking | stepOrder, approverRole, decision, remarks, decidedAt | record(decision, remarks, approver) |
| Fine | Penalty for a late return | fineId, amount, overdueHours, status, computedAt, paidAt | markPaid(), waive() |
| FailureLog | Record of a fault or failure | failureId, description, severity, reportedAt, resolvedAt | resolve() |
| MaintenanceTask | Corrective, preventive or routine work | taskId, taskType, status, dueDate, completedAt | start(), complete(), addChecklistItem(description) |
| ChecklistItem | One inspection step in a task | description, result, remarks | recordResult(result, remarks) |
| Notification | Message to a user | type, message, channel, isRead, createdAt | markRead() |
| AccessPass (U1) | QR pass for one booking and time window | passId, qrToken, validFrom, validUntil, status, confirmationPdfPath | generate(booking), verify(token, now), revoke(), markUsed() |
| Locker (U1) | A smart locker unit with a controller | lockerId, controllerId, location, status | getStatus() |
| LockerSlot (U1) | One compartment of a locker | slotId, slotNo, status | assign(equipmentId), setStatus(newStatus) |
| AccessLog (U1) | Audit record of each locker event | logId, eventType, result, reason, eventTime | - |
| UsageRecord (U2) | Hours of use added by one booking | usageId, hoursUsed, recordedAt | - |
| RiskScore (U2) | Calculated urgency of maintenance | scoreId, score, usageComponent, faultComponent, riskLevel, computedAt | classify() |
| MaintenanceAlert (U2) | Warning sent to technicians | alertId, triggerReason, status, createdAt | acknowledge(userId), schedule(dueDate) |

**Control, boundary and adapter classes (Figure 3.4b)**

| Class | Responsibility | Key operations |
|---|---|---|
| BookingUI, ApprovalUI, ReturnUI, MaintenanceUI, AdminUI, LockerKioskUI (U1) | «boundary» screens for each role; detailed in Section 6.0 | Screen events that call the controllers and services below |
| BookingController | Receives booking form submissions | submitBooking(studentId : int, equipmentId : int, start : DateTime, end : DateTime, purpose : String) : BookingResult |
| EligibilityService | Decides whether a student may book | validate(studentId : int, bookingEnd : DateTime) : EligibilityResult |
| BookingService | Creates and cancels bookings and prevents conflicts | checkConflict(equipmentId : int, start : DateTime, end : DateTime) : boolean; createBooking(studentId : int, equipmentId : int, start : DateTime, end : DateTime, purpose : String) : Booking; cancelBooking(bookingId : int, studentId : int) : void |
| ApprovalService | Routes requests and records decisions | routeRequest(booking : Booking) : void; recordDecision(stepId : int, approverId : int, decision : Decision, remarks : String) : void |
| PassService | Issues and verifies passes and documents | generatePass(bookingId : int) : AccessPass; buildConfirmationPdf(bookingId : int) : String; verifyToken(token : String, now : DateTime) : VerifyResult |
| SchedulerService | Fires time-based events every 15 minutes (A-15) | runTimeEvents(now : DateTime) : void |
| LockerGateway (U1) | Adapter to the Locker Controller; writes the locker audit log | validateScan(token : String, lockerId : int, slotId : int) : ScanResult; loadSlot(slotId : int, bookingId : int, technicianId : int) : void; sendUnlock(slotId : int) : boolean; onDoorEvent(slotId : int, itemPresent : boolean) : void; readStatus(lockerId : int) : LockerStatus; logAccess(slotId, passId, userId, eventType, result, reason) : void |
| ILockerController (U1) | «interface» of the locker hardware API, realised by the Locker Controller device | unlock(slotNo : int, commandId : String) : Ack; getStatus() : LockerStatus |
| ReturnService | Coordinates a return across SS3, SS5, SS6, SS7 and SS8 (facade) | processReturn(barcode : String, condition : Condition, severity : Severity, faultDescription : String, technicianId : int) : ReturnResult |
| FineService | Computes late-return fines | computeFine(bookingId : int) : Fine |
| MaintenanceService | Creates and tracks maintenance work | createTask(equipmentId : int, type : TaskType, failureId : int, alertId : int) : MaintenanceTask; logFault(equipmentId : int, description : String, severity : Severity, reporterId : int) : FailureLog; startTask(taskId : int, technicianId : int) : void; completeTask(taskId : int) : void; countRecentFailures(equipmentId : int, days : int) : int |
| PredictiveEngine (U2) | Accumulates usage and scores risk | recordUsage(equipmentId : int, bookingId : int, hours : decimal) : void; evaluate(equipmentId : int) : RiskScore; computeRisk(u : decimal, f : decimal) : decimal |
| ReportService | Builds monthly reports | usageReport(month : YearMonth) : Report; fineReport(month : YearMonth) : Report; export(report : Report, format : Format) : File |
| NotificationService | Delivers notifications | notify(userId : int, type : NotificationType, message : String) : void; notifyRole(role : Role, type : NotificationType, message : String) : void |
| Repository | Persists and retrieves entities (data layer) | find…(id : int) : Entity; save(entity : Entity) : void; lockEquipmentRow(equipmentId : int) : void |

**Key relationships**

- User is generalised into Student, Supervisor, LabTechnician and LabAdmin.
- Student 1 to 0..* Booking; Student 1 to 0..* SafetyCertificate; each Student has 1 Supervisor.

- Equipment 1 to 0..* Booking; EquipmentCategory 1 to 1..* Equipment; Lab 1 to 0..* Equipment.
- Booking composes exactly 2 ApprovalSteps; Booking 1 to 0..1 AccessPass; Booking 1 to 0..1 Fine.

- Lab 1 to 0..* Locker; Locker composes 1..* LockerSlot; LockerSlot 1 to 0..* AccessLog.
- Equipment 1 to 0..* FailureLog, UsageRecord, RiskScore, MaintenanceAlert and MaintenanceTask; RiskScore 1 to 0..1 MaintenanceAlert; MaintenanceTask composes 0..* ChecklistItem.

- Booking 1 to 0..1 UsageRecord; LockerSlot 0..1 to 0..1 Equipment (item stored); AccessPass 0..1 to 0..* AccessLog; FailureLog 0..1 to 0..* MaintenanceTask; MaintenanceAlert 0..1 to 0..1 MaintenanceTask.
- User 1 to 0..* Notification.

![Figure 3.4](../diagrams/Figure%203.4%20Class%20Diagram%20Entity%20Classes.png)

**Figure 3.4: Class Diagram of e-LabRent (entity classes)**

![Figure 3.4b](../diagrams/Figure%203.4b%20Class%20Diagram%20Service%20Layer.png)

**Figure 3.4b: Service-Layer Class Diagram (control, boundary and adapter classes)**

### 3.2.2 Sequence Diagrams

Four sequence diagrams cover the main scenarios; two of them (SD-03 and SD-04) show the upgraded features. Messages are numbered in call order, replies are dashed, and every message is a typed operation listed in Section 4.2.21, so the figures are the complete specification of each interaction.

**SD-01: Submit Booking Request** (FR-02, FR-04, FR-05, FR-14)

![Figure 3.5](../diagrams/Figure%203.5%20SD-01%20Submit%20Booking.png)

**Figure 3.5: Sequence Diagram SD-01: Submit Booking Request**

**SD-02: Multi-level Approval and Access Pass Generation** (FR-06, FR-07, FR-14)

![Figure 3.6](../diagrams/Figure%203.6%20SD-02%20Approval%20and%20Pass.png)

**Figure 3.6: Sequence Diagram SD-02: Multi-level Approval and Pass Generation**

**SD-03: Locker Release by QR Scan (Upgrade U1)** (FR-15, FR-08, FR-14)

![Figure 3.7](../diagrams/Figure%203.7%20SD-03%20Locker%20Release%20%28U1%29.png)

**Figure 3.7: Sequence Diagram SD-03: Locker Release by QR Scan (U1)**

**SD-04: Return, Fine, Fault Handling and Predictive Alert (Upgrade U2)** (FR-08, FR-09, FR-10, FR-11, FR-14, FR-16)

![Figure 3.8](../diagrams/Figure%203.8%20SD-04%20Return%20and%20Predictive%20Alert%20%28U2%29.png)

**Figure 3.8: Sequence Diagram SD-04: Return, Fine, Fault and Predictive Alert (U2)**

### 3.2.3 Statecharts

Three statecharts describe the lifecycles that drive the business rules. The extra states beyond the four in the proposal (In Use and Maintenance Due for equipment) support the release process and the predictive module. Equipment states record where the item physically is: Reserved is entered when a technician loads the item into a locker slot for an approved booking, and availability for a future time window is computed by Equipment.isAvailable(start, end) (DD-08). Every transition is labelled event [guard] / action, and the state names are exactly the ENUM values in Section 4.2.

**Equipment statechart** (initial state: Available; final state: Retired)

![Figure 3.9](../diagrams/Figure%203.9%20Statechart%20Equipment.png)

**Figure 3.9: Statechart: Equipment Lifecycle**

**Booking statechart** (initial state: Pending Supervisor; final states: Rejected, Cancelled, Expired, Closed)

![Figure 3.10](../diagrams/Figure%203.10%20Statechart%20Booking.png)

**Figure 3.10: Statechart: Booking Lifecycle**

**Locker slot statechart (Upgrade U1)** (initial state: Locked)

![Figure 3.11](../diagrams/Figure%203.11%20Statechart%20Locker%20Slot%20%28U1%29.png)

**Figure 3.11: Statechart: Locker Slot (U1)**

## 3.3 Design Rationale

### 3.3.1 Choice of Architectural Style

Three styles were compared against the main design concerns: transactional integrity for booking and approval, clear separation of the upgrades, and a size of system that a faculty team can build and maintain.

| Option | Strengths | Weaknesses | Decision |
|---|---|---|---|
| Layered with data-centred repository | Matches interactive, transaction-based use; one consistent database; simple to test layer by layer; each layer can change independently | Shared schema couples subsystems at the data level; a request passes through every layer | Selected |
| Pipe-and-filter | Good for continuous data transformation | Poor fit for user-driven transactions with approval and rollback | Rejected |
| Distributed services (one per subsystem) | Independent deployment and scaling | Distributed transactions for booking and approval, much more deployment effort, unjustified at faculty scale | Rejected |

### 3.3.2 Coupling, Cohesion and Information Hiding

The design applies the ideas of module decomposition and information hiding discussed in Budgen [2] and Parnas [3]: split the system so that each module hides a decision that is likely to change.

| Principle | How it is applied in e-LabRent | Trade-off |
|---|---|---|
| Low coupling | Calls never go upward between layers. Subsystems exchange data through service interfaces, and the dependency table in 3.1.2 contains no circular dependency. Notifications are sent through NotificationService so other subsystems do not know how messages are delivered. | Return processing depends on several subsystems (SS2, SS3, SS5, SS6, SS7, SS8) because one return triggers fines, maintenance and prediction. This coordination is kept inside ReturnService rather than spread across the system. |
| High cohesion | Each subsystem has one purpose: for example, SS3 only handles booking and approval, and SS5 only handles maintenance work. Control classes do one job each (FineService only computes fines). | More small classes to manage; accepted for easier testing and clearer responsibilities. |
| Information hiding | The Locker Controller protocol is hidden behind LockerGateway (adapter pattern). QR token signing and checking is hidden inside PassService. Fine and risk formulas live in FineService and PredictiveEngine, with rates and thresholds stored in the database so they can change without code changes. | An extra indirection for locker calls; accepted because hardware and formulas are the parts most likely to change. |
| Isolation of upgrades | U1 and U2 are separate packages (integration.iot, service.predictive) that plug into existing subsystems through defined operations. | Baseline code must expose a few extension points (for example the status change on Equipment). |

### 3.3.3 Key Design Decisions

| ID | Decision | Reason | Alternative considered |
|---|---|---|---|
| DD-01 | One relational database for all data | Booking, approval and fines need consistent transactions | Separate databases per subsystem (rejected: cross-database consistency) |
| DD-02 | Approval modelled as ordered ApprovalStep records | Gives a full audit trail and allows more levels later | Status flags on Booking only (rejected: loses who decided and when) |
| DD-03 | Equipment status stored on Equipment and driven by events | Fast catalogue queries; one place to enforce the statechart | Compute status from bookings on demand (rejected: slow and complex) |
| DD-04 | QR pass contains a signed token, not personal data | Prevents forgery and keeps personal data out of the code | Plain booking ID in the QR (rejected: guessable) |
| DD-05 | Rates and thresholds held in EquipmentCategory | Administrators can change policy without a software release | Hard-coded constants (rejected: inflexible) |
| DD-06 | Risk score evaluated at each return | Usage hours change only at return, so risk is evaluated on that event rather than by polling. Time-based state changes (pass expiry, overdue, reminders, certificate expiry) are handled separately by SchedulerService (A-15). | Nightly batch job for risk (rejected: delayed alerts) |
| DD-07 | FailureLog used for both fault history and the predictive module | Avoids duplicate fault records | Separate fault report and failure tables (rejected: duplication) |
| DD-08 | Equipment.status records the physical state; Reserved is set when the item is loaded into a locker | One item can hold several approved bookings for different future windows; availability for a window is computed by isAvailable(start, end) | Set Reserved at final approval (rejected: blocks the item for every other time slot) |
| DD-09 | SchedulerService placed in service.booking | It mainly changes booking state and calls NotificationService downward, so dependencies stay acyclic | Place it in service.notification (rejected: service.notification would call service.booking, creating a cycle) |

### 3.3.4 Assumptions Affecting the Design

The design depends on the assumptions in Section 2.6, especially A-04 (approval chain), A-05 (fine policy), A-08 (locker interface), A-10 (predictive thresholds and weights), A-14 (pass window) and A-15 (scheduler interval). Because each assumption is isolated behind a service or stored as a parameter, correcting it later changes data or one component, not the architecture.

# 4.0 Data Design

## 4.1 Data Description

All persistent data is held in one relational database (for example MySQL or PostgreSQL), accessed only through the repository layer. The information domain from the proposal is turned into 20 tables. The model is in third normal form: every non-key attribute depends only on its table's key, and repeated information such as fine rates and thresholds is stored once in EQUIPMENT_CATEGORY.

**How the domain maps to data**

| Information in the proposal | Stored in |
|---|---|
| Booking requests (equipment ID, date, time slot, purpose) | BOOKING |
| Student matric number, supervisor approval forms | STUDENT_PROFILE, APPROVAL_STEP |
| Lab safety training certification | SAFETY_CERTIFICATE |
| Equipment fault logs and maintenance checklists | FAILURE_LOG, MAINTENANCE_TASK, CHECKLIST_ITEM |
| Equipment return barcode scans | EQUIPMENT.asset_barcode, BOOKING.actual_return_at, ACCESS_LOG |
| Equipment states, fine rates, approval rules, thresholds | EQUIPMENT.status, EQUIPMENT_CATEGORY, APPROVAL_STEP |
| Approval confirmation and QR pass (U1) | ACCESS_PASS |
| Locker release and return events (U1) | LOCKER, LOCKER_SLOT, ACCESS_LOG |
| Usage hours and failure frequency (U2) | USAGE_RECORD, FAILURE_LOG, RISK_SCORE, MAINTENANCE_ALERT |

![Figure 4.1](../diagrams/Figure%204.1%20ERD.png)

**Figure 4.1: Entity Relationship Diagram of e-LabRent**

**Relationships and foreign keys**

| Entity A | Relationship | Entity B | Cardinality (A : B) | Foreign key |
|---|---|---|---|---|
| USER | is specialised by | STUDENT_PROFILE | 1 : 0..1 | STUDENT_PROFILE.student_id |
| USER (supervisor) | supervises | STUDENT_PROFILE | 1 : 0..* | STUDENT_PROFILE.supervisor_id |
| STUDENT_PROFILE | holds | SAFETY_CERTIFICATE | 1 : 0..* | SAFETY_CERTIFICATE.student_id |
| STUDENT_PROFILE | makes | BOOKING | 1 : 0..* | BOOKING.student_id |
| EQUIPMENT | is requested in | BOOKING | 1 : 0..* | BOOKING.equipment_id |
| EQUIPMENT_CATEGORY | classifies | EQUIPMENT | 1 : 1..* | EQUIPMENT.category_id |
| LAB | houses | EQUIPMENT | 1 : 0..* | EQUIPMENT.lab_id |
| BOOKING | requires | APPROVAL_STEP | 1 : 2 | APPROVAL_STEP.booking_id |
| USER | decides | APPROVAL_STEP | 1 : 0..* | APPROVAL_STEP.approver_id |
| BOOKING | has | ACCESS_PASS (U1) | 1 : 0..1 | ACCESS_PASS.booking_id |
| BOOKING | incurs | FINE | 1 : 0..1 | FINE.booking_id |
| LAB | contains | LOCKER (U1) | 1 : 0..* | LOCKER.lab_id |
| LOCKER | is divided into | LOCKER_SLOT (U1) | 1 : 1..* | LOCKER_SLOT.locker_id |
| LOCKER_SLOT | records | ACCESS_LOG (U1) | 0..1 : 0..* | ACCESS_LOG.slot_id |
| EQUIPMENT | has | FAILURE_LOG | 1 : 0..* | FAILURE_LOG.equipment_id |
| EQUIPMENT | accumulates | USAGE_RECORD (U2) | 1 : 0..* | USAGE_RECORD.equipment_id |
| BOOKING | produces | USAGE_RECORD (U2) | 1 : 0..1 | USAGE_RECORD.booking_id |
| EQUIPMENT | is scored by | RISK_SCORE (U2) | 1 : 0..* | RISK_SCORE.equipment_id |
| RISK_SCORE | raises | MAINTENANCE_ALERT (U2) | 1 : 0..1 | MAINTENANCE_ALERT.score_id |
| EQUIPMENT | needs | MAINTENANCE_TASK | 1 : 0..* | MAINTENANCE_TASK.equipment_id |
| MAINTENANCE_TASK | contains | CHECKLIST_ITEM | 1 : 0..* | CHECKLIST_ITEM.task_id |
| USER | receives | NOTIFICATION | 1 : 0..* | NOTIFICATION.user_id |
| EQUIPMENT | is stored in | LOCKER_SLOT (U1) | 0..1 : 0..1 | LOCKER_SLOT.equipment_id |
| ACCESS_PASS | is logged in | ACCESS_LOG (U1) | 0..1 : 0..* | ACCESS_LOG.pass_id |
| USER | performs | ACCESS_LOG (U1) | 0..1 : 0..* | ACCESS_LOG.user_id |
| BOOKING | is the context of | FAILURE_LOG | 0..1 : 0..* | FAILURE_LOG.booking_id |
| USER | reports | FAILURE_LOG | 1 : 0..* | FAILURE_LOG.reported_by |
| EQUIPMENT | is warned about by | MAINTENANCE_ALERT (U2) | 1 : 0..* | MAINTENANCE_ALERT.equipment_id |
| USER | acknowledges | MAINTENANCE_ALERT (U2) | 0..1 : 0..* | MAINTENANCE_ALERT.acknowledged_by |
| FAILURE_LOG | triggers | MAINTENANCE_TASK | 0..1 : 0..* | MAINTENANCE_TASK.failure_id |
| MAINTENANCE_ALERT | triggers | MAINTENANCE_TASK | 0..1 : 0..1 | MAINTENANCE_TASK.alert_id |
| USER | is assigned | MAINTENANCE_TASK | 0..1 : 0..* | MAINTENANCE_TASK.assigned_to |

**Integrity rules**

- **No double booking:** a new BOOKING is rejected if another booking for the same equipment has status PENDING_SUPERVISOR, PENDING_TECHNICIAN, APPROVED, ACTIVE or OVERDUE and its time window overlaps (existing start < new end and existing end > new start). The check is repeated inside the insert transaction with the equipment row locked.
- **Bookable item:** EQUIPMENT.status is not UNDER_REPAIR, MAINTENANCE_DUE or RETIRED, and the booking lasts no longer than max_loan_days of its category.

- **Eligibility:** a booking can be created only if the student has a SAFETY_CERTIFICATE with status VALID and expiry_date on or after the booking end date.
- **One pass per booking:** ACCESS_PASS.booking_id is unique; a pass can be issued only when the booking is APPROVED.

- **Approval order:** step 2 may be decided only after step 1 is APPROVED, and only by a user whose role is TECHNICIAN or ADMIN.
- **Fine calculation:** overdue_hours = ceiling of (actual_return_at minus end_datetime) in hours; amount = ceiling(overdue_hours / 24) x fine_rate_per_day.

- **Audit data is never deleted:** APPROVAL_STEP, ACCESS_LOG, FINE and FAILURE_LOG rows are kept for traceability.

## 4.2 Data Dictionary

Entities are listed in alphabetical order. PK is primary key and FK is foreign key. Attributes marked (U1) or (U2) belong to the upgraded features. The methods of every class, with their parameters and return types, are listed alphabetically in Section 4.2.21.

### 4.2.1 ACCESS_LOG

Audit record of every locker event, including denied attempts. (U1)

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| log_id | INT | PK, auto-increment | Unique log entry |
| slot_id | INT | FK to LOCKER_SLOT, NULL | Slot involved (NULL for a return at the desk) |
| pass_id | INT | FK to ACCESS_PASS, NULL | Pass scanned, if any |
| user_id | INT | FK to USER, NULL | User involved, if known |
| event_type | ENUM | LOAD, UNLOAD, RELEASE, RETURN, DENIED, FAULT, RESET | Kind of event |
| result | ENUM | SUCCESS, FAILED | Outcome |
| reason | VARCHAR(100) | NULL | Reason for denial or failure |
| event_time | DATETIME | NOT NULL | When the event happened |

### 4.2.2 ACCESS_PASS

QR pass issued after final approval; one per booking. (U1)

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| pass_id | INT | PK, auto-increment | Unique pass |
| booking_id | INT | FK to BOOKING, UNIQUE, NOT NULL | Booking the pass belongs to |
| qr_token | VARCHAR(128) | UNIQUE, NOT NULL | Signed token encoded in the QR code |
| valid_from | DATETIME | NOT NULL | Start of valid window |
| valid_until | DATETIME | NOT NULL | End of valid window |
| status | ENUM | ACTIVE, USED, EXPIRED, REVOKED | Pass state |
| confirmation_pdf_path | VARCHAR(255) | NOT NULL | Location of the PDF approval confirmation |
| issued_at | DATETIME | NOT NULL | When the pass was issued |

### 4.2.3 APPROVAL_STEP

One level of approval for a booking.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| step_id | INT | PK, auto-increment | Unique step |
| booking_id | INT | FK to BOOKING, NOT NULL | Booking being approved |
| step_order | TINYINT | NOT NULL, 1 or 2 | Position in the chain |
| approver_role | ENUM | SUPERVISOR, TECHNICIAN_ADMIN | Role required to decide |
| approver_id | INT | FK to USER, NULL | User who decided |
| decision | ENUM | PENDING, APPROVED, REJECTED | Decision |
| remarks | VARCHAR(255) | NULL | Approver comments |
| decided_at | DATETIME | NULL | Time of decision |

### 4.2.4 BOOKING

A request to use one equipment item for a time window.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| booking_id | INT | PK, auto-increment | Unique booking |
| student_id | INT | FK to STUDENT_PROFILE, NOT NULL | Borrower |
| equipment_id | INT | FK to EQUIPMENT, NOT NULL | Item requested |
| start_datetime | DATETIME | NOT NULL | Start of use |
| end_datetime | DATETIME | NOT NULL, later than start | Due return time |
| purpose | VARCHAR(255) | NOT NULL | Reason for use |
| status | ENUM | PENDING_SUPERVISOR, PENDING_TECHNICIAN, APPROVED, ACTIVE, OVERDUE, RETURNED, CLOSED, REJECTED, CANCELLED, EXPIRED | Lifecycle state |
| submitted_at | DATETIME | NOT NULL | Submission time |
| released_at | DATETIME | NULL | Time the item was released from the locker (U1); start of usage hours |
| actual_return_at | DATETIME | NULL | Time the return was scanned |
| reminder_sent_at | DATETIME | NULL | Time the return reminder was sent (prevents duplicates) |

### 4.2.5 CHECKLIST_ITEM

One inspection step within a maintenance task.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| item_id | INT | PK, auto-increment | Unique item |
| task_id | INT | FK to MAINTENANCE_TASK, NOT NULL | Parent task |
| description | VARCHAR(200) | NOT NULL | Step to check |
| result | ENUM | PENDING, PASS, FAIL | Outcome |
| remarks | VARCHAR(255) | NULL | Technician notes |

### 4.2.6 EQUIPMENT

A borrowable equipment item.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| equipment_id | INT | PK, auto-increment | Unique item |
| asset_barcode | VARCHAR(40) | UNIQUE, NOT NULL | Barcode used at return |
| name | VARCHAR(100) | NOT NULL | Item name |
| category_id | INT | FK to EQUIPMENT_CATEGORY, NOT NULL | Category |
| lab_id | INT | FK to LAB, NOT NULL | Home laboratory |
| status | ENUM | AVAILABLE, RESERVED, IN_USE, MAINTENANCE_DUE, UNDER_REPAIR, RETIRED | Lifecycle state |
| purchase_date | DATE | NULL | Date of purchase |
| total_usage_hours | DECIMAL(8,1) | NOT NULL, default 0 | Lifetime hours of use (U2) |
| hours_since_service | DECIMAL(8,1) | NOT NULL, default 0 | Hours since last maintenance (U2) |

### 4.2.7 EQUIPMENT_CATEGORY

Rules shared by a group of equipment items.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| category_id | INT | PK, auto-increment | Unique category |
| category_name | VARCHAR(60) | UNIQUE, NOT NULL | Category name |
| fine_rate_per_day | DECIMAL(8,2) | NOT NULL, 0 or more | Late-return fine per day (RM) |
| max_loan_days | TINYINT | NOT NULL, default 7 | Longest allowed booking |
| usage_hour_threshold | INT | NOT NULL, default 100 | Hours that trigger an alert (U2) |
| fault_threshold | INT | NOT NULL, default 3 | Faults in the window that trigger an alert (U2) |
| fault_window_days | INT | NOT NULL, default 30 | Window for counting faults (U2) |

### 4.2.8 FAILURE_LOG

Fault or failure history for an equipment item; used by both the baseline and U2.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| failure_id | INT | PK, auto-increment | Unique failure |
| equipment_id | INT | FK to EQUIPMENT, NOT NULL | Item affected |
| booking_id | INT | FK to BOOKING, NULL | Booking during which the fault arose |
| reported_by | INT | FK to USER, NOT NULL | Reporter |
| description | VARCHAR(255) | NOT NULL | Fault description |
| severity | ENUM | LOW, MEDIUM, HIGH | Seriousness |
| reported_at | DATETIME | NOT NULL | When reported |
| resolved_at | DATETIME | NULL | When resolved |

### 4.2.9 FINE

Penalty for a late return.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| fine_id | INT | PK, auto-increment | Unique fine |
| booking_id | INT | FK to BOOKING, UNIQUE, NOT NULL | Late booking |
| overdue_hours | INT | NOT NULL | Hours past the end time |
| amount | DECIMAL(8,2) | NOT NULL | Fine = overdue days x category rate (RM) |
| status | ENUM | UNPAID, PAID, WAIVED | Payment state |
| computed_at | DATETIME | NOT NULL | When calculated |
| paid_at | DATETIME | NULL | When settled |

### 4.2.10 LAB

A laboratory that holds equipment and lockers.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| lab_id | INT | PK, auto-increment | Unique lab |
| lab_name | VARCHAR(80) | UNIQUE, NOT NULL | Lab name |
| location | VARCHAR(100) | NOT NULL | Building and room |

### 4.2.11 LOCKER

A smart locker unit with a network controller. (U1)

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| locker_id | INT | PK, auto-increment | Unique locker |
| lab_id | INT | FK to LAB, NOT NULL | Lab where installed |
| controller_id | VARCHAR(40) | UNIQUE, NOT NULL | Identifier of the Locker Controller |
| location | VARCHAR(100) | NOT NULL | Physical position |
| status | ENUM | ONLINE, OFFLINE, FAULT | Controller state |

### 4.2.12 LOCKER_SLOT

One compartment of a locker. (U1)

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| slot_id | INT | PK, auto-increment | Unique slot |
| locker_id | INT | FK to LOCKER, NOT NULL | Parent locker |
| slot_no | TINYINT | NOT NULL, unique per locker | Position in the locker |
| status | ENUM | LOCKED, UNLOCKED, OCCUPIED, FAULT | Slot state |
| equipment_id | INT | FK to EQUIPMENT, NULL | Item currently inside |

### 4.2.13 MAINTENANCE_ALERT

Warning raised by the predictive module. (U2)

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| alert_id | INT | PK, auto-increment | Unique alert |
| equipment_id | INT | FK to EQUIPMENT, NOT NULL | Item at risk |
| score_id | INT | FK to RISK_SCORE, UNIQUE, NOT NULL | Score that caused the alert |
| trigger_reason | VARCHAR(150) | NOT NULL | Threshold that was crossed |
| status | ENUM | NEW, ACKNOWLEDGED, SCHEDULED, CLOSED | Alert state |
| created_at | DATETIME | NOT NULL | When raised |
| acknowledged_by | INT | FK to USER, NULL | Technician who acknowledged |

### 4.2.14 MAINTENANCE_TASK

Corrective, preventive or routine maintenance work.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| task_id | INT | PK, auto-increment | Unique task |
| equipment_id | INT | FK to EQUIPMENT, NOT NULL | Item to service |
| failure_id | INT | FK to FAILURE_LOG, NULL | Fault that caused a corrective task |
| alert_id | INT | FK to MAINTENANCE_ALERT, NULL | Alert that caused a preventive task |
| task_type | ENUM | CORRECTIVE, PREVENTIVE, ROUTINE | Kind of work |
| assigned_to | INT | FK to USER, NULL | Technician |
| status | ENUM | OPEN, IN_PROGRESS, COMPLETED, CANCELLED | Task state |
| created_at | DATETIME | NOT NULL | Creation time |
| due_date | DATE | NULL | Planned completion |
| completed_at | DATETIME | NULL | Completion time |

### 4.2.15 NOTIFICATION

Message delivered to a user.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| notification_id | INT | PK, auto-increment | Unique notification |
| user_id | INT | FK to USER, NOT NULL | Recipient |
| type | ENUM | APPROVAL, RETURN_REMINDER, OVERDUE, FINE, MAINTENANCE, LOCKER | Category |
| message | VARCHAR(255) | NOT NULL | Text shown |
| channel | ENUM | IN_APP, EMAIL | Delivery channel |
| is_read | BOOLEAN | NOT NULL, default false | Read flag |
| created_at | DATETIME | NOT NULL | Creation time |

### 4.2.16 RISK_SCORE

Calculated maintenance urgency for an item; one row is written on every evaluation. (U2)

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| score_id | INT | PK, auto-increment | Unique score |
| equipment_id | INT | FK to EQUIPMENT, NOT NULL | Item scored |
| usage_component | DECIMAL(4,2) | NOT NULL, 0 to 1 | U = min(hours / threshold, 1) |
| fault_component | DECIMAL(4,2) | NOT NULL, 0 to 1 | F = min(faults / threshold, 1) |
| score | DECIMAL(5,2) | NOT NULL, 0 to 100 | 100 x (0.5 x U + 0.5 x F) |
| risk_level | ENUM | LOW, MEDIUM, HIGH | Band of the score |
| computed_at | DATETIME | NOT NULL | When calculated |

### 4.2.17 SAFETY_CERTIFICATE

Lab safety training certificate of a student.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| certificate_id | INT | PK, auto-increment | Unique certificate |
| student_id | INT | FK to STUDENT_PROFILE, NOT NULL | Holder |
| certificate_ref | VARCHAR(30) | UNIQUE, NOT NULL | Certificate reference number |
| issue_date | DATE | NOT NULL | Date issued |
| expiry_date | DATE | NOT NULL, after issue date | Date it expires |
| status | ENUM | VALID, EXPIRED, REVOKED | Certificate state |

### 4.2.18 STUDENT_PROFILE

Student-specific data linked to a USER account.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| student_id | INT | PK, FK to USER | Same key as the user account |
| matric_no | VARCHAR(12) | UNIQUE, NOT NULL | Matric number |
| programme | VARCHAR(60) | NOT NULL | Programme of study |
| year_of_study | TINYINT | NOT NULL, 1 to 6 | Year of study |
| supervisor_id | INT | FK to USER, NOT NULL | Assigned supervisor (A-03) |

### 4.2.19 USAGE_RECORD

Hours of use added to an item by one booking. (U2)

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| usage_id | INT | PK, auto-increment | Unique record |
| equipment_id | INT | FK to EQUIPMENT, NOT NULL | Item used |
| booking_id | INT | FK to BOOKING, UNIQUE, NOT NULL | Booking that produced the usage |
| hours_used | DECIMAL(5,1) | NOT NULL, 0 or more | Hours from release to return |
| recorded_at | DATETIME | NOT NULL | When recorded |

### 4.2.20 USER

Account for any person who logs in.

| Attribute | Data type | Constraints | Description |
|---|---|---|---|
| user_id | INT | PK, auto-increment | Unique account |
| full_name | VARCHAR(100) | NOT NULL | Name |
| email | VARCHAR(100) | UNIQUE, NOT NULL | Login and contact email |
| password_hash | VARCHAR(255) | NOT NULL | Salted password hash |
| role | ENUM | STUDENT, SUPERVISOR, TECHNICIAN, ADMIN | Role for access control |
| is_active | BOOLEAN | NOT NULL, default true | Account enabled |
| created_at | DATETIME | NOT NULL | Creation time |

### 4.2.21 Class Operations Dictionary

Operations of all classes in Figures 3.4 and 3.4b, listed alphabetically by class and operation, with typed parameters and return types. Responsibilities are given in the entity-class and control-class tables in Section 3.2.1; Section 5.0 gives the PDL of each operation.

| Class | Operation | Parameters (name : type) | Returns |
|---|---|---|---|
| AccessPass (U1) | generate | booking : Booking | AccessPass |
| AccessPass (U1) | markUsed | none | void |
| AccessPass (U1) | revoke | none | void |
| AccessPass (U1) | verify | token : String, now : DateTime | boolean |
| AdminUI | editCategory | categoryId : int | void |
| AdminUI | manageEquipment | none | void |
| AdminUI | requestReport | month : YearMonth | void |
| ApprovalService | recordDecision | stepId : int, approverId : int, decision : Decision, remarks : String | void |
| ApprovalService | routeRequest | booking : Booking | void |
| ApprovalStep | record | decision : Decision, remarks : String, approver : User | void |
| ApprovalUI | showQueue | none | void |
| ApprovalUI | submitDecision | none | void |
| Booking | advance | newStatus : BookingStatus | void |
| Booking | cancel | none | void |
| Booking | hasConflict | none | boolean |
| Booking | isOverdue | now : DateTime | boolean |
| BookingController | submitBooking | studentId : int, equipmentId : int, start : DateTime, end : DateTime, purpose : String | BookingResult |
| BookingService | cancelBooking | bookingId : int, studentId : int | void |
| BookingService | checkConflict | equipmentId : int, start : DateTime, end : DateTime | boolean |
| BookingService | createBooking | studentId : int, equipmentId : int, start : DateTime, end : DateTime, purpose : String | Booking |
| BookingUI | showCatalogue | filter : Filter | void |
| BookingUI | showStatus | bookingId : int | void |
| BookingUI | submitForm | none | void |
| ChecklistItem | recordResult | result : CheckResult, remarks : String | void |
| EligibilityService | validate | studentId : int, bookingEnd : DateTime | EligibilityResult |
| Equipment | changeStatus | newStatus : EquipmentStatus | void |
| Equipment | isAvailable | start : DateTime, end : DateTime | boolean |
| EquipmentCategory | getFineRate | none | decimal |
| FailureLog | resolve | none | void |
| Fine | markPaid | none | void |
| Fine | waive | none | void |
| FineService | computeFine | bookingId : int | Fine |
| ILockerController (U1) | getStatus | none | LockerStatus |
| ILockerController (U1) | unlock | slotNo : int, commandId : String | Ack |
| LabAdmin | generateReport | type : ReportType, month : YearMonth | Report |
| LabAdmin | manageEquipment | none | void |
| LabAdmin | retireEquipment | equipmentId : int | void |
| LabAdmin | setParameters | categoryId : int | void |
| LabTechnician | decide | stepId : int, decision : Decision, remarks : String | void |
| LabTechnician | loadLockerSlot | slotId : int, bookingId : int | void |
| LabTechnician | logFault | equipmentId : int, description : String, severity : Severity | void |
| LabTechnician | processReturn | barcode : String, condition : Condition | void |
| Locker (U1) | getStatus | none | LockerStatus |
| LockerGateway (U1) | loadSlot | slotId : int, bookingId : int, technicianId : int | void |
| LockerGateway (U1) | logAccess | slotId : int, passId : int, userId : int, eventType : EventType, result : Result, reason : String | void |
| LockerGateway (U1) | onDoorEvent | slotId : int, itemPresent : boolean | void |
| LockerGateway (U1) | readStatus | lockerId : int | LockerStatus |
| LockerGateway (U1) | sendUnlock | slotId : int | boolean |
| LockerGateway (U1) | validateScan | token : String, lockerId : int, slotId : int | ScanResult |
| LockerKioskUI (U1) | onScan | token : String | void |
| LockerKioskUI (U1) | showResult | r : ScanResult | void |
| LockerSlot (U1) | assign | equipmentId : int | void |
| LockerSlot (U1) | setStatus | newStatus : SlotStatus | void |
| MaintenanceAlert (U2) | acknowledge | userId : int | void |
| MaintenanceAlert (U2) | schedule | dueDate : Date | void |
| MaintenanceService | completeTask | taskId : int | void |
| MaintenanceService | countRecentFailures | equipmentId : int, days : int | int |
| MaintenanceService | createTask | equipmentId : int, type : TaskType, failureId : int, alertId : int | MaintenanceTask |
| MaintenanceService | logFault | equipmentId : int, description : String, severity : Severity, reporterId : int | FailureLog |
| MaintenanceService | startTask | taskId : int, technicianId : int | void |
| MaintenanceTask | addChecklistItem | description : String | ChecklistItem |
| MaintenanceTask | complete | none | void |
| MaintenanceTask | start | none | void |
| MaintenanceUI | showDashboard | none | void |
| MaintenanceUI | showRiskDetail | equipmentId : int | void |
| MaintenanceUI | submitChecklist | taskId : int | void |
| Notification | markRead | none | void |
| NotificationService | notify | userId : int, type : NotificationType, message : String | void |
| NotificationService | notifyRole | role : Role, type : NotificationType, message : String | void |
| PassService | buildConfirmationPdf | bookingId : int | String |
| PassService | generatePass | bookingId : int | AccessPass |
| PassService | verifyToken | token : String, now : DateTime | VerifyResult |
| PredictiveEngine (U2) | computeRisk | u : decimal, f : decimal | decimal |
| PredictiveEngine (U2) | evaluate | equipmentId : int | RiskScore |
| PredictiveEngine (U2) | recordUsage | equipmentId : int, bookingId : int, hours : decimal | void |
| ReportService | export | report : Report, format : Format | File |
| ReportService | fineReport | month : YearMonth | Report |
| ReportService | usageReport | month : YearMonth | Report |
| Repository | find… | id : int | Entity |
| Repository | lockEquipmentRow | equipmentId : int | void |
| Repository | save | entity : Entity | void |
| ReturnService | processReturn | barcode : String, condition : Condition, severity : Severity, faultDescription : String, technicianId : int | ReturnResult |
| ReturnUI | onBarcodeScan | barcode : String | void |
| ReturnUI | submitReturn | none | void |
| RiskScore (U2) | classify | none | RiskLevel |
| SafetyCertificate | isValid | onDate : Date | boolean |
| SchedulerService | runTimeEvents | now : DateTime | void |
| Student | cancelBooking | bookingId : int | void |
| Student | submitBooking | equipmentId : int, start : DateTime, end : DateTime, purpose : String | Booking |
| Student | viewFines | none | List<Fine> |
| Supervisor | decide | stepId : int, decision : Decision, remarks : String | void |
| Supervisor | viewApprovalQueue | none | List<ApprovalStep> |
| User | login | email : String, password : String | Session |
| User | logout | none | void |
| User | updateProfile | fullName : String, email : String | void |

# 5.0 Component Design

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

# 6.0 Human Interface Design

## 6.1 Overview of User Interface

e-LabRent is a responsive web application. Every signed-in user sees the same layout: a top bar with the system name and the account, a left navigation menu that lists only the screens the role may use, and a content area. On a phone the menu becomes a scrolling tab strip. Screen IDs (UI-01 to UI-21) are used in the requirements matrix (Section 7.0).

Students book equipment, follow their requests, open the QR pass and see fines. Supervisors see only the approval queue for their own students. Lab technicians approve step 2, load the smart locker (U1), process returns and run maintenance, including predictive alerts (U2). Lab administrators manage equipment, categories, policy parameters, safety certificates and reports. The locker kiosk (UI-12) runs on the locker's own touch screen and needs no login: the QR pass is the credential.

Design rules applied on every screen: status values are shown as coloured badges using the ENUM names of Section 4.2; business-rule errors are shown inside the form with the rule code and a plain-language message (for example CONFLICT or CERTIFICATE_EXPIRED_OR_REVOKED); U1 elements are marked in yellow and U2 elements in blue, matching the diagrams; destructive actions (Cancel, Reject, Retire, Revoke) use a red style; every control is at least 40 px high and works with the keyboard.

The screen images below are taken from the interactive prototype (Appendix B). The top bar of each image also shows the prototype's role switcher and demo clock, which are demonstration aids and not part of the production interface.

**Screen inventory**

| ID | Screen | Used by | Requirements |
|---|---|---|---|
| UI-01 | Login | All | FR-01 |
| UI-02 | Student Dashboard | Student | FR-14 |
| UI-03 | Equipment Catalogue | Student | FR-03, FR-08 |
| UI-04 | Equipment Detail & Availability | Student | FR-03, FR-05 |
| UI-05 | Booking Form | Student | FR-02, FR-04, FR-05 |
| UI-06 | My Bookings / Status Tracker | Student | FR-04, FR-06, FR-08 |
| UI-07 | Approval Confirmation & QR Pass | Student | FR-07, FR-15 |
| UI-08 | My Fines | Student | FR-10 |
| UI-09 | Notification Centre | All | FR-14 |
| UI-10 | Approval Queue | Supervisor, Technician, Admin | FR-06 |
| UI-11 | Request Detail & Decision | Supervisor, Technician, Admin | FR-06 |
| UI-12 | Locker Kiosk (U1) | Student at locker | FR-15 |
| UI-13 | Locker Loading (U1) | Technician | FR-15 |
| UI-14 | Return Processing | Technician | FR-09, FR-10, FR-11 |
| UI-15 | Maintenance Dashboard | Technician | FR-08, FR-12, FR-16 |
| UI-16 | Maintenance Task & Checklist | Technician | FR-11 |
| UI-17 | Equipment Risk Detail (U2) | Technician | FR-16 |
| UI-18 | Equipment Management | Admin | FR-08, FR-17 |
| UI-19 | Categories & Policy Parameters | Admin | FR-17 |
| UI-20 | Safety Certificate Records | Admin | FR-02, FR-17 |
| UI-21 | Monthly Reports | Admin | FR-13 |

## 6.2 Screen Images

Twelve screens cover the main path of each actor and both upgrades. The remaining screens (UI-01, UI-03, UI-04, UI-06, UI-08 to UI-10, UI-18 to UI-20) follow the same layout and can be viewed in the prototype.

![Figure 6.1](images/Figure-6.1.png)

**Figure 6.1: UI-02 Student Dashboard**

![Figure 6.2](images/Figure-6.2.png)

**Figure 6.2: UI-05 Booking Form showing a rejected overlapping request (FR-05)**

![Figure 6.3](images/Figure-6.3.png)

**Figure 6.3: UI-11 Request Detail and Decision (remarks required to reject)**

![Figure 6.4](images/Figure-6.4.png)

**Figure 6.4: UI-07 Approval Confirmation and QR Pass (U1)**

![Figure 6.5](images/Figure-6.5.png)

**Figure 6.5: UI-13 Locker Loading by the lab technician (U1)**

![Figure 6.6](images/Figure-6.6.png)

**Figure 6.6: UI-12 Locker Kiosk after a valid scan (U1)**

![Figure 6.7](images/Figure-6.7.png)

**Figure 6.7: UI-12 Locker Kiosk denying a scan made too early (U1)**

![Figure 6.8](images/Figure-6.8.png)

**Figure 6.8: UI-14 Return Processing with fine and risk score**

![Figure 6.9](images/Figure-6.9.png)

**Figure 6.9: UI-15 Maintenance Dashboard**

![Figure 6.10](images/Figure-6.10.png)

**Figure 6.10: UI-17 Equipment Risk Detail (U2)**

![Figure 6.11](images/Figure-6.11.png)

**Figure 6.11: UI-16 Maintenance Task and Checklist**

![Figure 6.12](images/Figure-6.12.png)

**Figure 6.12: UI-21 Monthly Reports**

## 6.3 Screen Objects and Actions

The tables list the interactive objects of the key screens, the event that triggers each one and the system response, with the Section 5.0 operation that handles it.

**UI-05 Booking Form**

| Object | Type | Action / event | System response |
|---|---|---|---|
| Start, End | Date-time fields | Change value | checkConflict runs at once; a free or held message appears under the form |
| Purpose | Text area | Type text | Required; empty gives PURPOSE_REQUIRED |
| Submit request | Primary button | Click | submitBooking → createBooking: validate, checkConflict, save as PENDING_SUPERVISOR, notify supervisor; errors shown in the form |
| Back | Button | Click | Return to UI-04 without saving |

**UI-11 Request Detail and Decision**

| Object | Type | Action / event | System response |
|---|---|---|---|
| Eligibility, Conflicts | Read-only badges | Screen load | validate and checkConflict results shown to the approver |
| Remarks | Text area | Type text | Stored with the decision; required for Reject |
| Approve | Primary button | Click | recordDecision(APPROVED): step 1 → PENDING_TECHNICIAN; step 2 → APPROVED, generatePass, notify |
| Reject | Red button | Click | recordDecision(REJECTED); REMARKS_REQUIRED if remarks empty; student notified |

**UI-07 Approval Confirmation and QR Pass (U1)**

| Object | Type | Action / event | System response |
|---|---|---|---|
| QR code | Image | Shown at the locker scanner | Encodes nonce and signature only; valid from start −30 min to start +2 h |
| Save as PDF / print | Primary button | Click | buildConfirmationPdf: confirmation with booking, period and approval history |
| Approval history | Table | Screen load | Lists both ApprovalStep rows with approver, time and remarks |

**UI-12 Locker Kiosk (U1)**

| Object | Type | Action / event | System response |
|---|---|---|---|
| Scanner | Camera input | QR presented | validateScan → verifyToken; on success sendUnlock and "Slot nn is open"; otherwise reason code shown |
| Door closed | Door sensor event | Door shut | onDoorEvent: slot LOCKED, kiosk returns to the scan prompt |
| Try again | Button | Click | Clears the message and waits for the next scan |
| Slot grid, access log | Read-only | Every event | Shows LockerSlot status and the latest AccessLog rows |

**UI-14 Return Processing**

| Object | Type | Action / event | System response |
|---|---|---|---|
| Asset barcode | Text field / scanner | Scan or type | Identifies the item; UNKNOWN_BARCODE or NO_ACTIVE_LOAN if invalid |
| Condition | Drop-down | Select Good or Faulty | Faulty makes Severity and Fault description required |
| Process return | Primary button | Click | processReturn: computeFine, recordUsage, evaluate (U2), createTask if faulty; result panel shows fine, risk and new status |

**UI-17 Equipment Risk Detail (U2)**

| Object | Type | Action / event | System response |
|---|---|---|---|
| Equipment | Drop-down | Select item | Shows score, level, u and f components, usage and fault history |
| Acknowledge | Button | Click | Alert NEW → ACKNOWLEDGED, records the technician |
| Schedule preventive task | Primary button | Click | createTask(PREVENTIVE) linked to the alert; alert → SCHEDULED; opens UI-16 |
| Log fault | Button | Click | logFault: saves FailureRecord, item → UNDER_REPAIR, corrective task created |

**UI-16 Maintenance Task and Checklist**

| Object | Type | Action / event | System response |
|---|---|---|---|
| Start task | Primary button | Click | startTask: OPEN → IN_PROGRESS, assigns the technician |
| Pass / Fail | Buttons per item | Click | Records ChecklistItem result |
| Complete task | Primary button | Click | completeTask; CHECKLIST_INCOMPLETE or CHECKLIST_FAILED blocks it; on success hours since service reset, item AVAILABLE, alert CLOSED |

**UI-19 and UI-21 Administration**

| Object | Type | Action / event | System response |
|---|---|---|---|
| Parameter fields | Number inputs | Edit and Save | setParameters; values must be > 0 (INVALID_VALUE); used by the next booking, return and evaluation |
| Month | Drop-down | Select | usageReport and fineReport recomputed for that month |
| Copy CSV / Download CSV | Buttons | Click | export: report rows as CSV |

# 7.0 Requirements Matrix

The functional requirements FR-01 to FR-17 (Section 2.3) come from the IPO specification of Case Study #2 and the approved proposal. The matrix traces each one to its subsystem, classes and operations, behaviour models, data entities, PDL (Section 5.0) and screens (Section 6.0). Every requirement reaches at least one item in each column, every subsystem, package and entity serves at least one requirement, and both upgrades (FR-15, FR-16) appear in data, behaviour and component design.

**Requirements traceability matrix**

| FR | Requirement | Subsystem / package | Classes and operations | Behaviour | Data entities | PDL | Screens |
|---|---|---|---|---|---|---|---|
| FR-01 | Authenticate users and enforce role-based access | SS1 / service.user | User.login, logout | - | USER | 5.7 | UI-01 |
| FR-02 | Validate eligibility (valid safety certificate) | SS1 / service.user | EligibilityService.validate; SafetyCertificate.isValid | SD-01 | SAFETY_CERTIFICATE, STUDENT_PROFILE | 5.1 | UI-05, UI-20 |
| FR-03 | Browse and search the equipment catalogue | SS2 / service.catalog | Equipment.isAvailable | - | EQUIPMENT, EQUIPMENT_CATEGORY, LAB | 5.7 | UI-03, UI-04 |
| FR-04 | Submit and cancel booking requests | SS3 / service.booking | BookingController.submitBooking; BookingService.createBooking, cancelBooking | SD-01; Fig 3.10 | BOOKING, APPROVAL_STEP | 5.1 | UI-05, UI-06 |
| FR-05 | Prevent booking conflicts | SS3 / service.booking | BookingService.checkConflict | SD-01 | BOOKING | 5.1 | UI-04, UI-05 |
| FR-06 | Two-level approval with decisions recorded | SS3 / service.booking | ApprovalService.routeRequest, recordDecision; ApprovalStep.record | SD-02; Fig 3.10 | APPROVAL_STEP, BOOKING | 5.1 | UI-10, UI-11, UI-06 |
| FR-07 | PDF confirmation and QR access pass | SS3 / service.booking | PassService.generatePass, buildConfirmationPdf | SD-02 | ACCESS_PASS | 5.1 | UI-07 |
| FR-08 | Track equipment and booking states automatically | SS2, SS3 | Equipment.changeStatus; Booking.advance; SchedulerService.runTimeEvents | Fig 3.9, Fig 3.10 | EQUIPMENT, BOOKING | 5.1, 5.7 | UI-03, UI-06, UI-15, UI-18 |
| FR-09 | Process returns by barcode | SS4 / service.returns | ReturnService.processReturn | SD-04 | BOOKING, ACCESS_LOG | 5.3 | UI-14 |
| FR-10 | Compute late-return fines | SS4 / service.returns | FineService.computeFine; Fine.markPaid, waive | SD-04 | FINE, EQUIPMENT_CATEGORY | 5.3 | UI-08, UI-14 |
| FR-11 | Log faults and manage maintenance tasks | SS5 / service.maintenance | MaintenanceService.createTask, logFault, startTask, completeTask | SD-04; Fig 3.9 | FAILURE_LOG, MAINTENANCE_TASK, CHECKLIST_ITEM | 5.4 | UI-14, UI-16 |
| FR-12 | Maintenance dashboard | SS5 / service.maintenance | MaintenanceService (queries); MaintenanceUI | - | MAINTENANCE_TASK, FAILURE_LOG, MAINTENANCE_ALERT | 5.4 | UI-15 |
| FR-13 | Monthly usage and fine reports | SS6 / service.notification | ReportService.usageReport, fineReport, export | - | USAGE_RECORD, FINE, BOOKING | 5.6 | UI-21 |
| FR-14 | Notifications and reminders | SS6; SS3 (scheduler) | NotificationService.notify, notifyRole; SchedulerService.runTimeEvents | SD-01 to SD-04 | NOTIFICATION | 5.1, 5.6 | UI-09, UI-02 |
| FR-15 | U1: smart locker release by QR scan | SS7 / integration.iot | LockerGateway.validateScan, sendUnlock, loadSlot, onDoorEvent, readStatus, logAccess; PassService.verifyToken | SD-03; Fig 3.11 | LOCKER, LOCKER_SLOT, ACCESS_PASS, ACCESS_LOG | 5.1, 5.2 | UI-07, UI-12, UI-13 |
| FR-16 | U2: predictive maintenance alerts | SS8 / service.predictive | PredictiveEngine.recordUsage, evaluate, computeRisk; RiskScore.classify; MaintenanceService.countRecentFailures | SD-04; Fig 3.9 | USAGE_RECORD, RISK_SCORE, MAINTENANCE_ALERT, FAILURE_LOG | 5.4, 5.5 | UI-15, UI-17 |
| FR-17 | Administer equipment, categories and parameters | SS2 / service.catalog | LabAdmin.manageEquipment, setParameters, retireEquipment | Fig 3.9 | EQUIPMENT, EQUIPMENT_CATEGORY, LAB | 5.7 | UI-18, UI-19, UI-20 |

# 8.0 Appendices

## Appendix A: Design Verification Test Cases

Test cases derived from the PDL in Section 5.0. They check the business rules and the edge cases of both upgrades and can be run against the prototype (Appendix B) and, later, the implementation.

| ID | FR | Input or precondition | Expected result |
|---|---|---|---|
| TC-01 | FR-02 | Safety certificate expired the day before the booking | Request rejected: CERTIFICATE_EXPIRED_OR_REVOKED |
| TC-02 | FR-05 | APPROVED booking 10:00-12:00 exists; new request 11:00-13:00 | Rejected: CONFLICT |
| TC-03 | FR-05 | Existing booking 10:00-12:00; new request 12:00-14:00 | Accepted (touching windows do not overlap) |
| TC-04 | FR-06 | Technician decides step 2 while step 1 is still PENDING | Rejected: OUT_OF_ORDER |
| TC-05 | FR-06 | Supervisor rejects without remarks | Rejected: REMARKS_REQUIRED |
| TC-06 | FR-15 | QR pass scanned 45 minutes before the booking start | Denied TOO_EARLY; DENIED row in ACCESS_LOG |
| TC-07 | FR-15 | Same pass scanned a second time after release | Denied PASS_USED |
| TC-08 | FR-15 | Controller does not acknowledge the unlock | Slot FAULT, technician notified, booking stays APPROVED |
| TC-09 | FR-10 | Returned 26 hours late; category rate RM5.00 per day | Fine RM10.00, status UNPAID |
| TC-10 | FR-10 | Returned before the end time | No fine created |
| TC-11 | FR-16 | 96.0 h since service + 6.3 h usage; 1 fault in 30 days (thresholds 100 h, 3 faults) | Score 66.67 MEDIUM; alert raised; item MAINTENANCE_DUE |
| TC-12 | FR-16 | Faulty return | Item UNDER_REPAIR, corrective task created and risk re-evaluated |
| TC-13 | FR-11 | Complete a task with one checklist item FAIL | Rejected: CHECKLIST_FAILED; task stays IN_PROGRESS |
| TC-14 | FR-08 | Approved booking not collected by validUntil | Scheduler sets booking EXPIRED and pass EXPIRED |
| TC-15 | FR-13 | Fine report for November | Totals equal the sum of November FINE rows by status |

## Appendix B: Interactive Prototype

Prototype - This is a self contained HTML / CSS / JavaScript file (e-LabRent_Prototype.html) which you can download alongside this document and run in your browser. It has no dependency on an Internet connection nor requires installation of any software beyond a modern web browser to be available (such as Chrome, Firefox, Edge). There is a role switcher at the top of the page for students, supervisors, lab technicians, lab administrators or the locker kiosk. Sample data resides within that file and all the business rules are implemented using identical operation names to those described in section 5.0 (validate, checkConflict, recordDecision, verifyToken, computeFine, evaluate etc.)

This very same prototype comes accompanied by the source code broken out into multiple files (in folder e-LabRent_Prototype_src), comprising an index.html, style sheet (styles.css), and one JavaScript file per subsystem (data.js, booking.js, approval.js, locker.js, returns.js, maintenance.js, predictive.js, reports.js and ui.js, plus a main application script app.js). In both versions of the prototype the sample accounts are able to login with password “demo123”.

Demonstrating: (1) Equipment booking; (2) Two level approval and qr pass; (3) Locker loading & collection (including a denied scan U1); (4) Late return with fine & faulty return; (5) Predictive alert, risk details & maintenance checklist U2; (6) Administrator parameters & monthly reports.

## Appendix C: Team Contribution and Version Log

| Member | Matric no. | Main contribution |
|---|---|---|
| Abdulmajeed Abdullah Ahmed Ba Hadi | AI250042 | Team lead and document editor: Sections 1.0 to 3.1 and 3.3 (introduction, system overview, architecture, design rationale), Section 7.0 requirements matrix, Word formatting, table of contents, version control and change history, final PDF and submission. |
| Ahmed Hail Sagheer Ahmed Al-Wesabi | AI250034 | Behavioural models: use case diagram, sequence diagrams SD-01 to SD-04 and the equipment, booking and locker slot statecharts; Sections 3.2.2 and 3.2.3; consistency check of the diagrams against the data dictionary. |
| Abderehman Idris Jemal | AI250032 | Structural and data models: data flow diagrams, package diagram, class diagrams (Figures 3.4 and 3.4b) and ERD; Section 4.0 data design and data dictionary; Section 5.0 component design (PDL). |
| Falak Junejo | AI250017 | Interactive prototype (HTML, CSS and JavaScript, screens UI-01 to UI-21); Section 6.0 human interface design (screen images, screen objects and actions); Appendix A test cases; Appendix B prototype guide; demonstration backup video. |

All members reviewed the 1st Review feedback, proofread the final document and completed the Peer Evaluation Form. Version history is recorded in the Change History table at the start of this document.
