# Gura Zânei Măseluță / Tooth Fairy's Mouth

Joc public: `/gura-zanei-maseluta`. Pacientul introduce emailul sau telefonul și atinge unul dintre cei 9 dinți.

**Reguli (server, `src/app/(public)/tooth-action.ts`, `src/services/tooth-fairy/tooth-draw.ts`)**
- O încercare pe zi pentru fiecare email/telefon (cheie unică în `ToothAttempt`, zi calculată în Europe/Bucharest). Se salvează doar un hash al contactului.
- Rezultatul, premiul, stocul și codul `KD-XXXX-XXXX` se decid pe server, într-o singură tranzacție. Clientul trimite doar contactul și dintele ales.
- Șansa totală de câștig: Admin → Gura Zânei Măseluță → „Șansa totală de câștig” (implicit 30%). Ponderea premiilor împarte acest procent. Un premiu cu stoc 0 rămâne „carie”.
- Cât timp nu există niciun premiu activ, jocul arată „în pregătire” și nu consumă încercarea.

**Admin (Cristina)**
- `/admin/lucky-wheel`: premii (nume RO/EN, descriere, termeni, stoc, pondere, perioadă, imagine), șansa totală, statistici.
- `/admin/revendicari`: validarea codului la recepție. Un cod se acordă o singură dată; fiecare acordare intră în jurnalul de audit.
- Premiile de start se creează de `npm run provision:krissdent` doar dacă jocul nu are premii.
