const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email o password non corrette. Se non hai ancora un account, crealo.",
  email_not_confirmed: "Questo account aspetta ancora la conferma via email.",
  user_already_exists: "Esiste già un account con questa email. Scegli Entra.",
  email_exists: "Esiste già un account con questa email. Scegli Entra.",
  weak_password: "Questa password è troppo semplice. Usane una più lunga.",
  same_password: "È già la tua password attuale.",
  reauthentication_needed: "Per sicurezza esci, accedi di nuovo e riprova.",
  signup_disabled: "Le nuove registrazioni sono chiuse. Chiedi a chi gestisce l'app di riaprirle.",
  otp_disabled: "Non esiste un account con questa email. Scegli Nuovo account.",
  email_address_invalid: "Questo indirizzo email non è valido.",
  email_address_not_authorized: "Il servizio gratuito non può scrivere a questo indirizzo. Usa email e password.",
  over_email_send_rate_limit: "Sono partite troppe email. Riprova tra un'ora oppure usa la password.",
  over_request_rate_limit: "Troppi tentativi. Aspetta qualche minuto e riprova.",
};

export function authMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code ?? "";
  return MESSAGES[code] ?? "Non è andata a buon fine. Controlla la connessione e riprova.";
}
