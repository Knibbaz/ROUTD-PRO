/**
 * The demo trip ROUTD shows travel agencies: "10 dagen Toscane & Cinque
 * Terre", 15 to 24 May 2027. Pure data, so the seeder is about how it is written
 * and this file about what is in it. The texts are Dutch and in the voice of a
 * travel adviser; `{agency}` and `{emergency}` are filled in per account.
 *
 * Every booking is fictitious and says so ("Demo …", "BV-DEMO-…"): this trip is
 * on screen at a fair, where nobody may take it for a real reservation.
 */

/** A name of one of the categories every instance is seeded with. */
type DemoCategory = 'Hotel' | 'Restaurant' | 'Attraction' | 'Transport' | 'Nature' | 'Beach' | 'Other';

export interface DemoStop {
  name: string;
  lat: number;
  lng: number;
  address: string;
  category: DemoCategory;
  description?: string;
  start?: string;
  end?: string;
}

export interface DemoNote {
  text: string;
  time?: string;
  icon?: string;
  /** Under the day's stops instead of above them. */
  atEnd?: boolean;
}

export interface DemoDay {
  title: string;
  stops: DemoStop[];
  notes: DemoNote[];
}

export interface DemoStay {
  place: DemoStop;
  /** Day numbers, 1-based: the night of arrival and the day of departure. */
  fromDay: number;
  toDay: number;
  checkIn: string;
  checkOut: string;
  reference: string;
  note: string;
}

export interface DemoPoint {
  name: string;
  code: string | null;
  lat: number;
  lng: number;
  timezone: string;
}

export interface DemoTransport {
  type: 'flight' | 'car';
  title: string;
  reference: string;
  from: DemoPoint;
  to: DemoPoint;
  fromDay: number;
  toDay: number;
  departs: string;
  arrives: string;
  note: string;
  metadata?: { airline: string; flight_number: string };
}

const AMS: DemoPoint = {
  name: 'Amsterdam Schiphol',
  code: 'AMS',
  lat: 52.3105,
  lng: 4.7683,
  timezone: 'Europe/Amsterdam',
};
const FLR: DemoPoint = { name: 'Florence Peretola', code: 'FLR', lat: 43.81, lng: 11.2051, timezone: 'Europe/Rome' };
const PSA: DemoPoint = {
  name: 'Pisa Galileo Galilei',
  code: 'PSA',
  lat: 43.6839,
  lng: 10.3927,
  timezone: 'Europe/Rome',
};

export const DEMO_TRIP = {
  title: '10 dagen Toscane & Cinque Terre',
  description: 'Florence, Siena, de Val d’Orcia en de Cinque Terre. Voorbeeldreis: alle boekingen zijn fictief.',
  startDate: '2027-05-15',
  endDate: '2027-05-24',
  currency: 'EUR',
} as const;

export const DEMO_DAYS: readonly DemoDay[] = [
  {
    title: 'Aankomst in Florence',
    stops: [
      {
        name: 'Mercato Centrale',
        lat: 43.7766,
        lng: 11.2531,
        address: 'Piazza del Mercato Centrale, Firenze',
        category: 'Restaurant',
        description: 'Overdekte markt met eetkraampjes op de eerste verdieping.',
        start: '18:30',
        end: '20:00',
      },
    ],
    notes: [
      {
        icon: '👋',
        text: 'Welkom in Toscane! In deze app staat jullie hele reis: dagplanning, kaart en boekingen. Is er onderweg iets? Bel ons noodnummer {emergency}. Veel plezier, groet van {agency}!',
      },
      {
        icon: '🍝',
        time: '18:30',
        atEnd: true,
        text: 'Eerste avond rustig aan: op de Mercato Centrale kiest iedereen zelf iets en eten jullie samen aan één tafel.',
      },
    ],
  },
  {
    title: 'Duomo en Uffizi',
    stops: [
      {
        name: 'Galleria degli Uffizi',
        lat: 43.7678,
        lng: 11.2553,
        address: 'Piazzale degli Uffizi, Firenze',
        category: 'Attraction',
        start: '09:00',
        end: '12:00',
      },
      {
        name: 'Duomo di Firenze',
        lat: 43.7731,
        lng: 11.256,
        address: 'Piazza del Duomo, Firenze',
        category: 'Attraction',
        start: '14:00',
        end: '16:00',
      },
    ],
    notes: [
      {
        icon: '🎟️',
        text: 'Uffizi en koepel werken met tijdsloten, dus die moet je vooraf reserveren. Wees een kwartier van tevoren bij de ingang.',
      },
    ],
  },
  {
    title: 'Ponte Vecchio, Oltrarno en zonsondergang',
    stops: [
      {
        name: 'Ponte Vecchio',
        lat: 43.768,
        lng: 11.2531,
        address: 'Ponte Vecchio, Firenze',
        category: 'Attraction',
        start: '10:00',
        end: '10:45',
      },
      {
        name: 'Oltrarno: Piazza Santo Spirito',
        lat: 43.7667,
        lng: 11.2482,
        address: 'Piazza Santo Spirito, Firenze',
        category: 'Other',
        description: 'Ambachtelijke werkplaatsen en terrasjes, minder druk dan de overkant.',
        start: '11:00',
        end: '14:00',
      },
      {
        name: 'Piazzale Michelangelo',
        lat: 43.7629,
        lng: 11.265,
        address: 'Piazzale Michelangelo, Firenze',
        category: 'Nature',
        start: '19:45',
        end: '21:00',
      },
    ],
    notes: [
      {
        icon: '🌇',
        time: '19:45',
        text: 'Wees ruim voor zonsondergang boven: de treden zitten snel vol. Neem iets te drinken mee.',
      },
    ],
  },
  {
    title: 'Door de Chianti naar Siena',
    stops: [
      {
        name: 'Greve in Chianti',
        lat: 43.5847,
        lng: 11.3178,
        address: 'Piazza Giacomo Matteotti, Greve in Chianti',
        category: 'Other',
        description: 'Driehoekig marktplein met wijnwinkels en een goede slager.',
        start: '11:00',
        end: '13:30',
      },
    ],
    notes: [
      {
        icon: '🚗',
        time: '09:00',
        text: 'Huurauto ophalen in Florence. Neem rijbewijs en creditcard mee. Let op de ZTL (verkeersvrije zone): rijd de oude binnenstad niet in, daar staan camera’s.',
      },
      { icon: '🍇', text: 'Volg de SR222, de Chiantigiana. Mooier dan de snelweg en niet veel langer.' },
    ],
  },
  {
    title: 'Siena',
    stops: [
      {
        name: 'Piazza del Campo',
        lat: 43.3184,
        lng: 11.3316,
        address: 'Piazza del Campo, Siena',
        category: 'Attraction',
        start: '10:00',
        end: '12:00',
      },
      {
        name: 'Duomo di Siena',
        lat: 43.3177,
        lng: 11.3289,
        address: 'Piazza del Duomo, Siena',
        category: 'Attraction',
        start: '14:00',
        end: '16:00',
      },
    ],
    notes: [{ icon: '🅿️', text: 'Parkeer buiten de muren en loop naar binnen; in het centrum mag je niet rijden.' }],
  },
  {
    title: 'Val d’Orcia',
    stops: [
      {
        name: 'Pienza',
        lat: 43.0766,
        lng: 11.679,
        address: 'Piazza Pio II, Pienza',
        category: 'Other',
        description: 'Renaissancestadje, bekend om de pecorino.',
        start: '10:00',
        end: '12:00',
      },
      {
        name: 'Montalcino',
        lat: 43.055,
        lng: 11.4895,
        address: 'Fortezza, Montalcino',
        category: 'Restaurant',
        description: 'Proeverij van Brunello in of rond het fort.',
        start: '13:00',
        end: '15:00',
      },
      {
        name: 'San Quirico d’Orcia (fotostop)',
        lat: 43.0583,
        lng: 11.605,
        address: 'San Quirico d’Orcia',
        category: 'Nature',
        description: 'De bekende cipressen liggen net buiten het dorp.',
        start: '16:00',
        end: '16:45',
      },
    ],
    notes: [{ icon: '📸', text: 'Het mooiste licht voor de cipressen is aan het eind van de middag.' }],
  },
  {
    title: 'Via Lucca naar Levanto',
    stops: [
      {
        name: 'Stadsmuren van Lucca',
        lat: 43.8388,
        lng: 10.5039,
        address: 'Porta San Pietro, Lucca',
        category: 'Attraction',
        description: 'Ruim vier kilometer wandelen of fietsen bovenop de muur.',
        start: '11:30',
        end: '14:00',
      },
    ],
    notes: [
      { icon: '🚲', text: 'Bij de poorten huur je een fiets; in een half uur ben je de hele muur rond.' },
      {
        icon: '🔑',
        time: '18:00',
        atEnd: true,
        text: 'Huurauto inleveren in Levanto, met volle tank. Daarna alles per trein en te voet.',
      },
    ],
  },
  {
    title: 'Cinque Terre: Monterosso en Vernazza',
    stops: [
      {
        name: 'Monterosso al Mare',
        lat: 44.1456,
        lng: 9.654,
        address: 'Monterosso al Mare',
        category: 'Beach',
        start: '09:30',
        end: '12:00',
      },
      {
        name: 'Vernazza',
        lat: 44.135,
        lng: 9.6829,
        address: 'Vernazza',
        category: 'Other',
        start: '14:00',
        end: '17:00',
      },
    ],
    notes: [
      {
        icon: '🥾',
        text: 'Koop de Cinque Terre Card op het station van Levanto. Het kustpad tussen Monterosso en Vernazza duurt ongeveer twee uur; draag stevige schoenen. Check ’s ochtends of het pad open is.',
      },
    ],
  },
  {
    title: 'Manarola en Riomaggiore',
    stops: [
      {
        name: 'Manarola',
        lat: 44.1069,
        lng: 9.729,
        address: 'Manarola',
        category: 'Other',
        start: '10:00',
        end: '13:00',
      },
      {
        name: 'Riomaggiore',
        lat: 44.099,
        lng: 9.7376,
        address: 'Riomaggiore',
        category: 'Other',
        start: '14:00',
        end: '18:00',
      },
    ],
    notes: [{ icon: '🚆', text: 'De trein tussen de dorpen rijdt vaak; een paar minuten per rit.' }],
  },
  {
    title: 'Toren van Pisa en naar huis',
    stops: [
      {
        name: 'Toren van Pisa',
        lat: 43.723,
        lng: 10.3966,
        address: 'Piazza del Duomo, Pisa',
        category: 'Attraction',
        start: '12:00',
        end: '14:30',
      },
    ],
    notes: [
      {
        icon: '🧳',
        time: '09:00',
        text: 'Trein van Levanto naar Pisa Centrale. Bagage kan in een depot bij het station; vanaf daar is het kort naar het vliegveld.',
      },
      { icon: '💛', atEnd: true, text: 'Goede thuisreis! We horen graag wat jullie het mooist vonden.' },
    ],
  },
];

export const DEMO_STAYS: readonly DemoStay[] = [
  {
    place: {
      name: 'Hotel Demo Firenze',
      lat: 43.775,
      lng: 11.248,
      address: 'Bij Santa Maria Novella, Firenze',
      category: 'Hotel',
    },
    fromDay: 1,
    toDay: 4,
    checkIn: '15:00',
    checkOut: '11:00',
    reference: 'BV-DEMO-HOTEL-FLR',
    note: 'Voorbeeldboeking. Ontbijt inbegrepen.',
  },
  {
    place: {
      name: 'Agriturismo Demo Le Colline',
      lat: 43.345,
      lng: 11.295,
      address: 'Buiten Siena',
      category: 'Hotel',
    },
    fromDay: 4,
    toDay: 7,
    checkIn: '16:00',
    checkOut: '10:00',
    reference: 'BV-DEMO-AGRI-SIENA',
    note: 'Voorbeeldboeking. Zwembad en diner op verzoek.',
  },
  {
    place: {
      name: 'Appartement Demo Levanto',
      lat: 44.17,
      lng: 9.612,
      address: 'Centrum, Levanto',
      category: 'Hotel',
    },
    fromDay: 7,
    toDay: 10,
    checkIn: '16:00',
    checkOut: '10:00',
    reference: 'BV-DEMO-APP-LEVANTO',
    note: 'Voorbeeldboeking. Op loopafstand van het station.',
  },
];

export const DEMO_TRANSPORTS: readonly DemoTransport[] = [
  {
    type: 'flight',
    title: 'Demo Air DA 1021 Amsterdam → Florence',
    reference: 'BV-DEMO-FL-HEEN',
    from: AMS,
    to: FLR,
    fromDay: 1,
    toDay: 1,
    departs: '09:10',
    arrives: '11:05',
    note: 'Voorbeeldboeking. Online inchecken kan vanaf 30 uur van tevoren.',
    metadata: { airline: 'Demo Air', flight_number: 'DA 1021' },
  },
  {
    type: 'car',
    title: 'Huurauto Demo Rent: Florence → Levanto',
    reference: 'BV-DEMO-AUTO',
    from: { name: 'Demo Rent Florence', code: null, lat: 43.7764, lng: 11.2478, timezone: 'Europe/Rome' },
    to: { name: 'Demo Rent Levanto', code: null, lat: 44.1732, lng: 9.6178, timezone: 'Europe/Rome' },
    fromDay: 4,
    toDay: 7,
    departs: '09:00',
    arrives: '18:00',
    note: 'Voorbeeldboeking. Compacte middenklasse, onbeperkte kilometers.',
  },
  {
    type: 'flight',
    title: 'Demo Air DA 1184 Pisa → Amsterdam',
    reference: 'BV-DEMO-FL-TERUG',
    from: PSA,
    to: AMS,
    fromDay: 10,
    toDay: 10,
    departs: '18:05',
    arrives: '20:10',
    note: 'Voorbeeldboeking.',
    metadata: { airline: 'Demo Air', flight_number: 'DA 1184' },
  },
];
