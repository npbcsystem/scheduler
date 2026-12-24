# Scheduler integration

The production base URL is `https://scheduler.npbc.co.ke/api/integration`.
Deploy these code changes before using the added fields and history route.

## Schedule identity and linking

`GET /schedules/current-and-next` returns approved allocations for the upcoming
Saturday and the following Saturday, using `Africa/Nairobi` time. Existing fields
are retained. Each schedule also includes:

| Field | Meaning |
| --- | --- |
| `scheduleId` | Permanent Scheduler allocation ID. Upsert external allocations using this ID. |
| `lecturerId` | Scheduler lecturer ID, equal to `id` in the lecturer feed. |
| `branchId` | Scheduler center ID. |
| `courseId` | Scheduler unit ID. |
| `centerType` | Recorded denomination/group, or null. |
| `programmeId` | Reviewed Workspace programme identifier, or null until mapped. |
| `workspaceCenterId` | Reviewed Workspace center identifier, or null until mapped. |
| `workspaceCourseId` | Reviewed Workspace unit identifier, or null until mapped. |
| `workspaceLevelId` | Reviewed Workspace academic level identifier, or null until mapped. |
| `createdAt`, `updatedAt` | ISO 8601 timestamps for the allocation record, or null if unavailable. |
| `year`, `month`, `week` | Scheduler teaching period. |
| `trainerEmail` | Lecturer email when syntactically valid, otherwise null. |

Reference IDs remain available when a referenced record is missing. Descriptive
fields for that record become null. Store Scheduler IDs as strings and keep them
alongside the corresponding Workspace IDs. Phone numbers and names can change
and shared phone numbers exist in the current data.

Workspace mappings require review. The current Nyeri center has Scheduler ID
`6a68df649b8a798e349d7052`, region Nyeri, and coordinator Mary Ireri. Confirm whether
it maps to DC Nyeri (74), Nyeri P.A.G (204), or Nyeri PEFA (205).

Academic mappings are per Scheduler unit and its level. Store reviewed identifiers
in the Course fields `programmeId`, `workspaceCourseId`, and `workspaceLevelId`.
Store the reviewed center identifier in Branch `workspaceCenterId`. The API returns
null until these fields have been populated. Retain unmapped allocations for review
before creating Workspace academic links.

## History and incremental synchronization

`GET /schedules/history` requires no authentication, matching the public schedule
feed. It returns the latest stored state of allocations, including `DRAFT`,
`APPROVED`, `COMPLETED`, and `CANCELLED`, across all teaching dates.

Optional query parameters:

| Parameter | Meaning |
| --- | --- |
| `from`, `to` | Inclusive teaching-date range, both required together, as YYYY-MM-DD. Maximum difference 366 days. |
| `updatedSince` | Inclusive lower timestamp bound, ISO 8601 with timezone. |
| `updatedUntil` | Inclusive upper timestamp bound. Defaults to the request time. |
| `afterId` | Pagination cursor returned as `nextAfterId`. |
| `limit` | Page size, 1–500, default 100. |

Examples:

```text
/schedules/history?from=2026-11-01&to=2026-12-31&limit=100
/schedules/history?updatedSince=2026-11-01T00%3A00%3A00Z&limit=100
```

The response includes `schedules`, `totalSchedules` (count on this page),
`updatedUntil`, `hasMore`, and `nextAfterId`. Results are ordered by schedule ID.
All timestamps use ISO 8601. Teaching dates are Nairobi calendar dates. A stored
period without a valid Saturday in its month has a null `date` and needs review.

Synchronization procedure:

1. Start with `/schedules/history?limit=100`, without teaching-date filters.
2. Upsert each allocation by `scheduleId` and retain previous imports locally.
3. While `hasMore` is true, request the next page with `afterId=nextAfterId` and
   the same `updatedUntil`, `updatedSince`, and date filters as the first page.
4. After all pages succeed, save the returned `updatedUntil` as the next sync's
   `updatedSince`. Inclusive boundaries can repeat records, so upserts must be
   idempotent. Changes made during paging are eligible for the next sync.
5. Apply explicit `CANCELLED` status as a cancellation. Handle `DRAFT` as a
   withdrawal of approval if that allocation was previously imported as approved.
   Retain completed allocations for reporting. Absence from the current-and-next
   feed carries no cancellation instruction.

For ongoing synchronization, omit `from`/`to` so allocations moved outside a
previous teaching-date range are still returned. Related lecturer/center/course
changes are linked through stable IDs. Schedule `updatedAt` tracks changes to the
schedule record; refresh related catalog/contact data separately.

There is currently no schedule deletion endpoint. Preserve cancellation records
in Scheduler. A future hard-delete feature would require a deletion feed.

## Lecturer feed and remaining data review

- `GET /lecturers` uses Bearer authentication.
- `GET /lecturers/integration` and `GET /lecturers/public` expose the same public
  lecturer list. Existing routes remain available.

Each lecturer has `id`, `updatedAt`, and `dataIssues`. Invalid or missing email
addresses are returned as null. `dataIssues` can contain `INVALID_EMAIL`,
`MISSING_EMAIL`, and `SHARED_PHONE`. These describe data that needs review.

The current records George kinyanjui and dxe have invalid emails. The record david
has no email. The current shared-phone group contains Rev. Michael Waweru, George
kinyanjui, and randowm test. Correct addresses and contact ownership must be
confirmed before updating those records. No replacement addresses have been inferred.
