/**
 * Quel jour on est — pour l'autrice, pas pour le serveur.
 *
 * Le tableau de bord se rend côté serveur, et un serveur vit en temps
 * universel. `new Date().toISOString()` y donne donc la date UTC : entre
 * minuit et une heure du matin à Paris, elle est encore la veille. Le
 * calendrier affichait alors « aujourd'hui » sur le mauvais jour, et les
 * mots écrits dans ce créneau se rangeaient à la date précédente.
 *
 * Ces fonctions raisonnent dans le fuseau de l'autrice. Autris s'adresse
 * aux romancières francophones et n'a qu'une langue : l'heure de Paris
 * est donc le repère par défaut, et il tient en une constante — à faire
 * évoluer le jour où le fuseau devra suivre chaque compte.
 */

export const FUSEAU = "Europe/Paris";

/** Le format AAAA-MM-JJ dans le fuseau voulu. */
const FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: FUSEAU,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** La date d'un instant, telle qu'on la lit à Paris. */
export function jourIso(instant: Date = new Date()): string {
  return FORMAT.format(instant);
}

/** La même, décalée de `jours` (négatif pour remonter le temps). */
export function jourIsoDecale(jours: number, instant: Date = new Date()): string {
  const d = new Date(instant);
  d.setUTCDate(d.getUTCDate() + jours);
  return jourIso(d);
}

/** Les champs année / mois / jour, tels qu'on les lit à Paris. */
export function partiesDuJour(instant: Date = new Date()): {
  annee: number;
  mois: number; // 1 à 12
  jour: number;
} {
  const [annee, mois, jour] = jourIso(instant).split("-").map(Number);
  return { annee, mois, jour };
}

/** Le premier et le dernier jour du mois en cours, à Paris. */
export function bornesDuMois(instant: Date = new Date()): {
  debut: string;
  fin: string;
} {
  const { annee, mois } = partiesDuJour(instant);
  const mm = String(mois).padStart(2, "0");
  // Le 0e jour du mois suivant est le dernier du mois courant. On passe
  // par UTC pour que le calcul ne dépende pas du fuseau du serveur.
  const dernier = new Date(Date.UTC(annee, mois, 0)).getUTCDate();
  return {
    debut: `${annee}-${mm}-01`,
    fin: `${annee}-${mm}-${String(dernier).padStart(2, "0")}`,
  };
}

/** Le lundi de la semaine en cours, à Paris. */
export function lundiDeLaSemaine(instant: Date = new Date()): string {
  // On part du jour local, reconstruit à midi UTC pour qu'aucun décalage
  // de fuseau ne fasse basculer la date pendant le calcul.
  const [a, m, j] = jourIso(instant).split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1, j, 12));
  const depuisLundi = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - depuisLundi);
  return d.toISOString().slice(0, 10);
}

/** Un jour décalé par rapport à aujourd'hui, à Paris. */
export function jourDecaleDAujourdhui(
  jours: number,
  instant: Date = new Date(),
): string {
  const [a, m, j] = jourIso(instant).split("-").map(Number);
  const d = new Date(Date.UTC(a, m - 1, j, 12));
  d.setUTCDate(d.getUTCDate() + jours);
  return d.toISOString().slice(0, 10);
}
