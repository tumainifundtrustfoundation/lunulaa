import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KAMUSI_WORDS,
  KAMUSI_WORDS_1000,
  KAMUSI_SUBJECTS,
  getKamusiIndex,
  searchKamusiWords,
} from './kamusiData';

test('KAMUSI_WORDS provides 10,000+ unique, subject-coherent dictionary entries', () => {
  assert.ok(
    KAMUSI_WORDS.length >= 10000,
    `Expected at least 10,000 words, got ${KAMUSI_WORDS.length}`
  );
  assert.equal(KAMUSI_WORDS_1000.length, KAMUSI_WORDS.length);

  const uniqueWords = new Set(KAMUSI_WORDS.map((entry) => entry.word.toLowerCase()));
  assert.equal(uniqueWords.size, KAMUSI_WORDS.length);

  assert.ok(KAMUSI_SUBJECTS.length >= 14);
  assert.ok(
    KAMUSI_WORDS.every(
      (entry) =>
        Boolean(entry.word.trim()) &&
        Boolean(entry.translation.trim()) &&
        Boolean(entry.definition.trim()) &&
        Boolean(entry.subject.trim()) &&
        Boolean(entry.example.trim())
    )
  );
});

test('searchKamusiWords filters accurately and ranks exact matches first across 10,000+ entries', () => {
  const index = getKamusiIndex();

  const exact = searchKamusiWords(index, { query: 'Photosynthesis' });
  assert.ok(exact.length > 0);
  assert.equal(exact[0].word, 'Photosynthesis');
  assert.equal(exact[0].subject, 'Biology');

  const swahiliSearch = searchKamusiWords(index, { query: 'Usanisinuru' });
  assert.ok(swahiliSearch.some((w) => w.word === 'Photosynthesis'));

  const kiswahiliOnly = searchKamusiWords(index, { subject: 'Kiswahili', letter: 'M' });
  assert.ok(kiswahiliOnly.length > 0);
  assert.ok(kiswahiliOnly.every((w) => w.subject === 'Kiswahili' && w.firstLetter === 'M'));

  const bookmarkSet = new Set(['velocity', 'mofimu']);
  const bookmarkedOnly = searchKamusiWords(index, {
    onlyBookmarked: true,
    bookmarkedWords: bookmarkSet,
  });
  assert.equal(bookmarkedOnly.length, 2);
});
