# KrissDent Imersive Experience

Platformă bilingvă (RO/EN) pentru clinica stomatologică KrissDent, Strada Partizanilor nr. 1, Sector 6, București.
Construită din `Csiki Digital Experience` (Next.js 16, React 19, Tailwind 4, Prisma 7, PostgreSQL). 100% gratuită / open-source.

## Pornire (un click, Windows)
Dublu-click pe **`RUN_TONIGHT.cmd`**. Detalii, verificări și limite: **`AGENT_TASKS.md`**.

Manual, echivalent:
```bash
copy .env.example .env.local          # completează DATABASE_URL și AUTH_SECRET (min. 32 caractere)
node tools/cleanup-csiki.mjs
npm install
node tools/ensure-database.mjs
npm run db:generate
npm run db:migrate
npm test
npm run provision:super-admin         # contul lui Cristian (SUPER_ADMIN)
npm run provision:krissdent           # locația, premiile de start, admin@krissdent.ro (VENUE_ADMIN)
npm run build
npm run dev
```

## Ce conține
- Rute publice: `/`, `/gura-zanei-maseluta`, `/vizita-fara-durere`, `/echipa`, `/promotii`, `/contact`, `/confidentialitate`.
- Admin: `/admin` → Gura Zânei Măseluță (premii, șansă totală), Validare premii la recepție (`/admin/revendicari`), Promoții, Poze, Clipuri, Contact.
- Reguli pentru agenți: `.cursorrules`, `.github/copilot-instructions.md` (creat de scriptul de curățare). Joc: `docs/gura-zanei-maseluta.md`.
- Logo: `public/images/brand/krissdent-logo.svg` (text convertit în contururi), `krissdent-mark.svg`, `src/app/icon.svg` (favicon), `src/app/loading.tsx` (ecran de încărcare).
