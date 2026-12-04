# Instrucțiuni GitHub Copilot — KrissDent Imersive Experience

Context: platformă bilingvă RO/EN pentru clinica stomatologică KrissDent (Sector 6, București). Next.js 16 App Router, React 19, TypeScript strict, Tailwind 4, Prisma 7 + PostgreSQL. Planul complet: `AGENT_TASKS.md`. Regulile detaliate: `.cursorrules` (aceleași se aplică aici).

## Reguli stricte
1. **Zero costuri.** Doar pachete gratuite/open-source. Fără servicii, API-uri sau chei plătite, fără card. Dacă un pas cere bani, oprește-te și notează în `AGENT_TASKS.md` → „De aprobat de Cristian”.
2. **Bilingv RO/EN.** Toate textele vizibile stau în `src/content/krissdent-copy.ts` și `src/content/krissdent-clinic.ts`, în ambele limbi. Nu hardcoda texte în componente.
3. **Date reale.** Nu inventa servicii, prețuri, titluri, recenzii. Sursa: `krissdent-clinic.ts`.
4. **Design Luxury Medical & Calm.** Alb `#FFFFFF`, turcoaz `#0D9488` (`teal`), auriu discret `#D4AF37` (`gold`; pentru text folosește `amber` `#8A6D1A`). Spațiu alb, colțuri rotunjite, animații care respectă `prefers-reduced-motion`, WCAG AA, ținte tactile ≥ 44px.
5. **Joc „Gura Zânei Măseluță”.** Rezultatul se decide doar pe server (`src/app/(public)/tooth-action.ts` + `src/services/tooth-fairy/tooth-draw.ts`). Clientul trimite doar contactul și dintele ales. 1 încercare/zi per email/telefon, se stochează doar hash-ul contactului.
6. **Securitate.** Autorizare pe server. Nu comite `.env*` (doar `.env.example`), parole, hash-uri, `AUTH_SECRET`. Nu loga date personale.
7. **Admin.** `VENUE_ADMIN` (Cristina) editează premii/probabilități, texte RO/EN, poze, promoții, video. `SUPER_ADMIN` (Cristian) rămâne proprietarul platformei.

## Convenții de cod
- TypeScript strict, fără `any`; importuri `@/…`; Server Actions în fișiere `"use server"`.
- Componente publice noi în `src/components/krissdent/`; pagini în `src/app/(public)/`.
- Înainte de modificări Next.js citește `node_modules/next/dist/docs/` (vezi `AGENTS.md`).
- Rulează `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` înainte de commit.
