import { useEffect, useRef, useState } from 'react'
import { Maximize, Minimize, Rotate3D, Orbit, Play, Pause, RotateCcw, Minus, Plus } from 'lucide-react'
import { rad } from './physics'

const colors = ['#55deff', '#ad8aff', '#c0fc74']
const italianLabels = {
  waves: ['Onda A', 'Onda B', 'Risultante'],
  mirror: ['Originale', 'Direzione u', 'Riflesso'],
  grover: ['Non marcati', 'Marcati', 'Stato'],
  test: ['Segno +', 'Segno −', 'P(0)'],
}
const englishLabels = {
  waves: ['Wave A', 'Wave B', 'Resultant'],
  mirror: ['Original', 'Direction u', 'Reflected'],
  grover: ['Unmarked', 'Marked', 'State'],
  test: ['Sign +', 'Sign −', 'P(0)'],
}
const initial = { yaw: -0.34, pitch: 0.36, zoom: 1 }

function paint(canvas, p, m, camera, visible, time) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight
  const ratio = Math.min(2, window.devicePixelRatio || 1)
  if (!w || !h) return
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, w, h)
  const { yaw, pitch, zoom } = camera
  const scale = Math.min(w / 10.8, h / 5.6) * zoom
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cp = Math.cos(pitch),
    sp = Math.sin(pitch)
  function project(x, y, z) {
    const depth = cy * z - sy * x
    return [w / 2 + scale * (cy * x + sy * z), h * 0.52 + scale * (sp * depth - cp * y)]
  }
  function path(points, color, width = 1, opacity = 1, glow = 0) {
    ctx.beginPath()
    for (const point of points) ctx.lineTo(...point)
    ctx.globalAlpha = opacity
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.shadowColor = color
    ctx.shadowBlur = glow
    ctx.stroke()
    ctx.shadowBlur = 0
    ctx.globalAlpha = 1
  }
  function label(point, text, color = '#9da6ba', offset = -12) {
    ctx.font = '12px "IBM Plex Mono",monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = color
    ctx.fillText(text, point[0], point[1] + offset)
  }
  function dot(point, color, r = 4) {
    ctx.beginPath()
    ctx.arc(...point, r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.shadowBlur = 12
    ctx.shadowColor = color
    ctx.fill()
    ctx.shadowBlur = 0
  }
  const floor = -1.52
  for (let i = -12; i <= 12; i++) {
    path([project(i * 0.45, floor, -3), project(i * 0.45, floor, 3)], '#697b9a', 0.8, i % 2 ? 0.12 : 0.23)
  }
  for (let j = -6; j <= 6; j++) {
    path([project(-5.4, floor, j / 2), project(5.4, floor, j / 2)], '#697b9a', 0.8, j % 2 ? 0.12 : 0.23)
  }
  const axis = '#798497'
  if (p.mode === 'waves') {
    const [a, b] = m.before,
      i = p.pair * 2
    const norm = Math.hypot(a[i], a[i + 1], b[i], b[i + 1]) || 1
    const length = 4.52
    const wavePoint = (t, theta, n) => {
      const x = t * 4 * Math.PI
      const phase = x + p.phi * rad
      const A = (a[i] * Math.cos(x) - a[i + 1] * Math.sin(x)) * Math.cos(theta * rad)
      const B = (b[i] * Math.cos(phase) - b[i + 1] * Math.sin(phase)) * Math.sin(theta * rad)
      return project(
        (2 * t - 1) * length,
        (1.56 * (n === 0 ? A : n === 1 ? B : A + B)) / norm,
        (theta / 90 - 0.5) * 3.8,
      )
    }
    const samples = 180
    function line(n, theta) {
      return Array.from({ length: samples + 1 }, (_, i) => wavePoint(i / samples, theta, n))
    }
    path([project(-length, 0, 0), project(length, 0, 0)], axis, 1, 0.48)
    path([project(-length, floor, 0), project(-length, 1.48, 0)], axis, 1, 0.45)
    for (let i = 0; i < 5; i++) {
      const x = (i / 2 - 1) * length
      path([project(x, floor, 0), project(x, 0, 0)], axis, 0.7, 0.3)
      if (w > 480 || i % 2 === 0) label(project(x, floor, 0), i * 180 + '°', undefined, 17)
    }
    label(project(-length, 1.48, 0), 'Re', axis, -7)
    ctx.globalCompositeOperation = 'lighter'
    for (let n = 0; n < 3; n++) {
      if (!visible[n]) continue
      const color = colors[n]
      for (let j = 0; j <= 60; j++) {
        const theta = (90 * j) / 60
        const opacity = 0.07 + 0.19 * Math.exp(-Math.abs(theta - p.theta) / 17)
        path(line(n, theta), color, 0.8, opacity)
      }
      for (let k = 0; k <= 90; k++) {
        const points = []
        for (let j = 0; j <= 30; j++) points.push(wavePoint(k / 90, j * 3, n))
        path(points, color, 0.65, 0.13)
        for (let j = 0; j <= 30; j += 2) {
          ctx.globalAlpha = 0.54
          ctx.fillStyle = color
          ctx.fillRect(points[j][0], points[j][1], 1.2, 1.2)
        }
        ctx.globalAlpha = 1
      }
    }
    ctx.globalCompositeOperation = 'source-over'
    for (let n = 0; n < 3; n++) {
      if (!visible[n]) continue
      const center = line(n, p.theta)
      path(center, colors[n], n === 2 ? 3 : 2, 1, 13)
      path(center, colors[n], n === 2 ? 1.8 : 1.2)
      const marker = wavePoint(time, p.theta, n)
      dot(marker, colors[n], 5)
      dot(marker, '#fff', 2.4)
    }
  } else if (p.mode === 'mirror') {
    const origin = project(-3, 0, 0)
    const len = Math.hypot(...m.before[0])
    const angle = Math.asin(m.dot / len)
    const sign = Math.sign(angle) || 1
    const x = -3 + 6 * Math.cos(angle)
    const y = 6 * Math.sin(angle)
    path([origin, project(4, 0, 0)], axis)
    for (const [j, end, name] of [
      [0, project(x, y, 0), 'w'],
      [1, project(-3, 6 / len, 0), 'u'],
      [2, project(x, -y, 0), 'w′'],
    ]) {
      if (!visible[j]) continue
      path([origin, end], colors[j], 2.6, 1, 10)
      dot(end, colors[j])
      label(end, name, colors[j], j === 1 ? -12 : (j === 0 ? -sign : sign) * 18)
    }
    path([project(x, y, 0), project(x, -y, 0)], axis)
    label(project(0, 0, 0), 'u⊥', axis, 26)
  } else if (p.mode === 'grover') {
    const points = m.path.map(([t, j]) => project(3.2 * Math.cos(t), 1.6 * Math.sin(t), 4 * (j / 20 - 0.5)))
    const [angle] = m.path[p.k]
    const z = 4 * (p.k / 20 - 0.5)
    const o = project(0, 0, z),
      mid = project(3.2 * Math.cos(angle), 0, z)
    if (visible[0]) path([o, mid], colors[0], 3)
    if (visible[1]) path([mid, points[p.k]], colors[1], 3)
    if (visible[2]) {
      path(points, colors[2], 2, 0.65, 9)
      points.forEach((v, i) => dot(v, colors[2], i === p.k ? 6 : 2.5))
      path([o, points[p.k]], colors[2], 2)
      label(points[p.k], 'k = ' + p.k, colors[2], -16)
    }
  } else {
    const tracks = [[], [], []]
    for (let i = 0; i <= 360; i++) {
      const x = 8 * (i / 360 - 0.5)
      const c = Math.cos(i * rad) * m.overlap
      tracks[0].push(project(x, 1.5 * Math.cos(i * rad), -1))
      tracks[1].push(project(x, -1.5 * Math.cos(i * rad), 1))
      tracks[2].push(project(x, 1.5 * c, 0))
    }
    tracks.forEach((pts, n) => {
      if (!visible[n]) return
      path(pts, colors[n], 2.4, 1, 10)
      dot(pts[p.phi], colors[n])
    })
    label(project(-4, 0, 0), '½', axis)
    label(project(0, floor, 0), '180°', axis, 18)
  }
  const origin = [42, h - 37]
  for (const [j, v] of [
    [0, [1, 0, 0]],
    [1, [0, 1, 0]],
    [2, [0, 0, 1]],
  ]) {
    const [dx, dy] = project(...v)
    const target = (s) => [origin[0] + ((dx - w / 2) / scale) * s, origin[1] + ((dy - h * 0.52) / scale) * s]
    path([origin, target(20)], colors[j], 1.6)
    label(target(29), 'xyz'[j], colors[j], 4)
  }
}
export default function Scene({ p, m, english = true }) {
  const t = (it, en) => (english ? en : it)
  const labels = t(italianLabels, englishLabels)
  const canvas = useRef(null),
    drag = useRef(null)
  const [camera, setCamera] = useState(initial)
  const [visible, setVisible] = useState([true, true, true])
  const [time, setTime] = useState(0.27)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [large, setLarge] = useState(false)
  useEffect(() => {
    const draw = () => paint(canvas.current, p, m, camera, visible, time)
    draw()
    const observer = new ResizeObserver(draw)
    observer.observe(canvas.current)
    return () => observer.disconnect()
  }, [p, m, camera, visible, time])
  useEffect(() => {
    if (!playing) return
    let prev = performance.now(),
      id
    const tick = (now) => {
      const delta = ((now - prev) * speed) / 12000
      prev = now
      setTime((t) => (t + delta) % 1)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, speed])
  useEffect(() => {
    const escape = (e) => {
      if (e.key === 'Escape') setLarge(false)
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [])
  const zoom = (amount) => setCamera((c) => ({ ...c, zoom: Math.min(3, Math.max(0.5, c.zoom + amount)) }))
  return (
    <section className={'scene panel' + (large ? ' expanded' : '')}>
      <div className="view">
        <div className="legend">
          {labels[p.mode].map((label, i) => (
            <button
              key={i}
              aria-pressed={visible[i]}
              onClick={() => setVisible((old) => old.map((v, j) => (j === i ? !v : v)))}
            >
              <i style={{ background: colors[i] }} />
              {label}
            </button>
          ))}
        </div>
        <canvas
          ref={canvas}
          tabIndex={0}
          aria-label={t(
            'Grafico 3D. Ruota con trascinamento o frecce.',
            '3D plot. Drag or use the arrow keys to rotate.',
          )}
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY, ...camera }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onLostPointerCapture={() => (drag.current = null)}
          onPointerMove={(e) => {
            const d = drag.current
            if (d)
              setCamera({
                ...camera,
                yaw: d.yaw + (e.clientX - d.x) / 125,
                pitch: Math.max(-1.5, Math.min(1.5, d.pitch + (e.clientY - d.y) / 140)),
              })
          }}
          onKeyDown={(e) => {
            const step = {
              ArrowLeft: [-0.1, 0],
              ArrowRight: [0.1, 0],
              ArrowDown: [0, 0.1],
              ArrowUp: [0, -0.1],
            }[e.key]
            if (step) {
              e.preventDefault()
              setCamera({ ...camera, yaw: camera.yaw + step[0], pitch: camera.pitch + step[1] })
            }
          }}
        />
        <div className="tools">
          <button
            title={large ? t('Riduci', 'Collapse') : t('Espandi', 'Expand')}
            onClick={() => setLarge(!large)}
          >
            {large ? <Minimize /> : <Maximize />}
          </button>
          <button title={t('Ripristina vista', 'Reset view')} onClick={() => setCamera(initial)}>
            <Rotate3D />
          </button>
          <button title={t('Ingrandisci', 'Zoom in')} onClick={() => zoom(0.2)}>
            <Plus />
          </button>
          <button title={t('Riduci zoom', 'Zoom out')} onClick={() => zoom(-0.2)}>
            <Minus />
          </button>
        </div>
        <span className="dragHint">
          <Orbit /> {t('Trascina per ruotare', 'Drag to rotate')}
        </span>
      </div>
      {p.mode === 'waves' ? (
        <div className="transport">
          <button
            className="play"
            title={playing ? t('Pausa', 'Pause') : t('Riproduci', 'Play')}
            onClick={() => setPlaying(!playing)}
          >
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          <button
            title={t('Torna a zero', 'Reset to zero')}
            onClick={() => {
              setPlaying(false)
              setTime(0)
            }}
          >
            <RotateCcw />
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.001"
            value={time}
            aria-label={t('Angolo di osservazione', 'Viewing angle')}
            onChange={(e) => {
              setTime(+e.target.value)
              setPlaying(false)
            }}
            style={{ '--progress': time * 100 + '%' }}
          />
          <output>
            {(time * 720).toFixed(0)}° <span>/ 720°</span>
          </output>
          <select
            aria-label={t('Velocità', 'Speed')}
            value={speed}
            onChange={(e) => setSpeed(+e.target.value)}
          >
            {[0.5, 1, 1.5, 2].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="transport blurb">
          {p.mode === 'mirror'
            ? t(
                'Piano di w e u · le componenti lungo u sono speculari',
                'Plane of w and u · components along u have opposite signs',
              )
            : p.mode === 'grover'
              ? t(
                  'x, y · ampiezze nei due sottospazi   /   z · iterazione',
                  'x, y · amplitudes in the two subspaces   /   z · iteration',
                )
              : t(
                  'x · fase   /   y · probabilità centrata su ½   /   z · traccia',
                  'x · phase   /   y · probability centered on ½   /   z · trace',
                )}
        </div>
      )}
    </section>
  )
}
