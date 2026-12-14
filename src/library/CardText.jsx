import { link } from './Labels.js'

// Link only IDs that resolve in this edition. Leave punctuation and unsupported IDs intact.
export function CardText({ text, data, lang, id }) {
  const pattern = /(\b[HPR]\d+(?:\.v?\d+)*(?:-[A-Za-z0-9]+|[+-])?)(?!\w)/g
  return text.split(pattern).map((token, i) => {
    if (i % 2 === 0 || token === id) return token
    const record = data.records.find((r) => r.id === token || r.screen?.revision === token)
    return record ? (
      <a
        className="ql-reference"
        key={i}
        href={link(record.id, lang)}
        aria-label={token + ' · ' + record.title[lang]}
      >
        {token}
      </a>
    ) : (
      token
    )
  })
}
