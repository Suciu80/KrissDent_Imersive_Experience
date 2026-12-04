import type { PublicLocale } from "@/configuration/brand";

/**
 * Standard information notice for the website and the "Gura Zânei Măseluță" game (GDPR art. 13).
 * It describes only what the code really does. The clinic's legal department/DPO should review it
 * before launch; legal entity name and tax id are not published on krissdent.ro, so they are not invented here.
 */
export type PrivacySection = { heading: string; paragraphs: readonly string[] };
export type PrivacyCopy = { title: string; updated: string; intro: string; sections: readonly PrivacySection[] };

const ro: PrivacyCopy = {
  title: "Informare privind confidențialitatea",
  updated: "Document standard, de revizuit de clinică înainte de lansare.",
  intro:
    "Respectăm Regulamentul (UE) 2016/679 (GDPR). Mai jos explicăm, simplu, ce date folosim pe acest site și în jocul „Gura Zânei Măseluță”.",
  sections: [
    {
      heading: "Cine răspunde de datele tale",
      paragraphs: [
        "Operatorul este clinica KrissDent, Strada Partizanilor nr. 1, Sector 6, București. Ne poți scrie la adresa de email din subsolul paginii sau ne poți suna la numărul afișat în pagina de contact.",
      ],
    },
    {
      heading: "Ce date folosim în joc",
      paragraphs: [
        "Pentru a juca ne dai o adresă de email sau un număr de telefon. Folosim această informație doar ca să verificăm că ai o singură încercare pe zi.",
        "Nu salvăm emailul sau telefonul tău în clar. Păstrăm doar o amprentă criptografică (hash), din care nu se poate reconstitui adresa sau numărul. Păstrăm și ziua încercării, dintele ales, rezultatul și, dacă ai câștigat, premiul și codul tău unic.",
        "Adresa IP este folosită momentan, în memoria serverului, ca protecție împotriva abuzurilor (limitarea numărului de încercări). Nu o salvăm în baza de date a jocului.",
      ],
    },
    {
      heading: "De ce și în ce temei",
      paragraphs: [
        "Participarea la joc este voluntară. Datele sunt folosite pentru a desfășura jocul, a acorda și a evidenția premiile și a preveni abuzurile (interes legitim, art. 6 alin. 1 lit. f GDPR). Nu le folosim pentru reclame sau mesaje comerciale și nu le dăm către terți.",
      ],
    },
    {
      heading: "Cât timp păstrăm datele",
      paragraphs: [
        "Păstrăm înregistrările jocului doar cât este necesar pentru evidența premiilor și pentru statistici interne. Clinica poate șterge periodic înregistrările mai vechi.",
      ],
    },
    {
      heading: "Cookie-uri și date din browser",
      paragraphs: [
        "Site-ul nu folosește cookie-uri de marketing sau de urmărire și nu include instrumente de analiză ale unor terți. Limba aleasă (RO/EN) se poate memora local în browserul tău, ca să nu o alegi de fiecare dată. Cookie-urile de sesiune există doar pentru personalul clinicii care se autentifică în panoul de administrare.",
      ],
    },
    {
      heading: "Drepturile tale",
      paragraphs: [
        "Ai dreptul de acces, rectificare, ștergere, restricționare, portabilitate și opoziție, precum și dreptul de a retrage oricând consimțământul acolo unde se aplică. Fiindcă păstrăm doar o amprentă a contactului tău, pentru a-ți identifica înregistrarea putem avea nevoie să ne spui același email sau telefon și, dacă ai câștigat, codul tău.",
        "Dacă te consideri lezat, poți depune o plângere la Autoritatea Națională de Supraveghere a Prelucrării Datelor cu Caracter Personal (ANSPDCP), www.dataprotection.ro.",
      ],
    },
  ],
};

const en: PrivacyCopy = {
  title: "Privacy notice",
  updated: "Standard text, to be reviewed by the clinic before launch.",
  intro:
    "We follow Regulation (EU) 2016/679 (GDPR). Below we explain, in plain words, what data we use on this website and in the “Tooth Fairy's Mouth” game.",
  sections: [
    {
      heading: "Who is responsible for your data",
      paragraphs: [
        "The controller is the KrissDent clinic, Strada Partizanilor nr. 1, Sector 6, Bucharest. You can write to the email address in the page footer or call the number on the contact page.",
      ],
    },
    {
      heading: "What data we use in the game",
      paragraphs: [
        "To play you give us an email address or a phone number. We use it only to check that you have one attempt per day.",
        "We do not store your email or phone number in clear text. We keep only a cryptographic fingerprint (hash) from which the address or number cannot be recovered. We also keep the day of the attempt, the tooth you chose, the result and, if you won, the prize and your unique code.",
        "Your IP address is used briefly, in the server's memory, as protection against abuse (limiting the number of attempts). We do not save it in the game's database.",
      ],
    },
    {
      heading: "Why, and on what legal basis",
      paragraphs: [
        "Taking part is voluntary. The data is used to run the game, to award and record prizes and to prevent abuse (legitimate interest, Art. 6(1)(f) GDPR). We do not use it for advertising or commercial messages and we do not share it with third parties.",
      ],
    },
    {
      heading: "How long we keep data",
      paragraphs: [
        "We keep game records only as long as needed for prize records and internal statistics. The clinic may delete older records periodically.",
      ],
    },
    {
      heading: "Cookies and browser data",
      paragraphs: [
        "The site uses no marketing or tracking cookies and includes no third-party analytics. Your chosen language (RO/EN) may be remembered locally in your browser so you do not have to choose it every time. Session cookies exist only for clinic staff who sign in to the administration panel.",
      ],
    },
    {
      heading: "Your rights",
      paragraphs: [
        "You have the right of access, rectification, erasure, restriction, portability and objection, and the right to withdraw consent at any time where it applies. Because we keep only a fingerprint of your contact, we may need you to give us the same email or phone number and, if you won, your code, so we can find your record.",
        "If you believe your rights were violated you may lodge a complaint with the Romanian data protection authority (ANSPDCP), www.dataprotection.ro.",
      ],
    },
  ],
};

export const privacyCopy: Record<PublicLocale, PrivacyCopy> = { ro, en };
