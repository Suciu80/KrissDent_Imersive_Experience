/**
 * Real KrissDent data. Source: https://krissdent.ro (read on 2026-12-03) and the clinic team photo.
 * Everything here is a FALLBACK: phone, address, hours and Facebook can be overridden from
 * /admin/contact once the clinic saves them. Open items are listed in AGENT_TASKS.md ("De confirmat").
 */
import type { PublicLocale } from "@/configuration/brand";

export type Localized = Record<PublicLocale, string>;

export const clinic = {
  name: "KrissDent",
  legalHint: "C.M.I. Dr. Panțu Cristiana Mădălina (listed in public directories)",
  foundedYear: 2016,
  website: "https://krissdent.ro",
  address: "Strada Partizanilor nr. 1, Sector 6, București",
  phoneDisplay: "0723 612 916",
  phoneE164: "+40723612916",
  /** Not published on krissdent.ro. Assumed equal to the phone number. To be confirmed by the clinic. */
  whatsappNumber: "40723612916",
  email: "Krissdent2016@gmail.com",
  facebookUrl: "https://www.facebook.com/KrissDent/",
  hours: {
    ro: "Luni – Vineri: 09:00 – 20:00\nSâmbătă – Duminică: Închis",
    en: "Monday – Friday: 9:00 AM – 8:00 PM\nSaturday – Sunday: Closed",
  } satisfies Localized,
  tagline: {
    ro: "Dinți sănătoși, zâmbet sănătos",
    en: "Healthy teeth, healthy smile",
  } satisfies Localized,
  about: {
    ro: "KrissDent este un cabinet stomatologic din Sector 6, București, fondat în 2016. Echipa de medici tratează copii și adulți, cu tratamente moderne, minim invazive, într-un mediu confortabil și sigur.",
    en: "KrissDent is a dental clinic in Sector 6, Bucharest, founded in 2016. Our team treats children and adults with modern, minimally invasive treatments in a comfortable and safe environment.",
  } satisfies Localized,
} as const;

export type Service = { id: string; title: Localized; text: Localized };

export const services: readonly Service[] = [
  {
    id: "implant",
    title: { ro: "Implantologie dentară", en: "Dental implantology" },
    text: { ro: "Implanturi dentare Straumann și Megagen.", en: "Straumann and Megagen dental implants." },
  },
  {
    id: "surgery",
    title: { ro: "Chirurgie orală", en: "Oral surgery" },
    text: { ro: "Extracții, adiții osoase și sinus lift.", en: "Extractions, bone grafts and sinus lift." },
  },
  {
    id: "endo",
    title: { ro: "Endodonție (tratament de canal)", en: "Endodontics (root canal)" },
    text: {
      ro: "Tratament de canal cu lupe de mărire, sistem Reciproc, localizator de apex integrat și izolare optimă.",
      en: "Root canal treatment with magnifying loupes, the Reciproc system, an integrated apex locator and optimal isolation.",
    },
  },
  {
    id: "ortho",
    title: { ro: "Ortodonție", en: "Orthodontics" },
    text: {
      ro: "Aparate dentare fixe și mobile, disjunctoare și gutiere.",
      en: "Fixed and removable appliances, palatal expanders and splints.",
    },
  },
  {
    id: "prosthetics",
    title: { ro: "Protetică dentară", en: "Dental prosthetics" },
    text: {
      ro: "Coroane și punți din zirconiu și ceramică, proteze fixe și mobile personalizate.",
      en: "Zirconia and ceramic crowns and bridges, personalised fixed and removable dentures.",
    },
  },
  {
    id: "perio",
    title: { ro: "Parodontologie", en: "Periodontology" },
    text: { ro: "Tratamente parodontale cu laser.", en: "Laser periodontal treatments." },
  },
  {
    id: "prophylaxis",
    title: { ro: "Profilaxie dentară", en: "Dental prophylaxis" },
    text: {
      ro: "Detartraj și Airflow, periaj profesional, sigilări și fluorizare.",
      en: "Scaling and Airflow, professional brushing, sealants and fluoride treatments.",
    },
  },
  {
    id: "aesthetics",
    title: { ro: "Estetică dentară", en: "Dental aesthetics" },
    text: { ro: "Albire dentară în cabinet și fațete dentare.", en: "In-office teeth whitening and dental veneers." },
  },
];

export type Doctor = { id: string; name: string; role: Localized; bio: Localized | null };

/** Names and specialities as listed on krissdent.ro. The team photo is not labelled, so no name is tied to a face. */
export const doctors: readonly Doctor[] = [
  {
    id: "crang",
    name: "Dr. Cristiana Mădălina Crâng",
    role: {
      ro: "Fondator KrissDent · Medic stomatologie generală, competență în implantologie",
      en: "KrissDent founder · General dentist, competence in implantology",
    },
    bio: {
      ro: "Absolventă a Universității Titu Maiorescu (2006), cu 19 ani de experiență. Se dedică implantologiei, proteticii și endodonției.",
      en: "Graduated from Titu Maiorescu University (2006), with 19 years of experience. Dedicated to implantology, prosthetics and endodontics.",
    },
  },
  {
    id: "dordea",
    name: "Dr. Camelia Dordea",
    role: { ro: "Specialist ortodonție", en: "Orthodontics specialist" },
    bio: null,
  },
  {
    id: "rilea",
    name: "Dr. Roxana Rîlea",
    role: { ro: "Specialist parodontologie și chirurgie parodontală", en: "Periodontology and periodontal surgery specialist" },
    bio: null,
  },
  {
    id: "dumitru",
    name: "Dr. Maria Dumitru",
    role: {
      ro: "Medic chirurg buco-maxilo-facial, implantologie",
      en: "Oral and maxillofacial surgeon, implantology",
    },
    bio: null,
  },
];

export type Guide = {
  id: string;
  title: Localized;
  intro: Localized;
  steps: readonly { title: Localized; text: Localized }[];
};

/** General patient education. Wording must be validated by the clinic's doctors (see AGENT_TASKS.md). */
export const guides: readonly Guide[] = [
  {
    id: "implant",
    title: { ro: "Implant dentar", en: "Dental implant" },
    intro: {
      ro: "Un implant înlocuiește rădăcina unui dinte lipsă. Iată cum decurge, pe scurt.",
      en: "An implant replaces the root of a missing tooth. Here is how it goes, in short.",
    },
    steps: [
      {
        title: { ro: "Consultație și plan", en: "Consultation and plan" },
        text: {
          ro: "Discutăm fără grabă, facem radiografiile necesare și stabilim împreună planul.",
          en: "We talk without rushing, take the necessary X-rays and agree on the plan together.",
        },
      },
      {
        title: { ro: "Anestezie locală", en: "Local anaesthesia" },
        text: {
          ro: "Zona este amorțită. Poți simți presiune, dar nu durere.",
          en: "The area is numbed. You may feel pressure, but not pain.",
        },
      },
      {
        title: { ro: "Montarea implantului", en: "Placing the implant" },
        text: {
          ro: "Implantul, un mic șurub care ține locul rădăcinii, este fixat în os.",
          en: "The implant, a small screw that takes the place of the root, is fixed into the bone.",
        },
      },
      {
        title: { ro: "Vindecare", en: "Healing" },
        text: {
          ro: "Osul se prinde de implant, de obicei în câteva luni. Primești indicații clare pentru acasă.",
          en: "The bone bonds with the implant, usually within a few months. You get clear instructions for home.",
        },
      },
      {
        title: { ro: "Coroana", en: "The crown" },
        text: {
          ro: "După vindecare se așază coroana, iar zâmbetul tău este din nou complet.",
          en: "After healing the crown is placed and your smile is complete again.",
        },
      },
    ],
  },
  {
    id: "whitening",
    title: { ro: "Albire dentară", en: "Teeth whitening" },
    intro: {
      ro: "Albirea în cabinet durează o singură ședință și se face sub supravegherea medicului.",
      en: "In-office whitening takes a single session and is done under the doctor's supervision.",
    },
    steps: [
      {
        title: { ro: "Evaluare și curățare", en: "Check-up and cleaning" },
        text: {
          ro: "Medicul verifică dinții și gingiile, iar suprafața dinților este curățată.",
          en: "The doctor checks your teeth and gums, and the tooth surface is cleaned.",
        },
      },
      {
        title: { ro: "Protejăm gingiile", en: "Protecting the gums" },
        text: {
          ro: "Gingiile sunt acoperite cu un strat protector, ca gelul să ajungă doar unde trebuie.",
          en: "The gums are covered with a protective layer so the gel only touches the teeth.",
        },
      },
      {
        title: { ro: "Gel de albire", en: "Whitening gel" },
        text: {
          ro: "Se aplică gelul, care este activat conform protocolului ales de medic.",
          en: "The gel is applied and activated according to the protocol chosen by the doctor.",
        },
      },
      {
        title: { ro: "După ședință", en: "After the session" },
        text: {
          ro: "Poți avea o sensibilitate ușoară, de obicei trecătoare. Primești sfaturi despre alimentație și îngrijire.",
          en: "You may feel mild sensitivity, usually temporary. You get advice on food and aftercare.",
        },
      },
    ],
  },
  {
    id: "scaling",
    title: { ro: "Detartraj și Airflow", en: "Scaling and Airflow" },
    intro: {
      ro: "Curățarea profesională este una dintre cele mai relaxante vizite la dentist.",
      en: "A professional cleaning is one of the most relaxing dental visits.",
    },
    steps: [
      {
        title: { ro: "Examinare", en: "Examination" },
        text: {
          ro: "Medicul verifică dinții și gingiile și îți spune ce urmează.",
          en: "The doctor checks your teeth and gums and tells you what comes next.",
        },
      },
      {
        title: { ro: "Detartraj", en: "Scaling" },
        text: {
          ro: "Tartrul este îndepărtat cu un instrument cu ultrasunete, blând cu dintele.",
          en: "Tartar is removed with an ultrasonic instrument that is gentle on the tooth.",
        },
      },
      {
        title: { ro: "Airflow și periaj profesional", en: "Airflow and professional brushing" },
        text: {
          ro: "Un jet fin curăță depunerile și coloraturile, apoi dinții sunt lustruiți.",
          en: "A fine jet removes deposits and stains, then the teeth are polished.",
        },
      },
      {
        title: { ro: "Sfaturi de acasă", en: "Tips for home" },
        text: {
          ro: "Afli cum să te speli corect pe dinți ca rezultatul să dureze.",
          en: "You learn how to brush properly so the result lasts.",
        },
      },
    ],
  },
  {
    id: "ortho",
    title: { ro: "Ortodonție", en: "Orthodontics" },
    intro: {
      ro: "Aparatul dentar îndreaptă dinții treptat, cu controale periodice.",
      en: "Braces straighten teeth gradually, with regular check-ups.",
    },
    steps: [
      {
        title: { ro: "Consult și amprente", en: "Consultation and impressions" },
        text: {
          ro: "Specialistul în ortodonție analizează mușcătura și face amprentele necesare.",
          en: "The orthodontist assesses your bite and takes the necessary impressions.",
        },
      },
      {
        title: { ro: "Planul de tratament", en: "Treatment plan" },
        text: {
          ro: "Primești un plan clar: tipul de aparat, durata estimată și pașii.",
          en: "You get a clear plan: the type of appliance, the estimated duration and the steps.",
        },
      },
      {
        title: { ro: "Montarea aparatului", en: "Fitting the appliance" },
        text: {
          ro: "Aparatul este fixat sau adaptat, iar medicul te învață cum să îl îngrijești.",
          en: "The appliance is fitted or adjusted and the doctor shows you how to care for it.",
        },
      },
      {
        title: { ro: "Controale periodice", en: "Regular check-ups" },
        text: {
          ro: "La fiecare control aparatul este ajustat, iar progresul se vede treptat.",
          en: "At each check-up the appliance is adjusted and progress shows gradually.",
        },
      },
    ],
  },
];

export function whatsappHref(number: string, message: string): string {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}
