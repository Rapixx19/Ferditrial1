/**
 * Test Data Generator Module
 *
 * Generates test data for language detection evaluation.
 * Provides utilities for creating balanced test sets across categories.
 */

import {
  EvaluationSample,
  DetectableLanguage,
  TestCategory,
  DETECTABLE_LANGUAGES,
  TEST_CATEGORY_DEFINITIONS,
} from '../types/evaluation.types.js';
import { computeSampleDifficulty } from '../analysis/difficulty-scoring.js';
import { generateItEsTestCases } from '../analysis/it-es-confusion.analysis.js';

/**
 * Sample sentence templates for each language and category
 */
const SAMPLE_TEMPLATES: Record<
  DetectableLanguage,
  Record<TestCategory, string[]>
> = {
  en: {
    clean_text: [
      'The weather is beautiful today and I think we should go for a walk in the park.',
      'Technology has revolutionized the way we communicate with each other around the world.',
      'The restaurant serves excellent Italian cuisine with fresh ingredients from local farms.',
      'Learning a new language requires dedication, practice, and patience over many years.',
      'The conference will feature speakers from various industries discussing innovation.',
    ],
    short_inputs: [
      'weather forecast',
      'best restaurants',
      'flight booking',
      'hotel reservation',
      'car rental',
    ],
    very_short: ['hello', 'thanks', 'yes', 'help', 'good', 'book', 'call', 'send', 'open', 'close'],
    noisy_text: [
      'The wether is beautful today',
      'I cant find my keeys anywhere',
      'Thats amazingg news!!!',
      'pls send me the documnt asap',
      'ur welcome anytime',
    ],
    cognates: [
      'The hotel restaurant is excellent',
      'Important information about the system',
      'The program has a special function',
      'Natural chocolate banana',
      'International music festival',
    ],
    code_switching: [
      'The meeting was muy importante',
      'Das ist really interesting',
      'La situazione is very complicated',
      'The answer ist nicht correct',
      'Il problema es muy serious',
    ],
    domain_specific: [
      'The patient presents with acute myocardial infarction',
      'The defendant filed a motion for summary judgment',
      'Configure the DNS records for the subdomain',
      'The algorithm achieves O(n log n) complexity',
      'Implement the microservices architecture pattern',
    ],
    proper_nouns_heavy: [
      'John Smith visited New York City last summer with his family',
      'Microsoft and Apple announced a partnership in Silicon Valley',
      'Professor Johnson from Harvard University presented the research',
      'The Amazon River flows through Brazil and Peru',
      'Einstein developed the theory of relativity in Berlin',
    ],
  },
  de: {
    clean_text: [
      'Das Wetter ist heute wunderschön und wir sollten einen Spaziergang im Park machen.',
      'Die Technologie hat die Art und Weise revolutioniert wie wir miteinander kommunizieren.',
      'Das Restaurant serviert ausgezeichnete italienische Küche mit frischen Zutaten.',
      'Eine neue Sprache zu lernen erfordert Hingabe, Übung und Geduld über viele Jahre.',
      'Die Konferenz wird Redner aus verschiedenen Branchen zu Innovationsthemen präsentieren.',
    ],
    short_inputs: [
      'Wettervorhersage',
      'beste Restaurants',
      'Flugbuchung',
      'Hotelreservierung',
      'Autovermietung',
    ],
    very_short: ['hallo', 'danke', 'ja', 'hilfe', 'gut', 'buch', 'ruf', 'send', 'öffne', 'schließ'],
    noisy_text: [
      'Das Weter ist schön heute',
      'Ich kan meine Schlüsel nicht finden',
      'Das ist erstaunlisch!!!',
      'Bitte schicken sie mir das Dokumnet',
      'Kein Probleem',
    ],
    cognates: [
      'Das Hotel Restaurant ist exzellent',
      'Wichtige Information über das System',
      'Das Programm hat eine spezielle Funktion',
      'Natürliche Schokolade Banane',
      'Internationales Musik Festival',
    ],
    code_switching: [
      'Das meeting war very important',
      'The Situation ist sehr kompliziert',
      'Il problema ist really serious',
      'La conferencia fue sehr gut',
      'The answer ist falsch leider',
    ],
    domain_specific: [
      'Der Patient zeigt Symptome eines akuten Myokardinfarkts',
      'Der Beklagte stellte einen Antrag auf summarisches Urteil',
      'Konfigurieren Sie die DNS-Einträge für die Subdomain',
      'Der Algorithmus erreicht O(n log n) Komplexität',
      'Implementieren Sie das Microservices-Architekturmuster',
    ],
    proper_nouns_heavy: [
      'Hans Müller besuchte Berlin letzten Sommer mit seiner Familie',
      'Siemens und BMW kündigten eine Partnerschaft in München an',
      'Professor Schmidt von der Universität Heidelberg präsentierte die Forschung',
      'Der Rhein fließt durch Deutschland und die Niederlande',
      'Einstein entwickelte die Relativitätstheorie in Zürich',
    ],
  },
  it: {
    clean_text: [
      'Il tempo è bellissimo oggi e penso che dovremmo fare una passeggiata nel parco.',
      'La tecnologia ha rivoluzionato il modo in cui comunichiamo tra di noi nel mondo.',
      'Il ristorante serve eccellente cucina italiana con ingredienti freschi dalle fattorie locali.',
      'Imparare una nuova lingua richiede dedizione, pratica e pazienza per molti anni.',
      "La conferenza presenterà relatori di vari settori che discuteranno dell'innovazione.",
    ],
    short_inputs: [
      'previsioni meteo',
      'migliori ristoranti',
      'prenotazione volo',
      'prenotazione hotel',
      'noleggio auto',
    ],
    very_short: ['ciao', 'grazie', 'sì', 'aiuto', 'bene', 'libro', 'chiama', 'invia', 'apri', 'chiudi'],
    noisy_text: [
      'Il tempo e bellissimo oggi',
      'Non riesco a trovare le mie chiave',
      'Questa e una notiza incredibile!!!',
      'Per favore mandami il documento',
      'Nessun problema grazie',
    ],
    cognates: [
      'Il ristorante hotel è eccellente',
      'Informazione importante sul sistema',
      'Il programma ha una funzione speciale',
      'Cioccolato naturale banana',
      'Festival internazionale di musica',
    ],
    code_switching: [
      'The riunione era molto importante',
      'La situazione is very complicated',
      'Das problema es muy serio',
      'Il meeting fue sehr gut',
      'La risposta ist not correct',
    ],
    domain_specific: [
      'Il paziente presenta un infarto miocardico acuto',
      'Il convenuto ha presentato una mozione per giudizio sommario',
      'Configurare i record DNS per il sottodominio',
      "L'algoritmo raggiunge la complessità O(n log n)",
      "Implementare il pattern dell'architettura microservizi",
    ],
    proper_nouns_heavy: [
      'Marco Rossi ha visitato Roma estate scorsa con la sua famiglia',
      'Ferrari e Lamborghini hanno annunciato una partnership a Milano',
      "Il professore Bianchi dell'Università di Bologna ha presentato la ricerca",
      'Il fiume Po scorre attraverso il Nord Italia',
      'Galileo sviluppò le sue teorie a Firenze',
    ],
  },
  es: {
    clean_text: [
      'El tiempo está hermoso hoy y creo que deberíamos dar un paseo por el parque.',
      'La tecnología ha revolucionado la forma en que nos comunicamos entre nosotros en el mundo.',
      'El restaurante sirve excelente cocina italiana con ingredientes frescos de granjas locales.',
      'Aprender un nuevo idioma requiere dedicación, práctica y paciencia durante muchos años.',
      'La conferencia contará con ponentes de diversas industrias que discutirán la innovación.',
    ],
    short_inputs: [
      'pronóstico del tiempo',
      'mejores restaurantes',
      'reserva de vuelo',
      'reserva de hotel',
      'alquiler de coches',
    ],
    very_short: ['hola', 'gracias', 'sí', 'ayuda', 'bien', 'libro', 'llama', 'envía', 'abre', 'cierra'],
    noisy_text: [
      'El tiempo esta muy bonito hoy',
      'No puedo encontar mis llaves',
      'Esta es una noticia increible!!!',
      'Por favor mandame el documento',
      'Ningun problema gracias',
    ],
    cognates: [
      'El hotel restaurante es excelente',
      'Información importante sobre el sistema',
      'El programa tiene una función especial',
      'Chocolate natural banana',
      'Festival internacional de música',
    ],
    code_switching: [
      'The reunión fue muy importante',
      'La situation es very complicated',
      'Das problema è molto serio',
      'Il meeting fue sehr gut',
      'La respuesta ist not correct',
    ],
    domain_specific: [
      'El paciente presenta un infarto agudo de miocardio',
      'El demandado presentó una moción de juicio sumario',
      'Configure los registros DNS para el subdominio',
      'El algoritmo alcanza complejidad O(n log n)',
      'Implemente el patrón de arquitectura de microservicios',
    ],
    proper_nouns_heavy: [
      'Juan García visitó Madrid el verano pasado con su familia',
      'Telefónica y Santander anunciaron una asociación en Barcelona',
      'El profesor Martínez de la Universidad de Salamanca presentó la investigación',
      'El río Amazonas fluye a través de Brasil y Perú',
      'Cervantes escribió Don Quijote en España',
    ],
  },
};

/**
 * Generates a unique ID for a sample
 */
function generateSampleId(language: DetectableLanguage, category: TestCategory, index: number): string {
  return `${language}_${category}_${index.toString().padStart(4, '0')}`;
}

/**
 * Generates samples for a specific language and category
 */
export function generateSamplesForCategory(
  language: DetectableLanguage,
  category: TestCategory,
  count: number,
): EvaluationSample[] {
  const templates = SAMPLE_TEMPLATES[language][category];
  const samples: EvaluationSample[] = [];

  for (let i = 0; i < count; i++) {
    const templateIndex = i % templates.length;
    const text = templates[templateIndex];

    // Add variation if we're reusing templates
    const variation = Math.floor(i / templates.length);
    const variedText = variation > 0 ? addTextVariation(text, variation, category) : text;

    const sample: EvaluationSample = {
      id: generateSampleId(language, category, i),
      inputText: variedText,
      groundTruth: language,
      category,
    };

    // Compute difficulty score
    sample.difficultyScore = computeSampleDifficulty(sample);

    samples.push(sample);
  }

  return samples;
}

/**
 * Adds variation to a text template
 */
function addTextVariation(text: string, variation: number, category: TestCategory): string {
  if (category === 'very_short' || category === 'short_inputs') {
    // For short texts, just return as-is (limited variation possible)
    return text;
  }

  // Add sentence variation markers
  const prefixes = ['Actually, ', 'In fact, ', 'Indeed, ', 'Clearly, ', 'Obviously, '];
  const suffixes = [' I believe.', ' as expected.', ' naturally.', ' certainly.', ' without doubt.'];

  const prefix = variation % 2 === 0 ? '' : prefixes[variation % prefixes.length];
  const suffix = variation % 3 === 0 ? '' : suffixes[variation % suffixes.length];

  return prefix + text + suffix;
}

/**
 * Generates a balanced test set according to the specification
 */
export function generateBalancedTestSet(): EvaluationSample[] {
  const samples: EvaluationSample[] = [];

  for (const language of DETECTABLE_LANGUAGES) {
    for (const [category, definition] of Object.entries(TEST_CATEGORY_DEFINITIONS)) {
      const categorySamples = generateSamplesForCategory(
        language,
        category as TestCategory,
        definition.minSamplesPerLanguage,
      );
      samples.push(...categorySamples);
    }
  }

  return samples;
}

/**
 * Generates a minimal test set for quick testing
 */
export function generateMinimalTestSet(): EvaluationSample[] {
  const samples: EvaluationSample[] = [];
  const minPerCategory = 5;

  for (const language of DETECTABLE_LANGUAGES) {
    for (const category of Object.keys(TEST_CATEGORY_DEFINITIONS) as TestCategory[]) {
      const categorySamples = generateSamplesForCategory(language, category, minPerCategory);
      samples.push(...categorySamples);
    }
  }

  return samples;
}

/**
 * Generates IT-ES specific test set for confusion analysis
 */
export function generateItEsTestSet(): EvaluationSample[] {
  const testCases = generateItEsTestCases();

  return testCases.map((tc, index) => ({
    id: `ites_${tc.type}_${index.toString().padStart(3, '0')}`,
    inputText: tc.text,
    groundTruth: tc.language as DetectableLanguage,
    category: 'cognates' as TestCategory, // IT-ES tests are generally cognate-related
    metadata: {
      testType: tc.type,
      explanation: tc.explanation,
    },
  }));
}

/**
 * Shuffles an array randomly
 */
export function shuffleSamples(samples: EvaluationSample[]): EvaluationSample[] {
  const shuffled = [...samples];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Splits samples into train/test sets
 */
export function splitSamples(
  samples: EvaluationSample[],
  testRatio: number = 0.2,
): { train: EvaluationSample[]; test: EvaluationSample[] } {
  const shuffled = shuffleSamples(samples);
  const splitIndex = Math.floor(shuffled.length * (1 - testRatio));

  return {
    train: shuffled.slice(0, splitIndex),
    test: shuffled.slice(splitIndex),
  };
}

/**
 * Filters samples by language
 */
export function filterByLanguage(
  samples: EvaluationSample[],
  language: DetectableLanguage,
): EvaluationSample[] {
  return samples.filter((s) => s.groundTruth === language);
}

/**
 * Filters samples by category
 */
export function filterByCategory(
  samples: EvaluationSample[],
  category: TestCategory,
): EvaluationSample[] {
  return samples.filter((s) => s.category === category);
}

/**
 * Gets statistics about a test set
 */
export interface TestSetStats {
  totalSamples: number;
  byLanguage: Record<DetectableLanguage, number>;
  byCategory: Record<TestCategory, number>;
  avgDifficultyScore: number;
}

/**
 * Computes statistics for a test set
 */
export function computeTestSetStats(samples: EvaluationSample[]): TestSetStats {
  const byLanguage: Record<DetectableLanguage, number> = { en: 0, de: 0, it: 0, es: 0 };
  const byCategory: Record<string, number> = {};

  let totalDifficulty = 0;
  let difficultyCount = 0;

  for (const sample of samples) {
    byLanguage[sample.groundTruth]++;
    byCategory[sample.category] = (byCategory[sample.category] || 0) + 1;

    if (sample.difficultyScore !== undefined) {
      totalDifficulty += sample.difficultyScore;
      difficultyCount++;
    }
  }

  return {
    totalSamples: samples.length,
    byLanguage,
    byCategory: byCategory as Record<TestCategory, number>,
    avgDifficultyScore: difficultyCount > 0 ? totalDifficulty / difficultyCount : 0,
  };
}

/**
 * Loads samples from JSON string
 */
export function loadSamplesFromJson(json: string): EvaluationSample[] {
  const data = JSON.parse(json);

  if (!Array.isArray(data)) {
    throw new Error('Invalid test data format: expected array');
  }

  return data.map((item: Record<string, unknown>, index: number) => {
    if (!item.inputText || !item.groundTruth) {
      throw new Error(`Invalid sample at index ${index}: missing required fields`);
    }

    return {
      id: (item.id as string) || `imported_${index}`,
      inputText: item.inputText as string,
      groundTruth: item.groundTruth as DetectableLanguage,
      category: (item.category as TestCategory) || 'clean_text',
      difficultyScore: item.difficultyScore as number | undefined,
      metadata: item.metadata as Record<string, unknown> | undefined,
    };
  });
}

/**
 * Exports samples to JSON string
 */
export function exportSamplesToJson(samples: EvaluationSample[]): string {
  return JSON.stringify(samples, null, 2);
}
