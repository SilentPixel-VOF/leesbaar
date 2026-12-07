import assert from 'node:assert/strict';
import { test } from 'node:test';

import { pattern } from '../src/config.js';
import {
  abbreviationIssues,
  errorIssue,
  find,
  isErrorKey,
  rulesFor,
  sentenceIssues,
  tokens,
} from '../src/rules.js';

const rules = (/** @type {string} */ s) => sentenceIssues(s, rulesFor('nl'));

test('words are matched whole, phrases in a row, a final * as any ending', () => {
  assert.deepEqual(tokens('"Indien", zei hij (thans).'), ['indien', 'zei', 'hij', 'thans']);
  assert.equal(find(tokens('Mijn dochter belt.'), ['doch']).length, 0);
  assert.equal(find(tokens('Wij verstrekken gegevens.'), ['verstrek*'])[0].found, 'verstrekken');
  assert.equal(
    find(tokens('Dit is met betrekking tot uw vraag.'), ['met betrekking tot']).length,
    1,
  );
  assert.equal(find(tokens('Dit is met tot betrekking.'), ['met betrekking tot']).length, 0);
});

test('a hard word is reported with its plainer word, in Dutch and English', () => {
  assert.deepEqual(rules('Indien je wilt, kan dat.'), [
    { rule: 'hard-word', message: '"indien" has a plainer word: als' },
  ]);
  assert.deepEqual(rules('Als je wilt, kan dat.'), []);
  // "verstrekt" and "verstrekking" are hard; "verstreken" (elapsed) is another word (the site's
  // Dutch terms, 2026-11-20).
  for (const s of ['Wij verstrekken gegevens.', 'Hij verstrekt ze.', 'De verstrekking.'])
    assert.equal(rules(s)[0]?.message.split(':')[1], ' geven', s);
  assert.deepEqual(rules('Nadat de termijn is verstreken.'), []);
  const en = sentenceIssues('Please utilize the form prior to Friday.', rulesFor('en'));
  assert.deepEqual(
    en.map((i) => i.message),
    ['"utilize" has a plainer word: use', '"prior to" has a plainer word: before'],
  );
  // The site's terms page, 2026-11-16: a starter word that is a real finding there.
  assert.equal(
    sentenceIssues('The consumer may terminate the subscription.', rulesFor('en')).length,
    1,
  );
});

test('inflated words and phrases for "is" are hard words, in English and Dutch', () => {
  const found = (/** @type {string} */ s, lang = 'en') =>
    sentenceIssues(s, rulesFor(lang))
      .filter((i) => i.rule === 'hard-word')
      .map((i) => i.message.match(/^"(.*?)"/)?.[1]);
  // The site's about page and terms, 2026-12-07.
  assert.deepEqual(found('Clarity, performance and a seamless user experience.'), ['seamless']);
  assert.deepEqual(found('Examples serve as explanation.'), ['serve as']);
  assert.deepEqual(found('It plays a pivotal role and showcases our work.'), [
    'pivotal',
    'showcases',
  ]);
  assert.deepEqual(found('It is important to note that the app is free.'), [
    'it is important to note that',
  ]);
  assert.deepEqual(found('Een naadloze ervaring die als brug fungeert.', 'nl'), [
    'naadloze',
    'fungeert',
  ]);
  assert.deepEqual(found('Til je werk naar een hoger niveau.', 'nl'), ['naar een hoger niveau']);
  // Often the right word, or another word altogether: not listed.
  assert.deepEqual(found('A crucial step: name files with an underscore.'), []);
  assert.deepEqual(found('Het Oude Testament.', 'nl'), []);
});

test("the project's own words add to the starter list or drop from it", () => {
  const own = rulesFor('nl', { words: { nl: { echter: 'maar', indien: null } } });
  assert.deepEqual(
    sentenceIssues('Indien het kan, echter niet nu.', own).map((i) => i.message),
    ['"echter" has a plainer word: maar'],
  );
  assert.deepEqual(sentenceIssues('Indien het kan.', rulesFor('nl', { starterWords: false })), []);
});

test('the glossary names the term to use', () => {
  const r = rulesFor('nl', { glossary: { nl: { accu: ['batterij*'] } } });
  assert.deepEqual(sentenceIssues('Laad de batterijen op.', r), [
    { rule: 'glossary', message: '"batterijen": the glossary says "accu"' },
  ]);
  assert.deepEqual(sentenceIssues('Laad de accu op.', r), []);
});

test('the form of address: "u" in a "je" project and the other way round, Dutch only', () => {
  const je = rulesFor('nl', { address: 'je' });
  assert.deepEqual(sentenceIssues('Wij bewaren uw gegevens voor u.', je), [
    { rule: 'address', message: '"uw", "u" where the project says "je"' },
  ]);
  assert.deepEqual(sentenceIssues('Wij bewaren je gegevens.', je), []);
  const u = rulesFor('nl', { address: 'u' });
  assert.equal(sentenceIssues('Wij bewaren jouw gegevens.', u).length, 1);
  assert.deepEqual(sentenceIssues('We keep you informed.', rulesFor('en', { address: 'u' })), []);
  assert.deepEqual(sentenceIssues('Wij bewaren uw gegevens.', rulesFor('nl')), []);
});

test('error message keys', () => {
  assert.ok(isErrorKey('people.errors.tooLong'));
  assert.ok(isErrorKey('auth.error'));
  assert.ok(isErrorKey('form.nameError'));
  assert.ok(isErrorKey('fouten.leeg'));
  assert.ok(!isErrorKey('stats.errorCount'));
  assert.ok(!isErrorKey(null));
});

test('an error message must say what to do next', () => {
  const nl = rulesFor('nl');
  // Nearwell's messages, 2026-11-16.
  assert.ok(errorIssue('Dit is te lang.', nl));
  assert.equal(errorIssue('Vul een naam in.', nl), null);
  assert.equal(errorIssue('Die foto is te groot. Kies een andere.', nl), null);
  assert.equal(errorIssue('Een label mag hooguit 50 tekens hebben.', nl), null);
  assert.equal(errorIssue('De import is niet opgeslagen. Probeer het opnieuw.', nl), null);
  // "open" there is no command: a command opens its sentence.
  assert.ok(
    errorIssue('Dit bestand kan niet worden gelezen: er staat een aanhalingsteken open.', nl),
  );
  const en = rulesFor('en');
  assert.ok(errorIssue('This file could not be opened.', en));
  assert.equal(errorIssue('Up to five links.', en), null);
  assert.equal(errorIssue('Accept the terms to create an account.', en), null);
  assert.equal(errorIssue('Dit is te lang.', rulesFor('nl', { errorMessages: false })), null);
  assert.equal(errorIssue('Das ist zu lang.', rulesFor('de')), null);
});

test('patterns for ignored paths and keys', () => {
  assert.ok(pattern('out/legal/**', '/').test('out/legal/a/index.html'));
  assert.ok(pattern('out/legal', '/').test('out/legal/index.html'));
  assert.ok(pattern('out/*.html', '/').test('out/terms.html'));
  assert.ok(!pattern('out/*.html', '/').test('out/nl/terms.html'));
  assert.ok(pattern('legal.*', '.').test('legal.title'));
  assert.ok(!pattern('legal.*', '.').test('legalese.title'));
  assert.ok(pattern('people.**', '.').test('people.errors.tooLong'));
});

// silentpixel-site's Dutch articles before 2026-11-19, translated from English "it": each "ze" or
// "haar" stands for a thing (software, a slice, a check, a transfer, a solution).
const THING = [
  'Dat zijn de mensen die ermee werken en de regels die ze volgt.',
  'Ze bewaart wat iemand had ingetypt.',
  'Kies de eerste plak om wat ze je leert, niet om hoe makkelijk ze is.',
  'Een controle overleeft ook de mensen die nog weten waarom ze nodig was.',
  'De huidige eigenaar keurt de overdracht goed en de nieuwe eigenaar accepteert haar.',
  'Zoek eerst de harde grenzen, voordat je haar volgt.',
  'Is het eerlijke antwoord „niets”, dan kan ze wachten.',
  'Dus blijft ze voor altijd, of wordt ze precies op het verkeerde moment verwijderd.',
  'De rechterkolom voegt toe aan die basis zonder haar te verstoren.',
  'De e-mail en de app vermelden haar wel.',
  'Haar opslaan zou een tweede kopie maken die kan afwijken.',
  'Een functie verdient haar plek als het antwoord ervan afhangt.',
];
// "ze" as a plural object, plural "ze", an infinitive clause, "haar" as a possessive or a person.
const NOT_THING = [
  'Als je ze kent, weet je wat je moet doen.',
  'Je ziet waar iemand ze ziet.',
  'Wacht tot je ze verandert.',
  'Maar wie onderhoudt ze?',
  'Het kan ze niet schelen.',
  'Elke gebruiker komt ze tegen.',
  'Ze direct vergelijken helpt.',
  'Ze zien het niet.',
  'Als ze verschillen, wijst het verschil naar een oorzaak.',
  'Aarzelen ze elke keer dat ze het zien?',
  'Waar de volgende ontwikkelaar ze vindt.',
  'Dat gaat over de zorg die ze lang na de lancering betrouwbaar houdt.',
  'Marnu stelt de voorwaarden beschikbaar en biedt ze bij de overeenkomst aan.',
  'De klant verliest haar wachtwoord.',
  'Anna verdient haar plek in het team.',
  'Haar boeken zijn op.',
  'Haar keuken is klein.',
  'De applicatie schrijft geen namen in haar logboeken, en zet ze niet in het adres.',
  'Wij brengen je verzoek bij hem of haar.',
];

test('"ze" or "haar" for a thing is a hint, in Dutch only', () => {
  const nl = rulesFor('nl');
  for (const s of THING) {
    const found = sentenceIssues(s, nl);
    assert.ok(found.length > 0, `not found: ${s}`);
    assert.ok(
      found.every((i) => i.rule === 'thing-pronoun' && i.hint === true),
      s,
    );
  }
  for (const s of NOT_THING) assert.deepEqual(sentenceIssues(s, nl), [], s);
  assert.deepEqual(sentenceIssues(THING[0], nl), [
    {
      rule: 'thing-pronoun',
      message: '"ze volgt": if "ze" stands for a thing, write "die", "het" or the noun',
      hint: true,
    },
  ]);
  // A possessive for a thing: Dutch says "zijn".
  assert.deepEqual(sentenceIssues(THING[THING.length - 1], nl), [
    {
      rule: 'thing-pronoun',
      message: '"haar plek": if "haar" stands for a thing, write "zijn"',
      hint: true,
    },
  ]);
  // Both in one sentence: "wat ze je leert" and "hoe makkelijk ze is".
  assert.equal(sentenceIssues(THING[2], nl).length, 2);
  assert.deepEqual(sentenceIssues(THING[0], rulesFor('nl', { pronouns: false })), []);
  assert.deepEqual(sentenceIssues(THING[0], rulesFor('en')), []);
});

test('the passive voice is an opt-in hint, in Dutch only', () => {
  const on = rulesFor('nl', { passive: true });
  const passive = (/** @type {string} */ s) =>
    sentenceIssues(s, on).filter((i) => i.rule === 'passive');
  // silentpixel-site's Dutch pages and Nearwell's strings, 2026-11-19.
  for (const s of [
    'Een gepubliceerd paspoort wordt nooit ter plekke bewerkt.',
    'Die foto kon niet worden opgeslagen.',
    'Je ziet wat er wordt geïmporteerd voordat er iets wordt opgeslagen.',
    'Werk dat offline kan worden voorbereid.',
    'Geen van de 83 kan alleen met code worden gedaan.',
    'Het product waarmee je wordt vergeleken, heeft jaren kunnen groeien.',
    'Dwingt het systeem de regels af die nooit gebroken mogen worden?',
    'De naam werd op dag één gekozen.',
    'Als iets niet ongedaan kan worden, zeg dat dan voordat het gebeurt.',
  ])
    assert.ok(passive(s).length > 0, `not found: ${s}`);
  // "Worden" as "become", a perfect tense, a comparison, "ge" inside a word.
  for (const s of [
    'Na de release wordt verfijnen een lus.',
    'Wat moeilijk te onderhouden was, wordt het probleem van een ander.',
    'Het bestand dat je hebt opgeslagen wordt groter.',
    'Wordt het meer dan twintig euro duurder dan gedacht, dan bellen we eerst.',
    'Het andere systeem bepaalt wat kan, en zijn eigenaardigheden worden deel van je project.',
    'Een leverancier zonder btw laat ongemerkt 21% duurder worden.',
    'Je wordt lid van verenigingen.',
  ])
    assert.deepEqual(passive(s), [], s);
  assert.deepEqual(passive('Je account wordt over dertig dagen verwijderd.'), [
    {
      rule: 'passive',
      message: '"wordt ... verwijderd" is passive: say who does it, if that helps the reader',
      hint: true,
    },
  ]);
  // The verb's participle is the last in its clause, not an adjective before it, and not one in
  // the next clause.
  const quoted = (/** @type {string} */ s) => passive(s).map((i) => i.message.split('"')[1]);
  assert.deepEqual(
    quoted('In het accupaspoort wordt een gepubliceerd paspoort nooit ter plekke bewerkt.'),
    ['wordt ... bewerkt'],
  );
  assert.deepEqual(quoted('Je ziet wat er wordt geïmporteerd voordat er iets wordt opgeslagen.'), [
    'wordt geïmporteerd',
    'wordt opgeslagen',
  ]);
  assert.deepEqual(quoted('Als iets niet ongedaan kan worden, zeg het.'), ['ongedaan ... worden']);
  // Off unless asked for, and never in English.
  assert.deepEqual(sentenceIssues('Je account wordt verwijderd.', rulesFor('nl')), []);
  assert.deepEqual(
    sentenceIssues('Your account is deleted.', rulesFor('en', { passive: true })),
    [],
  );
});

test('an abbreviation is a hint at its first use in a document, unless explained or known', () => {
  const nl = rulesFor('nl');
  const hints = (/** @type {string[]} */ ss, rules = nl) => {
    const seen = new Set();
    return ss
      .flatMap((s) => abbreviationIssues(s, rules, seen))
      .map((i) => i.message.split('"')[1]);
  };
  // silentpixel-site's pages, 2026-11-20.
  assert.deepEqual(hints(['Een goed beschreven API is snel gekoppeld.', 'De API is klaar.']), [
    'API',
  ]);
  assert.deepEqual(hints(['Waarom de meeste MVP’s te veel bevatten']), ['MVP']);
  assert.deepEqual(hints(['De ICP-opgaaf moet kloppen.']), ['ICP']);
  assert.deepEqual(hints(['Accessibility to WCAG 2.2 AA']), ['WCAG', 'AA']);
  // Explained at first use, either way round; later uses then pass.
  assert.deepEqual(
    hints([
      'waaronder de Algemene verordening gegevensbescherming (AVG).',
      'De AVG geldt.',
      'Een CRM (customer relationship manager) helpt.',
    ]),
    [],
  );
  // Known to most readers, a postcode, a code, a number, Roman numerals, shouting.
  assert.deepEqual(
    hints([
      'De EU en de KVK vragen een PDF.',
      'Jan Luykenlaan 332, 3842 LS Harderwijk',
      'Offerte WW-0148 is goedgekeurd.',
      'Btw NL870150911B01',
      'Hoofdstuk III gaat verder.',
      'LET OP: NIET WEGGOOIEN.',
    ]),
    [],
  );
  // A project adds its own, or turns the hint off.
  assert.deepEqual(hints(['De API en de UX.'], rulesFor('nl', { abbreviations: ['API'] })), ['UX']);
  assert.deepEqual(hints(['De API.'], rulesFor('nl', { abbreviations: false })), []);
  const [issue] = abbreviationIssues('De API.', nl, new Set());
  assert.equal(issue.rule, 'abbreviation');
  assert.equal(issue.hint, true);
});

test('naamwoordstijl is a hint, in Dutch only, and a noun for a thing is left alone', () => {
  const nl = rulesFor('nl');
  const found = (/** @type {string} */ s, rules = nl) =>
    sentenceIssues(s, rules)
      .filter((i) => i.rule === 'nominal')
      .map((i) => i.message.split('"').slice(1, 4).join('"'));
  // silentpixel-site's pages and terms, 2026-11-20.
  assert.deepEqual(found('Dat geldt ook voor back-ups en het bijwerken van bibliotheken.'), [
    'het bijwerken van" is naamwoordstijl: the verb ("bijwerken',
  ]);
  assert.deepEqual(
    found('Zij gebruiken deze uitsluitend voor de uitvoering van de overeenkomst.'),
    ['de uitvoering van" is naamwoordstijl: the verb ("uitvoeren'],
  );
  assert.deepEqual(found('Het wissen van de gegevens loopt via een aparte verbinding.'), [
    'het wissen van" is naamwoordstijl: the verb ("wissen',
  ]);
  for (const s of [
    'De woning van mijn ouders.',
    'Lees de privacyverklaring van Nearwell.',
    'Dat is de oplossing van het probleem.',
    'Het leven van een accu is lang.',
    'Een gegeven van de markt.',
    'Wij werken aan het verbeteren.',
  ])
    assert.deepEqual(found(s), [], s);
  const [issue] = sentenceIssues('Het wissen van de gegevens.', nl);
  assert.equal(issue.hint, true);
  assert.deepEqual(found('Het wissen van de gegevens.', rulesFor('nl', { nominal: false })), []);
  assert.deepEqual(sentenceIssues('The deleting of the data.', rulesFor('en')), []);
});

test('a double negative is a hint in Dutch, and "niet" with a plain word is not', () => {
  const nl = rulesFor('nl');
  const found = (/** @type {string} */ s, rules = nl) =>
    sentenceIssues(s, rules)
      .filter((i) => i.rule === 'double-negative')
      .map((i) => i.message.split('"')[1]);
  // silentpixel-site's pages and terms, 2026-11-20, and Planning.md's examples.
  assert.deepEqual(found('Een nieuw idee komt er niet ongemerkt bij.'), ['niet ongemerkt']);
  assert.deepEqual(found('Onzichtbaar betekent niet onontworpen'), ['niet onontworpen']);
  assert.deepEqual(found('Marnu noteert „geen antwoord”, nooit ongeldig.'), ['nooit ongeldig']);
  assert.deepEqual(found('Kosten worden niet zonder grondslag doorberekend.'), ['niet zonder']);
  assert.deepEqual(found('Dat is niet onmogelijk.'), ['niet onmogelijk']);
  assert.deepEqual(found('Het is geen ongewone vraag.'), ['geen ongewone']);
  assert.deepEqual(found('Dat is niet helemaal onbelangrijk.'), ['niet helemaal onbelangrijk']);
  for (const s of [
    'Dat is niet mogelijk.',
    'Als iets niet ongedaan kan worden, zeg dat dan.',
    'Het niet onmiddellijk afdwingen van een recht.',
    'Daar is geen onderzoeksbudget voor nodig.',
    'Wij zullen hen nooit ontmoeten.',
    'Valt dit niet onder de regels?',
    'Geen zonder meer goede keuze.',
    'Open-sourcecomponenten worden niet zonder meer eigendom van opdrachtgever.',
    'Klein is niet hetzelfde als onaf.',
  ])
    assert.deepEqual(found(s), [], s);
  const [issue] = sentenceIssues('Dat is niet onmogelijk.', nl);
  assert.equal(issue.hint, true);
  assert.deepEqual(
    found('Dat is niet onmogelijk.', rulesFor('nl', { doubleNegatives: false })),
    [],
  );
  assert.deepEqual(sentenceIssues('That is not impossible.', rulesFor('en')), []);
});

test('a list of five or more items in a sentence is a hint; commas around a clause are not', () => {
  const found = (/** @type {string} */ s, lang = 'nl', config = {}) =>
    sentenceIssues(s, rulesFor(lang, config))
      .filter((i) => i.rule === 'list')
      .map((i) => i.message);
  // silentpixel-site's pages, 2026-11-20.
  assert.deepEqual(
    found(
      'De pilot is gepland met één importeur, één fietsmerk, drie dealers, twee reparatiewerkplaatsen en een recycler of revisiebedrijf.',
    ),
    ['5 items in one sentence: a bulleted list may read easier'],
  );
  assert.deepEqual(
    found(
      'Wat je wist, staat in de contacten van je telefoon, op LinkedIn, in je inbox, in je agenda en in losse notities.',
    ),
    ['5 items in one sentence: a bulleted list may read easier'],
  );
  assert.deepEqual(
    found(
      'Contacten, gesprekken, relaties, taken, inzicht in je netwerk, een AI-assistent, kansen en koppelingen.',
    ),
    ['8 items in one sentence: a bulleted list may read easier'],
  );
  assert.deepEqual(
    found(
      'No GPS tracking, no ride statistics, no remote locking, no firmware updates, no marketplace and no blockchain.',
      'en',
    ),
    ['6 items in one sentence: a bulleted list may read easier'],
  );
  for (const s of [
    // Four items read fine in a sentence.
    'De delen die er zijn, moeten zo goed zijn als je ze kunt maken: snel, helder, toegankelijk en betrouwbaar.',
    // Commas around a clause.
    'Als je wilt, kun je, zoals gezegd, ook bellen en mailen.',
    'De app, die we in 2024 bouwden, werkt snel, veilig en goed.',
    'Als we dat afspreken, zorgen we voor onderhoud, updates en verdere ontwikkeling.',
    'Een sterke zin zonder komma en zonder opsomming.',
  ])
    assert.deepEqual(found(s), [], s);
  const list = 'Naam, bedrijf, functie, e-mail, telefoon, links en labels.';
  assert.equal(sentenceIssues(list, rulesFor('nl')).find((i) => i.rule === 'list')?.hint, true);
  assert.deepEqual(found(list, 'nl', { lists: false }), []);
  assert.deepEqual(found(list, 'de'), []);
});

test('a list of questions where a statement belongs is a finding', () => {
  const flagged = (/** @type {string} */ s, lang = 'en') =>
    sentenceIssues(s, rulesFor(lang)).find((i) => i.rule === 'question-list');
  for (const s of [
    'How one track blends into the next, and whether the gap between them is removed.',
    'How the queue is built, what is allowed into it, and what comes back when Cider restarts.',
    'What you charged, what you can reclaim, what you owe.',
    'How invoices are numbered and what they say.',
    'What is public and what is restricted.',
    'Where it went, and what came back',
    'Privacy lessons from our own products: who sees what, what leaves the system, and where data lives.',
  ])
    assert.ok(flagged(s), s);
  for (const s of [
    'Wat je rekende, wat je terugvraagt, wat je moet betalen.',
    'Welke terugroepactie, wanneer die is verstuurd en of die u heeft bereikt.',
    'Hoe facturen worden genummerd en wat erop staat.',
  ])
    assert.ok(flagged(s, 'nl'), s);
  const finding = flagged('What is public and what is restricted.');
  assert.equal(finding?.hint, undefined);
  for (const s of [
    'What did you do, and what happened?',
    'When it happened in the world, which may be long before today.',
    'What it is still worth when written off. Usually 0.',
    'When you buy a service from a business abroad, you charge yourself the Dutch VAT.',
    'The VAT you charged minus the VAT you can reclaim.',
    'How it works',
    'What stays is a delivery record: the address, the subject and whether it was delivered.',
  ])
    assert.equal(flagged(s), undefined, s);
  assert.equal(flagged('Hoe lager, hoe meer er van elke euro overblijft.', 'nl'), undefined);
  assert.equal(
    flagged('When you join, it receives the name you show and when you join and leave.'),
    undefined,
  );
  assert.equal(
    flagged('Wie erop tikt, opent de meldingen in de app, waar de details staan.', 'nl'),
    undefined,
  );
  assert.equal(flagged('Wie wat ziet, en waar het staat.', 'nl')?.rule, 'question-list');
  const off = sentenceIssues(
    'What is public and what is restricted.',
    rulesFor('en', { questionLists: false }),
  );
  assert.equal(
    off.find((i) => i.rule === 'question-list'),
    undefined,
  );
});

test('"not just X" is a hint in English and Dutch', () => {
  const hint = (/** @type {string} */ s, lang = 'en') =>
    sentenceIssues(s, rulesFor(lang)).find((i) => i.rule === 'contrast');
  for (const s of [
    'Write down why, not just what.',
    'It is more than just a list.',
    'It is not only fast but also safe.',
    "It isn't just a tracker.",
  ])
    assert.equal(hint(s)?.hint, true, s);
  assert.equal(hint('Niet alleen sneller, maar ook veiliger.', 'nl')?.hint, true);
  assert.equal(hint('Je staat er niet alleen voor.', 'nl'), undefined);
  assert.equal(hint('Just add the receipt.'), undefined);
  assert.equal(
    sentenceIssues('Write down why, not just what.', rulesFor('en', { contrast: false })).find(
      (i) => i.rule === 'contrast',
    ),
    undefined,
  );
});

test('"It\'s not X, it\'s Y", "not a X but a Y" and "No X, no Y, just Z" are contrasts too', () => {
  const hint = (/** @type {string} */ s, lang = 'en') =>
    sentenceIssues(s, rulesFor(lang)).find((i) => i.rule === 'contrast')?.message;
  for (const s of [
    "It's not a to-do list, it's a plan.",
    "This isn't a tracker, it's a coach.",
    'They are not features, they are promises.',
    // The site's "What custom software costs", 2026-12-07.
    'Most of the work is not the screens but the rules behind them.',
    'No ads, no tracking, just your notes.',
  ])
    assert.ok(hint(s), s);
  for (const s of [
    'Het is geen app, het is een gewoonte.',
    'Geen reclame, geen tracking, alleen je notities.',
  ])
    assert.ok(hint(s, 'nl'), s);
  // A plain instruction or ordinary Dutch is no contrast (over 50 on SilentPixel's copy).
  for (const s of [
    'Workshops scan a code rather than type a serial number.',
    "It's not ready yet, so try again later.",
    'No account is needed.',
  ])
    assert.equal(hint(s), undefined, s);
  for (const s of [
    'Log in met je vingerafdruk in plaats van een wachtwoord.',
    'Dat kost geen geld maar wel tijd.',
  ])
    assert.equal(hint(s, 'nl'), undefined, s);
});

test('"is simply" is not a contrast', () => {
  const issues = sentenceIssues('Some was calculated, and some is simply missing.', rulesFor('en'));
  assert.equal(
    issues.find((i) => i.rule === 'contrast'),
    undefined,
  );
});
