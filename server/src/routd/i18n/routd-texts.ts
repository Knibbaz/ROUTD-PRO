/**
 * What ROUTD's server says to travellers, per language. Screens and messages
 * for advisers and the admin are Dutch only (docs/routd-pro-ontwerp.md §5); a
 * traveller may use the app in any language, so theirs are here. `RoutdTexts`
 * makes a text missing from one language a type error.
 */
export type RoutdLanguage = 'nl' | 'en';

interface RoutdTexts {
  agencyOnly: string;
  noAssistant: string;
  noMcp: string;
  adviserInJournal: string;
  agencyNotFound: string;
  shareNotFound: string;
  notYours: string;
}

export const ROUTD_TEXTS: Record<RoutdLanguage, RoutdTexts> = {
  nl: {
    agencyOnly:
      "Alleen je reisbureau kan notities, berichten, bestanden en foto's aan deze reis toevoegen. " +
      'Bewaar je eigen verhalen in je dagboek.',
    noAssistant: 'De assistent is niet beschikbaar voor reisbureaus en hun klanten.',
    noMcp: 'MCP is op deze installatie alleen beschikbaar voor de beheerder.',
    adviserInJournal:
      'Een reisadviseur kan niet meekijken in een dagboek van een klant. Deel in plaats daarvan een verhaal met het reisbureau.',
    agencyNotFound: 'Reisbureau niet gevonden.',
    shareNotFound: 'Gedeeld item niet gevonden.',
    notYours: 'Niet gevonden, of niet van jou.',
  },
  en: {
    agencyOnly:
      'Only your travel agency can add notes, messages, files and photos to this trip. ' +
      'Keep your own stories in your journal.',
    noAssistant: 'The assistant is not available to travel agencies and their clients.',
    noMcp: 'On this installation, MCP is only available to the administrator.',
    adviserInJournal: "A travel adviser cannot join a client's journal. Share a story with the travel agency instead.",
    agencyNotFound: 'Travel agency not found.',
    shareNotFound: 'Shared item not found.',
    notYours: 'Not found, or not yours.',
  },
};

/** ROUTD is made for Dutch agencies, so without a choice the language is Dutch; any other choice reads English. */
export function routdLanguage(saved: string | null | undefined): RoutdLanguage {
  return !saved || saved === 'nl' ? 'nl' : 'en';
}
