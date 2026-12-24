/* Model architecture page: how the models are connected and what kind each one is.
 * Data: window.MODELS (written by build_models.py from the saved run).
 * Conventions after PlaNet/Dreamer (RSSM unrolled over time: squares = deterministic,
 * circles = stochastic, dashed = inference) and World Models (component blocks + weights).
 */
;(function () {
  'use strict'
  const D = window.MODELS,
    M = D.models,
    A = M.arch
  const NS = 'http://www.w3.org/2000/svg'
  const $ = (id) => document.getElementById(id)
  const f = (v, d = 3) => (v === null || v === undefined ? '–' : Number(v).toFixed(d))
  const sg = (v, d = 3) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d)
  const K = (n) => Number(n).toLocaleString('en-US')
  const ar = (l) => l.join('→')
  function el(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag)
    for (const k in attrs || {}) e.setAttribute(k, attrs[k])
    if (text !== undefined) e.textContent = text
    if (parent) parent.appendChild(e)
    return e
  }

  /* ---------- facts used in the diagram, the detail panel and the table ---------- */
  const P = D.plan,
    G = D.governance,
    NX = D.next,
    ST = D.state
  const futures = M.members * M.hypotheses * M.samples
  const KIND = {
    learned: 'learned network',
    fitted: 'fitted on data',
    fixed: 'fixed rule',
    data: 'data',
    input: 'input',
    plant: 'plant',
  }

  // id -> detail shown on click
  const INFO = {
    plant: {
      t: 'Reactor Unit 3 (simulated twin)',
      k: 'plant',
      rows: [
        ['delivers', 'y_t: temperature, flow, pressure, vibration'],
        [
          'context',
          `c_t: setpoint ${f(D.reading.setpoint, 2)}, valve ${f(D.reading.valve, 2)}, feed ${f(D.reading.feed, 2)}`,
        ],
        ['cadence', 'one record every 60 s, timestamped, quality-flagged'],
      ],
    },
    q: {
      t: 'Quality test Q',
      k: 'fixed',
      rows: [
        [
          'row checks (7)',
          'finite, range, source flags, source, spacing, frozen value, rate of change',
        ],
        ['window checks', 'context present, comparable valid reference, data age'],
        ['output', 'V_data = 1 (data trusted)'],
      ],
    },
    prep: {
      t: `Prep (${M.prep})`,
      k: 'fitted',
      rows: [
        [
          'what',
          'per-channel standardisation (mean, std) of window and context; increments scaled by the 0.10 limit',
        ],
        ['fitted on', `${M.episodes.train} training episodes only`],
        ['output', 'normalized W_obs and c_t'],
      ],
    },
    win: {
      t: `Observed window W_obs (${M.dims.window} × ${M.dims.channels})`,
      k: 'data',
      rows: [
        ['contents', 'last 30 minutes: 4 sensors + setpoint, valve, feed'],
        ['mask', 'M = 1: all channels reach the Encoder (unmasked)'],
        ['gives', `z_obs (${M.dims.z}) for the posterior and the applicability check`],
      ],
    },
    ctx: {
      t: 'Process context c_t',
      k: 'input',
      rows: [
        ['channels', 'setpoint, valve, feed (3, normalized)'],
        ['enters', 'GRU input layer, prior and posterior at every step'],
        ['in the rollout', "planned: the setpoint follows each candidate's moves"],
      ],
    },
    enc: {
      t: 'Encoder θ_E (shared weights)',
      k: 'learned',
      rows: [
        ['model type', 'feed-forward neural network (MLP), ELU, deterministic'],
        ['article', 'Encoder: learned concept from prior work'],
        ['layers', ar(A.encoder.layers)],
        ['in → out', `window (30 × 7) + mask M → z (${M.dims.z})`],
        ['used twice', 'W_obs with M = 1 → z_obs; W_ref masked → z^y_ref (same weights)'],
        ['weights', `${K(A.encoder.params)} per member × ${M.members}`],
      ],
    },
    z: {
      t: `z_obs · latent encoding (${M.dims.z})`,
      k: 'data',
      rows: [
        ['what', 'deterministic encoding of the observed window'],
        ['feeds', 'the posterior q(s_t | h_t, z_obs,t, c_t)'],
        [
          'checked by',
          `applicability detector on [z_obs, c_t]: ${f(ST.distance, 2)} ≤ ${f(ST.limit, 2)}`,
        ],
      ],
    },
    hprev: {
      t: 'h_t−1 · recurrent state from the last cycle',
      k: 'data',
      rows: [
        ['what', `deterministic GRU state (${M.dims.h})`],
        ['carried', `for ${ST.state_steps} steps since the last rebuild`],
      ],
    },
    gru: {
      t: 'Recurrent state update f_θH (GRU)',
      k: 'learned',
      rows: [
        ['model type', 'recurrent neural network: GRU cell'],
        ['article', 'Latent Forward Model, recurrent update f_θH (proposed here)'],
        [
          'layers',
          `input layer ${ar(A.gru_in.layers)} (s ${M.dims.s} + a 1 + c 3), GRU cell ${A.gru.units} units`,
        ],
        ['update', 'h_t = f(h_t−1, s_t−1, a_WM,t−1, c_t)'],
        ['weights', `${K(A.gru.params + A.gru_in.params)} per member`],
      ],
    },
    ht: {
      t: `h_t · deterministic recurrent state (${M.dims.h})`,
      k: 'data',
      rows: [
        ['what', "the model's memory of the recent past"],
        ['drawn as', 'square: deterministic'],
      ],
    },
    post: {
      t: 'Posterior q(s_t | h_t, z_obs,t, c_t)',
      k: 'learned',
      rows: [
        [
          'model type',
          'inference network: MLP → diagonal Gaussian (mean, std); amortised variational inference',
        ],
        ['article', 'part of the Latent Forward Model'],
        ['layers', ar(A.posterior.layers)],
        ['in → out', `h (${M.dims.h}) + z_obs (${M.dims.z}) + c (3) → s (${M.dims.s})`],
        ['used', 'only up to now (t), where observations exist'],
        ['weights', K(A.posterior.params)],
        ['check', `spread ${f(ST.posterior_std, 2)} ≤ ${f(ST.state_limit, 2)}`],
      ],
    },
    st: {
      t: `s_t · stochastic latent state (${M.dims.s})`,
      k: 'data',
      rows: [
        ['what', 'the latent (hidden) state: what the sensors cannot see'],
        ['drawn as', 'circle: stochastic, sampled 200 ways per member'],
        ['article', 'latent state; with h_t it forms ẑ'],
      ],
    },
    prior: {
      t: 'Prior p(s_t | h_t, c_t)',
      k: 'learned',
      rows: [
        ['model type', 'transition network: MLP → diagonal Gaussian (mean, std)'],
        ['article', 'part of the Latent Forward Model; produces the next latent state ẑ_t+1'],
        ['layers', ar(A.prior.layers)],
        ['in → out', `h (${M.dims.h}) + c (3) → s (${M.dims.s})`],
        ['weights', K(A.prior.params)],
        ['used for', 'the recursive rollout s_t+1 … s_t+20, without observations'],
      ],
    },
    act: {
      t: 'Action input a_WM,t+k',
      k: 'input',
      rows: [
        ['what', 'a_WM = g_WM(Δu): identity on the normalized setpoint increment'],
        [
          'k = 0 … 4',
          `from Propose: ${P.counts.proposed} five-step sequences, ${P.counts.passed_proposal} pass the checks`,
        ],
        ['k = 5 … 19', 'continuation policy: hold the final setpoint (increment 0)'],
      ],
    },
    propose: {
      t: `Propose (${M.proposal.join(' / ')})`,
      k: 'fixed',
      rows: [
        ['model type', 'non-learned rule (fixed, versioned)'],
        ['article', 'Propose: u_current, u_goal, A_approved (proposed here)'],
        ['output', `${P.counts.proposed} structured five-step sequences on levels ±0.05, ±0.10`],
        ['checks', 'setpoint bounds, increment, slew, levels, horizon'],
      ],
    },
    dec: {
      t: 'Decoder Dec_θD',
      k: 'learned',
      rows: [
        ['model type', 'probabilistic decoder: MLP → diagonal Gaussian over the 4 sensors'],
        ['article', 'Decoder Dec_θD (proposed here)'],
        ['layers', ar(A.decoder.layers)],
        ['in → out', `s (${M.dims.s}) + h (${M.dims.h}) → mean and std of 4 sensors`],
        ['weights', K(A.decoder.params)],
        ['applied', 'at every rollout step k = 1 … 20'],
      ],
    },
    yhat: {
      t: 'ŷ_t+1 … ŷ_t+20 · predicted measurements',
      k: 'data',
      rows: [
        ['shape', `20 steps × 4 sensors × ${K(futures)} futures per candidate`],
        ['temperature in 5 min', f(D.evaluated.find((e) => e.id === P.candidate_id).temp[4], 3)],
        ['with', 'uncertainty U_pred and support (Uncertainty Assessment)'],
        ['plus', 'bias correction b_k on every mean'],
      ],
    },
    bk: {
      t: 'Offset-free correction b_k',
      k: 'fixed',
      rows: [
        ['what', 'EWMA (gain 0.3) of the last 5 re-prediction errors, bounded ±0.05'],
        ['temperature b₅', sg(D.bias[1][0], 4)],
        ['used by', 'planner only; monitors judge the raw model'],
      ],
    },
    unc: {
      t: 'Uncertainty Assessment',
      k: 'fitted',
      rows: [
        ['model type', 'fitted statistics (no network): calibrated intervals + support detectors'],
        ['U_pred', 'calibrated 90% interval width per step, limit U_max,k (99% quantile)'],
        [
          'by source',
          'transition · latent state · model (ensemble) · measurement noise σ_D², by the law of total variance, reported separately',
        ],
        [
          'abstains',
          'outside the validated domain: applicability, state spread or support alarms → no release',
        ],
        [
          'temperature, 5 min',
          `${f(D.evaluated.find((e) => e.id === P.candidate_id).width[4], 3)} ≤ ${f(D.umax_temp[4], 3)}`,
        ],
        ['fitted on', `${K(M.windows.calibration)} calibration windows`],
      ],
    },
    dapp: {
      t: 'Applicability detector',
      k: 'fitted',
      rows: [
        ['model type', 'Mahalanobis distance (fitted mean and covariance)'],
        ['features', '[z_obs, c_t]'],
        ['this cycle', `${f(ST.distance, 2)} ≤ ${f(ST.limit, 2)}`],
      ],
    },
    dscr: {
      t: 'Latent screen detectors (× 3)',
      k: 'fitted',
      rows: [
        ['model type', 'Mahalanobis distance per member'],
        ['features', '[h, μ_q] along each rollout'],
        ['bound', `${f(P.screen, 3)} ≤ ${D.alpha_support}`],
      ],
    },
    dwm: {
      t: 'WM support detectors (× 3)',
      k: 'fitted',
      rows: [
        ['model type', 'Mahalanobis distance per member'],
        ['features', 'rollout latents, fitted on training rollouts'],
        ['bound', `${f(P.support, 3)} ≤ ${D.alpha_support}`],
      ],
    },
    wref: {
      t: 'Reference window W_ref',
      k: 'data',
      rows: [
        [
          'from',
          'reference library: training windows in normal operation (setpoint near its reference), indexed by feed',
        ],
        ['selection', 'nearest feed within ±0.08; none found → EBM term off'],
        ['this cycle', `feed ${f(D.reference_feed, 3)} (now ${f(D.reading.feed, 3)})`],
      ],
    },
    mask: {
      t: 'Channel mask M (reference path)',
      k: 'fixed',
      rows: [
        ['keeps', 'temperature, pressure, vibration'],
        ['zeroes', 'coolant flow, setpoint, valve, feed'],
        [
          'why',
          'the reference encoding must not read the setpoint directly; ℒref learns the setpoint difference from it',
        ],
      ],
    },
    enc2: {
      t: 'Encoder θ_E · same weights',
      k: 'learned',
      rows: [
        ['what', 'the same network as on the observed path, not a second model'],
        ['in → out', `masked W_ref + M → z^y_ref (${M.dims.z})`],
      ],
    },
    zref: {
      t: `z^y_ref · masked reference (${M.dims.z})`,
      k: 'data',
      rows: [
        ['what', 'encoding of the comparable normal-operation window'],
        ['used by', 'the EBM (planner) at runtime; the ℒref head in training'],
      ],
    },
    cost: {
      t: 'Engineering cost J_eng',
      k: 'fixed',
      rows: [
        ['terms', 'goal-set deviation, setpoint, move size, move change, terminal'],
        ['chosen move', f(P.J_eng, 3)],
      ],
    },
    ebm: {
      t: 'Energy-based model (EBM)',
      k: 'learned',
      rows: [
        ['model type', 'energy-based ranking network: MLP, ELU → scalar energy'],
        ['layers', ar(A.ebm.layers)],
        ['inputs', 'Δu sequence, quantiles Φ(ŷ), z^y_ref, c_t, mode'],
        ['trained', 'after the world model, on validated predictions (pairwise hinge ranking)'],
        ['weights', K(A.ebm.params)],
        [
          'this cycle',
          `η·Ẽ ${sg(P.ebm_term, 3)}${Math.abs(P.ebm_raw) > Math.abs(P.ebm_term) + 1e-9 ? ` (raw ${sg(P.ebm_raw, 3)}, capped at ${Math.round(D.share * 100)}% of J_eng)` : ''}`,
        ],
        [
          'effect',
          P.ebm_reversal ? 'changed the chosen candidate' : 'did not change the chosen candidate',
        ],
        ['support', `${f(P.ebm_distance, 2)} ≤ ${f(P.ebm_limit, 2)}`],
      ],
    },
    sum: {
      t: 'J = J_eng + η·Ẽ',
      k: 'fixed',
      rows: [
        ['η', f(D.eta, 3)],
        ['J', f(P.J, 3)],
      ],
    },
    cp: {
      t: 'Certification (Clopper-Pearson)',
      k: 'fixed',
      rows: [
        [
          'inputs',
          'failure counts in the predicted futures, plus the WM support and latent screen detectors',
        ],
        ['what', `upper bounds over ${P.n_hyp} hypotheses per member, N_B = ${P.n_bounds}`],
        ['chance · support · screen', `${f(P.chance, 3)} · ${f(P.support, 3)} · ${f(P.screen, 3)}`],
        ['limits', `${D.alpha} · ${D.alpha_support} · ${D.alpha_support}`],
        ['scope', 'bounds sampling error under the model; not a guarantee about the plant'],
      ],
    },
    argmin: {
      t: 'argmin J over eligible candidates',
      k: 'fixed',
      rows: [
        ['inputs', 'J of each candidate; the eligible set from certification'],
        ['result', `${P.counts.eligible} eligible, lowest J ${f(P.J, 3)}`],
        ['first move', sg(P.seq[0], 2)],
      ],
    },
    astar: {
      t: 'a* · first move',
      k: 'data',
      rows: [
        ['value', sg(P.seq[0], 2)],
        ['sequence', P.seq.map((v) => sg(v, 2)).join(' ')],
      ],
    },
    dval: {
      t: "Validator's own detector",
      k: 'fitted',
      rows: [
        [
          'model type',
          'Mahalanobis on 15 raw features (window mean, change, last value; setpoint, valve, feed)',
        ],
        ['fitted on', 'calibration windows; limit on EBM-period windows'],
        ['this cycle', `${f(G.detector_distance, 2)} ≤ ${f(G.detector_limit, 2)}`],
      ],
    },
    val: {
      t: 'Validator',
      k: 'fixed',
      rows: [
        ['checks', 'plant limits, model hash, proposal version, minimum hypotheses'],
        ['recomputes', `bounds with scipy: ${f(G.recomputed.chance, 4)}`],
        ['independent of', "the planner's code path"],
      ],
    },
    gate: {
      t: 'Authorizer + release gateway',
      k: 'fixed',
      rows: [
        ['policy', G.auth],
        ['message', `${G.message}, time to live ${G.ttl} s`],
        ['released', sg(G.delta, 2)],
      ],
    },
    res: {
      t: 'Residual monitor',
      k: 'fitted',
      rows: [
        ['compares', 'raw Decoder prediction (no b_k) with the new reading'],
        [
          'temperature',
          `${sg(NX.prediction_error_temperature, 3)}, limit ±${f(NX.residual_limits[0], 3)}`,
        ],
      ],
    },
    kap: {
      t: 'Latent monitor κ',
      k: 'fitted',
      rows: [
        ['what', 'κ = KL(posterior ‖ prior) after the update, computed with the learned heads'],
        ['limit', '99% quantile on calibration data'],
        ['this cycle', `${f(NX.latent_residual_kappa, 2)} ≤ ${f(NX.kappa_limit, 2)}`],
      ],
    },
    esc: {
      t: 'Escalation and fallback',
      k: 'fixed',
      rows: [
        ['rule', '3 consecutive escalations → fallback setpoint 0.90'],
        ['this cycle', 'no escalation'],
      ],
    },
  }

  /* ---------- phases of one cycle ---------- */
  const PH = [
    {
      t: 'Read & prepare',
      d: 'The plant sends a reading every minute. Data preparation checks it, scales it, and passes the observed window and the process context to the World Model.',
      n: ['plant', 'q', 'prep', 'ctx', 'win'],
      e: ['pq', 'qp', 'pc', 'pw'],
    },
    {
      t: 'Encode',
      d: '<b>1 · Encoder</b>, a neural network, compresses the 30-minute window into a latent representation (24 numbers). Applicability checks that the situation is familiar from training.',
      n: ['win', 'enc', 'app'],
      e: ['we', 'eapp'],
    },
    {
      t: 'History & current state',
      d: '<b>2 · LFM (a)</b> keeps a recurrent memory of earlier states, confirmed actions and context. <b>(b)</b> The posterior combines it with the encoding into the current latent state, sampled 200 ways.',
      n: ['ctx', 'enc', 'a', 'b'],
      e: ['ca', 'eb', 'ab'],
    },
    {
      t: 'Propose',
      d: `<b>2 · LFM (d)</b> Propose, a fixed rule inside the LFM, builds ${P.counts.proposed} bounded candidate plans of 5 moves (then hold).`,
      n: ['d', 'e'],
      e: ['de'],
    },
    {
      t: 'Predict',
      d: `<b>2 · LFM (e)</b> For every sample and plan, the recurrent transition applies the move and <b>(c)</b> the prior generates the next latent state. Repeated 20 times: ${K(futures)} futures per plan.`,
      n: ['a', 'b', 'd', 'e'],
      e: ['be', 'ae', 'de', 'loop'],
    },
    {
      t: 'Decode',
      d: '<b>3 · Decoder</b>, a neural network, turns every predicted latent state back into the 4 process measurements.',
      n: ['e', 'dec', 'pm'],
      e: ['ed', 'dpm'],
    },
    {
      t: 'Assess uncertainty',
      d: '<b>4 · Prediction Uncertainty Assessment</b> checks applicability and support, and reports how sure each prediction is, by source. Outside the validated domain it abstains.',
      n: ['app', 'sup', 'unc', 'enc', 'e', 'dec'],
      e: ['eapp', 'esup', 'dunc'],
    },
    {
      t: 'Encode the reference',
      d: "The same Encoder (same weights) encodes a normal-running window with the controls masked. It tells the planner's EBM what normal looks like.",
      n: ['wref', 'enc2', 'zref'],
      e: ['re2', 'e2z'],
    },
    {
      t: 'Plan',
      d: 'The planner only evaluates what the World Model predicted: it keeps only plans that pass the risk, support and uncertainty checks, scores them (rule cost + learned EBM) and picks the cheapest. Nothing is sent back to the World Model.',
      n: ['pm', 'unc', 'zref', 'cert', 'score', 'pick', 'chosen'],
      e: ['uc', 'zs', 'pmc', 'cs', 'sp', 'pch'],
    },
    {
      t: 'Validate & act',
      d: 'An independent validator re-checks the chosen move; the gateway sends exactly one command to the plant.',
      n: ['chosen', 'val', 'gate', 'plant'],
      e: ['cv', 'vg', 'gp'],
    },
    {
      t: 'Monitor',
      d: 'A minute later, the prediction is compared with the actual reading and the latent state is checked for surprise. Three escalated cycles in a row hand control to the existing system (fallback setpoint 0.90).',
      n: ['res', 'kap', 'fb', 'gate'],
      e: ['nr', 'rf', 'kf', 'fg'],
    },
  ]

  /* ---------- drawing helpers ---------- */
  let svg, gE, gN, gP
  const S = { phase: null, playing: null, sel: null }
  const NODES = {},
    EDGES = {}
  const MAXL = Math.sqrt(217)

  function node(id, cls, info) {
    const g = el('g', { class: 'nd ' + cls, 'data-id': id, tabindex: 0, role: 'button' }, gN)
    NODES[id] = g
    const key = info || id
    g.addEventListener('click', (ev) => {
      ev.stopPropagation()
      S.sel = key
      renderDetail()
      mark()
    })
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        S.sel = key
        renderDetail()
        mark()
      }
    })
    if (INFO[key]) el('title', {}, g, `${INFO[key].t} · ${KIND[INFO[key].k]}`)
    return g
  }
  function edge(id, d, cls) {
    EDGES[id] = el(
      'path',
      {
        d,
        class: 'eg ' + cls,
        'marker-end': cls.includes('noarrow') ? '' : `url(#m-${cls.split(' ')[0]})`,
      },
      gE
    )
    EDGES[id].dataset.d = d
    return EDGES[id]
  }
  const C = (a, b) => {
    const dx = (b[0] - a[0]) * 0.5
    return `M${a[0]},${a[1]} C${a[0] + dx},${a[1]} ${b[0] - dx},${b[1]} ${b[0]},${b[1]}`
  }
  const CV = (a, b) => {
    const dy = (b[1] - a[1]) * 0.5
    return `M${a[0]},${a[1]} C${a[0]},${a[1] + dy} ${b[0]},${b[1] - dy} ${b[0]},${b[1]}`
  }
  const L = (...p) => 'M' + p.map((q) => q.join(',')).join(' L')
  // text with _{sub} and ^{sup} markup, drawn as tspans
  function T(g, x, y, s, cls, anchor = 'middle') {
    const t = el(
      'text',
      { x, y, class: cls, 'text-anchor': anchor, style: `text-anchor:${anchor}` },
      g
    )
    const re = /([_^])\{([^}]*)\}|([^_^]+)/g
    let m,
      cur = 0
    while ((m = re.exec(s))) {
      const off = m[1] ? (m[1] === '_' ? 3.5 : -5) : 0
      const sp = el('tspan', { dy: off - cur }, t, m[1] ? m[2] : m[3])
      if (m[1]) sp.setAttribute('font-size', '72%')
      cur = off
    }
    return t
  }

  // rule / fitted / plant / data / input box with title and subtitle
  function box(id, x, y, w, h, kind, title, sub, info) {
    const g = node(id, 'k-' + kind, info)
    el('rect', { x, y, width: w, height: h, rx: kind === 'plant' ? 12 : 8, class: 'bx' }, g)
    T(g, x + w / 2, y + (sub ? h / 2 - 3 : h / 2 + 4), title, 'bx-t')
    if (sub) T(g, x + w / 2, y + h / 2 + 13, sub, 'bx-s')
    return g
  }
  // neural network: one bar per layer, height ~ sqrt(width); fan lines between layers
  function mlp(id, x, y, w, h, layers, info) {
    const g = node(id, 'k-learned', info)
    el('rect', { x, y, width: w, height: h, rx: 10, class: 'bx' }, g)
    const n = layers.length,
      bw = w < 60 ? 5 : 9,
      pad = w < 60 ? 6 : 12,
      gap = (w - 2 * pad - n * bw) / (n - 1),
      cy = y + h / 2
    const H = (l) => Math.max(6, ((h - 16) * Math.sqrt(l)) / MAXL)
    const xs = layers.map((_, i) => x + pad + i * (bw + gap))
    for (let i = 0; i < n - 1; i++) {
      const a = H(layers[i]) / 2,
        b = H(layers[i + 1]) / 2
      el(
        'polygon',
        {
          points: `${xs[i] + bw},${cy - a} ${xs[i + 1]},${cy - b} ${xs[i + 1]},${cy + b} ${xs[i] + bw},${cy + a}`,
          class: 'fan',
        },
        g
      )
    }
    layers.forEach((l, i) =>
      el('rect', { x: xs[i], y: cy - H(l) / 2, width: bw, height: H(l), rx: 2, class: 'bar' }, g)
    )
    return g
  }
  function det(id, x, y, label, info) {
    // deterministic state: square
    const g = node(id, 'k-state', info)
    el('rect', { x: x - 25, y: y - 13, width: 50, height: 26, rx: 5, class: 'sq' }, g)
    T(g, x, y + 4, label, 'st-w')
    return g
  }
  function sto(id, x, y, label, info) {
    // stochastic state: circle
    const g = node(id, 'k-state', info)
    el('ellipse', { cx: x, cy: y, rx: 25, ry: 15, class: 'ci' }, g)
    T(g, x, y + 4, label, 'st-w')
    return g
  }
  function gru(id, x, y) {
    const g = node(id, 'k-learned', 'gru')
    el('rect', { x: x - 17, y: y - 12, width: 34, height: 24, rx: 6, class: 'bx' }, g)
    el(
      'path',
      {
        d: `M${x - 7},${y - 12} C${x - 7},${y - 24} ${x + 7},${y - 24} ${x + 7},${y - 13}`,
        class: 'loop',
        'marker-end': 'url(#m-loop)',
      },
      g
    )
    T(g, x, y + 4, 'GRU', 'gru-t')
    return g
  }
  function act(id, x, y, label) {
    const g = node(id, 'k-input', 'act')
    el(
      'path',
      { d: `M${x},${y - 8} L${x + 8},${y} L${x},${y + 8} L${x - 8},${y} Z`, class: 'dia' },
      g
    )
    T(g, x + 12, y + 4, label, 'st-s', 'start')
    return g
  }
  function detector(id, x, y, title, sub, info, left = false) {
    const g = node(id, 'k-fitted', info)
    el('ellipse', { cx: x, cy: y, rx: 26, ry: 15, class: 'ell' }, g)
    el('ellipse', { cx: x, cy: y, rx: 15, ry: 8, class: 'ell2' }, g)
    el('circle', { cx: x + 4, cy: y - 2, r: 2.5, class: 'ellc' }, g)
    T(g, left ? x - 34 : x + 34, y - 1, title, 'dt-t', left ? 'end' : 'start')
    if (sub) T(g, left ? x - 34 : x + 34, y + 13, sub, 'dt-s', left ? 'end' : 'start')
    return g
  }

  /* ---------- the diagram ---------- */
  function draw() {
    svg = $('arch')
    svg.innerHTML = ''
    const defs = el('defs', {}, svg)
    ;[
      ['pred', 'mk-pred'],
      ['inf', 'mk-inf'],
      ['cmd', 'mk-cmd'],
      ['chk', 'mk-chk'],
      ['ctx', 'mk-pred'],
      ['loop', 'mk-pred'],
    ].forEach(([id, cls]) => {
      const m = el(
        'marker',
        {
          id: 'm-' + id,
          viewBox: '0 0 10 10',
          refX: 9,
          refY: 5,
          markerWidth: 7,
          markerHeight: 7,
          orient: 'auto-start-reverse',
        },
        defs
      )
      el('path', { d: 'M0,0 L10,5 L0,10 L2.5,5 Z', class: cls }, m)
    })
    // regions
    const R = el('g', {}, svg)
    T(R, 24, 30, 'PLANT & DATA', 'rg-t', 'start')
    el('rect', { x: 220, y: 40, width: 790, height: 580, rx: 16, class: 'wm-frame' }, R)
    T(R, 236, 66, 'ACTIONABLE WORLD MODEL', 'wm-t', 'start')
    T(R, 994, 66, `predicts outcomes · never decides · ${M.members} trained copies`, 'wm-s', 'end')
    T(R, 1040, 30, 'PLANNER', 'rg-t', 'start')
    T(R, 1040, 50, 'uses the predictions; sends nothing back', 'st-s', 'start')
    el('rect', { x: 400, y: 96, width: 416, height: 290, rx: 12, class: 'sub-frame' }, R)
    T(R, 414, 116, '2 · LATENT FORWARD MODEL', 'cmp-t', 'start')
    el('rect', { x: 236, y: 404, width: 758, height: 96, rx: 12, class: 'sub-frame' }, R)
    T(R, 236, 528, 'REFERENCE', 'rg-t', 'start')
    T(R, 1040, 516, 'GOVERN & ACT', 'rg-t', 'start')
    T(R, 236, 650, 'MONITOR', 'rg-t', 'start')
    // legend
    const lg = el('g', {}, R)
    let lx = 236
    ;[
      ['k-learned', 'neural network'],
      ['k-fitted', 'fitted check'],
      ['k-fixed', 'fixed rule'],
      ['k-data', 'data'],
      ['k-input', 'input'],
    ].forEach(([k, t]) => {
      const g = el('g', { class: k }, lg)
      el('rect', { x: lx, y: 776, width: 26, height: 16, rx: 4, class: 'bx' }, g)
      T(lg, lx + 34, 788, t, 'st-s', 'start')
      lx += 34 + t.length * 6.6 + 22
    })
    ;[
      ['pred', 'data flow'],
      ['chk', 'check'],
      ['cmd', 'command to plant'],
    ].forEach(([c, t]) => {
      el(
        'path',
        { d: `M${lx},784 L${lx + 30},784`, class: 'eg ' + c, 'marker-end': `url(#m-${c})` },
        lg
      )
      T(lg, lx + 38, 788, t, 'st-s', 'start')
      lx += 38 + t.length * 6.6 + 22
    })

    gE = el('g', {}, svg)
    gN = el('g', {}, svg)
    gP = el('g', {}, svg)

    // plant & data
    box('plant', 24, 46, 170, 52, 'plant', 'Reactor Unit 3', 'a reading every minute')
    box('q', 24, 118, 170, 44, 'fixed', 'Quality check', 'rejects bad data', 'q')
    box('prep', 24, 182, 170, 44, 'fitted', 'Normaliser', 'scales signals to 0–1', 'prep')
    box('ctx', 24, 246, 170, 46, 'input', 'Process context', 'setpoint · valve · feed')
    box('win', 24, 316, 170, 46, 'data', 'Observed window', 'last 30 min · 7 signals')
    edge('pq', L([109, 98], [109, 116]), 'pred')
    edge('qp', L([109, 162], [109, 180]), 'pred')
    edge('pc', L([109, 226], [109, 244]), 'pred')
    edge('pw', L([60, 226], [60, 236], [8, 236], [8, 339], [22, 339]), 'pred')

    // 1 · Shared Process Encoder
    box('enc', 240, 214, 130, 70, 'learned', '1 · Encoder', 'neural network', 'enc')
    edge('we', C([194, 339], [238, 262]), 'pred')
    // 2 · Latent Forward Model: (a)–(e)
    box('a', 420, 130, 170, 56, 'learned', '(a) Recurrent history', 'memory of past states', 'gru')
    box('b', 420, 222, 170, 58, 'learned', '(b) Posterior', 'current state · 200 samples', 'post')
    box(
      'e',
      630,
      222,
      170,
      58,
      'learned',
      '(e) Predict next step',
      'transition + (c) prior',
      'prior'
    )
    box(
      'd',
      630,
      312,
      170,
      54,
      'fixed',
      '(d) Propose',
      `${P.counts.proposed} bounded candidate plans`,
      'propose'
    )
    edge('ca', L([194, 269], [212, 269], [212, 158], [418, 158]), 'ctx')
    edge('eb', L([370, 251], [418, 251]), 'pred')
    T(gN, 394, 238, 'latent', 'st-s')
    edge('ab', L([505, 186], [505, 220]), 'pred')
    edge('be', L([590, 251], [628, 251]), 'pred')
    edge('ae', L([590, 158], [670, 158], [670, 220]), 'pred')
    edge('de', L([715, 312], [715, 282]), 'pred')
    edge('loop', 'M790,222 C800,190 748,190 756,220', 'pred')
    T(gN, 774, 186, 'repeat × 20', 'op-t')
    // 3 · Decoder
    box('dec', 850, 222, 140, 58, 'learned', '3 · Decoder', 'neural network', 'dec')
    edge('ed', L([800, 251], [848, 251]), 'pred')
    // 4 · Prediction Uncertainty Assessment
    box('app', 256, 436, 200, 48, 'fitted', 'Applicability', 'is this situation familiar?', 'dapp')
    box('sup', 500, 436, 210, 48, 'fitted', 'Support', 'imagined states seen in training?', 'dwm')
    box('unc', 754, 436, 224, 48, 'fitted', 'Uncertainty', 'how sure, by source', 'unc')
    edge('eapp', L([305, 284], [305, 434]), 'chk')
    edge('esup', L([628, 274], [612, 274], [612, 434]), 'chk')
    edge('dunc', L([920, 280], [920, 434]), 'chk')
    // label drawn above the check lines, with a halo so the line passing under it does not cut the text
    T(gN, 250, 424, '4 · PREDICTION UNCERTAINTY ASSESSMENT', 'cmp-t halo', 'start')
    // reference: same encoder, masked
    box('wref', 24, 540, 170, 50, 'data', 'Reference window', 'normal running · same feed')
    box('enc2', 240, 540, 150, 50, 'learned', '1 · Encoder', 'same weights · masked', 'enc2')
    box('zref', 420, 540, 170, 50, 'data', 'Masked reference', 'what normal looks like', 'zref')
    edge('re2', L([194, 565], [238, 565]), 'pred')
    edge('e2z', L([390, 565], [418, 565]), 'pred')

    // planner
    box(
      'pm',
      1040,
      130,
      250,
      56,
      'data',
      'Predicted measurements',
      `20 min ahead · ${K(futures)} futures each`,
      'yhat'
    )
    edge('dpm', L([920, 222], [920, 158], [1038, 158]), 'pred')
    box(
      'cert',
      1040,
      210,
      250,
      52,
      'fixed',
      'Risk bound (under the model)',
      `risk ${f(P.chance, 3)} ≤ limit ${D.alpha}`,
      'cp'
    )
    box(
      'score',
      1040,
      286,
      250,
      52,
      'learned',
      'Score',
      `rule cost + learned EBM (${sg(P.ebm_term, 3)})`,
      'ebm'
    )
    box(
      'pick',
      1040,
      362,
      250,
      52,
      'fixed',
      'Pick the cheapest eligible',
      `${P.counts.eligible} eligible · cost ${f(P.J, 3)}`,
      'argmin'
    )
    box(
      'chosen',
      1040,
      438,
      250,
      48,
      'data',
      'Chosen move',
      `coolant setpoint ${sg(P.seq[0], 2)}`,
      'astar'
    )
    edge('pmc', L([1165, 186], [1165, 208]), 'pred')
    edge('cs', L([1165, 262], [1165, 284]), 'pred')
    edge('sp', L([1165, 338], [1165, 360]), 'pred')
    edge('pch', L([1165, 414], [1165, 436]), 'pred')
    edge('uc', L([994, 460], [1014, 460], [1014, 236], [1038, 236]), 'chk')
    edge('zs', L([590, 565], [1022, 565], [1022, 312], [1038, 312]), 'pred')
    T(gN, 800, 558, "→ planner's EBM", 'st-s')

    // govern & act
    box('val', 1040, 526, 250, 48, 'fixed', 'Validator', 'independent re-check', 'val')
    box('gate', 1040, 600, 250, 48, 'fixed', 'Gateway', 'sends exactly one command', 'gate')
    edge('cv', L([1165, 486], [1165, 524]), 'pred')
    edge('vg', L([1165, 574], [1165, 598]), 'pred')
    edge('gp', L([1290, 624], [1297, 624], [1297, 10], [214, 10], [214, 72], [196, 72]), 'cmd')
    T(NODES.gate, 700, 24, `command to the plant: coolant setpoint ${sg(G.delta, 2)}`, 'cmd-t')

    // monitor
    box(
      'res',
      256,
      680,
      200,
      48,
      'fitted',
      'Prediction check',
      `predicted vs actual ${sg(NX.prediction_error_temperature, 3)}`,
      'res'
    )
    box(
      'kap',
      490,
      680,
      200,
      48,
      'fitted',
      'Surprise check',
      `latent state ${f(NX.latent_residual_kappa, 2)} ≤ ${f(NX.kappa_limit, 2)}`,
      'kap'
    )
    box('fb', 724, 680, 200, 48, 'fixed', 'Fallback', '3 escalations → setpoint 0.90', 'esc')
    edge('nr', L([196, 704], [254, 704]), 'pred')
    T(gN, 190, 708, 'next reading', 'st-s', 'end')
    edge('rf', 'M356,680 C356,656 824,656 824,678', 'chk')
    edge('kf', L([690, 704], [722, 704]), 'chk')
    edge('fg', C([924, 704], [1038, 624]), 'chk')
    // background click clears the selection
    svg.addEventListener('click', () => {
      S.sel = null
      renderDetail()
      mark()
    })
  }

  /* ---------- phase highlight + travelling pulses ---------- */
  function mark() {
    const ph = S.phase === null ? null : PH[S.phase]
    svg.classList.toggle('phased', !!ph)
    Object.entries(NODES).forEach(([id, g]) => {
      g.classList.toggle('on', !!ph && ph.n.includes(id))
      g.classList.toggle('sel', !!S.sel && keyOf(id) === S.sel)
    })
    Object.entries(EDGES).forEach(([id, p]) => p.classList.toggle('on', !!ph && ph.e.includes(id)))
    gP.innerHTML = ''
    if (ph)
      ph.e.forEach((id, i) => {
        const p = EDGES[id]
        if (!p) return
        const c = el(
          'circle',
          {
            r: 4,
            class:
              'pulse ' +
              (p.classList.contains('inf') || p.classList.contains('chk')
                ? 'pi'
                : p.classList.contains('cmd')
                  ? 'pc'
                  : 'pp'),
          },
          gP
        )
        el(
          'animateMotion',
          {
            dur: '1.6s',
            begin: `${(i % 4) * 0.25}s`,
            repeatCount: 'indefinite',
            path: p.dataset.d,
          },
          c
        )
      })
    $('caption').innerHTML =
      '<span>' +
      (ph
        ? `<b>${S.phase + 1} · ${ph.t}</b> — ${ph.d}`
        : 'Press <b>Play the cycle</b> to follow one decision through the sequential Actionable World Model and the agent.') +
      '</span>'
    $('caption').classList.toggle('on', !!ph)
    document.querySelectorAll('.ph-btn').forEach((b, i) => b.classList.toggle('on', i === S.phase))
  }
  const keyOf = (id) =>
    /^gru\d$/.test(id)
      ? 'gru'
      : /^h\d+$/.test(id)
        ? 'ht'
        : /^s\d+$/.test(id)
          ? 'st'
          : /^pr\d+$/.test(id)
            ? 'prior'
            : /^act\d$/.test(id)
              ? 'act'
              : id

  /* ---------- detail panel, phase list, model card table ---------- */
  function renderDetail() {
    if (!$('detail')) return
    const host = $('detail')
    if (!S.sel || !INFO[S.sel]) {
      host.innerHTML = `<h3 class="m-h3">How the parts connect</h3>
        <ul class="m-list">
          <li><b>Learned networks</b> (blue bars): Encoder θ<sub>E</sub> and the Latent Forward Model (GRU recurrent state, posterior, prior) with Decoder Dec<sub>θD</sub> (× ${M.members}), plus the EBM: ${K(M.total)} weights.</li>
          <li><b>Fitted on data</b> (dashed): normaliser, uncertainty limits and Mahalanobis detectors; none of them choose anything.</li>
          <li><b>Fixed rules</b> (grey): quality test, Propose, channel mask, cost, certification, validator, gateway, fallback.</li>
          <li><b>Inputs</b> (dashed grey): process context cₜ and action input a<sub>WM,t+k</sub>.</li>
          <li>The world model <b>predicts</b>; scoring <b>chooses</b>; the validator and gateway <b>release</b>.</li></ul>`
      return
    }
    const I = INFO[S.sel]
    host.innerHTML = `<h3 class="m-h3">${I.t} <span class="m-kind k-${I.k}">${KIND[I.k]}</span></h3>
      <table class="m-kv"><tbody>${I.rows.map((r) => `<tr><th>${r[0]}</th><td>${r[1]}</td></tr>`).join('')}</tbody></table>`
  }
  function renderPhases() {
    if (!$('phases')) return
    $('phases').innerHTML =
      `<h3 class="m-h3">One cycle, step by step</h3><ol class="ph-list">${PH.map(
        (p, i) =>
          `<li><button type="button" class="ph-btn" data-i="${i}"><span class="ph-n">${i + 1}</span>${p.t}</button></li>`
      ).join('')}</ol>`
    document.querySelectorAll('.ph-btn').forEach((b) =>
      b.addEventListener('click', () => {
        stop()
        S.phase = +b.dataset.i
        mark()
      })
    )
  }
  function renderTable() {
    if (!$('table')) return
    const ew = M.windows,
      ep = M.episodes
    const train = `${K(ew.train)} windows, ${ep.train} episodes; ${M.epochs_world} epochs; bootstrap ${Math.round(M.bootstrap * 100)}% per member`
    const rows = [
      [
        'Quality test Q',
        'fixed',
        '7 row checks + context, reference, data age',
        'window, reference, context → V_data',
        '–',
        '–',
        '–',
        1,
      ],
      [
        'Prep',
        'fitted',
        `normaliser (${M.prep})`,
        'raw → normalized channels',
        '–',
        `${ep.train} training episodes`,
        'mean, std',
        1,
      ],
      [
        'Reference window W_ref',
        'fixed',
        'nearest-feed lookup in the reference library (±0.08)',
        'feed → normal-operation window',
        '–',
        `${ep.train} training episodes`,
        '–',
        6,
      ],
      [
        'Channel mask M',
        'fixed',
        'binary mask, 7 channels; reference path only',
        'W_ref → T, P, vibration kept',
        '–',
        '–',
        '–',
        6,
      ],
      [
        'Encoder θ_E',
        'learned',
        `MLP ${ar(A.encoder.layers)}, ELU`,
        `30 × 7 window + mask → z (${M.dims.z}); M = 1 → z_obs, masked → z^y_ref`,
        K(A.encoder.params),
        train,
        'joint ℒobs + ℒKL + ℒmulti + ℒref',
        2,
      ],
      [
        'Recurrent state (GRU)',
        'learned',
        `input ${ar(A.gru_in.layers)} + GRU cell ${A.gru.units}`,
        'h, s, a, c → h',
        K(A.gru.params + A.gru_in.params),
        'as Encoder',
        'joint',
        '3–4',
      ],
      [
        'Posterior head',
        'learned',
        `MLP ${ar(A.posterior.layers)} → Gaussian`,
        `h, z_obs, c → s (${M.dims.s})`,
        K(A.posterior.params),
        'as Encoder',
        `ℒKL (free nats ${M.free_nats})`,
        3,
      ],
      [
        'Prior head',
        'learned',
        `MLP ${ar(A.prior.layers)} → Gaussian`,
        `h, c → s (${M.dims.s})`,
        K(A.prior.params),
        'as Encoder',
        'ℒKL, ℒmulti (CRPS of rollouts)',
        4,
      ],
      [
        'Decoder',
        'learned',
        `MLP ${ar(A.decoder.layers)} → Gaussian`,
        's, h → mean, std of 4 sensors',
        K(A.decoder.params),
        'as Encoder',
        'ℒobs (Gaussian NLL), ℒmulti',
        5,
      ],
      [
        'ℒref head',
        'learned',
        `MLP ${ar(A.rel.layers)}`,
        'z_obs, z_ref → setpoint difference',
        K(A.rel.params),
        'as Encoder',
        'ℒref (Huber); training only',
        '–',
      ],
      [
        'Propose',
        'fixed',
        M.proposal.join(' / '),
        `limits → ${P.counts.proposed} five-step sequences`,
        '–',
        '–',
        '–',
        4,
      ],
      [
        'Uncertainty Assessment',
        'fitted',
        'calibrated 90% intervals, U_max,k; variance split by source',
        'samples → U_pred per step and source',
        '–',
        `${K(ew.calibration)} calibration windows`,
        '99% quantile',
        5,
      ],
      [
        'Support detectors',
        'fitted',
        'Mahalanobis: applicability, latent screen × 3, WM support × 3, EBM input',
        'features → distance',
        '–',
        'training features; limits on calibration',
        '99% quantile',
        '2–7',
      ],
      [
        'Bias correction bₖ',
        'fixed',
        'EWMA gain 0.3, bound ±0.05',
        'last 5 re-prediction errors → bₖ',
        '–',
        '–',
        '–',
        5,
      ],
      [
        'Engineering cost',
        'fixed',
        'goal set, setpoint, move size, move change, terminal',
        'ŷ, sequence → J_eng',
        '–',
        '–',
        '–',
        7,
      ],
      [
        'EBM',
        'learned',
        `MLP ${ar(A.ebm.layers)}, ELU`,
        'Δu, Φ(ŷ), z^y_ref, c, mode → energy',
        K(A.ebm.params),
        `${K(ew.ebm)} windows, ${ep.ebm} episodes + designed moves; ${M.epochs_ebm} epochs`,
        'pairwise ranking (hinge)',
        7,
      ],
      [
        'Certification',
        'fixed',
        'Clopper-Pearson at 1 − δ/(3N_B)',
        `failures in ${M.hypotheses} hypotheses → bounds`,
        '–',
        '–',
        '–',
        7,
      ],
      [
        'Validator',
        'fixed',
        'limits, hash, version, bounds recomputed (scipy)',
        'a*, evidence → V_validation',
        '–',
        '–',
        '–',
        8,
      ],
      [
        'Validator detector',
        'fitted',
        'Mahalanobis, 15 raw features',
        'raw window, setpoint, valve, feed → distance',
        '–',
        'calibration windows; limit on EBM-period windows',
        '99.9% quantile',
        8,
      ],
      [
        'Authorizer + gateway',
        'fixed',
        'policy, TTL 60 s, unique message id',
        'a* → one released command',
        '–',
        '–',
        '–',
        8,
      ],
      [
        'Residual monitor',
        'fitted',
        'raw Decoder vs new reading',
        'ŷ, yₜ₊₁ → residual',
        '–',
        'calibration data',
        '99% quantile per sensor',
        9,
      ],
      [
        'Latent monitor κ',
        'fitted',
        'KL(posterior ‖ prior), using the learned heads',
        'h, z → κ',
        '–',
        'calibration data',
        '99% quantile',
        9,
      ],
      [
        'Escalation & fallback',
        'fixed',
        '3 consecutive escalations',
        '→ setpoint 0.90, agent withheld',
        '–',
        '–',
        '–',
        9,
      ],
    ]
    $('table').innerHTML =
      `<table class="m-table"><thead><tr><th>Component</th><th>Kind</th><th>Architecture</th><th>In → out</th><th class="num">Weights / member</th><th>Trained or fitted on</th><th>Objective</th><th class="num">Step</th></tr></thead><tbody>${rows
        .map(
          (r) =>
            `<tr><td><b>${r[0]}</b></td><td><span class="m-kind k-${r[1]}">${KIND[r[1]]}</span></td><td>${r[2]}</td><td>${r[3]}</td><td class="num">${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td><td class="num">${r[7]}</td></tr>`
        )
        .join(
          ''
        )}<tr class="tot"><td><b>Total learned</b></td><td></td><td>${M.members} members + EBM</td><td></td><td class="num">${K(M.member)} × ${M.members} + ${K(A.ebm.params)} = ${K(M.total)}</td><td colspan="3"></td></tr></tbody></table>`
  }

  function renderMap() {
    if (!$('map')) return
    const rows = [
      [
        'Observed window',
        'W<sub>obs</sub>',
        'last 30 min × 7 channels (4 sensors + setpoint, valve, feed); all channels, M = 1',
        'input data',
        '',
      ],
      [
        'Encoder, shared weights',
        'Enc<sub>θE</sub>',
        `MLP ${ar(A.encoder.layers)}, ELU; ${K(A.encoder.params)} weights per member`,
        'feed-forward neural network, deterministic',
        'prior work',
      ],
      [
        'Latent state',
        'z<sub>obs</sub>',
        `${M.dims.z}-dim encoding of W<sub>obs</sub>`,
        'deterministic embedding',
        '',
      ],
      [
        'Process context',
        'c<sub>t</sub>',
        'setpoint, valve, feed (3)',
        'input to the GRU, prior and posterior',
        '',
      ],
      [
        'Action input',
        'a<sub>WM,t+k</sub>',
        'g<sub>WM</sub>(Δu): identity on the normalized setpoint increment',
        'input',
        '',
      ],
      [
        'Latent Forward Model',
        'f<sub>θH</sub>',
        `RSSM: GRU recurrent state + prior + posterior, × ${M.members} ensemble members`,
        'recurrent state-space model (RNN + Gaussian latent)',
        'proposed',
      ],
      [
        '· recurrent state',
        'h<sub>t</sub>',
        `input layer ${ar(A.gru_in.layers)} → GRU cell ${A.gru.units}; h<sub>t</sub> = f(h<sub>t−1</sub>, s<sub>t−1</sub>, a<sub>t−1</sub>, c<sub>t</sub>)`,
        'recurrent neural network (GRU), deterministic',
        'proposed',
      ],
      [
        '· posterior',
        'q(s<sub>t</sub> | h<sub>t</sub>, z<sub>obs,t</sub>, c<sub>t</sub>)',
        `MLP ${ar(A.posterior.layers)} → mean, std of s (${M.dims.s})`,
        'inference network, diagonal Gaussian (amortised variational inference)',
        'proposed',
      ],
      [
        '· prior',
        'p(s<sub>t</sub> | h<sub>t</sub>, c<sub>t</sub>)',
        `MLP ${ar(A.prior.layers)} → mean, std of s (${M.dims.s})`,
        'transition network, diagonal Gaussian',
        'proposed',
      ],
      [
        'Next latent state',
        'ẑ<sub>t+1</sub>',
        '(h<sub>t+1</sub>, s<sub>t+1</sub>): one GRU step, then s sampled from the prior',
        'stochastic latent sample',
        '',
      ],
      [
        'Recursive rollout',
        'k = 0 … 19',
        `20 steps; ${M.hypotheses} hypotheses × ${M.samples} samples × ${M.members} members = ${K(futures)} futures per candidate; steps 6–20 hold the final setpoint`,
        'Monte-Carlo ensemble rollout of the prior',
        'proposed',
      ],
      [
        'Propose',
        'u<sub>current</sub>, u<sub>goal</sub>, A<sub>approved</sub>',
        `${P.counts.proposed} structured five-step sequences (${M.proposal.join(' / ')})`,
        'non-learned rule',
        'proposed',
      ],
      [
        'Decoder',
        'Dec<sub>θD</sub>',
        `MLP ${ar(A.decoder.layers)} → mean, std of 4 sensors; ${K(A.decoder.params)} weights per member`,
        'probabilistic neural decoder, diagonal Gaussian',
        'proposed',
      ],
      [
        'Predicted measurements',
        'ŷ<sub>t+1</sub>, U<sub>pred</sub>, support',
        `20 steps × 4 sensors × ${K(futures)} futures; b<sub>k</sub> added for the planner only`,
        'output',
        '',
      ],
      [
        'Uncertainty Assessment',
        'U<sub>pred</sub>, support',
        'calibrated 90% intervals against U<sub>max,k</sub>; variance split into transition, latent state, model (ensemble) and measurement noise; abstains on applicability, state-spread or support alarms',
        'fitted statistics + Mahalanobis detectors (no network)',
        '',
      ],
      [
        'Reference window',
        'W<sub>ref</sub>',
        'normal-operation window from the training data, nearest feed within ±0.08',
        'input data',
        '',
      ],
      [
        'Encoder, same weights',
        'Enc<sub>θE</sub>',
        'the same network, with mask M (keeps temperature, pressure, vibration)',
        'the same feed-forward network (weights shared)',
        'prior work',
      ],
      [
        'Masked reference → planner (EBM)',
        'z<sup>y</sup><sub>ref</sub>',
        `${M.dims.z}-dim; EBM MLP ${ar(A.ebm.layers)}, ${K(A.ebm.params)} weights`,
        'energy-based ranking network',
        '',
      ],
    ]
    const ori = (o) =>
      o === 'prior work'
        ? `<td class="orig-p">learned concept from prior work</td>`
        : o
          ? `<td class="orig-n">proposed here</td>`
          : '<td></td>'
    $('map').innerHTML =
      `<table class="m-table"><thead><tr><th>Figure component</th><th>Symbol</th><th>Implemented as (this code)</th><th>Model type / technique</th><th>Article legend</th></tr></thead><tbody>${rows
        .map(
          (r) =>
            `<tr><td><b>${r[0]}</b></td><td class="m-eq">${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td>${ori(r[4])}</tr>`
        )
        .join('')}</tbody></table>`
  }

  function renderCompare() {
    if (!$('compare')) return
    const rssm = A.gru.params + A.gru_in.params + A.prior.params + A.posterior.params
    const G1 = 'PlaNet RSSM [1]',
      G2 = 'World Models [2]'
    const rows = [
      [G1],
      [
        'Deterministic state',
        'hₜ = f(hₜ₋₁, sₜ₋₁, aₜ₋₁), an RNN',
        `hₜ = f(hₜ₋₁, sₜ₋₁, aₜ₋₁, cₜ): GRU, ${A.gru.units} units`,
        'ext',
        'same form; adds plant context cₜ',
      ],
      [
        'Stochastic state (prior)',
        'sₜ ~ p(sₜ | hₜ), Gaussian from a feed-forward network',
        `sₜ ~ p(sₜ | hₜ, cₜ): MLP ${ar(A.prior.layers)} → Gaussian`,
        'ext',
        'same form; adds cₜ',
      ],
      [
        'Posterior (encoder)',
        'q(sₜ | hₜ, oₜ)',
        `q(sₜ | hₜ, z_obs,t, cₜ), z_obs = Encoder(30 × 7 window, all channels)`,
        'ext',
        'same form; the observation is an encoded window',
      ],
      [
        'Observation model',
        'oₜ ~ p(oₜ | hₜ, sₜ), Gaussian, deconvolutional mean (images)',
        `yₜ ~ p(yₜ | hₜ, sₜ): MLP ${ar(A.decoder.layers)} → mean and std of 4 sensors`,
        'ext',
        'same form; sensor data instead of images',
      ],
      [
        'Reward model',
        'rₜ ~ p(rₜ | hₜ, sₜ)',
        'none: fixed engineering cost J_eng on decoded predictions + capped EBM',
        'diff',
        'objective is explicit, not learned',
      ],
      [
        'Planning',
        'cross-entropy method (CEM) over action sequences; rollouts from the current state belief; replan each step',
        `${P.counts.proposed} fixed structured sequences; rollouts from the posterior; Clopper-Pearson certification; argmin J; replan each cycle`,
        'diff',
        'no search; candidates checked before ranking',
      ],
      [
        'Uncertainty',
        'one model',
        `${M.members}-member bootstrap ensemble × ${M.hypotheses} hypotheses × ${M.samples} samples`,
        'diff',
        'needed for the certification bounds',
      ],
      [
        'Training objective',
        'variational bound',
        'ℒobs (Gaussian NLL) + ℒKL (free nats) + ℒmulti (CRPS of rollouts) + ℒref (Huber)',
        'diff',
        'adds multi-step and reference terms',
      ],
      [
        'Diagram conventions',
        'circles stochastic, squares deterministic; solid generative, dashed inference',
        'the same (Figure 1)',
        'same',
        '',
      ],
      [G2],
      [
        'Vision V',
        'VAE compresses each frame into z',
        `Encoder: deterministic MLP ${ar(A.encoder.layers)} → z (${M.dims.z}); not a VAE`,
        'diff',
        'stochasticity sits in the RSSM state s',
      ],
      [
        'Memory M',
        'MDN-RNN predicts the next z as a mixture of Gaussians',
        'RSSM: GRU memory with Gaussian prior and posterior over s; Decoder back to measurements',
        'diff',
        'same role: predict the future in latent space',
      ],
      [
        'Controller C',
        'small learned controller, trained with CMA-ES',
        'no learned controller: fixed proposals, certified ranking, independent governance',
        'diff',
        'a learned policy never releases commands',
      ],
      [
        'Weights',
        'car racing: V 4,348,547 · M 422,368 · C 867',
        `Encoder ${K(A.encoder.params)} · RSSM ${K(rssm)} · Decoder ${K(A.decoder.params)} (+ ℒref head ${K(A.rel.params)}) per member; × ${M.members} + EBM ${K(A.ebm.params)} = ${K(M.total)}`,
        'same',
        'reported per component, as in [2]',
      ],
    ]
    const tag = { same: 'same', ext: 'extended', diff: 'different' }
    $('compare').innerHTML =
      `<table class="m-table"><thead><tr><th>Aspect</th><th>Reference</th><th>This implementation</th><th>Status</th><th>Note</th></tr></thead><tbody>${rows
        .map((r) =>
          r.length === 1
            ? `<tr class="grp"><td colspan="5">${r[0]}</td></tr>`
            : `<tr><td><b>${r[0]}</b></td><td class="ref">${r[1]}</td><td>${r[2]}</td><td class="${r[3] === 'ext' ? 'ext' : r[3]}">${tag[r[3]]}</td><td>${r[4]}</td></tr>`
        )
        .join('')}</tbody></table>`
  }

  /* ---------- play ---------- */
  function stop() {
    if (S.playing) {
      clearInterval(S.playing)
      S.playing = null
      $('play').textContent = '▶ Play the cycle'
    }
  }
  function play() {
    if (S.playing) {
      stop()
      return
    }
    S.phase = 0
    mark()
    $('play').textContent = '❚❚ Pause'
    S.playing = setInterval(() => {
      if (S.phase >= PH.length - 1) {
        stop()
        S.phase = null
        mark()
        return
      }
      S.phase += 1
      mark()
    }, 3200)
  }

  draw()
  renderPhases()
  renderDetail()
  renderMap()
  renderTable()
  renderCompare()
  mark()
  $('play').addEventListener('click', play)
})()
