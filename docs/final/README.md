# Final report (Week 14)

- **Live system:** https://nest-crew-moneyflow.lovable.app (example users on the login page; administrator admin@example.com)
- **Application code:** [pp/](../../app) — the generated Lovable repository with its full history
- **Deliverables:** [deliverables/](deliverables) — report (PDF, Word), presentation (PowerPoint, script), final prompt
- **Report sources:** `parts/` (Markdown), `FR_Specification.md` (Appendix A), `use-case-model/` (Appendix B), `design/` (diagram sources and generated tables), `figures/`, `screens/`
- **Evidence:** [`verification_results.md`](verification_results.md); `evaluation/` holds the independent checks written from the specification (run inside `app/` with Vitest)
- **Build the report:** `python3 assemble.py && FBD_DOCGEN=_docgen node _docgen/build.js content.js FBD_Final.docx` (needs the npm packages `docx` and `jszip`)- **Presentation online:** https://docs.google.com/presentation/d/1OPcxET7FQ0-s8hWkaCUDHmMSXthqSYxvx1aHAc4YC24/edit?usp=sharing
