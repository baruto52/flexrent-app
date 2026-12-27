/**
 * Angaben zum Betreiber für Impressum und Datenschutz.
 * Muss ausgefüllt sein, bevor andere Firmen die App benutzen.
 */
export const operator = {
  name: "",
  address: [] as string[],
  email: "",
  phone: "",
  /** Falls vorhanden, z. B. "DE123456789". */
  vatId: "",
};

export const operatorComplete = !!(operator.name && operator.address.length && operator.email);
