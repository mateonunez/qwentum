import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, FlaskConical, ListVideo } from 'lucide-react'
import { labLink } from '../lab/contract.js'
import { link } from '../library/Labels.js'
import { asset, FilmShelf } from './Films.jsx'
import { chapterIndex, fps, recordId, timecode } from './films.js'

function Transcript({ film, t, lang, seek, failed }) {
  const [lines, setLines] = useState(null)
  const src = asset(film, lang + '.vtt')
  useEffect(() => {
    if (!src) return
    let active = true
    // Reuse the browser's WebVTT parser. Text stays readable if the video fails.
    const element = document.createElement('video')
    const track = document.createElement('track')
    track.kind = 'captions'
    track.src = src
    track.onload = () => {
      if (active) setLines(Array.from(track.track.cues ?? []))
    }
    track.onerror = () => { if (active) setLines([]) }
    element.appendChild(track)
    track.track.mode = 'hidden'
    return () => {
      active = false
      element.removeChild(track)
    }
  }, [src])
  return (
    <details className="qf-transcript" open={failed || undefined}>
      <summary>{t('Trascrizione', 'Transcript')}</summary>
      {src && !lines ? <p>{t('Caricamento…', 'Loading…')}</p> : !lines?.length ? (
        <p role="status">{t('Trascrizione non disponibile.', 'Transcript unavailable.')}</p>
      ) : lines.map((line) => (
        <button type="button" disabled={failed} key={line.startTime} onClick={() => seek(line.startTime)}>
          <span>{timecode(line.startTime)}</span>{line.text}
        </button>
      ))}
    </details>
  )
}

export default function Watch({ film, t, lang }) {
  const player = useRef(null)
  const [chapter, setChapter] = useState(0)
  const [failed, setFailed] = useState(!asset(film, 'film.mp4'))
  const id = recordId(film.refs[0])
  const seek = (seconds) => {
    const video = player.current
    if (!video || failed) return
    const box = video.getBoundingClientRect()
    if (box.top < 0 || box.bottom > window.innerHeight) video.scrollIntoView({ block: 'center' })
    video.currentTime = seconds
    // A blocked autoplay leaves the native play button available at the selected time.
    video.play().catch(() => {})
  }
  function setCaptions() {
    const tracks = player.current.textTracks
    for (const track of tracks) {
      track.mode = lang === 'en' && track.language === lang ? 'showing' : 'disabled'
    }
  }
  useEffect(setCaptions, [lang])
  return (
    <div className="qf-watch">
      <div className="ql-detailtop">
        <a href={link('', lang)}><ArrowLeft /> {t('Catalogo', 'Catalog')}</a>
        <div className="ql-links">
          {film.refs.map((ref) => (
            <a key={ref} href={link(recordId(ref), lang)}>{ref} <ArrowUpRight /></a>
          ))}
          <a className="ql-research-link" href={labLink(id, lang, film.comparison)}>
            <FlaskConical />{film.comparison ? t('Esamina E33', 'Inspect E33') : t('Apri nel Lab', 'Open in Lab')}
          </a>
        </div>
      </div>
      <small>{t(...film.scope)}</small>
      <h1 tabIndex={-1}>{t(...film.title)}</h1>
      <p>{t(...film.question)}</p>
      <div className="qf-stage">
        <div>
          <video ref={player} controls playsInline preload="metadata"
            src={asset(film, 'film.mp4')} poster={asset(film, 'poster.jpg')}
            aria-label={t(...film.title)}
            onLoadedMetadata={setCaptions} onError={() => setFailed(true)}
            onTimeUpdate={({ currentTarget }) => setChapter(chapterIndex(film, currentTarget.currentTime))}
          >
            <track kind="captions" label="Italiano" srcLang="it" src={asset(film, 'it.vtt')} />
            <track kind="captions" label="English" srcLang="en" src={asset(film, 'en.vtt')} />
          </video>
          {failed ? (
            <p role="alert">{t('Video non disponibile. Leggi la trascrizione qui sotto.', 'Video unavailable. Read the transcript below.')}</p>
          ) : (
            <p className="qf-meta">{t('Voce sintetica italiana · Sottotitoli IT / EN', 'Italian synthetic narration · IT / EN captions')}</p>
          )}
        </div>
        <section className="qf-chapters">
          <h2><ListVideo aria-hidden="true" />{t('Capitoli', 'Chapters')}</h2>
          {film.chapters.map(([frame, it, en], index) => (
            <button type="button" disabled={failed} key={frame} onClick={() => seek(frame / fps)}
              aria-current={index === chapter ? 'true' : undefined}>
              <span>{timecode(frame / fps)}</span>{t(it, en)}
            </button>
          ))}
        </section>
      </div>
      <div className="qf-read">
        <section><h2>{t('Cosa osserviamo', 'What we see')}</h2><p>{t(...film.finding)}</p></section>
        <section><h2>{t('Domanda aperta', 'Open question')}</h2><p>{t(...film.next)}</p></section>
      </div>
      <Transcript key={lang} {...{ film, t, lang, seek, failed }} />
      <FilmShelf {...{ t, lang }} omit={film} />
    </div>
  )
}
