# Reference implementation

Part of the `browser-print-header-footer` skill; read [SKILL.md](../SKILL.md) first.

## Contents

- [10. Reference implementation](#10-reference-implementation)
  - [10a. `printPage()` / `print()` — final shape](#10a-printpage--print--final-shape)
  - [10b. `.scss` — screen vs. print visibility pattern](#10b-scss--screen-vs-print-visibility-pattern)
  - [10c. `.scss` — single-border layout pattern](#10c-scss--single-border-layout-pattern)

## 10. Reference implementation

### 10a. `printPage()` / `print()` — final shape

```ts
print(): void {
  const reportRoot = document.querySelector(
    "app-<selector> .layout-invoice-content",
  ) as HTMLElement;

  if (!reportRoot) {
    window.print();
    return;
  }

  const clone = reportRoot.cloneNode(true) as HTMLElement;

  // Scoped selector — avoids the outer/inner .print-header collision (§6)
  const header = clone.querySelector("app-print-patient-details .print-header");
  const footer = clone.querySelector(".print-footer");
  const headerHtml = header?.outerHTML || "";
  const footerHtml = footer?.outerHTML || "";

  // Remove header, and its now-empty parent wrapper (§5)
  const headerWrapper = header?.parentElement;
  header?.remove();
  if (headerWrapper && !headerWrapper.hasChildNodes()) {
    headerWrapper.remove();
  }
  footer?.remove();

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.width = "1px";
  iframe.style.height = "1px";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  document.body.appendChild(iframe);

  const iframeDocument = iframe.contentDocument;
  if (!iframeDocument) {
    iframe.remove();
    window.print();
    return;
  }

  // Carry over the app's real compiled stylesheets (§3)
  const appStyles: string[] = [];
  document.querySelectorAll('link[rel="stylesheet"]').forEach((lnk) => {
    const href = (lnk as HTMLLinkElement).href;
    if (href) appStyles.push(`<link rel="stylesheet" href="${href}">`);
  });
  document.querySelectorAll("style").forEach((st) => {
    appStyles.push(`<style>${st.innerHTML}</style>`);
  });

  iframeDocument.open();
  iframeDocument.write(`
    <!doctype html>
    <html>
      <head>
        <title></title>
        ${appStyles.join("")}
        <style>
          @page { size: A4; margin: 0; }
          html, body { margin: 0; padding: 0; }
          body { background: #fff; }
          *, *::before, *::after { box-sizing: border-box; }
          /* Neutralize the global _invoice.scss / custom-styles.css hide-everything rule (§4) */
          body *, body { visibility: visible !important; }
          table { width: 100%; border-collapse: collapse; table-layout: fixed; padding: 0 12mm; }
          thead { display: table-header-group; }  /* repeats on every printed page */
          tbody { display: table-row-group; }
          tfoot { display: table-row-group; }
          td { padding: 0; border: 0; vertical-align: top; }
          .layout-invoice-content {
            position: static !important;
            width: 100% !important;
            max-width: none !important;
            padding: 0 0 40mm 0 !important;
            overflow: visible !important;
            box-shadow: none !important;
          }
          .print-header { width: 100%; display: block !important; padding-top: 6mm; padding-bottom: 2mm; margin: 0 !important; }
          .print-header img { width: 100%; max-width: 100%; height: auto; object-fit: contain; }
          .print-footer {
            position: fixed;      /* pinned to bottom of every page, not relying on tfoot repetition alone */
            left: 12mm; right: 12mm; bottom: 12mm; height: 25mm;
            display: flex; align-items: flex-end; justify-content: center; background: #fff;
          }
          .print-footer img { width: 100%; max-width: 100%; max-height: 25mm; object-fit: contain; }
          .print-body { padding-bottom: 40mm !important; }
        </style>
      </head>
      <body>
        <table>
          <thead><tr><td>${headerHtml}</td></tr></thead>
          <tbody><tr><td class="print-body">${clone.innerHTML}</td></tr></tbody>
          <tfoot><tr><td>${footerHtml}</td></tr></tfoot>
        </table>
      </body>
    </html>
  `);
  iframeDocument.close();

  // Wait for injected stylesheets to actually load before printing (§3)
  let hasPrinted = false;
  const printFrame = () => {
    if (hasPrinted) return;
    hasPrinted = true;
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
  };

  const linkEls = Array.from(
    iframeDocument.querySelectorAll('link[rel="stylesheet"]'),
  ) as HTMLLinkElement[];
  let pendingStylesheets = linkEls.length;

  if (pendingStylesheets === 0) {
    setTimeout(printFrame, 300);
  } else {
    const onStylesheetSettled = () => {
      pendingStylesheets -= 1;
      if (pendingStylesheets <= 0) setTimeout(printFrame, 100);
    };
    linkEls.forEach((link) => {
      link.addEventListener("load", onStylesheetSettled, { once: true });
      link.addEventListener("error", onStylesheetSettled, { once: true });
    });
  }

  setTimeout(printFrame, 1500); // hard fallback
  iframe.contentWindow?.addEventListener("afterprint", () => iframe.remove(), { once: true });
}
```

### 10b. `.scss` — screen vs. print visibility pattern

```scss
// Screen: hidden by default
.print-footer {
  display: none;
}

@media print {
  // Print: force visible
  .print-footer {
    display: block !important;
  }
}
```

### 10c. `.scss` — single-border layout pattern

```scss
@media print {
  .border-bluegray-200 {
    page-break-inside: avoid !important;
    overflow: visible !important;      // never clip content (§9a)
    max-height: none !important;
    border: 0 !important;
    border-bottom: 1px solid #e0e0e0 !important;  // divider, not a box
    margin-bottom: 6px !important;
    padding: 6px 0 !important;
  }
  .border-bluegray-200:last-child {
    border-bottom: 0 !important;
  }
  .grid.card {
    border: 1px solid #d9d9d9 !important;  // the one container border
    border-radius: 4px !important;
    padding: 8px !important;
  }
}
```
