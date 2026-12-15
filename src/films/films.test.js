import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import catalog from '../../public/docs/catalog.json' with { type: 'json' }
import { routeFor } from '../routes.js'
import { replay } from '../lab/replay.js'
import { labLink } from '../lab/contract.js'
import { searchRecords } from '../library/records.js'
import { chapterIndex, films, filmForPage, filmUrl, filmsFor, fps, recordId, timecode } from './films.js'

const record = (id) => catalog.records.find((r) => r.id === id)
const media = (film, name) => readFile(new URL('./media/' + film.slug + '/' + name, import.meta.url))

test('films are discoverable from matching records and have localized, direct links', () => {
  assert.equal(new Set(films.map((f) => f.slug)).size, films.length)
  for (const film of films) {
    assert.match(film.slug, /^[a-z0-9-]+$/)
    for (const text of [film.title, film.scope, film.question, film.finding, film.next]) {
      assert.equal(text.length, 2)
      assert.ok(text.every((s) => s.trim()))
    }
    for (const ref of film.refs) {
      const r = record(recordId(ref))
      assert.ok(r)
      assert.ok(filmsFor(r).includes(film))
      for (const name of film.title) assert.ok(searchRecords(catalog.records, name).includes(r))
    }
    for (const lang of ['en', 'it']) {
      const path = filmUrl(film, lang)
      assert.equal(routeFor(path), path.slice(1))
      assert.equal(filmForPage(path.split('/')[1]), film)
      const lab = labLink(recordId(film.refs[0]), lang, film.comparison)
      assert.equal(routeFor(lab), lab.slice(1))
    }
  }
  assert.deepEqual(filmsFor({ id: 'P117', screen: { revision: 'P117.v999' } }), [])
  assert.deepEqual(filmsFor({ id: 'H370' }), [])
  assert.equal(filmForPage('video-missing'), undefined)
})

function timestamps(bytes, frames) {
  const [, ...cues] = bytes.toString().trim().split(/\n\n+/)
  let end = 0
  assert.ok(cues.length > 0)
  return cues.map((cue) => {
    const [, timing, ...text] = cue.split('\n')
    assert.ok(text.join(' ').trim())
    const [start, stop] = timing.split(' --> ').map((stamp) =>
      stamp.split(':').reduce((n, value) => 60 * n + Number(value), 0),
    )
    assert.ok(start >= end && start < stop && stop <= frames / fps + 0.001)
    end = stop
    return timing
  })
}

test('chapters, both transcripts and local fast-start movies ship together', async () => {
  for (const film of films) {
    const [movie, image, it, en] = await Promise.all(
      ['film.mp4', 'poster.jpg', 'it.vtt', 'en.vtt'].map((name) => media(film, name)),
    )
    assert.equal(movie.toString('ascii', 4, 8), 'ftyp')
    assert.ok(movie.indexOf('moov') > 0 && movie.indexOf('moov') < movie.indexOf('mdat'))
    assert.equal(image.readUInt16BE(0), 0xffd8)
    for (const file of [it, en]) assert.ok(file.toString().startsWith('WEBVTT\n'))
    assert.deepEqual(timestamps(it, film.frames), timestamps(en, film.frames))
    assert.equal(film.chapters[0][0], 0)
    film.chapters.forEach(([frame, label, translation], i) => {
      assert.ok(label && translation && Number.isInteger(frame) && frame < film.frames)
      assert.equal(chapterIndex(film, frame / fps), i)
      assert.equal(chapterIndex(film, (frame - 1) / fps), i - 1)
    })
  }
  assert.equal(timecode(68.05), '1:08')
})

test('H37 video counts all 20 pairs and the single-question sensitivity separately', async () => {
  const film = filmForPage('video-one-point')
  const [lane, reference, metric, question] = film.comparison
  const data = await replay(record(film.refs[0]), record(reference), lane, catalog.panels[lane], async (path) =>
    JSON.parse(await readFile(new URL('../../public' + path, import.meta.url))),
  )
  const { rows, prior, correct, corrections, recovered, lost } = data
  assert.deepEqual([rows.length, prior, correct, corrections, recovered, lost], [20, 5, 6, 1, 1, 1])
  const total = (key) => rows.reduce((sum, r) => sum + r[key][metric], 0)
  assert.deepEqual([total('original'), total('candidate')], [10575, 13049])
  const transitions = rows.filter(({ original, candidate }) =>
    (original.status === 'correct') !== (candidate.status === 'correct'),
  ).map(({ id, original, candidate }) => [id, original.status, candidate.status])
  assert.deepEqual(transitions, [
    ['E49', 'correct', 'wrong'],
    ['E82', 'wrong', 'correct'],
    ['E91', 'invalid', 'correct'],
  ])
  const at = rows.find((row) => row.id === question)
  assert.deepEqual([at.original.status, at.candidate.status], ['invalid', 'unfinished'])
  const delta = at.candidate[metric] - at.original[metric]
  assert.equal(delta, 3202)
  assert.equal(total('candidate') - total('original') - delta, -728)
})
