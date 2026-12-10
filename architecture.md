# Pushkaralu Connect — System Architecture

**Project:** Pushkaralu Connect  
**Purpose:** QR-powered public reporting, incident management and field-resource coordination for Godavari Pushkaralu 2027.

---

# 1. Project Overview

Pushkaralu Connect is a centralized, QR-enabled, crowdsourced incident reporting and operational coordination platform designed for large-scale public gatherings.

The system connects visitors at 500 designated ghats directly with a centralized operations control room and the field departments responsible for responding to problems.

Every ghat is assigned a unique QR code. Scanning the QR code opens a ghat-specific public interface containing information about its facilities, sub-locations, services and emergency assistance options.

Visitors can report problems without creating an account. These reports are transmitted to the central operator dashboard, where incidents are verified, categorized, prioritized and assigned to suitable departments.

Field workers and authorized volunteers receive assignments through their mobile interface and update the progress of their tasks.

The platform creates a continuous operational loop:

**Public → QR Identification → Incident Reporting → Central Coordination → Department Assignment → Field Response → Resolution → Public Status Tracking**

The fundamental objective is to transform scattered public observations into organized, location-specific and actionable operational intelligence.

# 2. Core Objectives

1. Establish a direct communication channel between visitors and central operations.
2. Provide location-specific identification through 500 unique ghat QR codes.
3. Enable reporting without mandatory registration.
4. Identify the exact ghat, zone, facility or sub-location associated with an incident.
5. Automatically route reports to the relevant operational department.
6. Prioritize incidents according to urgency, severity and potential public-safety impact.
7. Allocate workers and volunteers based on availability, skills, workload and proximity.
8. Provide operational visibility through a centralized live dashboard.
9. Track every incident from submission to verified resolution.
10. Maintain a searchable operational history for analysis and future planning.

# 3. System Architecture

The application consists of five major components.

## 3.1 Public QR Reporting System

The public interface is a mobile-first web application. Visitors do not need to install an application or create an account.

Every ghat has a unique QR identity.

The QR code opens the corresponding ghat page and identifies the location automatically.

Example:

- Ghat 001 — Rajahmundry Ghat (demonstration identity)
- Ghat 002 — Ghat 002
- Ghat 003 — Ghat 003
- ...
- Ghat 500 — Ghat 500

Each ghat page contains a structured hierarchy of locations and services.

### Ghat hierarchy

Each ghat can contain:

**A. Zone information**

- Zone A, Zone B, Zone C, etc.
- Entry and exit areas.
- Public gathering areas.
- Designated restricted areas.
- Emergency access routes.

**B. Sanitation facilities**

- Public washrooms.
- Separate accessible washrooms.
- Mobile toilet facilities.
- Toilet maintenance areas.
- Waste collection points.
- Overflow and cleaning complaints.

**C. Crowd-management infrastructure**

- Barricades.
- Entry gates.
- Exit gates.
- Queue-management corridors.
- Blocked passages.
- Damaged barriers.
- Crowd-management assistance requests.

**D. Public utilities**

- Drinking-water stations.
- Water distribution points.
- Food distribution or service points.
- Waste bins.
- Lighting infrastructure.
- Electrical and maintenance infrastructure.

**E. Accessibility assistance**

- Wheelchair assistance.
- Accessible routes.
- Assistance for elderly visitors.
- Assistance for persons with disabilities.
- Stretcher assistance.

**F. Emergency assistance**

- Medical assistance requests.
- Ambulance assistance requests.
- Stretcher requirements.
- Medical-team assistance.
- Emergency access blockage reports.

Each of these categories leads to a specific reporting workflow.

### QR code hierarchy

The initial deployment model uses 500 unique primary QR codes, one for each registered ghat.

Each QR code opens the corresponding ghat's service directory.

Example:

GH-024

- Zone A
  - Washroom 01
  - Washroom 02
  - Drinking-water station 01
  - Barricade Gate 01
  - Accessibility Assistance Point
  - Medical Assistance Point
- Zone B
  - Washroom 03
  - Garbage Collection Point 02
  - Entry Gate 02
  - Exit Gate 02

A visitor can select the relevant facility or sub-location from this directory.

For particularly large or complex ghats, optional additional QR codes can be placed directly on individual facilities. These secondary QR codes identify both the ghat and the precise facility.

This gives the system two levels of location identification:

1. **Ghat-level QR:** Identifies the ghat and provides access to its service directory.
2. **Facility-level QR:** Identifies a specific washroom, water station, gate or assistance point.

QR identifiers should be public, opaque identifiers. They must not contain private credentials or administrative permissions.

# 4. Location Identification and Mapping

Location identification is a central feature of Pushkaralu Connect.

Each registered ghat and facility should have a geographic record.

### Required location information

- Ghat ID.
- Ghat name.
- District.
- Zone.
- Facility ID.
- Facility category.
- Latitude.
- Longitude.
- Address or location description.
- Operational status.
- Nearby reference points.

### Location hierarchy

District → Ghat → Zone → Facility → Incident.

For example:

District: East Godavari  
Ghat: GH-024  
Zone: A  
Facility: Mobile Toilet 02  
Coordinates: Registered latitude and longitude.

When someone scans the associated facility QR code, the system automatically attaches the registered facility location to their complaint.

This avoids requiring visitors to manually enter complex location information.

### Map functionality

The platform uses an interactive map to display:

- All registered ghats.
- Facility locations.
- Drinking-water stations.
- Washrooms.
- Entry and exit gates.
- Medical assistance points.
- Active incidents.
- Assigned field workers or teams, when their authorized location information is available.

Visitors can also use the ghat directory to locate facilities and view coordinates or directions.

The QR-registered location is the default reporting location. Device GPS can optionally improve location precision, but GPS permission must not be compulsory for ordinary reporting.

# 5. Public Reporting Workflow

The public reporting interface should be designed for fast usage under crowded conditions.

### Step 1: Scan QR

The visitor scans a QR code.

The system identifies the ghat and, where applicable, the associated facility.

### Step 2: Select assistance or complaint category

Available options include:

- Toilet cleaning required.
- Toilet overflow or damage.
- Garbage accumulation.
- Drinking-water shortage.
- Water leakage.
- Food or distribution issue.
- Barricade damage.
- Blocked entry or exit.
- Accessibility assistance.
- Wheelchair assistance.
- Stretcher assistance.
- Medical assistance.
- Ambulance assistance.
- General infrastructure repair.
- Other issue.

### Step 3: Provide incident details

The visitor can:

- Add a short description.
- Attach a photograph.
- Confirm the identified facility.
- Submit the report.

The interface should request only essential information.

### Step 4: Generate tracking reference

Each successful submission receives:

- Incident ID.
- Submission time.
- Ghat and facility identity.
- Incident category.
- Current status.
- Secure complaint-tracking token.

Visitors can track their complaints without creating accounts.

# 6. Central Operations Control Room

The central operations dashboard is the core coordination component.

It receives reports from all registered ghats and gives authorized operators a consolidated view of field conditions.

### Main dashboard modules

**A. Overall situation monitoring**

- Total registered ghats.
- Total incoming reports.
- New incidents.
- Verified incidents.
- Assigned incidents.
- Work in progress.
- Resolved incidents.
- High-priority incidents.
- Emergency assistance requests.

**B. Interactive incident map**

The map displays incidents with different visual markers.

- Red: Emergency or critical.
- Orange: High priority.
- Yellow: Normal pending incident.
- Blue: Assigned or in progress.
- Green: Resolved.

The map should support filtering by district, ghat, zone, category, department and status.

**C. Live incident feed**

The dashboard displays incoming reports with:

- Incident ID.
- Ghat name.
- Zone and facility.
- Category.
- Submission time.
- Priority.
- Current status.

**D. Incident details**

Selecting a report opens a detailed panel containing:

- Original report.
- Submitted photographs.
- Registered location and map coordinates.
- Visitor description.
- Priority assessment.
- Related or duplicate reports.
- Assigned department.
- Assignment history.
- Status history.
- Response notes.
- Resolution photograph.

**E. Department monitoring**

The operator can monitor:

- Available workers.
- Assigned workers.
- Workers currently handling tasks.
- Volunteers available for suitable assignments.
- Unassigned incidents.
- Department workload.
- Pending high-priority work.

# 7. Department Routing and Resource Coordination

The platform should route complaints to the appropriate department rather than forwarding every complaint to the same team.

### Department structure

| Incident category | Responsible department |
|---|---|
| Toilet cleaning or overflow | Sanitation department |
| Garbage accumulation | Waste-management team |
| Drinking-water shortage | Water-supply department |
| Food distribution issues | Food and distribution team |
| Barricade damage | Crowd-management / infrastructure team |
| Gate or passage damage | Maintenance team |
| Electrical or lighting failure | Electrical maintenance |
| Wheelchair assistance | Accessibility assistance team |
| Stretcher requirement | Medical assistance team |
| Medical emergency | Authorized medical response team |
| Infrastructure damage | Repair and maintenance team |

The final mapping between complaint categories and departments must be configurable by administrators.

### Assignment workflow

1. A report enters the central operations system.
2. The incident category identifies the suggested department.
3. The system evaluates urgency and priority.
4. The system retrieves workers or volunteers eligible for that task.
5. Eligible resources are ranked by availability, skills, location and workload.
6. The operator reviews the suggested assignment.
7. The operator assigns the incident to a worker or team.
8. The worker receives the assignment.
9. The worker accepts or declines with a reason.
10. The operator can reassign an unaccepted or delayed task.

### Worker selection factors

The resource-matching system should consider:

- Current availability.
- Department and skill qualification.
- Distance from the reported facility.
- Current workload.
- Number of active assignments.
- Estimated travel time, where available.
- Shift availability.
- Volunteer or employee authorization.

For example:

A drinking-water shortage is reported at GH-024, Zone A.

The system identifies the water-supply department, checks its available teams and suggests suitable nearby workers with the lowest current workload.

The operator confirms the assignment.

The system records the assignment and updates the incident status.

**Important:** For the initial implementation, the system should recommend assignments and allow the authorized operator to approve them. It should not automatically dispatch emergency services or make safety-critical decisions without authorized human oversight.

# 8. Priority and Emergency Management

Incidents should not be treated equally.

An emergency assistance request requires a faster and more direct response path than a routine cleaning complaint.

### Proposed priority levels

**P0 — Emergency**

- Suspected life-threatening medical emergency.
- Immediate stretcher or ambulance requirement.
- Serious safety hazards.
- Dangerous obstruction of emergency access.

**P1 — Critical**

- Blocked major evacuation or access route.
- Serious infrastructure failure.
- Major sanitation or utility failure affecting large numbers of visitors.

**P2 — High**

- Water-supply disruption.
- Significant garbage accumulation.
- Damaged barricades requiring prompt attention.
- Accessibility service disruption.

**P3 — Normal**

- Routine cleaning.
- Minor maintenance.
- Non-urgent facility complaints.

### Priority evaluation

The system can use the following factors:

- Incident category.
- Reported severity.
- Potential safety consequences.
- Number of affected people, when known.
- Time waiting for response.
- Number of similar reports.
- Operator verification.

Priority should be assigned using configurable rules and human review.

### Emergency response workflow

1. Visitor selects an emergency or medical assistance option.
2. The interface clearly displays the official emergency contact option, including 112 and the relevant authorized medical contact.
3. The system captures the ghat and registered location.
4. The emergency incident is visibly escalated to the designated medical response operator.
5. The authorized operator contacts and coordinates the appropriate medical team.
6. The assignment is monitored until acknowledged.
7. The operator escalates unanswered requests according to the approved emergency procedure.

Pushkaralu Connect is a coordination and reporting tool. It does not replace official emergency numbers, ambulance services or medical dispatch systems. Actual ambulance dispatch integration requires formal authorization and an operational connection to the responsible service.

# 9. Worker and Volunteer Management

The system should provide an operational directory of workers, employees and registered volunteers.

### Worker profiles

- Worker ID.
- Name or approved identifier.
- Department.
- Skills and qualifications.
- Assigned ghat or operating zone.
- Shift.
- Contact information, accessible only to authorized personnel.
- Availability status.
- Current task.
- Current workload.

### Availability states

- Available.
- Assigned.
- Working.
- Temporarily unavailable.
- Off duty.

Volunteers should only receive tasks appropriate to their training and authorization.

For instance, a volunteer may assist with directions or accessibility support, but should not be assigned medical procedures, ambulance dispatch or hazardous repair work without the necessary authorization.

### Worker mobile interface

Workers should be able to:

- View assigned tasks.
- Accept or decline an assignment.
- View incident location.
- Open navigation.
- Contact the authorized coordinator.
- Mark a task as in progress.
- Add notes.
- Upload a completion photograph.
- Request additional support.
- Mark the task as completed.

An operator or authorized supervisor verifies completion where required.

# 10. Incident Lifecycle

Every complaint follows a controlled lifecycle.

NEW → UNDER REVIEW → VERIFIED → ASSIGNED → ACCEPTED → IN PROGRESS → RESOLVED → CLOSED

Additional states:

- REJECTED: Invalid or inappropriate report, with a recorded reason.
- DUPLICATE: Linked to an existing incident.
- ESCALATED: Requires higher-level attention.
- REOPENED: Problem persists after attempted resolution.

Every state transition should be recorded with:

- Previous status.
- New status.
- Timestamp.
- Actor ID.
- Remarks.
- Relevant photograph or evidence.

A resolved report should not disappear from the database. It remains available for auditing and performance measurement.

# 11. Duplicate Incident Detection

Multiple visitors may report the same problem.

Instead of automatically creating multiple independent assignments, the system should identify potential duplicates using:

- Same ghat.
- Same facility.
- Same incident category.
- Similar descriptions.
- Close submission times.
- Similar photographs, where suitable technology is available.

Potential duplicates should be linked to a primary incident.

The primary incident maintains one operational assignment while recording the additional reports as supporting evidence.

This helps the operator understand how frequently a problem is being observed.

Duplicate detection should initially suggest matches rather than automatically discard reports.

# 12. High-Level Technical Architecture

The project uses a unified web application and a centralized backend.

### Frontend

- React.
- Vite.
- Tailwind CSS.
- React Router.
- Lucide React.
- Leaflet.
- OpenStreetMap.

The frontend contains three interfaces:

1. Public reporting and facility navigation.
2. Operations control-room dashboard.
3. Worker and volunteer dashboard.

### Backend and database

Supabase provides:

- PostgreSQL database.
- Authentication.
- Storage for report photographs.
- Realtime updates.
- Row Level Security.
- Edge Functions for trusted server-side operations.

### Hosting

- Cloudflare Pages for the frontend.
- Supabase hosted services for the backend.

### High-level architecture diagram

```mermaid
flowchart TD
    A[Visitors at 500 Ghats] --> B[500 Unique Ghat QR Codes]
    B --> C[Ghat and Facility Directory]
    C --> D[Public Reporting Interface]
    D --> E[Supabase Backend]

    E --> F[Incident Database]
    E --> G[Image Storage]
    E --> H[Realtime Event System]

    H --> I[Central Operations Dashboard]
    F --> I

    I --> J[Incident Verification and Priority]
    J --> K[Department Routing]
    K --> L[Worker Availability and Resource Matching]
    L --> M[Operator Assignment]

    M --> N[Worker and Volunteer Interface]
    N --> O[Task Progress and Completion Evidence]
    O --> E

    E --> P[Public Complaint Tracking]
    I --> Q[Monitoring and Analytics]
```

# 13. Proposed Database Structure

The initial database should contain the following logical tables.

### 1. districts

Stores district information.

- id
- name
- code

### 2. ghats

Stores all 500 registered ghats.

- id
- ghat_code
- name
- district_id
- latitude
- longitude
- address
- operational_status
- created_at

### 3. zones

Stores the operational zones within each ghat.

- id
- ghat_id
- zone_code
- name
- description

### 4. facilities

Stores all sub-locations and public facilities.

- id
- ghat_id
- zone_id
- facility_code
- facility_name
- facility_type
- latitude
- longitude
- public_qr_identifier
- operational_status

### 5. incidents

Stores submitted complaints and assistance requests.

- id
- incident_code
- facility_id
- ghat_id
- zone_id
- category
- description
- photograph_url
- priority
- status
- tracking_token_hash
- submitted_at
- verified_at
- resolved_at

### 6. departments

Stores responsible service departments.

- id
- department_code
- department_name
- supported_categories
- active_status

### 7. workers

Stores employees and authorized volunteers.

- id
- name
- department_id
- role
- skills
- assigned_zone_id
- availability_status
- current_workload
- contact_information

### 8. assignments

Stores incident assignments.

- id
- incident_id
- worker_id
- department_id
- assigned_by
- assigned_at
- accepted_at
- completed_at
- assignment_status

### 9. incident_updates

Maintains the history of incident changes.

- id
- incident_id
- actor_id
- previous_status
- new_status
- update_description
- photograph_url
- created_at

### 10. qr_registry

Maintains registered QR identities.

- id
- public_qr_identifier
- target_type
- target_id
- ghat_id
- active_status
- created_at

### 11. emergency_escalations

Maintains specially escalated emergency requests.

- id
- incident_id
- escalation_type
- responsible_operator
- acknowledgement_status
- escalation_time
- acknowledgement_time
- contact_action
- outcome

### 12. audit_logs

Records sensitive administrative and operational actions.

- id
- actor_id
- action_type
- entity_type
- entity_id
- timestamp
- details

The database should use proper foreign keys, indexes, constraints and access policies. Exact SQL migrations should be maintained separately under `supabase/migrations/`.

# 14. Security and Access Control

Public reporting and internal operations must use different permission levels.

### Public visitors

- Can submit reports.
- Can upload permitted photographs.
- Can access their own complaint using an unguessable tracking token.
- Cannot view other people's private complaints.
- Cannot assign or resolve incidents.

### Workers and volunteers

- Can view eligible assigned tasks.
- Can update permitted task fields.
- Cannot assign tasks to other workers unless explicitly authorized.
- Cannot access unrelated private records.

### Operators

- Can review and verify incidents.
- Can assign departments and teams.
- Can update incident priorities.
- Can monitor department workload.
- Can escalate unresolved issues.

### Administrators

- Can manage ghats, zones and facility records.
- Can register QR codes.
- Can manage departments and authorized users.
- Can manage system configuration.

Security requirements:

- Enforce Row Level Security in Supabase.
- Never expose service-role credentials in frontend code.
- Use secure tracking tokens.
- Validate uploaded file types and sizes.
- Apply rate limiting and abuse protection to public submissions.
- Keep sensitive personal information to a minimum.
- Maintain administrative and assignment audit logs.

# 15. Realtime Communication

The central operations dashboard should reflect new reports without requiring manual refresh.

Realtime updates should include:

- New incidents.
- Incident verification.
- Priority changes.
- Department assignments.
- Worker acceptance.
- Work progress.
- Resolution.
- Emergency escalation acknowledgement.

Supabase Realtime can deliver these updates to authorized clients.

For high-priority events, the system should also provide a visible alert and acknowledgement workflow so that a notification is not mistaken for a confirmed response.

# 16. Offline and Weak-Network Support

Large gatherings may experience unreliable connectivity.

The public interface should be designed as a lightweight Progressive Web App.

Recommended capabilities:

- Cache the public application shell.
- Keep ghat and facility reference data available where practical.
- Allow draft reports to be stored locally.
- Queue eligible submissions for retry.
- Compress photographs before upload.
- Display whether a report is submitted, pending synchronization or failed.

A visitor must not receive a successful submission confirmation until the backend has actually accepted the report.

Emergency requests must clearly communicate that an offline queued report is not an emergency dispatch. Visitors should be instructed to use the official emergency contact or seek nearby assistance when connectivity is unavailable.

# 17. Operational Analytics

The operations dashboard should provide actionable measurements.

Suggested analytics:

- Total incidents per ghat.
- Reports by category.
- Incidents per zone.
- Reports per hour.
- Average acknowledgement time.
- Average assignment time.
- Average resolution time.
- Number of unresolved reports.
- Department workload.
- Worker task completion.
- Repeat incidents at the same facility.
- Emergency escalation response performance.

Analytics should distinguish between reports submitted, reports verified and incidents actually resolved.

# 18. Suggested Project Folder Structure

```text
pushkaralu-connect/
│
├── public/
│   ├── images/
│   └── demo-qr/
│
├── src/
│   ├── components/
│   │   ├── common/
│   │   ├── map/
│   │   ├── reporting/
│   │   └── dashboard/
│   │
│   ├── pages/
│   │   ├── public/
│   │   ├── operations/
│   │   ├── worker/
│   │   └── admin/
│   │
│   ├── services/
│   │   ├── supabase.js
│   │   ├── incidentService.js
│   │   ├── facilityService.js
│   │   ├── assignmentService.js
│   │   └── notificationService.js
│   │
│   ├── hooks/
│   ├── utils/
│   ├── assets/
│   ├── App.jsx
│   └── main.jsx
│
├── supabase/
│   ├── migrations/
│   └── functions/
│
├── docs/
│
├── .env.example
├── .gitignore
├── package.json
├── README.md
└── architecture.md
```

# 19. Implementation Phases

### Phase 1 — Hackathon MVP

Build the essential end-to-end workflow:

1. Public QR reporting.
2. Ghat and facility identification.
3. Complaint submission without login.
4. Photograph uploads.
5. Operations dashboard.
6. Interactive incident map.
7. Incident verification and department selection.
8. Worker assignment.
9. Worker status updates.
10. Public tracking.

### Phase 2 — Advanced Operational Coordination

Add:

- All 500 ghat records.
- Facility-level QR identification.
- Department-specific dashboards.
- Worker availability management.
- Assignment recommendations.
- Priority and escalation workflows.
- Duplicate incident detection.
- Ghat-level service directories.
- Better analytics.

### Phase 3 — Full Operational Deployment

Subject to government authorization, field validation and infrastructure readiness:

- Verified mapping of all ghats and facilities.
- Integration with authorized medical and emergency services.
- Multilingual interfaces.
- Advanced resource allocation.
- Network-resilient synchronization.
- Operational monitoring and service reliability.
- Auditable department-level performance reporting.

# 20. Important Design Principles

1. **QR-first location identification:** Every ghat and facility should have a registered identity that can be resolved by the backend.
2. **No mandatory visitor registration:** Public reporting should require minimal interaction.
3. **Centralized situational awareness:** Operators should have a consolidated view of all participating ghats.
4. **Department-specific routing:** Incidents must reach the appropriate operational teams.
5. **Human-supervised dispatch:** Automated prioritization and resource recommendations should support authorized operators, not replace emergency decision-making.
6. **Resource-aware assignment:** Worker availability, qualifications, workload and location should influence task allocation.
7. **Closed-loop accountability:** Every assignment should have progress updates and a recorded outcome.
8. **Privacy by design:** Do not collect unnecessary visitor identity or location information.
9. **Resilience:** The system should communicate clearly when network connectivity prevents successful submission.
10. **Scalability through modular design:** The same architecture should support additional public services and locations beyond the initial 500 ghats.

---

# Final Vision

Pushkaralu Connect is intended to function as a distributed public-information network connected to a centralized operational intelligence and coordination platform.

Every registered ghat becomes a location-aware reporting node. Every visitor can contribute ground-level observations. Every report becomes a trackable incident. Every incident can be routed to the responsible department. Every assignment has an accountable response path.

**The larger vision is to connect the public, infrastructure, departments, workers and volunteers into one coordinated operational ecosystem for safer and more responsive mass gatherings.**
