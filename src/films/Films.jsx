import { ArrowUpRight, CirclePlay, Play } from 'lucide-react'
import { filmUrl, films, filmsFor, fps, timecode } from './films.js'
import './films.css'

// Resolve filenames at build time. Loading this module never requests an MP4.
const assets = import.meta.glob('./media/*/*.{jpg,vtt,mp4}', {
  eager: true,
  import: 'default',
  query: '?url&no-inline',
})
export const asset = (film, name) => assets['./media/' + film.slug + '/' + name]

function Preview({ film, lang, t, detail }) {
  const title = t(...film.title)
  return (
    <a className="qf-preview" href={filmUrl(film, lang)}>
      <span className="qf-cover">
        <img alt="" src={asset(film, 'poster.jpg')} width="640" height="360" loading="lazy" />
        <span><Play aria-hidden="true" fill="currentColor" /></span>
      </span>
      <span className="qf-caption">
        <small>{film.refs.join(' × ')} · {timecode(Math.round(film.frames / fps))}</small>
        <strong>{title}</strong>
        {detail && <span>{t(...film.question)}</span>}
      </span>
      {detail && <ArrowUpRight aria-hidden="true" />}
    </a>
  )
}

export function FilmShelf({ t, lang, omit }) {
  const items = films.filter((film) => film !== omit)
  if (!items.length) return null
  return (
    <section className="qf-shelf">
      <h2><CirclePlay aria-hidden="true" />{omit ? t('Altri video', 'More videos') : t('Ipotesi in video', 'Video guides')}</h2>
      <div className="qf-list">
        {items.map((film) => <Preview key={film.slug} {...{ film, lang, t }} />)}
      </div>
    </section>
  )
}

export function FilmLink({ record, t, lang, compact = false }) {
  return filmsFor(record).map((film) =>
    compact ? (
      <a key={film.slug} className="qf-link" href={filmUrl(film, lang)}>
        <CirclePlay aria-hidden="true" /> {t(...film.title)} · {timecode(Math.round(film.frames / fps))}
      </a>
    ) : (
      <Preview key={film.slug} detail {...{ film, lang, t }} />
    ),
  )
}
