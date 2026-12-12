# Pagination and global filter

Architecture facts behind list screens. To build or fix one, use the `global-filter-pagination`
skill (it routes to `global-filter` and `pagination`); the standards are in
`shared/standards/frontend/pagination.md` and `shared/standards/frontend/global-filter-search.md`.

| File | Covers |
|---|---|
| [global-filter-search-architecture.md](global-filter-search-architecture.md) | The top-bar global search and page filter: components, events, saved filters, backend query shape |
| [pagination-architecture.md](pagination-architecture.md) | `LtPaginationComponent` / `LtPaginatorService`, the `{data, page}` contract and backend paging per service |
