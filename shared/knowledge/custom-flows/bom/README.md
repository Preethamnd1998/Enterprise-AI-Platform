# BOM (Bill of Materials)

A multi-file knowledge base. Start with [bom-functionality.md](bom-functionality.md): it holds
Parts 1–2 and every cross-cutting section, and links each later part.

| File | Covers |
|---|---|
| [bom-functionality.md](bom-functionality.md) | Parts 1–2: BOM configuration (core-service → inventory-service sync over Kafka) and conduction; cross-cutting data model, APIs and open questions |
| [bom-part3-non-stock-indent-consumption.md](bom-part3-non-stock-indent-consumption.md) | Part 3: non-stock items, the pending queue ("indent") and later fulfilment |
| [bom-part4-stock-reduction.md](bom-part4-stock-reduction.md) | Part 4: which service reduces stock, how, and the ledger tables it writes |
| [bom-part5-adding-bom-to-bill.md](bom-part5-adding-bom-to-bill.md) | Part 5: the three billing paths that put BOM items on a bill |
| [bom-part6-casesheet-opd-clinical-integration.md](bom-part6-casesheet-opd-clinical-integration.md) | Part 6: the `app-administration-casesheet` UI and OPD clinical integration |
