/**
 * Self-contained dark-mode Moderation Dashboard served ONLY on admin.webvna.app
 * behind Cloudflare Access + JWT signature verification.
 */

export function renderAdminHtml(adminEmail: string): string {
  const safeEmail = adminEmail.replace(/[<>&"']/g, '');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>WebVNA Antenna DB — Moderation &amp; QC</title>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #090e1a; color: #e2e8f0; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 20px; border-bottom: 1px solid #1e293b; background: #0f172a; position: sticky; top: 0; z-index: 10; }
    header h1 { margin: 0; font-size: 16px; display: flex; align-items: center; gap: 8px; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; }
    .b-blue { background: rgba(14,165,233,.18); color: #38bdf8; }
    .b-green { background: rgba(16,185,129,.18); color: #34d399; }
    .b-amber { background: rgba(245,158,11,.18); color: #fbbf24; }
    .b-red { background: rgba(244,63,94,.18); color: #fb7185; }
    .b-orange { background: rgba(249,115,22,.18); color: #fb923c; }
    .b-slate { background: #1e293b; color: #94a3b8; }
    main { max-width: 1280px; margin: 0 auto; padding: 20px; display: flex; flex-direction: column; gap: 24px; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; }
    .stat { background: #0f172a; border: 1px solid #1e293b; border-radius: 12px; padding: 14px 16px; }
    .stat-label { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #94a3b8; }
    .stat-val { font-size: 24px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    section { background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 16px; }
    section h2 { margin: 0 0 12px; font-size: 15px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .item { border: 1px solid #1e293b; background: #0b1120; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; display: flex; flex-wrap: wrap; gap: 14px; align-items: center; justify-content: space-between; }
    .item-left { flex: 1 1 360px; min-width: 0; }
    .spark-wrap { flex: 0 0 280px; background: #070b14; border: 1px solid #1e293b; border-radius: 8px; padding: 6px; }
    .spark-legend { display: flex; justify-content: space-between; font-size: 10px; color: #64748b; margin-top: 3px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .meta { font-size: 12px; color: #94a3b8; margin-top: 4px; }
    .warn-box { margin-top: 6px; padding: 6px 8px; border-radius: 6px; background: rgba(244,63,94,.12); border: 1px solid rgba(244,63,94,.3); color: #fda4af; font-size: 11px; }
    .actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    button, select { font: inherit; font-size: 12px; border-radius: 8px; padding: 6px 10px; border: 1px solid #334155; background: #1e293b; color: #e2e8f0; cursor: pointer; }
    button:hover { border-color: #38bdf8; }
    button.approve { background: #059669; border-color: #059669; color: #fff; font-weight: 600; }
    button.defect { background: rgba(249,115,22,.18); border-color: rgba(249,115,22,.5); color: #fdba74; font-weight: 600; }
    button.reject { background: rgba(244,63,94,.16); border-color: rgba(244,63,94,.45); color: #fda4af; }
    button.primary { background: #0284c7; border-color: #0284c7; color: #fff; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #1e293b; vertical-align: top; }
    th { color: #94a3b8; font-weight: 600; font-size: 11px; text-transform: uppercase; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .empty { color: #64748b; font-size: 13px; padding: 8px 0; }
    .toast { position: fixed; bottom: 18px; right: 18px; background: #0284c7; color: #fff; padding: 10px 14px; border-radius: 10px; font-size: 13px; display: none; box-shadow: 0 8px 24px rgba(0,0,0,.5); z-index: 50; }
  </style>
</head>
<body>
  <header>
    <h1>WebVNA Antenna DB <span class="badge b-blue">Moderation &amp; QC</span></h1>
    <div style="display:flex;align-items:center;gap:10px;font-size:12px;color:#94a3b8;">
      <span>Signed in: <strong style="color:#e2e8f0">${safeEmail}</strong></span>
      <button class="primary" onclick="loadAll()">Refresh</button>
      <a href="https://webvna.app/antennas" target="_blank" style="color:#38bdf8;text-decoration:none;">Public Catalog ↗</a>
    </div>
  </header>

  <main>
    <div class="stats" id="stats"></div>

    <section>
      <h2>Pending New Antenna Models <span class="badge b-amber" id="pending-models-count">0</span></h2>
      <div id="pending-models" class="empty">Loading…</div>
    </section>

    <section>
      <h2>Pending Spec &amp; Taxonomy Proposals <span class="badge b-amber" id="pending-specs-count">0</span></h2>
      <div id="pending-specs" class="empty">Loading…</div>
    </section>

    <section>
      <h2>Pending Measurements (Review &amp; QC) <span class="badge b-amber" id="pending-meas-count">0</span></h2>
      <div id="pending-meas" class="empty">Loading…</div>
    </section>

    <section>
      <h2>Recent Measurements (All Statuses) <button onclick="recomputeAll()">Recompute All Medians &amp; QC</button></h2>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr>
              <th>Antenna / Variant</th>
              <th>Grade / Setup</th>
              <th>Min SWR</th>
              <th>Spec Check</th>
              <th>VNA / By</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="recent-meas"></tbody>
        </table>
      </div>
    </section>
  </main>

  <div class="toast" id="toast"></div>

  <script>
    let state = { approvedAntennas: [], pendingAntennas: [], pendingMeasurements: [], recentMeasurements: [], counts: {} };

    function esc(s) {
      return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
    }

    function fmtHz(hz) {
      if (!hz) return '—';
      if (hz >= 1e9) return (hz / 1e9).toFixed(3) + ' GHz';
      if (hz >= 1e6) return (hz / 1e6).toFixed(2) + ' MHz';
      return (hz / 1e3).toFixed(1) + ' kHz';
    }

    function statusBadge(st) {
      if (st === 'approved') return '<span class="badge b-green">approved</span>';
      if (st === 'defect') return '<span class="badge b-orange">defect (QC)</span>';
      if (st === 'pending') return '<span class="badge b-amber">pending</span>';
      return '<span class="badge b-red">rejected</span>';
    }

    function specBadge(st, flagged) {
      let html = '';
      if (st === 'in_spec') html += '<span class="badge b-green">In Spec</span>';
      else if (st === 'marginal') html += '<span class="badge b-amber">Marginal</span>';
      else if (st === 'out_of_spec') html += '<span class="badge b-red">Out of Spec</span>';
      else html += '<span class="badge b-slate">No Spec</span>';
      if (flagged) html += ' <span class="badge b-orange">User Flagged Defect</span>';
      return html;
    }

    function renderSparkline(m) {
      const pts = m.previewPoints || [];
      if (pts.length < 2) return '';
      const base = m.baselinePoints || [];
      const W = 266, H = 96, pad = 6;
      const allF = pts.map(p => p[0]).concat(base.map(p => p[0]));
      const fMin = Math.min(...allF);
      const fMax = Math.max(...allF);
      const span = Math.max(1, fMax - fMin);
      const mx = (f) => pad + ((f - fMin) / span) * (W - pad * 2);
      const my = (v) => pad + (1 - (Math.max(1, Math.min(3.5, v)) - 1) / 2.5) * (H - pad * 2);

      let specRect = '';
      if (m.specBand && m.specBand.maxHz >= fMin && m.specBand.minHz <= fMax) {
        const x0 = Math.max(pad, mx(m.specBand.minHz));
        const x1 = Math.min(W - pad, mx(m.specBand.maxHz));
        specRect = '<rect x="' + x0.toFixed(1) + '" y="' + pad + '" width="' + Math.max(1, x1 - x0).toFixed(1) + '" height="' + (H - pad * 2) + '" fill="#34d399" fill-opacity="0.10" />';
      }

      const y15 = my(1.5).toFixed(1);
      const y20 = my(2.0).toFixed(1);
      const basePath = base.length >= 2
        ? '<path d="' + base.map((p, i) => (i ? 'L' : 'M') + mx(p[0]).toFixed(1) + ',' + my(p[1]).toFixed(1)).join(' ') + '" fill="none" stroke="#34d399" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.8" />'
        : '';
      const stroke = m.spec_check_status === 'out_of_spec' || m.user_flagged_defect ? '#fb7185' : '#38bdf8';
      const sweepPath = '<path d="' + pts.map((p, i) => (i ? 'L' : 'M') + mx(p[0]).toFixed(1) + ',' + my(p[1]).toFixed(1)).join(' ') + '" fill="none" stroke="' + stroke + '" stroke-width="2" />';

      return '<div class="spark-wrap">'
        + '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;display:block;">'
        + specRect
        + '<line x1="' + pad + '" y1="' + y15 + '" x2="' + (W - pad) + '" y2="' + y15 + '" stroke="rgba(52,211,153,0.4)" stroke-dasharray="3 3" />'
        + '<line x1="' + pad + '" y1="' + y20 + '" x2="' + (W - pad) + '" y2="' + y20 + '" stroke="rgba(251,191,36,0.4)" stroke-dasharray="3 3" />'
        + basePath
        + sweepPath
        + '</svg>'
        + '<div class="spark-legend"><span>' + fmtHz(fMin) + '</span><span>SWR 1.0–3.5' + (base.length ? ' · dashed=median' : '') + '</span><span>' + fmtHz(fMax) + '</span></div>'
        + '</div>';
    }

    function toast(msg) {
      const el = document.getElementById('toast');
      el.textContent = msg;
      el.style.display = 'block';
      clearTimeout(window.__t);
      window.__t = setTimeout(() => { el.style.display = 'none'; }, 2800);
    }

    async function api(path, method = 'GET', body = null) {
      const res = await fetch(path, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      return data;
    }

    async function loadAll() {
      try {
        state = await api('/admin/api/overview');
        render();
      } catch (e) {
        toast('Error: ' + e.message);
      }
    }

    function render() {
      const c = state.counts || {};
      document.getElementById('stats').innerHTML = [
        ['Approved Models', c.approvedAntennas || 0],
        ['Pending Models', c.pendingAntennas || 0],
        ['Healthy Sweeps', c.approvedMeasurements || 0],
        ['QC Defects', c.defectMeasurements || 0],
        ['Pending Review', c.pendingMeasurements || 0],
        ['Rejected (Hidden)', c.rejectedMeasurements || 0],
        ['Pending Specs', c.pendingSpecs || 0],
      ].map(([l, v]) => '<div class="stat"><div class="stat-label">' + l + '</div><div class="stat-val">' + v + '</div></div>').join('');

      document.getElementById('pending-models-count').textContent = state.pendingAntennas.length;
      const pmEl = document.getElementById('pending-models');
      if (!state.pendingAntennas.length) {
        pmEl.innerHTML = '<div class="empty">No pending new antenna models.</div>';
      } else {
        const opts = state.approvedAntennas
          .map((a) => '<option value="' + esc(a.id) + '">' + esc(a.brand_name + ' — ' + a.model + ' (' + a.polarization + ', ' + a.connector + (a.length_mm ? ', ' + a.length_mm + 'mm' : '') + ')') + '</option>')
          .join('');
        pmEl.innerHTML = state.pendingAntennas.map((a) => \`
          <div class="item">
            <div class="item-left">
              <div><strong>\${esc(a.brand_name)} — \${esc(a.model)}</strong> <span class="badge b-slate">\${esc(a.category)}</span> <span class="badge b-blue">\${esc(a.polarization)} · \${esc(a.connector)}\${a.length_mm ? ' · ' + esc(a.length_mm) + 'mm' : ''}</span></div>
              <div class="meta">Type: \${esc(a.antenna_type)} · Bands: \${esc(a.target_bands)} · Proposed: \${new Date(a.created_at).toLocaleString()}</div>
            </div>
            <div class="actions">
              <button class="approve" onclick="approveAntenna('\${esc(a.id)}')">Approve Model</button>
              <select id="merge-\${esc(a.id)}"><option value="">Merge into…</option>\${opts}</select>
              <button onclick="mergeAntenna('\${esc(a.id)}')">Merge</button>
              <button class="reject" onclick="rejectAntenna('\${esc(a.id)}')">Reject</button>
            </div>
          </div>\`).join('');
      }

      const specs = state.pendingSpecProposals || [];
      document.getElementById('pending-specs-count').textContent = specs.length;
      const psEl = document.getElementById('pending-specs');
      if (!specs.length) {
        psEl.innerHTML = '<div class="empty">No pending spec or taxonomy proposals.</div>';
      } else {
        psEl.innerHTML = specs.map((p) => \`
          <div class="item">
            <div class="item-left">
              <div><strong>\${esc(p.brand_name)} — \${esc(p.model)}</strong> <span class="badge b-blue">By: \${esc(p.contributor || 'Anon')}</span></div>
              \${p.taxonomy_note ? '<div class="meta">Taxonomy suggestion: ' + esc(p.taxonomy_note) + '</div>' : ''}
              <div class="meta mono" style="word-break:break-all;">\${esc(String(p.spec_json || '').slice(0, 320))}</div>
            </div>
            <div class="actions">
              <button class="approve" onclick="approveSpec('\${esc(p.id)}')">Approve Spec</button>
              <button class="reject" onclick="rejectSpec('\${esc(p.id)}')">Reject</button>
            </div>
          </div>\`).join('');
      }

      document.getElementById('pending-meas-count').textContent = state.pendingMeasurements.length;
      const pmeEl = document.getElementById('pending-meas');
      if (!state.pendingMeasurements.length) {
        pmeEl.innerHTML = '<div class="empty">No pending measurements.</div>';
      } else {
        pmeEl.innerHTML = state.pendingMeasurements.map((m) => {
          const variant = [m.variant_polarization, m.variant_connector, m.variant_length_mm ? m.variant_length_mm + 'mm' : null].filter(Boolean).join(' · ');
          const specNotes = Array.isArray(m.spec_check_notes) ? m.spec_check_notes : [];
          return \`
          <div class="item">
            <div class="item-left">
              <div>
                <strong>\${esc(m.brand_name)} — \${esc(m.model)}</strong>
                \${variant ? '<span class="badge b-slate">' + esc(variant) + '</span>' : ''}
                <span class="badge b-blue">Grade \${esc(m.quality_grade)}</span>
                \${specBadge(m.spec_check_status, m.user_flagged_defect)}
              </div>
              <div class="meta mono">Min SWR \${m.min_swr} @ \${fmtHz(m.min_swr_hz)} · BW≤1.5: \${m.bw15_mhz} MHz · BW≤2.0: \${m.bw20_mhz} MHz · \${esc(m.cal_quality)} / \${esc(m.mount_env)} / \${esc(m.adapter_type)}</div>
              <div class="meta">VNA: \${esc(m.vna_model)} · By: \${esc(m.contributor || 'Anonymous')} · Note: \${esc(m.notes || '—')}</div>
              \${specNotes.length ? '<div class="warn-box">' + specNotes.map(n => '• ' + esc(n)).join('<br/>') + '</div>' : ''}
            </div>
            \${renderSparkline(m)}
            <div class="actions">
              <button class="approve" onclick="approveMeas('\${esc(m.id)}')">Approve (Healthy)</button>
              <button class="defect" onclick="markDefect('\${esc(m.id)}')">Mark Defect (QC)</button>
              <button class="reject" onclick="rejectMeas('\${esc(m.id)}')">Reject (Bad Setup)</button>
              <button onclick="deleteMeas('\${esc(m.id)}')">Delete</button>
            </div>
          </div>\`;
        }).join('');
      }

      const tbody = document.getElementById('recent-meas');
      tbody.innerHTML = state.recentMeasurements.map((m) => {
        const variant = [m.variant_polarization, m.variant_connector, m.variant_length_mm ? m.variant_length_mm + 'mm' : null].filter(Boolean).join(' · ');
        return \`
        <tr>
          <td>
            <strong>\${esc(m.brand_name)}</strong> \${esc(m.model)}
            \${variant ? '<div class="meta">' + esc(variant) + '</div>' : ''}
            \${m.notes ? '<div class="meta">' + esc(m.notes) + '</div>' : ''}
            \${m.moderation_note ? '<div class="meta" style="color:#fdba74;">QC: ' + esc(m.moderation_note) + '</div>' : ''}
          </td>
          <td><span class="badge \${m.quality_grade === 'A' ? 'b-green' : m.quality_grade === 'B' ? 'b-blue' : 'b-amber'}">Grade \${esc(m.quality_grade)}</span><div class="meta">\${esc(m.cal_quality)} · \${esc(m.mount_env)}</div></td>
          <td class="mono">\${m.min_swr} @ \${fmtHz(m.min_swr_hz)}<div class="meta">BW1.5: \${m.bw15_mhz}M · BW2.0: \${m.bw20_mhz}M</div></td>
          <td>\${specBadge(m.spec_check_status, m.user_flagged_defect)}</td>
          <td>\${esc(m.vna_model)}<div class="meta">\${esc(m.contributor || 'Anon')}</div></td>
          <td>\${statusBadge(m.status)}</td>
          <td class="actions">
            \${m.status !== 'approved' ? \`<button class="approve" onclick="approveMeas('\${esc(m.id)}')">Approve</button>\` : ''}
            \${m.status !== 'defect' ? \`<button class="defect" onclick="markDefect('\${esc(m.id)}')">Defect</button>\` : ''}
            \${m.status !== 'rejected' ? \`<button class="reject" onclick="rejectMeas('\${esc(m.id)}')">Reject</button>\` : ''}
            <button onclick="deleteMeas('\${esc(m.id)}')">Del</button>
          </td>
        </tr>\`;
      }).join('');
    }

    async function approveAntenna(id) {
      await api('/admin/api/antennas/' + id + '/approve', 'POST');
      toast('Model approved & median updated');
      loadAll();
    }
    async function rejectAntenna(id) {
      if (!confirm('Reject this proposed model and its measurements?')) return;
      await api('/admin/api/antennas/' + id + '/reject', 'POST');
      toast('Model rejected');
      loadAll();
    }
    async function mergeAntenna(id) {
      const targetId = document.getElementById('merge-' + id).value;
      if (!targetId) return toast('Pick a target canonical model first');
      await api('/admin/api/antennas/' + id + '/merge', 'POST', { targetAntennaId: targetId });
      toast('Merged into canonical model & median recomputed');
      loadAll();
    }
    async function approveMeas(id) {
      await api('/admin/api/measurements/' + id + '/approve', 'POST');
      toast('Approved as healthy unit');
      loadAll();
    }
    async function markDefect(id) {
      const note = prompt('Optional QC note for this out-of-spec / factory defect unit (leave blank for none):', '');
      if (note === null) return;
      await api('/admin/api/measurements/' + id + '/defect', 'POST', { moderationNote: note });
      toast('Logged as QC defect & stats updated');
      loadAll();
    }
    async function rejectMeas(id) {
      const note = prompt('Optional reason for rejecting this bad measurement (hidden in admin only):', '');
      if (note === null) return;
      await api('/admin/api/measurements/' + id + '/reject', 'POST', { moderationNote: note });
      toast('Rejected (hidden in admin only)');
      loadAll();
    }
    async function deleteMeas(id) {
      if (!confirm('Permanently delete this measurement?')) return;
      await api('/admin/api/measurements/' + id, 'DELETE');
      toast('Measurement deleted & stats updated');
      loadAll();
    }
    async function approveSpec(id) {
      await api('/admin/api/spec-proposals/' + id + '/approve', 'POST');
      toast('Spec approved & attached to canonical model');
      loadAll();
    }
    async function rejectSpec(id) {
      await api('/admin/api/spec-proposals/' + id + '/reject', 'POST');
      toast('Spec proposal rejected');
      loadAll();
    }
    async function recomputeAll() {
      const r = await api('/admin/api/recompute-all', 'POST');
      toast('Recomputed ' + r.recomputed + ' models');
      loadAll();
    }

    loadAll();
  </script>
</body>
</html>`;
}
