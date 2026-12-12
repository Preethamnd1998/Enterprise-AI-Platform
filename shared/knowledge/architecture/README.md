# Architecture knowledge

Start with [architecture.md](architecture.md); open the companion file a question needs.

| File | Answers |
|---|---|
| [architecture.md](architecture.md) | Entry point: system shape, service map, UI shells and how they connect |
| [projects.md](projects.md) | Every repository and service: GitLab path, stack, local checkout, status |
| [dependencies.md](dependencies.md) | Which service and library depends on which (verified via the knowledge graph) |
| [environments.md](environments.md) | Branch-to-environment mapping and the code promotion flow |
| [redmine.md](redmine.md) | Redmine projects, status workflow, reading attachments, MR tracking |
| [saga-tracing.md](saga-tracing.md) | Tracing one action end to end with the unified-trace `saga` tool. Its path is pinned by the contract kernel; do not move it |

Running the app locally is a procedure, so it lives in the `running-locally` skill.
