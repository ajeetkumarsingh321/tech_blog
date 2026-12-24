/* Reactor Unit 3 report - small SVG chart library (no dependencies).
 * Colours come from CSS custom properties (light/dark), marks follow the
 * report's chart specs: 2px lines, >= 8px markers, recessive grid, a legend
 * for >= 2 series plus direct end labels, a hover layer and a table view.
 */
;(function () {
  'use strict'
  const NS = 'http://www.w3.org/2000/svg'
  let W = 680

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag)
    for (const k in attrs || {}) e.setAttribute(k, attrs[k])
    if (parent) parent.appendChild(e)
    return e
  }
  function fmt(v, d) {
    if (v === null || v === undefined || Number.isNaN(v)) return '–'
    if (typeof v !== 'number') return String(v)
    return v.toFixed(d === undefined ? 3 : d)
  }
  function scale(d0, d1, r0, r1) {
    return (v) => r0 + ((v - d0) / (d1 - d0 || 1)) * (r1 - r0)
  }
  function niceTicks(lo, hi, n) {
    const span = hi - lo || 1
    const step0 = span / (n || 5)
    const mag = Math.pow(10, Math.floor(Math.log10(step0)))
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0)
    const out = []
    for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-12; v += step) out.push(+v.toFixed(10))
    return out
  }

  /* ---------- shared chrome ---------- */
  // Draw at the container's real width so text keeps its designed size.
  // Hidden containers (width 0) fall back to 680 and are capped there by CSS.
  function autoW(host) {
    const w = host.getBoundingClientRect().width - 34 // figure padding + border
    return w >= 240 ? Math.round(Math.min(w, 1200)) : 680
  }

  function frame(host, cfg, height) {
    const wrap = document.createElement('figure')
    wrap.className = 'chart'
    if (cfg.title) {
      const t = document.createElement('figcaption')
      t.innerHTML =
        `<span class="chart-title">${cfg.title}</span>` +
        (cfg.subtitle ? `<span class="chart-sub">${cfg.subtitle}</span>` : '')
      wrap.appendChild(t)
    }
    if (cfg.legend && cfg.legend.length > 1) {
      const lg = document.createElement('div')
      lg.className = 'legend'
      lg.innerHTML = cfg.legend
        .map(
          (s) =>
            `<span class="lg-item"><span class="lg-swatch ${s.dash ? 'dash' : ''}" ` +
            `style="--c:var(--series-${s.slot})"></span>${s.name}</span>`
        )
        .join('')
      wrap.appendChild(lg)
    }
    const box = document.createElement('div')
    box.className = 'plot'
    wrap.appendChild(box)
    const svg = el(
      'svg',
      {
        viewBox: `0 0 ${W} ${height}`,
        role: 'img',
        'aria-label': cfg.title || 'chart',
        style: `max-width:${W}px`,
      },
      box
    )
    const tip = document.createElement('div')
    tip.className = 'tip'
    box.appendChild(tip)
    host.appendChild(wrap)
    return { wrap, svg, tip, box }
  }

  function tableView(wrap, head, rows) {
    const d = document.createElement('details')
    d.className = 'table-view'
    d.innerHTML = '<summary>Table view</summary>'
    const t = document.createElement('table')
    t.innerHTML =
      '<thead><tr>' +
      head.map((h) => `<th>${h}</th>`).join('') +
      '</tr></thead><tbody>' +
      rows
        .map(
          (r) =>
            '<tr>' +
            r.map((c) => `<td>${typeof c === 'number' ? fmt(c, 4) : c}</td>`).join('') +
            '</tr>'
        )
        .join('') +
      '</tbody>'
    d.appendChild(t)
    wrap.appendChild(d)
  }

  function showTip(tip, box, html, x, y) {
    tip.innerHTML = html
    tip.style.display = 'block'
    const bw = box.clientWidth,
      tw = tip.offsetWidth
    const px = (x / W) * bw
    tip.style.left = Math.min(Math.max(px + 12, 0), bw - tw - 4) + 'px'
    tip.style.top = Math.max((y / W) * bw - 10, 0) + 'px'
  }
  function hideTip(tip) {
    tip.style.display = 'none'
  }

  function axes(svg, m, H, xs, ys, xt, yt, cfg) {
    const g = el('g', { class: 'axes' }, svg)
    yt.forEach((v) => {
      el('line', { x1: m.l, x2: W - m.r, y1: ys(v), y2: ys(v), class: 'grid' }, g)
      const t = el('text', { x: m.l - 6, y: ys(v) + 4, class: 'tick', 'text-anchor': 'end' }, g)
      t.textContent = cfg.yfmt ? cfg.yfmt(v) : fmt(v, cfg.ydec === undefined ? 2 : cfg.ydec)
    })
    el('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'baseline' }, g)
    xt.forEach((v) => {
      const t = el('text', { x: xs(v), y: H - m.b + 16, class: 'tick', 'text-anchor': 'middle' }, g)
      t.textContent = cfg.xfmt ? cfg.xfmt(v) : fmt(v, cfg.xdec === undefined ? 0 : cfg.xdec)
    })
    if (cfg.xlabel) {
      const t = el(
        'text',
        { x: (m.l + W - m.r) / 2, y: H - 6, class: 'axis-title', 'text-anchor': 'middle' },
        g
      )
      t.textContent = cfg.xlabel
    }
    if (cfg.ylabel) {
      const t = el('text', { x: 12, y: m.t - 10, class: 'axis-title' }, g)
      t.textContent = cfg.ylabel
    }
  }

  /* ---------- line chart (crosshair + tooltip) ---------- */
  function line(host, cfg) {
    W = cfg.width || autoW(host)
    const H = cfg.height || 300
    const m = {
      l: 52,
      r: cfg.endLabels === false ? 20 : 120,
      t: cfg.compact ? 8 : 28,
      b: cfg.compact ? 22 : 42,
    }
    const { wrap, svg, tip, box } = frame(host, { ...cfg, legend: cfg.series }, H)
    const xsAll = cfg.series.flatMap((s) => s.points.map((p) => p[0]))
    const ysAll = cfg.series
      .flatMap((s) => s.points.map((p) => p[1]))
      .concat(cfg.band ? [cfg.band.y0, cfg.band.y1] : [])
      .concat((cfg.refs || []).map((r) => r.y))
      .filter((v) => v !== null)
    const x0 = cfg.xmin !== undefined ? cfg.xmin : Math.min(...xsAll)
    const x1 = cfg.xmax !== undefined ? cfg.xmax : Math.max(...xsAll)
    let y0 = cfg.ymin !== undefined ? cfg.ymin : Math.min(...ysAll)
    let y1 = cfg.ymax !== undefined ? cfg.ymax : Math.max(...ysAll)
    if (cfg.ymin === undefined) y0 -= (y1 - y0) * 0.05
    if (cfg.ymax === undefined) y1 += (y1 - y0) * 0.05
    const xs = scale(x0, x1, m.l, W - m.r),
      ys = scale(y0, y1, H - m.b, m.t)
    const yt = niceTicks(y0, y1, cfg.compact ? 3 : 5),
      xt = cfg.xticks || niceTicks(x0, x1, 7)
    if (cfg.band) {
      el(
        'rect',
        {
          x: m.l,
          width: W - m.l - m.r,
          y: ys(cfg.band.y1),
          height: ys(cfg.band.y0) - ys(cfg.band.y1),
          class: 'band',
        },
        svg
      )
      const t = el('text', { x: m.l + 6, y: ys(cfg.band.y1) + 13, class: 'band-label' }, svg)
      t.textContent = cfg.band.label
    }
    axes(svg, m, H, xs, ys, xt, yt, cfg)
    ;(cfg.refs || []).forEach((r) => {
      el('line', { x1: m.l, x2: W - m.r, y1: ys(r.y), y2: ys(r.y), class: 'ref' }, svg)
      const t = el(
        'text',
        { x: W - m.r - 4, y: ys(r.y) - 5, class: 'ref-label', 'text-anchor': 'end' },
        svg
      )
      t.textContent = r.label
    })
    ;(cfg.vrefs || []).forEach((r, i) => {
      el('line', { x1: xs(r.x), x2: xs(r.x), y1: m.t, y2: H - m.b, class: 'ref' }, svg)
      const t = el('text', { x: xs(r.x) + 4, y: m.t + 10 + 14 * i, class: 'ref-label' }, svg)
      t.textContent = r.label
    })
    const ends = []
    cfg.series.forEach((s) => {
      const pts = s.points.filter((p) => p[1] !== null)
      if (!pts.length) return
      const d = pts
        .map((p, i) => (i ? 'L' : 'M') + xs(p[0]).toFixed(1) + ' ' + ys(p[1]).toFixed(1))
        .join(' ')
      el(
        'path',
        {
          d,
          class: 'series-line' + (s.dash ? ' dash' : ''),
          style: `stroke:var(--series-${s.slot})`,
        },
        svg
      )
      if (s.markers)
        pts.forEach((p) =>
          el(
            'circle',
            {
              cx: xs(p[0]),
              cy: ys(p[1]),
              r: 4,
              class: 'marker',
              style: `fill:var(--series-${s.slot})`,
            },
            svg
          )
        )
      const last = pts[pts.length - 1]
      ends.push({ y: ys(last[1]), x: xs(last[0]), name: s.name })
    })
    if (cfg.endLabels !== false && cfg.series.length <= 4) {
      ends.sort((a, b) => a.y - b.y)
      for (let i = 1; i < ends.length; i++)
        if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15
      ends.forEach((e) => {
        const t = el('text', { x: W - m.r + 8, y: e.y + 4, class: 'end-label' }, svg)
        t.textContent = e.name
      })
    }
    // hover layer
    const xsU = [...new Set(xsAll)].sort((a, b) => a - b)
    const cross = el(
      'line',
      { y1: m.t, y2: H - m.b, class: 'crosshair', visibility: 'hidden' },
      svg
    )
    const hit = el(
      'rect',
      { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, class: 'hit' },
      svg
    )
    hit.addEventListener('mousemove', (ev) => {
      const r = svg.getBoundingClientRect()
      const px = ((ev.clientX - r.left) / r.width) * W
      let best = xsU[0]
      xsU.forEach((v) => {
        if (Math.abs(xs(v) - px) < Math.abs(xs(best) - px)) best = v
      })
      cross.setAttribute('x1', xs(best))
      cross.setAttribute('x2', xs(best))
      cross.setAttribute('visibility', 'visible')
      const rows = cfg.series
        .map((s) => {
          const p = s.points.find((q) => q[0] === best)
          return (
            `<div><span class="lg-swatch ${s.dash ? 'dash' : ''}" style="--c:var(--series-${s.slot})"></span>` +
            `${s.name}: <b>${p ? fmt(p[1], cfg.tipdec || 3) : '–'}</b></div>`
          )
        })
        .join('')
      showTip(
        tip,
        box,
        `<div class="tip-h">${cfg.xname || cfg.xlabel || 'x'} ${fmt(best, cfg.xdec || 0)}</div>${rows}`,
        xs(best),
        m.t
      )
    })
    hit.addEventListener('mouseleave', () => {
      hideTip(tip)
      cross.setAttribute('visibility', 'hidden')
    })
    tableView(
      wrap,
      [cfg.xname || cfg.xlabel || 'x'].concat(cfg.series.map((s) => s.name)),
      xsU.map((x) =>
        [fmt(x, cfg.xdec || 0)].concat(
          cfg.series.map((s) => {
            const p = s.points.find((q) => q[0] === x)
            return p ? p[1] : '–'
          })
        )
      )
    )
  }

  /* ---------- horizontal bars ---------- */
  function hbar(host, cfg) {
    W = cfg.width || autoW(host)
    const rowH = cfg.rowH || 30,
      m = { l: cfg.left || 200, r: 70, t: cfg.rowH ? 4 : 18, b: cfg.rowH ? 20 : 38 }
    const H = m.t + m.b + rowH * cfg.rows.length
    const { wrap, svg, tip, box } = frame(host, cfg, H)
    const x1 = cfg.xmax !== undefined ? cfg.xmax : Math.max(...cfg.rows.map((r) => r.value)) * 1.1
    const xs = scale(0, x1, m.l, W - m.r)
    niceTicks(0, x1, 5).forEach((v) => {
      el('line', { x1: xs(v), x2: xs(v), y1: m.t, y2: H - m.b, class: 'grid' }, svg)
      const t = el(
        'text',
        { x: xs(v), y: H - m.b + 16, class: 'tick', 'text-anchor': 'middle' },
        svg
      )
      t.textContent = cfg.xfmt ? cfg.xfmt(v) : fmt(v, cfg.xdec !== undefined ? cfg.xdec : 2)
    })
    if (cfg.xlabel) {
      const t = el(
        'text',
        { x: (m.l + W - m.r) / 2, y: H - 6, class: 'axis-title', 'text-anchor': 'middle' },
        svg
      )
      t.textContent = cfg.xlabel
    }
    if (cfg.ref !== undefined) {
      el(
        'line',
        { x1: xs(cfg.ref.x), x2: xs(cfg.ref.x), y1: m.t - 6, y2: H - m.b, class: 'ref' },
        svg
      )
      const t = el('text', { x: xs(cfg.ref.x) + 4, y: m.t - 6, class: 'ref-label' }, svg)
      t.textContent = cfg.ref.label
    }
    cfg.rows.forEach((r, i) => {
      const y = m.t + i * rowH + 6,
        h = rowH - 12
      const lab = el(
        'text',
        { x: m.l - 8, y: y + h / 2 + 4, class: 'cat', 'text-anchor': 'end' },
        svg
      )
      lab.textContent = r.label
      const w = Math.max(xs(r.value) - m.l, r.value > 0 ? 2 : 0)
      const fill = r.status ? `var(--status-${r.status})` : `var(--series-${r.slot || 1})`
      const bar = el('rect', { x: m.l, y, width: w, height: h, rx: 4, style: `fill:${fill}` }, svg)
      const v = el('text', { x: m.l + w + 6, y: y + h / 2 + 4, class: 'val' }, svg)
      v.textContent =
        (cfg.vfmt ? cfg.vfmt(r.value) : fmt(r.value, cfg.vdec !== undefined ? cfg.vdec : 2)) +
        (r.tag ? '  ' + r.tag : '')
      const hitr = el('rect', { x: 0, y: y - 6, width: W, height: rowH, class: 'hit' }, svg)
      hitr.addEventListener('mousemove', () =>
        showTip(
          tip,
          box,
          `<div class="tip-h">${r.label}</div><div>${cfg.vname || 'value'}: <b>${cfg.vfmt ? cfg.vfmt(r.value) : fmt(r.value, Math.max(cfg.vdec || 3, 3))}</b></div>` +
            (r.note ? `<div class="tip-note">${r.note}</div>` : ''),
          xs(r.value),
          y
        )
      )
      hitr.addEventListener('mouseleave', () => hideTip(tip))
    })
    tableView(
      wrap,
      ['', cfg.vname || 'value', 'note'],
      cfg.rows.map((r) => [r.label, r.value, (r.tag || '') + ' ' + (r.note || '')])
    )
  }

  /* ---------- forest plot (estimate + interval) ---------- */
  function forest(host, cfg) {
    W = cfg.width || autoW(host)
    const rowH = 40,
      m = { l: cfg.left || 230, r: 40, t: 24, b: 40 }
    const H = m.t + m.b + rowH * cfg.rows.length
    const { wrap, svg, tip, box } = frame(host, cfg, H)
    const vals = cfg.rows.flatMap((r) => [r.lo, r.hi, r.est]).concat([0])
    let x0 = Math.min(...vals),
      x1 = Math.max(...vals)
    const pad = (x1 - x0) * 0.08
    x0 -= pad
    x1 += pad
    const xs = scale(x0, x1, m.l, W - m.r)
    niceTicks(x0, x1, 6).forEach((v) => {
      el('line', { x1: xs(v), x2: xs(v), y1: m.t, y2: H - m.b, class: 'grid' }, svg)
      const t = el(
        'text',
        { x: xs(v), y: H - m.b + 16, class: 'tick', 'text-anchor': 'middle' },
        svg
      )
      t.textContent = fmt(v, 2)
    })
    el('line', { x1: xs(0), x2: xs(0), y1: m.t - 8, y2: H - m.b, class: 'zero' }, svg)
    const zl = el('text', { x: xs(0) + 4, y: m.t - 10, class: 'ref-label' }, svg)
    zl.textContent = cfg.zeroLabel || 'no difference'
    if (cfg.xlabel) {
      const t = el(
        'text',
        { x: (m.l + W - m.r) / 2, y: H - 6, class: 'axis-title', 'text-anchor': 'middle' },
        svg
      )
      t.textContent = cfg.xlabel
    }
    cfg.rows.forEach((r, i) => {
      const y = m.t + i * rowH + rowH / 2
      const lab = el('text', { x: m.l - 10, y: y - 2, class: 'cat', 'text-anchor': 'end' }, svg)
      lab.textContent = r.label
      const sub = el(
        'text',
        { x: m.l - 10, y: y + 12, class: 'cat-sub', 'text-anchor': 'end' },
        svg
      )
      sub.textContent = r.verdict
      el(
        'line',
        {
          x1: xs(r.lo),
          x2: xs(r.hi),
          y1: y,
          y2: y,
          class: 'whisker',
          style: `stroke:var(--series-${r.slot || 1})`,
        },
        svg
      )
      ;[r.lo, r.hi].forEach((v) =>
        el(
          'line',
          {
            x1: xs(v),
            x2: xs(v),
            y1: y - 5,
            y2: y + 5,
            class: 'whisker',
            style: `stroke:var(--series-${r.slot || 1})`,
          },
          svg
        )
      )
      el(
        'circle',
        {
          cx: xs(r.est),
          cy: y,
          r: 5,
          class: 'marker ringed',
          style: `fill:var(--series-${r.slot || 1})`,
        },
        svg
      )
      const hitr = el('rect', { x: 0, y: y - rowH / 2, width: W, height: rowH, class: 'hit' }, svg)
      hitr.addEventListener('mousemove', () =>
        showTip(
          tip,
          box,
          `<div class="tip-h">${r.label}</div><div>mean difference <b>${fmt(r.est, 3)}</b></div>` +
            `<div>95% t-interval [${fmt(r.lo, 3)}, ${fmt(r.hi, 3)}]</div><div>${r.verdict}</div>`,
          xs(r.est),
          y
        )
      )
      hitr.addEventListener('mouseleave', () => hideTip(tip))
    })
    tableView(
      wrap,
      ['comparison', 'mean difference', '95% low', '95% high', 'result'],
      cfg.rows.map((r) => [r.label, r.est, r.lo, r.hi, r.verdict])
    )
  }

  /* ---------- dumbbell (paired cases) ---------- */
  function dumbbell(host, cfg) {
    W = cfg.width || autoW(host)
    const rowH = 30,
      m = { l: 150, r: 40, t: 18, b: 40 }
    const H = m.t + m.b + rowH * cfg.rows.length
    const { wrap, svg, tip, box } = frame(host, { ...cfg, legend: cfg.keys }, H)
    const vals = cfg.rows.flatMap((r) => r.values)
    const xs = scale(0, Math.max(...vals) * 1.08, m.l, W - m.r)
    niceTicks(0, Math.max(...vals) * 1.08, 6).forEach((v) => {
      el('line', { x1: xs(v), x2: xs(v), y1: m.t, y2: H - m.b, class: 'grid' }, svg)
      const t = el(
        'text',
        { x: xs(v), y: H - m.b + 16, class: 'tick', 'text-anchor': 'middle' },
        svg
      )
      t.textContent = fmt(v, 2)
    })
    if (cfg.xlabel) {
      const t = el(
        'text',
        { x: (m.l + W - m.r) / 2, y: H - 6, class: 'axis-title', 'text-anchor': 'middle' },
        svg
      )
      t.textContent = cfg.xlabel
    }
    cfg.rows.forEach((r, i) => {
      const y = m.t + i * rowH + rowH / 2
      const lab = el('text', { x: m.l - 10, y: y + 4, class: 'cat', 'text-anchor': 'end' }, svg)
      lab.textContent = r.label
      el(
        'line',
        {
          x1: xs(Math.min(...r.values)),
          x2: xs(Math.max(...r.values)),
          y1: y,
          y2: y,
          class: 'connector',
        },
        svg
      )
      r.values.forEach((v, k) =>
        el(
          'circle',
          {
            cx: xs(v),
            cy: y,
            r: 5,
            class: 'marker ringed',
            style: `fill:var(--series-${cfg.keys[k].slot})`,
          },
          svg
        )
      )
      const hitr = el('rect', { x: 0, y: y - rowH / 2, width: W, height: rowH, class: 'hit' }, svg)
      hitr.addEventListener('mousemove', () =>
        showTip(
          tip,
          box,
          `<div class="tip-h">${r.label}</div>` +
            cfg.keys
              .map(
                (k, j) =>
                  `<div><span class="lg-swatch" style="--c:var(--series-${k.slot})"></span>${k.name}: <b>${fmt(r.values[j], 3)}</b></div>`
              )
              .join('') +
            (r.note ? `<div class="tip-note">${r.note}</div>` : ''),
          xs(Math.max(...r.values)),
          y
        )
      )
      hitr.addEventListener('mouseleave', () => hideTip(tip))
    })
    tableView(
      wrap,
      ['case'].concat(cfg.keys.map((k) => k.name)),
      cfg.rows.map((r) => [r.label].concat(r.values))
    )
  }

  /* ---------- pass/fail grid (conditions x cycles) ---------- */
  function grid(host, cfg) {
    W = cfg.width || autoW(host)
    const cell = 16,
      m = { l: cfg.left || 190, r: 16, t: 24, b: 36 }
    const nC = cfg.cols.length
    const cw = Math.min(cell, (W - m.l - m.r) / nC)
    const H = m.t + m.b + cell * cfg.rows.length
    const { wrap, svg, tip, box } = frame(host, cfg, H)
    cfg.rows.forEach((r, i) => {
      const y = m.t + i * cell
      const lab = el(
        'text',
        { x: m.l - 8, y: y + cell / 2 + 4, class: 'cat', 'text-anchor': 'end' },
        svg
      )
      lab.textContent = r.label
      r.values.forEach((v, j) => {
        const x = m.l + j * cw
        const st = v === null ? 'none' : v ? 'good' : 'critical'
        el(
          'rect',
          { x: x + 1, y: y + 1, width: cw - 2, height: cell - 2, rx: 2, class: 'cell ' + st },
          svg
        )
        if (v === false) {
          const t = el(
            'text',
            { x: x + cw / 2, y: y + cell / 2 + 4, class: 'cell-glyph', 'text-anchor': 'middle' },
            svg
          )
          t.textContent = '×'
        }
        const h = el('rect', { x, y, width: cw, height: cell, class: 'hit' }, svg)
        h.addEventListener('mousemove', () =>
          showTip(
            tip,
            box,
            `<div class="tip-h">${cfg.colname} ${cfg.cols[j]}</div><div>${r.label}: <b>${v === null ? 'not evaluated' : v ? 'pass' : 'fail'}</b></div>` +
              (cfg.notes && cfg.notes[j] ? `<div class="tip-note">${cfg.notes[j]}</div>` : ''),
            x,
            y
          )
        )
        h.addEventListener('mouseleave', () => hideTip(tip))
      })
    })
    cfg.cols.forEach((c, j) => {
      if (j % 5 === 0) {
        const t = el(
          'text',
          { x: m.l + j * cw + cw / 2, y: H - m.b + 14, class: 'tick', 'text-anchor': 'middle' },
          svg
        )
        t.textContent = c
      }
    })
    const t = el(
      'text',
      { x: (m.l + W - m.r) / 2, y: H - 6, class: 'axis-title', 'text-anchor': 'middle' },
      svg
    )
    t.textContent = cfg.colname
    tableView(
      wrap,
      [cfg.colname].concat(cfg.rows.map((r) => r.label)),
      cfg.cols.map((c, j) =>
        [c].concat(
          cfg.rows.map((r) => (r.values[j] === null ? '–' : r.values[j] ? 'pass' : 'fail'))
        )
      )
    )
  }

  window.RC = { line, hbar, forest, dumbbell, grid }

  // theme toggle
  document.addEventListener('click', (e) => {
    if (!e.target.closest || !e.target.closest('#theme')) return
    const r = document.documentElement
    const dark = r.dataset.theme
      ? r.dataset.theme === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches
    r.dataset.theme = dark ? 'light' : 'dark'
  })
})()
