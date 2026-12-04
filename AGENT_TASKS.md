# AGENT_TASKS.md — KrissDent Imersive Experience

Tot codul este scris. Au mai rămas doar pașii de terminal, care se rulează dintr-un singur click.

## 1. Un singur click (Windows)

Dublu-click pe **`RUN_TONIGHT.cmd`** (în folderul proiectului). Scriptul face, în ordine, și se poate relua oricând:

1. creează `.env.local` cu `AUTH_SECRET` generat și îți deschide Notepad ca să completezi `DATABASE_URL`
   (`postgresql://UTILIZATOR:PAROLA@127.0.0.1:5432/krissdent`; baza trebuie să fie separată de cea Csiki);
2. `node tools/cleanup-csiki.mjs` — șterge fișierele Csiki nefolosite (lista: `tools/delete-list.json`) și mută `COPILOT_INSTRUCTIONS.md` în `.github/copilot-instructions.md`;
3. `npm install`;
4. `node tools/ensure-database.mjs` — creează baza `krissdent` dacă lipsește;
5. `npm run db:generate`;
6. `npm run db:migrate` (aplică și migrațiile `tooth_fairy` și `tooth_settings`);
7. `npm test`;
8. `npm run provision:super-admin` — contul tău (SUPER_ADMIN), îți cere email și parolă;
9. `npm run provision:krissdent` — locația, contactul real, 4 premii de start și contul `admin@krissdent.ro` (VENUE_ADMIN) cu o parolă temporară **afișată o singură dată în terminal**; se schimbă la prima autentificare;
10. `npm run build`.

La final: `npm run dev` → http://localhost:3000.

Dacă un pas dă eroare, scriptul se oprește. Dă agentului (Cursor / Antigravity) textul erorii și cere-i să o repare, apoi rulează din nou scriptul.

## 2. Important pentru agent: codul nu a fost compilat încă

Codul a fost scris fără acces la `npm install`/`next build` (nu a existat terminal sau internet). Regulile de joc au 13 teste care trec. Restul nu a fost compilat. Fișierele scrise ultimele, de verificat primele dacă build-ul dă erori:

- `src/app/(public)/tooth-action.ts`, `src/components/krissdent/*.tsx`, `src/app/(public)/*/page.tsx`
- `src/app/admin/(console)/lucky-wheel/{page.tsx,tooth-actions.ts,win-chance-form.tsx}`, `src/app/admin/(console)/revendicari/*`
- `tools/provision-krissdent.ts`, `tools/ensure-database.mjs`, `tools/cleanup-csiki.mjs`

Reguli: ZERO costuri (vezi `.cursorrules`); repară minimal, nu rescrie. Dacă `cacheComponents: true` cere `<Suspense>` în jurul unei pagini, adaugă-l fără să schimbi comportamentul.

## 3. Verificare vizuală după `npm run dev` (5 minute)

1. `/`, `/gura-zanei-maseluta`, `/vizita-fara-durere`, `/echipa`, `/promotii`, `/contact`, `/confidentialitate`: se deschid, comutatorul RO / EN merge, logo/favicon/ecran de încărcare apar.
2. Joc: introdu un email, atinge un dinte. Premiile de start sunt active, deci poți câștiga; a doua încercare în aceeași zi cu același email spune „deja ai încercat”.
3. Autentifică-te la `/admin/login` cu `admin@krissdent.ro` (parola temporară), schimbă parola. Verifică: `/admin/lucky-wheel` (premii, „Șansa totală de câștig”, statistici), `/admin/revendicari` (introdu codul câștigat, „Acordă premiul”; a doua oară trebuie să refuze), `/admin/events`, `/admin/gallery`, `/admin/videos`, `/admin/contact`.
4. Telefon real (390 px): jocul, meniul, butonul WhatsApp.

## 4. De confirmat cu clinica (nu sunt blocante pentru build)

- **WhatsApp** folosește numărul principal 0723 612 916 (cum ai aprobat); un director public listează 0772 220 725. Se poate schimba din `/admin/contact`.
- **`admin@krissdent.ro`** trebuie să fie o căsuță care funcționează dacă vrei resetare de parolă prin email (SMTP: `docs/password-reset.md`). Alt email: setează `KRISSDENT_OWNER_EMAIL` înainte de `provision:krissdent`.
- **Premiile de start** (consultație gratuită 20 buc, detartraj -20% 15 buc, albire -15% 10 buc, control ortodontic gratuit 10 buc; șansă totală 30%) sunt active imediat. Cristina le confirmă sau le dezactivează înainte de lansarea publică.
- **Texte medicale (ghiduri) și GDPR** sunt texte standard, nu avize juridice/medicale. Medicii și un jurist le validează. Textul GDPR nu include denumirea juridică/CUI (nu sunt publice pe krissdent.ro); se completează în `src/content/krissdent-privacy.ts`. Textele ghidurilor și GDPR se editează în cod, nu din panoul Admin.
- **Logo**: propunere nouă (turcoaz + auriu). Poza echipei arată logo-ul actual al clinicii; clinica aprobă înlocuirea.
- **Hosting**: aplicația salvează poze/clipuri pe disc (`public/media`) și folosește PostgreSQL, deci cere server/VPS (nu serverless). Decizia și costurile sunt ale tale; nimic nu se configurează fără aprobare.

## 5. Limite cunoscute (nu blochează lansarea)

- Animațiile jocului sunt CSS/SVG (fără pachete noi, ca să rămână gratuit și fără dependențe). Dacă vrei `motion` (MIT, gratuit), se adaugă ulterior.
- Panoul Admin păstrează câmpuri HU/IT moștenite din Csiki; completează doar RO și EN. Site-ul public este doar RO/EN.
- Validarea codurilor la recepție se face din `/admin/revendicari` (contul administratorului). Un rol separat „recepție” cu cont propriu nu există încă.
- Au fost șterse (și scoase din `npm test`) testele Csiki care depindeau de conținutul Csiki: `event-record.test.ts`, `gallery-record.test.ts`, `menu-*.test.ts`, `price-amount.test.ts`, `waiter-call.test.ts`. Validatorii de evenimente/galerie rămân în cod; testele lor pot fi rescrise ulterior fără fixture-uri Csiki.
- Modelele Prisma Csiki (mese, apeluri ospătar, produse, prețuri) rămân în schemă, nefolosite, ca să nu se strice migrațiile. Se pot elimina printr-o migrație nouă, nu prin editarea celor aplicate.
