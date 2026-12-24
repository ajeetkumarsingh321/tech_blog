/* Agent explainer - one recorded decision cycle through the six stages.
 * Data: window.EXPLAIN (written by build_explainer.py). The only values
 * computed here are what-if selections for other EBM weights eta:
 * J = J_eng + clip(eta * E~, +/- share * J_eng) over the recorded candidates.
 */
;(function () {
  'use strict'
  const D = window.EXPLAIN
  const NS = 'http://www.w3.org/2000/svg'
  const $ = (id) => document.getElementById(id)
  const f = (v, d = 3) => (v === null || v === undefined ? '–' : Number(v).toFixed(d))
  const sg = (v, d = 3) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d)
  const seqTxt = (s) => s.map((v) => sg(v, 2)).join(' ')
  // illustrative engineering units (display only): actual = low + normalized x (high - low)
  const SK = ['temperature', 'coolant flow', 'pressure', 'vibration']
  const UA = (k, v) => {
    const [lo, hi, u, d] = D.units[k]
    return `${(lo + v * (hi - lo)).toFixed(d)} ${u}`
  }
  const UD = (k, dv) => {
    const [lo, hi, u, d] = D.units[k]
    return `${dv >= 0 ? '+' : '−'}${Math.abs(dv * (hi - lo)).toFixed(d)} ${u}`
  }
  const UR = (k, a, b, sep = '–') => {
    const [lo, hi, u, d] = D.units[k]
    return `${(lo + a * (hi - lo)).toFixed(d)}${sep}${(lo + b * (hi - lo)).toFixed(d)} ${u}`
  }
  const PAN = (k, v, nd = 3) => `${UA(k, v)} (${f(v, nd)})` // plant only: 102.1 °C (0.521)
  // everywhere outside the plant drawing: normalized 0–1 values only (clean view)
  const AN = (k, v, nd = 3) => f(v, nd)
  const DN = (k, dv, nd = 2) => sg(dv, nd)
  const moveTxt = (s) => {
    const mv = s.filter((v) => v !== 0)
    if (!mv.length) return 'hold'
    return mv.every((v) => v === mv[0]) ? `${sg(mv[0], 2)} × ${mv.length}` : seqTxt(s)
  }

  function el(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag)
    for (const k in attrs || {}) e.setAttribute(k, attrs[k])
    if (text !== undefined) e.textContent = text
    if (parent) parent.appendChild(e)
    return e
  }
  function tip(node, text) {
    el('title', {}, node, text)
    return node
  }

  /* ---------- what-if selection ---------- */
  const r9 = (v) => Math.round(v * 1e9) / 1e9
  function lex(a, b) {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]
    return 0
  }
  function select(eta) {
    const rows = D.evaluated.map((e) => {
      const cap = D.share * e.J_eng
      const term = eta > 0 ? Math.max(-cap, Math.min(cap, eta * e.E)) : 0
      return Object.assign({}, e, {
        term,
        capped: eta > 0 && Math.abs(eta * e.E) > cap,
        Jw: e.J_eng + term,
      })
    })
    const ok = rows
      .filter((r) => r.eligible)
      .sort(
        (a, b) =>
          r9(a.Jw) - r9(b.Jw) || Math.abs(a.seq[0]) - Math.abs(b.seq[0]) || lex(a.seq, b.seq)
      )
    return { rows, best: ok[0] }
  }
  const RECORDED = D.plan.candidate_id

  /* ---------- state ---------- */
  const S = { stage: 4, eta: D.eta, playing: null, phase: null }
  const STAGES = [
    { name: 'Senses', tech: 'Read the plant', sub: 'Stage 1 · process data acquisition' },
    {
      name: 'Attention',
      tech: 'Check the data',
      sub: 'Stage 2 · data quality and state preparation',
    },
    {
      name: 'Understanding',
      tech: 'Infer the latent (hidden) state',
      sub: 'Stage 3 · Actionable World Model: Encoder + Latent Forward Model infer the current latent state',
    },
    {
      name: 'Imagination',
      tech: 'Simulate each option',
      sub: 'Stage 3 · Actionable World Model: Latent Forward Model predicts, Decoder returns measurements, Prediction Uncertainty Assessment checks uncertainty and support. It predicts; it never selects, authorizes or releases',
    },
    {
      name: 'Judgement',
      tech: 'Choose an eligible action',
      sub: 'Stage 4 · operational reasoning and planning',
    },
    { name: 'Permission', tech: 'Independent gate', sub: 'Stage 5 · independent governance' },
    { name: 'Action', tech: 'Execute and feel', sub: 'Stage 6 · controlled execution' },
  ]
  // brain analogy per stage: short tag on the card, one line in the tooltip
  const BRAIN = [
    ['sensory cortex', 'Sense organs turn the world into signals.'],
    ['thalamus', 'The brain filters input and trusts reliable signals more than noisy ones.'],
    [
      'perception',
      'The brain infers hidden causes from evidence, and notices surprise and novelty.',
    ],
    ['hippocampus', 'Mental simulation: picturing outcomes before acting.'],
    [
      'prefrontal cortex',
      'Weighing options and choosing one, using goals and learned preferences.',
    ],
    [
      'impulse control',
      'The ability to stop an action. Unlike the brain, this veto sits outside the agent.',
    ],
    ['motor cortex', 'Act, then compare how it felt with what was predicted (efference copy).'],
  ]
  const HUMAN = [
    'Like glancing at the dials: what do I see right now, and when did I see it?',
    'Like asking whether you can trust your eyes. A blurred, frozen or stale view is not acted on; you wait.',
    'Like making sense of a situation from what you see and what happened before: what is really going on inside, even where I cannot look?',
    'Like picturing the consequences before acting: if I turn this knob, where does the reactor go over the next 20 minutes? The agent pictures it 1,200 ways per option, because the future is uncertain.',
    'Like weighing options: the best option that passes every check wins, not merely the most attractive one.',
    'Like asking a supervisor to sign off: someone independent, with their own evidence, says yes or no.',
    'Like turning the knob and feeling whether it moved, then watching whether the world responds as you imagined. Surprises make you more careful.',
  ]
  // card geometry (viewBox 1298 x 700)
  const C = [
    { x: 290, y: 46, w: 290, h: 150 },
    { x: 600, y: 46, w: 290, h: 150 },
    { x: 302, y: 250, w: 222, h: 204 },
    { x: 536, y: 250, w: 342, h: 204 },
    { x: 290, y: 482, w: 600, h: 120 },
    { x: 940, y: 46, w: 264, h: 262 },
    { x: 940, y: 330, w: 264, h: 272 },
  ]
  const PLANT = { x: -74, y: 46, w: 320, h: 650 } // drawn inside a group shifted by +84

  /* ---------- icons (24 x 24, centred) ---------- */
  const ICON = [
    (g) => {
      el('path', { d: 'M-9,0 Q0,-8 9,0 Q0,8 -9,0 Z', class: 'ico' }, g)
      el('circle', { cx: 0, cy: 0, r: 2.6, class: 'ico-f' }, g)
    },
    (g) => {
      el('circle', { cx: -2, cy: -2, r: 5.5, class: 'ico' }, g)
      el('line', { x1: 2, y1: 2, x2: 7, y2: 7, class: 'ico' }, g)
    },
    (g) => {
      ;[
        [-6, 4],
        [0, -6],
        [6, 4],
      ].forEach((p) => el('circle', { cx: p[0], cy: p[1], r: 2.4, class: 'ico-f' }, g))
      el('path', { d: 'M-6,4 L0,-6 L6,4 Z', class: 'ico' }, g)
    },
    (g) => {
      el('path', { d: 'M-8,0 C-2,0 0,-7 8,-7 M-8,0 L8,0 M-8,0 C-2,0 0,7 8,7', class: 'ico' }, g)
      el('circle', { cx: -8, cy: 0, r: 2, class: 'ico-f' }, g)
    },
    (g) => {
      el(
        'path',
        {
          d: 'M0,-7 L0,7 M-5,7 L5,7 M-8,-4 L8,-4 M-8,-4 L-10,2 L-6,2 Z M8,-4 L10,2 L6,2 Z',
          class: 'ico',
        },
        g
      )
    },
    (g) => {
      el('path', { d: 'M0,-8 L7,-5 L7,0 Q7,6 0,9 Q-7,6 -7,0 L-7,-5 Z', class: 'ico' }, g)
      el('path', { d: 'M-3,0 L-0.5,3 L4,-3', class: 'ico' }, g)
    },
    (g) => {
      el('path', { d: 'M-8,0 L6,0 M2,-4 L6,0 L2,4', class: 'ico' }, g)
      el('line', { x1: 8, y1: -6, x2: 8, y2: 6, class: 'ico' }, g)
    },
  ]

  /* ---------- flow diagram ---------- */
  // Lines are drawn under the cards; their arrowheads are collected and drawn
  // on top of the cards afterwards (drawHeads), so no card can hide them.
  let HEADS = []
  function link(parent, d, cls, label) {
    const p = el('path', { d, class: cls }, parent)
    if (label) tip(p, label)
    HEADS.push({ d, feedback: cls.includes('feedback'), on: cls.includes(' on') })
    return p
  }
  function drawHeads(svg) {
    const g = el('g', { class: 'heads', 'aria-hidden': 'true' }, svg)
    HEADS.forEach((h) =>
      el(
        'path',
        {
          d: h.d,
          class: 'head-only' + (h.on ? ' on' : ''),
          'marker-end': h.feedback ? 'url(#arrF)' : 'url(#arr)',
        },
        g
      )
    )
  }
  const H = (a, b) => {
    const dx = Math.max(10, (b[0] - a[0]) * 0.5)
    return `M${a[0]},${a[1]} C${a[0] + dx},${a[1]} ${b[0] - dx},${b[1]} ${b[0]},${b[1]}`
  }
  const V = (a, b) => {
    const dy = Math.max(10, (b[1] - a[1]) * 0.5)
    return `M${a[0]},${a[1]} C${a[0]},${a[1] + dy} ${b[0]},${b[1] - dy} ${b[0]},${b[1]}`
  }

  function header(g, c, i) {
    const st = STAGES[i]
    const ic = el('g', { transform: `translate(${c.x + 24},${c.y + 24})`, class: 'ico-wrap' }, g)
    el('circle', { cx: 0, cy: 0, r: 15, class: 'ico-bg' }, ic)
    ICON[i](ic)
    el('circle', { cx: 11, cy: -11, r: 7, class: 'num-bg' }, ic)
    el('text', { x: 11, y: -8, class: 'num-t', 'text-anchor': 'middle' }, ic, String(i + 1))
    const nm = el('text', { x: c.x + 48, y: c.y + 21, class: 'st-name' }, g, st.name)
    el('tspan', { dx: 7, class: 'st-brain' }, nm, BRAIN[i][0])
    el('text', { x: c.x + 48, y: c.y + 37, class: 'st-sub' }, g, st.tech)
  }

  let animStage = null // stage whose animation was last played
  function drawFlow() {
    const root = $('flow')
    root.innerHTML = ''
    // animate only when the active stage changes, not on every redraw (stop, pause, what-if slider)
    root.classList.toggle('phase-alarm', S.phase === 'alarm')
    if (S.phase === 'alarm') {
      root.classList.add('anim')
      animStage = null
    } else {
      root.classList.toggle('anim', animStage !== S.stage)
      animStage = S.stage
    }
    HEADS = []
    const svg = el('g', { transform: 'translate(84,0)' }, root)
    const sel = select(S.eta)
    const whatIf = sel.best.id !== RECORDED
    const defs = el('defs', {}, root)
    const pm = el(
      'marker',
      {
        id: 'parr',
        viewBox: '0 0 10 10',
        refX: 9,
        refY: 5,
        markerWidth: 6,
        markerHeight: 6,
        orient: 'auto',
      },
      defs
    )
    el('path', { d: 'M0,0 L10,5 L0,10 Z', class: 'p-arrow' }, pm)
    ;[
      ['arr', 'arrow-head'],
      ['arrF', 'arrow-head fb'],
    ].forEach(([id, cls]) => {
      const mk = el(
        'marker',
        {
          id,
          viewBox: '-2 -2 14 14',
          refX: 9,
          refY: 5,
          markerWidth: 20,
          markerHeight: 20,
          markerUnits: 'userSpaceOnUse',
          orient: 'auto-start-reverse',
        },
        defs
      )
      el('path', { d: 'M0,0 L10,5 L0,10 L2.5,5 Z', class: cls }, mk)
    })

    // regions
    el('text', { x: PLANT.x + 4, y: 30, class: 'region-t' }, svg, 'PLANT I/O')
    el('text', { x: 290, y: 30, class: 'region-t' }, svg, "THE AGENT'S MIND")
    if (S.playing !== null) {
      // caption only while the cycle is playing
      const cap = el('g', { class: 'doing' + (PH() ? ' doing-' + PH() : '') }, svg)
      const pill = el('rect', { x: 440, y: 14, height: 24, rx: 12, class: 'doing-bg' }, cap)
      const doing = el('text', { x: 452, y: 31, class: 'doing-t' }, cap)
      const [n, t] =
        S.phase === 'alarm'
          ? ['Alarm · ', 'reactor running hot: temperature and pressure rising']
          : S.phase === 'safe' || S.phase === 'watch'
            ? [S.phase === 'safe' ? 'Within limits · ' : 'Still over a limit · ', SETTLED()]
            : [`${S.stage + 1} · `, DOING[S.stage]]
      el('tspan', { class: 'doing-n' }, doing, n)
      el('tspan', {}, doing, t)
      pill.setAttribute('width', doing.getComputedTextLength() + 24)
    }
    el('text', { x: 940, y: 30, class: 'region-t' }, svg, 'SAFEGUARD AND ACTION')
    drawBrain(svg)
    el('rect', { x: 272, y: 38, width: 636, height: 576, rx: 18, class: 'mind' }, svg)
    const wm = { x: 290, y: 214, w: 600, h: 254 }
    el(
      'rect',
      {
        x: wm.x,
        y: wm.y,
        width: wm.w,
        height: wm.h,
        rx: 14,
        class: 'wm' + (S.stage === 2 || S.stage === 3 ? ' on' : ''),
      },
      svg
    )

    // plant
    drawPlant(svg)

    // links
    const L = el('g', {}, svg)
    const on = (i) => (S.stage === i ? ' on' : '')
    link(
      L,
      H([PLANT.x + PLANT.w, 121], [C[0].x, 121]),
      'link' + on(0),
      'the sensors deliver a reading'
    )
    link(L, H([C[0].x + C[0].w, 121], [C[1].x, 121]), 'link' + on(1))
    link(
      L,
      V([C[1].x + 60, C[1].y + C[1].h], [C[2].x + C[2].w - 6, C[2].y]),
      'link' + on(2),
      'trusted data enters the world model'
    )
    link(
      L,
      H([C[2].x + C[2].w, 352], [C[3].x, 352]),
      'link' + on(3),
      'the believed state is the starting point of every imagined future'
    )
    link(
      L,
      V([C[3].x + 120, C[3].y + C[3].h], [C[4].x + 360, C[4].y]),
      'link' + on(4),
      'the imagined futures are weighed'
    )
    link(
      L,
      (() => {
        const ax = C[4].x + C[4].w,
          bx = C[5].x,
          mx = ax + 22,
          r = 8 // right, up, then straight into the gate
        return `M${ax},540 L${mx - r},540 Q${mx},540 ${mx},${540 - r} L${mx},${180 + r} Q${mx},180 ${mx + r},180 L${bx},180`
      })(),
      'link' + on(5),
      'a proposal goes to the independent gate'
    )
    link(
      L,
      V([C[5].x + 132, C[5].y + C[5].h], [C[6].x + 132, C[6].y]),
      'link' + on(6),
      'released command'
    )
    link(
      L,
      `M${C[6].x + 132},${C[6].y + C[6].h} L${C[6].x + 132},636 Q${C[6].x + 132},646 ${C[6].x + 122},646 L${PLANT.x + PLANT.w + 2},646`,
      'link loop' + on(6),
      'the action changes the reactor; new readings return to Senses (Stage 1) and the next cycle replans'
    )
    el(
      'text',
      { x: 600, y: 640, class: 'loop-t', 'text-anchor': 'middle' },
      svg,
      'the action changes the reactor · new readings return to Senses · the next cycle replans'
    )

    // world-model title above the arrows, with a halo so links pass behind it
    el('text', { x: wm.x + 14, y: wm.y + 24, class: 'wm-t' }, svg, 'ACTIONABLE WORLD MODEL')
    el(
      'text',
      { x: wm.x + wm.w - 14, y: wm.y + 24, 'text-anchor': 'end', class: 'wm-s' },
      svg,
      'Encoder · Latent Forward Model · Decoder · Uncertainty'
    )

    // cards
    C.forEach((c, i) => {
      const g = el(
        'g',
        {
          class:
            'stage' +
            (S.stage === i ? ' on' : '') +
            (i < S.stage ? ' done' : '') +
            (S.playing !== null && i > S.stage ? ' dim' : ''),
        },
        svg
      )
      if (i === 5)
        el(
          'rect',
          {
            x: c.x - 5,
            y: c.y - 5,
            width: c.w + 10,
            height: c.h + 10,
            rx: 15,
            class: 'indep-ring',
          },
          g
        )
      el('rect', { x: c.x, y: c.y, width: c.w, height: c.h, rx: 12, class: 'st-box' }, g)
      header(g, c, i)
      BODY[i](g, c, sel, whatIf)
      const hit = el(
        'rect',
        {
          x: c.x,
          y: c.y,
          width: c.w,
          height: c.h,
          rx: 12,
          class: 'stage-hit',
          tabindex: 0,
          role: 'button',
          'aria-label': `${STAGES[i].name}: ${STAGES[i].tech}`,
        },
        g
      )
      tip(
        hit,
        `${STAGES[i].name} · ${STAGES[i].sub}\n${HUMAN[i]}\nIn the brain (${BRAIN[i][0]}): ${BRAIN[i][1]}`
      )
      const go = () => {
        stopPlay()
        S.stage = i
        render()
      }
      hit.addEventListener('click', go)
      hit.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          go()
        }
      })
    })
    drawHeads(svg)
  }

  /* ---------- P&ID of Reactor Unit 3 ---------- */
  function drawPlant(svg) {
    const P = PLANT,
      R = D.reading,
      st = S.stage
    const hl = (...s) => (S.phase !== 'alarm' && s.includes(st) ? ' hl' : '')
    const wrap = el(
      'g',
      { class: 'plant' + (st === 0 || st === 6 ? ' on' : '') + (PH() ? ' ph-' + PH() : '') },
      svg
    )
    el('rect', { x: P.x, y: P.y, width: P.w, height: P.h, rx: 14, class: 'plant-box' }, wrap)
    const hit = el(
      'rect',
      {
        x: P.x,
        y: P.y,
        width: P.w,
        height: P.h,
        rx: 14,
        class: 'stage-hit',
        tabindex: 0,
        role: 'button',
        'aria-label': 'Plant I/O: open Senses',
      },
      wrap
    )
    hit.addEventListener('click', () => {
      stopPlay()
      S.stage = 0
      render()
    })
    let g = el('g', { transform: `translate(${P.x},${P.y})` }, wrap)
    const T = (x, y, t, cls, anchor = 'start') =>
      el('text', { x, y, class: cls, 'text-anchor': anchor }, g, t)
    const pipe = (pts, cls = '', arrow = false) =>
      el(
        'polyline',
        {
          points: pts.map((p) => p.join(',')).join(' '),
          class: 'p-pipe mod ' + cls,
          ...(arrow ? { 'marker-end': 'url(#parr)' } : {}),
        },
        g
      )
    const sig = (pts, cls = '') =>
      el('polyline', { points: pts.map((p) => p.join(',')).join(' '), class: 'p-sig ' + cls }, g)

    T(16, 24, 'Reactor Unit 3', 'st-name')
    T(16, 40, 'the plant: what the agent reads and writes', 'st-sub')
    // the problem statement, then the P&ID (scaled to make room)
    const src = document.getElementById('plant-problem')
    if (src) {
      const fo = el(
        'foreignObject',
        { x: 12, y: 50, width: P.w - 24, height: 168, class: 'pp-fo' },
        g
      )
      const div = document.createElementNS('http://www.w3.org/1999/xhtml', 'div')
      div.className = 'pp-box'
      div.innerHTML = src.innerHTML
      fo.appendChild(div)
    }
    g = el('g', { transform: 'translate(12,174) scale(0.92)' }, g)
    // Layout follows the article's figure (ISA-5.1 symbols). Equipment the simulation does not
    // model is drawn muted ("ctx"); the four candidate causes are the orange numbered markers.
    const r0 = 18
    const bub = (x, y, a, b, cls, title, shared = false) => {
      const c = el('g', { class: 'p-inst ' + cls }, g)
      el('circle', { cx: x, cy: y, r: r0, class: 'p-circ' }, c)
      if (shared) el('line', { x1: x - r0, x2: x + r0, y1: y, y2: y, class: 'p-bar' }, c)
      el('text', { x, y: y - 2, class: 'p-inst-a xs', 'text-anchor': 'middle' }, c, a)
      el('text', { x, y: y + 11, class: 'p-inst-b xs', 'text-anchor': 'middle' }, c, b)
      tip(c, title)
    }
    const pipeC = (pts, cls = '', arrow = false) =>
      el(
        'polyline',
        {
          points: pts.map((p) => p.join(',')).join(' '),
          class: 'p-pipe ' + cls,
          ...(arrow ? { 'marker-end': 'url(#parr)' } : {}),
        },
        g
      )
    const valve = (x, y, cls, title, act = true) => {
      const v = el('g', { class: 'p-valve ' + cls }, g)
      el(
        'path',
        {
          d: `M${x - 9},${y - 7} L${x + 9},${y + 7} L${x + 9},${y - 7} L${x - 9},${y + 7} Z`,
          class: 'p-vbody',
        },
        v
      )
      if (act) {
        el('line', { x1: x, y1: y, x2: x, y2: y - 13, class: 'p-vstem' }, v)
        el('path', { d: `M${x - 7},${y - 13} A7,6 0 0 1 ${x + 7},${y - 13} Z`, class: 'p-vact' }, v)
      }
      tip(v, title)
    }
    const tag = (x, y, t, cls = '') => {
      const w = t.length * 6.2 + 8
      el('rect', { x, y: y - 8, width: w, height: 16, rx: 3, class: 'p-tag ' + cls }, g)
      el(
        'text',
        { x: x + w / 2, y: y + 4, class: 'p-tag-t xs ' + cls, 'text-anchor': 'middle' },
        g,
        t
      )
    }
    const cause = (n, x, y, title) => {
      const c = el('g', { class: 'p-cause' + hl(2, 3) }, g)
      el('circle', { cx: x, cy: y, r: 9, class: 'p-cause-c' }, c)
      el('text', { x, y: y + 3.5, class: 'p-cause-t', 'text-anchor': 'middle' }, c, String(n))
      tip(c, title)
    }
    // trend over the 30-minute window, as in the article's "observed signals"
    const W = D.quality.window
    const trend = (i) => {
      const d = W[W.length - 1][i] - W[0][i]
      return d > 0.01 ? '▲' : d < -0.01 ? '▼' : 'steady'
    }
    const arrow = (i) => {
      const t = trend(i)
      return t === 'steady' ? '' : t + ' '
    }
    const VL = (x, y, name, act, norm, cls, anchor = 'start') => {
      // name line, then 'actual (normalized)'
      T(x, y, name, 'p-val sm' + cls, anchor)
      const t = T(x, y + 13, act, 'p-val sm' + cls, anchor)
      el('tspan', { class: 'p-norm' }, t, ` (${norm})`)
    }
    const NOTSIM = "\n(in the article's figure; not part of the simulation)"

    // feed into the reactor
    pipeC(
      [
        [0, 100],
        [100, 100],
      ],
      'mod' + hl(0),
      true
    )
    VL(0, 76, 'Feed', UA('feed', R.feed), f(R.feed, 2), hl(0))
    cause(
      3,
      48,
      100,
      `Candidate cause 3: changed feed.\nFeed rate is measured: ${f(R.feed, 2)} now. In this replay the feed did rise, together with a hidden cooling restriction and pump wear.`
    )
    // reactor R-301 with jacket and agitator
    el('rect', { x: 140, y: 57, width: 30, height: 16, rx: 2, class: 'p-motor' }, g)
    el('rect', { x: 100, y: 75, width: 110, height: 160, rx: 24, class: 'p-jacket' + hl(2, 3) }, g)
    el('rect', { x: 112, y: 87, width: 86, height: 136, rx: 16, class: 'p-vessel' }, g)
    el('line', { x1: 155, y1: 73, x2: 155, y2: 181, class: 'p-shaft' }, g)
    el('rect', { x: 137, y: 179, width: 36, height: 6, rx: 2, class: 'p-motor' }, g)
    T(155, 209, 'R-301', 'p-label-b sm', 'middle')
    // reactor temperature and its controller (the controller is not simulated)
    bub(
      252,
      120,
      'TT',
      '301',
      'mod' + hl(0, 1),
      `TT-301 reactor temperature ${PAN('temperature', R.sensors[0])}, goal ${UA('temperature', D.goal_low[0])}–${UA('temperature', D.goal_high[0])}`
    )
    sig(
      [
        [198, 120],
        [234, 120],
      ],
      'mod' + hl(1)
    )
    VL(
      328,
      154,
      `${arrow(0)}Reactor temp.`,
      UA('temperature', R.sensors[0]),
      f(R.sensors[0]),
      hl(0),
      'end'
    )
    bub(300, 120, 'TIC', '301', 'ctx', 'TIC-301 reactor-temperature controller' + NOTSIM, true)
    sig(
      [
        [270, 120],
        [282, 120],
      ],
      'ctx'
    )
    cause(
      4,
      316,
      99,
      'Candidate cause 4: drifting setpoint of TIC-301.\nNot part of the simulation, so this cause cannot occur in the replay.'
    )
    // product and pressure
    pipeC(
      [
        [125, 235],
        [125, 266],
      ],
      'mod',
      true
    )
    T(131, 258, 'Product', 'p-small xs')
    bub(
      60,
      292,
      'PT',
      '305',
      'mod' + hl(0, 1),
      `PT-305 reactor pressure ${PAN('pressure', R.sensors[2])}, goal ${UA('pressure', D.goal_low[2])}–${UA('pressure', D.goal_high[2])}`
    )
    sig(
      [
        [72, 278],
        [104, 232],
      ],
      'mod' + hl(1)
    )
    VL(33, 328, `${arrow(2)}Pressure`, UA('pressure', R.sensors[2]), f(R.sensors[2]), hl(0))
    // coolant loop: jacket -> P-301 -> FE-304 -> jacket
    pipeC(
      [
        [100, 130],
        [25, 130],
        [25, 440],
        [78, 440],
      ],
      'mod' + hl(6)
    )
    el('circle', { cx: 100, cy: 440, r: 22, class: 'p-equip' + hl(2, 3) }, g)
    el('path', { d: 'M89,430 L115,440 L89,450', class: 'p-imp' }, g)
    T(100, 477, 'P-301', 'p-small xs', 'middle')
    cause(
      1,
      124,
      416,
      'Candidate cause 1: pump P-301.\nIn the simulation: pump wear, hidden (no instrument measures it).'
    )
    bub(
      56,
      404,
      'VT',
      '309',
      'mod' + hl(0, 1),
      `VT-309 pump vibration ${PAN('vibration', R.sensors[3])}, goal ${UA('vibration', D.goal_low[3])}–${UA('vibration', D.goal_high[3])}`
    )
    sig(
      [
        [68, 417],
        [82, 428],
      ],
      'mod' + hl(1)
    )
    VL(33, 360, `${arrow(3)}Vibration`, UA('vibration', R.sensors[3]), f(R.sensors[3]), hl(0))
    pipeC(
      [
        [122, 440],
        [270, 440],
        [270, 225],
        [210, 225],
      ],
      'mod' + hl(6),
      true
    )
    el('line', { x1: 262, y1: 352, x2: 278, y2: 352, class: 'p-fe' }, g)
    el('line', { x1: 262, y1: 359, x2: 278, y2: 359, class: 'p-fe' }, g)
    cause(
      2,
      292,
      356,
      'Candidate cause 2: restricted cooling line.\nIn the simulation: cooling restriction, hidden (no instrument measures it).'
    )
    bub(
      228,
      318,
      'FT',
      '304',
      'mod' + hl(0, 1, 6),
      `FT-304 coolant flow ${PAN('coolant flow', R.sensors[1])}, goal ${UA('coolant flow', D.goal_low[1])}–${UA('coolant flow', D.goal_high[1])}`
    )
    sig(
      [
        [240, 331],
        [262, 352],
      ],
      'mod' + hl(1)
    )
    VL(
      258,
      392,
      `${arrow(1)}Coolant flow${trend(1) === 'steady' ? ' · steady' : ''}`,
      UA('coolant flow', R.sensors[1]),
      f(R.sensors[1]),
      hl(0),
      'end'
    )
    bub(
      162,
      318,
      'FIC',
      '304',
      'mod key' + hl(4, 5, 6),
      `FIC-304 coolant-flow controller: the agent's only knob. Setpoint ${f(R.setpoint, 2)} → ${f(D.next_reading.setpoint, 2)}; valve feedback ${f(R.valve, 2)}`,
      true
    )
    sig(
      [
        [210, 318],
        [180, 318],
      ],
      'mod' + hl(1, 6)
    )
    el('rect', { x: 127, y: 272, width: 70, height: 20, rx: 6, class: 'p-gate' + hl(5) }, g)
    T(162, 286, 'agent SP', 'p-gate-t xs', 'middle')
    sig(
      [
        [162, 292],
        [162, 300],
      ],
      'agent' + hl(4, 5, 6)
    )
    T(
      186,
      354,
      `Set ${UR('coolant flow', R.setpoint, D.next_reading.setpoint, ' → ')}`,
      'p-val sm' + hl(4, 6),
      'middle'
    )
    T(
      186,
      367,
      `(${f(R.setpoint, 2)} → ${f(D.next_reading.setpoint, 2)})`,
      'p-val sm p-norm',
      'middle'
    )
    // key
    T(0, 498, '① pump  ② cooling line  ③ feed  ④ setpoint', 'p-key')
  }

  const foot = (g, c, text) =>
    el('text', { x: c.x + 16, y: c.y + c.h - 14, class: 'st-cap' }, g, text)

  // per-stage animation: A(node, delay in s, kind) replays whenever the card becomes active
  const A = (node, d, kind) => {
    node.classList.add('ax', 'ax-' + kind)
    node.style.setProperty('--d', d.toFixed(2) + 's')
    return node
  }
  const DOING = [
    'reading the four plant measurements',
    'checking that the data can be trusted',
    'inferring the latent (hidden) state of the reactor',
    'imagining the next 20 minutes for each option',
    'choosing the cheapest eligible move',
    'independent gate checks seven conditions',
    'applying the move and checking the result',
  ]
  // after the move: are all next readings within their limits?
  const SETTLED = () =>
    `temp ${f(D.next_reading.sensors[0])} ≤ ${D.goal_high[0]} · press ${f(D.next_reading.sensors[2])} ≤ ${D.goal_high[2]}`
  const settledPhase = () =>
    D.next_reading.sensors.every((v, i) => v <= D.goal_high[i]) ? 'safe' : 'watch'
  // status colour while playing: red alarm -> amber while the agent works -> green when within limits
  const PH = () => S.phase || (S.playing !== null ? 'work' : null)
  const BODY = [
    // 0 senses
    (g, c) => {
      const r = D.reading,
        y0 = c.y + 64
      ;[
        [`temp ${AN('temperature', r.sensors[0])}`, `flow ${AN('coolant flow', r.sensors[1])}`],
        [`press ${AN('pressure', r.sensors[2])}`, `vib ${AN('vibration', r.sensors[3])}`],
        [`setpoint ${AN('coolant flow', r.setpoint, 2)}`, `feed ${AN('feed', r.feed, 2)}`],
      ].forEach((row, k) =>
        row.forEach((t, j) =>
          A(
            el(
              'text',
              { x: c.x + 16 + j * 138, y: y0 + k * 20, class: k < 2 ? 'mini-ink' : 'mini' },
              g,
              t
            ),
            (k * 2 + j) * 0.15,
            'in'
          )
        )
      )
      foot(g, c, `minute ${D.cycle} · a reading every 60 s`)
    },
    // 1 attention
    (g, c) => {
      const W = D.quality.window,
        short = ['temp.', 'flow', 'press.', 'vib.']
      D.sensors.forEach((name, i) => {
        const x = c.x + 16 + i * 68,
          vals = W.map((r) => r[i])
        const lo = Math.min(...vals),
          span = Math.max(...vals) - lo || 1
        el('text', { x, y: c.y + 62, class: 'mini' }, g, short[i])
        A(
          el(
            'polyline',
            {
              points: vals
                .map(
                  (v, k) =>
                    `${x + k * (54 / (vals.length - 1))},${c.y + 92 - ((v - lo) / span) * 20}`
                )
                .join(' '),
              class: 'spark',
              pathLength: 1,
            },
            g
          ),
          i * 0.25,
          'draw'
        )
        A(
          el(
            'circle',
            {
              cx: x + 48,
              cy: c.y + 58,
              r: 5.5,
              class: D.quality.accepted ? 'fill-good' : 'fill-crit',
            },
            g
          ),
          0.6 + i * 0.25,
          'pop'
        )
      })
      foot(
        g,
        c,
        D.quality.accepted ? 'data trusted · last 30 minutes' : 'data rejected · agent holds'
      )
    },
    // 2 understanding
    (g, c) => {
      const st = D.state
      ;[
        ['distance to experience', st.distance, st.limit],
        ['state uncertainty', st.posterior_std, st.state_limit],
        ['surprise (monitored)', st.kappa, st.kappa_limit],
      ].forEach(([name, v, lim], i) => {
        const y = c.y + 70 + i * 42,
          w = c.w - 32,
          s = (u) => c.x + 16 + Math.min(1, u / (lim * 1.25)) * w
        el('text', { x: c.x + 16, y: y - 9, class: 'mini lbl' }, g, name)
        el(
          'text',
          { x: c.x + c.w - 16, y: y - 9, class: 'mini-ink lbl', 'text-anchor': 'end' },
          g,
          `${f(v, 2)} ≤ ${f(lim, 2)}`
        )
        el('rect', { x: c.x + 16, y: y - 3, width: w, height: 7, rx: 3.5, class: 'track' }, g)
        tip(
          A(
            el(
              'rect',
              {
                x: c.x + 16,
                y: y - 3,
                width: s(v) - c.x - 16,
                height: 7,
                rx: 3.5,
                class: 'fill-s1',
              },
              g
            ),
            i * 0.3,
            'grow'
          ),
          `${name}: ${f(v)} (limit ${f(lim)})`
        )
        el('line', { x1: s(lim), x2: s(lim), y1: y - 8, y2: y + 9, class: 'limit' }, g)
      })
      foot(g, c, 'state reliable · situation familiar')
    },
    // 3 imagination
    (g, c, sel) => {
      const best = sel.best,
        k = best.temp.length,
        now = D.reading.sensors[0]
      const lo0 = best.temp.map((m, i) => m - best.width[i] / 2),
        hi0 = best.temp.map((m, i) => m + best.width[i] / 2)
      const lo = Math.min(D.goal_low[0], ...lo0.slice(0, 10)) - 0.01,
        hi = Math.max(D.goal_high[0], ...hi0.slice(0, 10)) + 0.01
      const x0 = c.x + 16,
        x1 = c.x + c.w - 82,
        y0 = c.y + 52,
        y1 = c.y + c.h - 46
      const X = (i) => x0 + (i / k) * (x1 - x0),
        Y = (v) => y0 + (1 - (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo)) * (y1 - y0)
      const pts = (a) => a.map((p) => `${X(p[0])},${Y(p[1])}`).join(' ')
      el(
        'rect',
        {
          x: X(0),
          y: Y(D.goal_high[0]),
          width: X(k) - X(0),
          height: Y(D.goal_low[0]) - Y(D.goal_high[0]),
          class: 'goal',
        },
        g
      )
      A(
        el(
          'polygon',
          {
            points:
              pts([[0, now]].concat(hi0.map((v, i) => [i + 1, v]))) +
              ' ' +
              pts([[0, now]].concat(lo0.map((v, i) => [i + 1, v])).reverse()),
            class: 'band-fan',
          },
          g
        ),
        1.3,
        'in'
      )
      sel.rows
        .filter((r) => r.id !== best.id)
        .forEach((r, j) =>
          A(
            el(
              'polyline',
              {
                points: pts([[0, now]].concat(r.temp.map((v, i) => [i + 1, v]))),
                class: 'alt-path',
                pathLength: 1,
              },
              g
            ),
            j * 0.1,
            'draw'
          )
        )
      A(
        el(
          'polyline',
          {
            points: pts([[0, now]].concat(best.temp.map((v, i) => [i + 1, v]))),
            class: 'sel-path',
            pathLength: 1,
          },
          g
        ),
        1.1,
        'draw'
      )
      el('circle', { cx: X(0), cy: Y(now), r: 4.5, class: 'dot' }, g)
      el('text', { x: X(0), y: y1 + 14, class: 'mini' }, g, 'now')
      el('text', { x: X(k), y: y1 + 14, class: 'mini', 'text-anchor': 'end' }, g, '+20 min')
      el('text', { x: x1 + 8, y: y0 + 10, class: 'mini' }, g, 'temperature')
      el('text', { x: x1 + 8, y: Y(best.temp[k - 1]) + 4, class: 'mini-ink' }, g, 'chosen')
      el(
        'text',
        { x: x1 + 8, y: Y(best.temp[k - 1]) + 18, class: 'mini' },
        g,
        `${sel.rows.length - 1} others`
      )
      foot(g, c, `${sel.rows.length} options × 1,200 futures each`)
    },
    // 4 judgement
    (g, c, sel) => {
      const ev = new Set(D.evaluated.map((e) => e.id))
      D.candidates.forEach((cd, idx) => {
        const cx = c.x + 24 + (idx % 17) * 13.5,
          cy = c.y + 54 + Math.floor(idx / 17) * 12.5
        let cls = 'c-none',
          label =
            'not fully evaluated (search stopped at the first batch with an eligible candidate)'
        if (cd.id === sel.best.id) {
          cls = 'c-sel'
          label = 'chosen'
        } else if (ev.has(cd.id)) {
          cls = 'c-eval'
          label = 'evaluated, eligible'
        } else if (cd.status === 'rejected_at_proposal') {
          cls = 'c-rej'
          label = 'rejected: ' + cd.reasons
        }
        tip(
          A(
            el('circle', { cx, cy, r: cd.id === sel.best.id ? 5.5 : 4.2, class: cls }, g),
            cls === 'c-sel' ? 1.6 : idx * 0.012,
            cls === 'c-sel' ? 'pulse' : 'pop'
          ),
          `${moveTxt(cd.seq.split(' ').map(Number))}\n${label}`
        )
      })
      const n = D.plan.counts,
        tx = c.x + 268
      el(
        'text',
        { x: tx, y: c.y + 58, class: 'mini' },
        g,
        `${n.proposed} proposed → ${n.passed_proposal} passed → ${n.evaluated} simulated → ${n.eligible} eligible`
      )
      tip(
        el(
          'text',
          { x: tx, y: c.y + 86, class: 'mini-ink' },
          g,
          `chosen: ${moveTxt(sel.best.seq)} · lowest cost ${f(sel.best.Jw, 3)}`
        ),
        `cost ${f(sel.best.Jw, 3)} = engineering ${f(sel.best.J_eng, 3)} + learned preference ${sg(sel.best.term, 3)}`
      )
      ;[
        ['c-sel', 'chosen'],
        ['c-eval', 'simulated'],
        ['c-rej', 'rejected'],
        ['c-none', 'not simulated'],
      ].forEach(([cls, t], k) => {
        const lx = c.x + c.w - 350 + [0, 70, 160, 245][k]
        el('circle', { cx: lx, cy: c.y + 17, r: 4.2, class: cls }, g)
        el('text', { x: lx + 9, y: c.y + 21, class: 'mini' }, g, t)
      })
    },
    // 5 permission
    (g, c, sel, whatIf) => {
      const names = [
        'data',
        'applicability',
        'prediction',
        'support',
        'validation',
        'authorization',
        'execution',
      ]
      const keys = [
        'Vdata',
        'Vapplicability',
        'Vprediction',
        'Vsupport',
        'Vvalidation',
        'Vauthorization',
        'Vexecution',
      ]
      keys.forEach((k, i) => {
        const col = i < 4 ? 0 : 1,
          row = i < 4 ? i : i - 4,
          x = c.x + 26 + col * 118,
          y = c.y + 70 + row * 30,
          ok = D.governance.flags[k]
        A(
          el(
            'circle',
            { cx: x, cy: y, r: 8, class: whatIf ? 'c-none' : ok ? 'fill-good' : 'fill-crit' },
            g
          ),
          i * 0.2,
          'pop'
        )
        A(
          el(
            'text',
            { x, y: y + 3.5, class: whatIf ? 'mini' : 'glyph', 'text-anchor': 'middle' },
            g,
            whatIf ? '?' : ok ? '✓' : '✕'
          ),
          i * 0.2 + 0.1,
          'in'
        )
        el('text', { x: x + 14, y: y + 4, class: 'mini-ink' }, g, names[i])
      })
      el(
        'line',
        { x1: c.x + 16, x2: c.x + c.w - 16, y1: c.y + 196, y2: c.y + 196, class: 'rule' },
        g
      )
      el(
        'text',
        { x: c.x + 16, y: c.y + 216, class: 'mini-ink' },
        g,
        whatIf
          ? `what-if (preference weight ${f(S.eta, 2)}): not re-run`
          : `all seven hold → command released`
      )
      if (whatIf) foot(g, c, 'recorded only for the real choice')
      else {
        el(
          'rect',
          {
            x: c.x + 14,
            y: c.y + c.h - 33,
            width: c.w - 28,
            height: 22,
            rx: 11,
            class: 'indep-pill',
          },
          g
        )
        el(
          'text',
          { x: c.x + c.w / 2, y: c.y + c.h - 18, class: 'indep-t', 'text-anchor': 'middle' },
          g,
          'INDEPENDENT · NOT AI SELF-APPROVAL'
        )
      }
    },
    // 6 action
    (g, c, sel, whatIf) => {
      const nx = D.next,
        G = D.governance
      const rows = whatIf
        ? [
            [`would release ${DN('coolant flow', sel.best.seq[0])}`, 'mini-ink'],
            ['(what-if: not executed)', 'whatif-flag'],
          ]
        : [
            [
              `released change ${DN('coolant flow', G.delta)} · acknowledged ${D.ack ? '✓' : '✕'}`,
              'mini-ink',
            ],
            [`setpoint ${f(D.reading.setpoint, 2)} → ${f(D.next_reading.setpoint, 2)}`, 'mini-ink'],
            [
              `applied change ${DN('coolant flow', nx.confirmed_increment_prev_cycle)} · gap ${f(nx.confirmed_increment_prev_cycle - G.delta, 2)}`,
              'mini-ink',
            ],
            ['feel: did the reactor respond as imagined?', 'mini'],
            [
              `temperature error ${sg(nx.prediction_error_temperature, 3)}, limit ±${f(nx.residual_limits[0], 3)}`,
              'mini-ink',
            ],
            [
              `surprise ${f(nx.latent_residual_kappa, 2)} ≤ ${f(nx.kappa_limit, 2)} · no escalation`,
              'mini-ink',
            ],
          ]
      rows.forEach((r, i) =>
        A(
          el(
            'text',
            { x: c.x + 16, y: c.y + 70 + i * 24 + (i >= 3 ? 16 : 0), class: r[1] },
            g,
            r[0]
          ),
          i * 0.2,
          'in'
        )
      )
      if (!whatIf)
        el(
          'line',
          { x1: c.x + 16, x2: c.x + c.w - 16, y1: c.y + 136, y2: c.y + 136, class: 'rule' },
          g
        )
      foot(g, c, whatIf ? '' : 'next readings → Senses (Stage 1)')
    },
  ]

  /* ---------- faint brain silhouette behind THE AGENT'S MIND ---------- */
  // Drawn first, behind the panel and its cards, and larger than the panel.
  function drawBrain(svg) {
    const g = el('g', { class: 'brain', 'aria-hidden': 'true' }, svg)
    // top view: two hemispheres with a centre gap and winding folds
    const b = el('g', { transform: 'translate(590,330) scale(1.2,1.2)' }, g)
    const HEMI =
      'M-8,-240 C-80,-262 -190,-238 -240,-160 C-284,-95 -284,40 -256,115 C-230,190 -160,248 -70,250 C-40,252 -15,238 -8,220 Z'
    const FOLDS = [
      'M-30,-205 C-70,-220 -100,-188 -140,-203 C-172,-215 -200,-192 -216,-162',
      'M-20,-150 C-60,-130 -92,-172 -132,-146 C-166,-123 -192,-142 -236,-112',
      'M-25,-95 C-70,-80 -62,-40 -110,-55 C-150,-68 -172,-30 -250,-45',
      'M-15,-30 C-55,-15 -82,-50 -122,-20 C-160,8 -200,-15 -258,10',
      'M-25,35 C-70,25 -82,70 -126,55 C-166,40 -192,80 -252,70',
      'M-20,95 C-60,110 -96,80 -136,110 C-170,135 -202,110 -240,135',
      'M-30,160 C-76,150 -102,190 -150,175 C-186,165 -202,200 -214,192',
      'M-40,215 C-80,226 -112,205 -152,222',
    ]
    ;[1, -1].forEach((side) => {
      const h = el('g', { transform: `scale(${side},1)` }, b)
      el('path', { class: 'brain-body', d: HEMI }, h)
      FOLDS.forEach((d) => el('path', { class: 'brain-line', d }, h))
    })
    // a few neurons, linked across the two halves
    const N = [
      [-150, -170],
      [-90, -60],
      [-190, 40],
      [-110, 150],
      [150, -170],
      [90, -60],
      [190, 40],
      [110, 150],
    ]
    ;[
      [0, 5],
      [1, 4],
      [1, 6],
      [2, 5],
      [3, 6],
      [5, 7],
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [1, 2],
      [5, 6],
    ].forEach(([i, j]) =>
      el('line', { x1: N[i][0], y1: N[i][1], x2: N[j][0], y2: N[j][1], class: 'brain-syn' }, b)
    )
    N.forEach((p) => el('circle', { cx: p[0], cy: p[1], r: 4, class: 'brain-node' }, b))
  }

  /* ---------- detail panel ---------- */
  function head(i, title, lede) {
    const steps = STAGES.map(
      (s, k) =>
        `<button type="button" class="step ${k === i ? 'on' : k < i ? 'done' : ''}" data-go="${k}" aria-current="${k === i ? 'step' : 'false'}"><span class="step-n">${k + 1}</span><span class="step-t">${s.name}</span></button>`
    ).join('')
    return `<nav class="stepper" aria-label="Stages">${steps}</nav>
      <div class="detail-head"><div><h2>${title}</h2></div>
      <div class="pager"><button type="button" class="navbtn" data-go="${i - 1}" ${i === 0 ? 'disabled' : ''} aria-label="Previous step">←</button>
      <button type="button" class="navbtn" data-go="${i + 1}" ${i === 6 ? 'disabled' : ''} aria-label="Next step">→</button></div></div>
      <p class="lede">${lede}</p>`
  }

  // One key message per step, sized for the stage window (no scrolling, no charts).
  const DETAIL = [
    // 0 read
    (host) => {
      const r = D.reading
      host.innerHTML =
        head(0, 'Read the plant', 'Four measurements and plant context, every minute.') +
        `<div class="cells">${D.sensors
          .map((n, i) => {
            const v = r.sensors[i],
              ok = v >= D.goal_low[i] && v <= D.goal_high[i]
            return `<div><span>${n}</span><b class="${ok ? 'flag-ok' : 'flag-no'}">${f(v)} ${ok ? '✔' : '✖'}</b><small>goal ${D.goal_low[i]}–${D.goal_high[i]}</small></div>`
          })
          .join('')}</div>
        <p class="kv-line" title="The agent's one lever: coolant setpoint">lever: coolant setpoint ${AN('coolant flow', r.setpoint, 2)}</p>`
    },
    // 1 quality
    (host) => {
      host.innerHTML =
        head(1, 'Check the data', 'If a check fails, the agent holds.') +
        `<ul class="steps">
          <li class="ok">valid, trusted and on time</li>
          <li class="ok">no gaps, frozen values or jumps</li>
          <li class="ok">reference window comparable</li>
          <li class="ok">last 30 minutes trusted</li></ul>`
    },
    // 2 state
    (host) => {
      const st = D.state
      host.innerHTML =
        head(
          2,
          'Infer the latent (hidden) state',
          'What the sensors cannot see, inferred as a latent state, then checked.'
        ) +
        `<ul class="steps">
          <li class="ok">estimate reliable: spread ${f(st.posterior_std, 2)} ≤ ${f(st.state_limit, 2)}</li>
          <li class="ok">familiar situation: distance ${f(st.distance, 2)} ≤ ${f(st.limit, 2)}</li>
          <li class="info">surprise ${f(st.kappa, 2)} (limit ${f(st.kappa_limit, 2)}), checked again after acting</li></ul>`
    },
    // 3 imagine
    (host) => {
      const best = select(S.eta).best,
        t5 = best.temp[4],
        t20 = best.temp[best.temp.length - 1]
      host.innerHTML =
        head(
          3,
          'Imagine 20 minutes ahead',
          'Each move simulated 1,200 ways. The model predicts; it never chooses.'
        ) +
        `<ul class="steps">
          <li class="info">${D.evaluated.length} moves × 1,200 futures each</li>
          <li class="ok">chosen ${moveTxt(best.seq)}: temperature ${f(t5, 3)} in 5 min, ${f(t20, 3)} in 20 min (goal ≤ ${D.goal_high[0]})</li>
          <li class="ok">uncertainty in 5 min ${f(best.width[4], 3)} ≤ limit ${f(D.umax_temp[4], 3)}</li></ul>`
    },
    // 4 choose
    (host) => {
      const sel = select(S.eta),
        best = sel.best,
        n = D.plan.counts
      const rows = sel.rows
        .slice()
        .sort((a, b) => a.Jw - b.Jw)
        .slice(0, 3)
      host.innerHTML =
        head(4, 'Choose the move', 'The cheapest eligible move wins.') +
        `<p class="kv-line" title="${n.proposed} proposed → ${n.passed_proposal} passed → ${n.evaluated} simulated → ${n.eligible} eligible">${n.proposed} → ${n.evaluated} simulated → ${n.eligible} eligible</p>
        <table class="kv"><tbody>${rows.map((r) => `<tr class="${r.id === best.id ? 'sel' : ''}"><td>${moveTxt(r.seq)}${r.id === RECORDED ? ' ◆' : ''}</td><td class="num">cost ${f(r.Jw, 3)}</td></tr>`).join('')}</tbody></table>
        ${(() => {
          const base = select(0).best
          const tipTxt =
            'Eligible: passed the risk, support and uncertainty checks under the model; this is not proof of plant safety.' +
            (best.capped
              ? ` The learned term was capped at ${Math.round(D.share * 100)}% of the engineering cost.`
              : '')
          const full =
            base.id !== best.id
              ? `Without the learned preference the planner would choose: ${moveTxt(base.seq)}.`
              : 'The learned preference did not change the choice.'
          return `<p class="kv-line" title="${full} ${tipTxt}">${
            base.id !== best.id
              ? `No learned preference → ${moveTxt(base.seq)}`
              : 'Learned preference: same choice'
          }</p>`
        })()}`
    },
    // 5 govern
    (host) => {
      const sel = select(S.eta),
        whatIf = sel.best.id !== RECORDED,
        G = D.governance,
        fl = G.flags
      const names = {
        Vdata: 'data',
        Vapplicability: 'applicability',
        Vprediction: 'prediction',
        Vsupport: 'support',
        Vvalidation: 'validation',
        Vauthorization: 'authorization',
        Vexecution: 'execution',
      }
      host.innerHTML =
        head(
          5,
          'An independent gate decides',
          whatIf
            ? 'Recorded for the actual choice; not re-run for the what-if.'
            : 'Released only if all seven checks hold.'
        ) +
        `<div class="chips">${Object.keys(names)
          .map(
            (k) =>
              `<span class="${fl[k] ? 'flag-ok' : 'flag-no'}">${fl[k] ? '✔' : '✖'} ${names[k]}</span>`
          )
          .join('')}</div>
        <p class="kv-line" title="Recomputed risk bound ${f(G.recomputed.chance, 3)} ≤ limit ${D.alpha}, so the move was released: ${DN('coolant flow', G.delta)}">risk ${f(G.recomputed.chance, 3)} ≤ ${D.alpha} → released</p>`
    },
    // 6 execute
    (host) => {
      const nx = D.next,
        G = D.governance,
        eu = nx.confirmed_increment_prev_cycle - G.delta
      const errs = ['temperature', 'flow', 'pressure', 'vibration'].map(
        (k, i) => Math.abs(nx['prediction_error_' + k]) / nx.residual_limits[i]
      )
      host.innerHTML =
        head(6, 'Execute and confirm', 'Counts as applied only when the plant confirms it.') +
        `<ul class="steps">
          <li class="info">released ${DN('coolant flow', G.delta)}, acknowledged</li>
          <li class="ok">setpoint ${f(D.reading.setpoint, 2)} → ${f(D.next_reading.setpoint, 2)} confirmed, gap ${f(eu, 2)}</li>
          <li class="ok">as predicted: residuals ≤ ${Math.round(Math.max(...errs) * 100)}% of limit</li>
          <li class="ok">surprise ${f(nx.latent_residual_kappa, 2)} ≤ ${f(nx.kappa_limit, 2)}</li></ul>`
    },
  ]

  /* ---------- controls ---------- */
  function flips() {
    const out = []
    let prev = select(0).best.id
    out.push({ eta: 0, id: prev })
    for (let e = 0.01; e <= 3.0001; e += 0.01) {
      const id = select(e).best.id
      if (id !== prev) {
        out.push({ eta: e, id })
        prev = id
      }
    }
    return out
  }

  // Highlight the intro phrases and summary tiles that belong to the current step.
  // Off on the first load; on once the cycle is played or a step is opened.
  let touched = false
  function highlight() {
    document.querySelectorAll('.hero [data-st], #summary [data-st]').forEach((e) => {
      e.classList.toggle('on', touched && e.dataset.st.split(' ').includes(String(S.stage)))
    })
  }
  function render() {
    if (S.playing === null) history.replaceState(null, '', '#s' + S.stage)
    highlight()
    touched = true
    drawFlow()
    const host = $('detail')
    host.innerHTML = ''
    DETAIL[S.stage](host)
    const body = document.createElement('div')
    body.className = 'dbody'
    ;[...host.children]
      .filter((c) => !c.matches('.stepper, .detail-head, .lede, .callout'))
      .forEach((c) => body.appendChild(c))
    host.appendChild(body)
    const h2 = host.querySelector('h2')
    $('dock-title').textContent = `${S.stage + 1} / 7 · ${h2 ? h2.textContent : ''}`
    host.querySelectorAll('.navbtn, .step').forEach((b) =>
      b.addEventListener('click', () => {
        stopPlay()
        S.stage = +b.dataset.go
        render()
      })
    )
    $('eta-out').textContent = f(S.eta, 2)
    document
      .querySelectorAll('.wi-chip')
      .forEach((b) =>
        b.classList.toggle('on', S.eta >= +b.dataset.lo - 1e-9 && S.eta <= +b.dataset.hi + 0.005)
      )
    const best = select(S.eta).best
    $('eta-msg').textContent =
      best.id === RECORDED
        ? `chooses ${moveTxt(best.seq)} (the actual choice)`
        : `would choose ${moveTxt(best.seq)}`
  }

  function stopPlay(keepPhase = false) {
    if (!keepPhase) S.phase = null
    if (S.playing !== null) {
      clearInterval(S.playing)
      S.playing = null
      $('play').textContent = '▶ Play the cycle'
    }
  }
  // Play: plant in alarm (red), then the seven steps, then the plant after the move (green if within limits)
  function play() {
    if (S.playing !== null) {
      stopPlay()
      render()
      return
    }
    S.stage = 0
    S.phase = 'alarm'
    animStage = null
    $('play').textContent = '❚❚ Pause'
    S.playing = setInterval(() => {
      if (S.phase === 'alarm') {
        S.phase = null
        render()
        return
      }
      if (S.stage >= 6) {
        if (S.phase === null) {
          S.phase = settledPhase()
          render()
          return
        }
        stopPlay()
        render()
        return // the end colour clears when the cycle stops
      }
      S.stage += 1
      render()
    }, 2600)
    render()
  }

  function init() {
    document.querySelectorAll('.pid-cycle').forEach((e) => {
      e.textContent = D.cycle
    })
    const eta = $('eta')
    eta.value = D.eta
    eta.addEventListener('input', () => {
      S.eta = +eta.value
      render()
    })
    $('eta-reset').addEventListener('click', () => {
      S.eta = D.eta
      eta.value = D.eta
      render()
    })
    $('play').addEventListener('click', play)
    const dock = $('dock'),
      bar = $('dock-bar')
    const setDock = (open) => {
      const was = !dock.classList.contains('min')
      dock.classList.toggle('min', !open)
      bar.setAttribute('aria-expanded', String(open))
      if (open && !was) render() // charts are sized to the visible window
    }
    bar.addEventListener('click', () => setDock(dock.classList.contains('min')))
    $('play').addEventListener('click', () => setDock(true))
    $('flow').addEventListener('click', () => setDock(true))
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') setDock(false)
    })
    const n = D.plan.counts,
      G = D.governance,
      flags = Object.values(G.flags)
    const tiles = [
      ['Decision', sg(G.delta, 2), 'coolant setpoint change', '4'],
      ['Search', `${n.proposed} → ${n.evaluated} → 1`, 'proposed → evaluated → chosen', '3 4'],
      [
        'Governance',
        `${flags.filter(Boolean).length} / ${flags.length}`,
        'release conditions held',
        '5',
      ],
      ['Outcome', 'fully applied', 'confirmed one minute later', '6'],
    ]
    $('summary').innerHTML = tiles
      .map(
        (t) =>
          `<div class="sum" data-st="${t[3]}"><div class="sum-k">${t[0]}</div><div class="sum-v">${t[1]}</div><div class="sum-s">${t[2]}</div></div>`
      )
      .join('')
    const fl = flips()
    const describe = (s) => {
      const moves = s.filter((v) => v !== 0)
      if (!moves.length) return 'hold (no change)'
      return moves.every((v) => v === moves[0]) ? `${sg(moves[0], 2)} × ${moves.length}` : seqTxt(s)
    }
    $('eta-marks').innerHTML = fl
      .map((p, i) => {
        const c = D.evaluated.find((e) => e.id === p.id)
        const hi = i + 1 < fl.length ? fl[i + 1].eta - 0.01 : 3
        return `<button type="button" class="wi-chip${p.id === RECORDED ? ' rec' : ''}" data-lo="${p.eta}" data-hi="${hi}" title="Set the weight to ${f(p.eta, 2)}">
        <b>${f(p.eta, 2)}–${f(hi, 2)}</b> ${describe(c.seq)}${p.id === RECORDED ? ' ◆' : ''}</button>`
      })
      .join('')
    document.querySelectorAll('.wi-chip').forEach((b) =>
      b.addEventListener('click', () => {
        const v = b.classList.contains('rec') ? D.eta : +b.dataset.lo
        S.eta = v
        $('eta').value = v
        render()
      })
    )
    const m = location.hash.match(/^#s([0-6])$/)
    if (m) S.stage = +m[1]
    touched = !!m
    render()
  }
  init()
})()
