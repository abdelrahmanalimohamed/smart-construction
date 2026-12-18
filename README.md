# BuildERP – Procurement (React + TypeScript + Vite)

    npm install
    npm run dev      # http://localhost:5173
    npm test         # 6 interaction tests (forms, validation, workflow, WBS tree + import)
    npm run build    # strict type-check + production bundle

Pages: Dashboard, Purchase Requisitions, RFQs, Purchase Orders, Suppliers, Materials, Projects, WBS & Budget,
plus create forms for PR, RFQ, PO, supplier, material, project and WBS element (`src/Forms.tsx`).
State is in-memory (`src/data.ts` seeds it). Replace the `INITIAL` store and the `onSave` handlers in `src/App.tsx`
with API calls to the MariaDB schema when you add a backend.
