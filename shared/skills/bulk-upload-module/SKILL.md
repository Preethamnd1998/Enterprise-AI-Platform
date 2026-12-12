---
name: bulk-upload-module
description: "Adds or debugs an Excel bulk-upload module on the Lifetrenz core upload framework: Spring Batch validation and completion jobs, the temp upload-helper table, error codes and remarks, recheck of invalid rows, and the Angular upload screen, all through ScheduledJobsController and SpringBatchManagementService. Use when asked to add or extend a master-data or RCM upload, or when an upload job is stuck or rows are wrongly marked invalid."
metadata:
  scope: backend-frontend
  stack: "spring-boot, spring-batch, apache-poi, postgresql, angular, primeng"
---

# Bulk upload module

The facts live in two knowledge files; this skill is the procedure.

- Framework: `shared/knowledge/custom-flows/upload/core-upload-framework-architecture.md`
- A full module built on it (RCM): `shared/knowledge/custom-flows/upload/rcm-new-upload.md`

Reference implementation to copy: the **Price Book Assignment** upload.

## Always reuse, never re-create

Reuse `ScheduledJobsController` (the only entry point), `SpringBatchManagementService`,
`ScheduledJobService`, `BatchConfiguration`, the `ScheduledJob` entity, and the `JobStatus` and
`JobEntityType` enums. Never add a second job-tracking table, a new status enum, a separate batch
framework, or an upload endpoint that bypasses `ScheduledJobsController`. Validation reports through
error codes and the `remark` column.

## Workflow

Build in this order, one layer at a time:

```
- [ ] 1. Domain: <Name>UploadHelper entity (temp table) → I<Name>UploadHelperRepository → JobEntityType value
- [ ] 2. DTOs: <Name>ReaderResponseDTO → <Name>JDBCPostDTO → Validated<Name>ItemsPostDTO → RecheckInvalidTemp<Name>ItemsDTO
- [ ] 3. Services: <Name>ImportHelper (POI, 500-row batches) → <Name>Mapper (error codes, Valid/Invalid) → <Name>JobService → step listeners
- [ ] 4. Config: register the validation and completion jobs in BatchConfiguration
- [ ] 5. Controller: add/recheck/list/delete endpoints on ScheduledJobsController; route the type in MasterDataImportServiceImpl
- [ ] 6. Frontend: upload component (copy PackageDrugUploadComponent) → service → error-code constants → API constants → route
- [ ] 7. Test with the upload testing standards (below), then the `testing-fixes` pass
```

| Need | Section of the framework doc |
|---|---|
| File-by-file checklist with paths and method names | [§13 Adding New Upload Module](shared/knowledge/custom-flows/upload/core-upload-framework-architecture.md#13-adding-new-upload-module) |
| Reuse / never-create tables, copy order | [§14 AI Agent Development Guide](shared/knowledge/custom-flows/upload/core-upload-framework-architecture.md#14-ai-agent-development-guide) |
| Components and how a file flows through them | [§3](shared/knowledge/custom-flows/upload/core-upload-framework-architecture.md#3-upload-framework-components), [§4](shared/knowledge/custom-flows/upload/core-upload-framework-architecture.md#4-complete-upload-lifecycle) |
| Job stuck or wrong status | [§8 Job Status Lifecycle](shared/knowledge/custom-flows/upload/core-upload-framework-architecture.md#8-job-status-lifecycle) |
| Rows wrongly invalid | [§9 Validation Framework](shared/knowledge/custom-flows/upload/core-upload-framework-architecture.md#9-validation-framework), [§11 Reverification Flow](shared/knowledge/custom-flows/upload/core-upload-framework-architecture.md#11-reverification-flow) |
| Code rules for upload classes | [§12 Clean Code Standards](shared/knowledge/custom-flows/upload/core-upload-framework-architecture.md#12-clean-code-standards) |

## Testing

- `shared/standards/testing/java-file-upload-testing.md`
- `shared/standards/testing/java-large-data-import-testing.md`
