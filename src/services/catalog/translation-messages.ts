export const monthlySourceCharacterLimit = 400_000;

export const translationSetupMessage =
  "Traducerea automată nu este configurată. Pe server, setează GOOGLE_CLOUD_PROJECT și GOOGLE_APPLICATION_CREDENTIALS sau TRANSLATION_API_KEY. Pașii sunt în docs/google-cloud-translation.md. Datele de autentificare rămân pe server.";

export type TranslationFailure =
  | "unconfigured"
  | "empty"
  | "failed"
  | "quota"
  | "cloud-quota"
  | "rate"
  | "billing"
  | "disabled"
  | "credential";

export function translationFailureMessage(reason: TranslationFailure, remaining = 0): string {
  switch (reason) {
    case "unconfigured":
      return translationSetupMessage;
    case "empty":
      return "Introdu mai întâi numele sau descrierea în română.";
    case "quota":
      return `Limita aplicației de ${monthlySourceCharacterLimit} caractere sursă pentru luna aceasta a fost atinsă. Mai rămân ${remaining} caractere. Fiecare limbă țintă se numără separat.`;
    case "cloud-quota":
      return "Google Cloud Translation a respins cererea deoarece cota Google este epuizată.";
    case "rate":
      return "Google Cloud Translation limitează cererile. Așteaptă puțin și încearcă din nou.";
    case "billing":
      return "Facturarea Google Cloud nu este activată pentru Cloud Translation. Activeaz-o în Google Cloud Console, apoi încearcă din nou.";
    case "disabled":
      return "Cloud Translation API nu este activat pentru acest proiect Google Cloud.";
    case "credential":
      return "Serverul nu s-a putut autentifica la Google Cloud Translation. Verifică datele de autentificare de pe server. Nu le introduce în browser.";
    case "failed":
      return "Google Cloud Translation nu a returnat o traducere utilizabilă.";
  }
}

export function formatCharacterUsage(used: number): string {
  return `${used} din ${monthlySourceCharacterLimit} caractere sursă folosite în această lună. Fiecare limbă țintă se numără separat.`;
}
