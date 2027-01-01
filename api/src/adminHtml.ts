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
  <title>WebVNA Antenna DB — Moderation</title>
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
    .b-slate { background: #1e293b; color: #94a3b8; }
    main { max-width: 1200px; margin: 0 auto; padding: 20px; display: flex; flex-direction: column; gap: 24px; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; }
    .stat { background: #0f172a; border: 1px solid #1e293b; border-radius: 12px; padding: 14px 16px; }
    .stat-label { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #94a3b8; }
    .stat-val { font-size: 24px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    section { background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 16px; }
    section h2 { margin: 0 0 12px; font-size: 15px; display: flex; align-items: center; justify-content: space-between; }
    .item { border: 1px solid #1e293b; background: #0b1120; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; }
    .meta { font-size: 12px; color: #94a3b8; margin-top: 4px; }
    .actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    button, select { font: inherit; font-size: 12px; border-radius: 8px; padding: 6px 10px; border: 1px solid #334155; background: #1e293b; color: #e2e8f0; cursor: pointer; }
    button:hover { border-color: #38bdf8; }
    button.approve { background: #059669; border-color: #059669; color: #fff; font-weight: 600; }
    button.reject { background: rgba(244,63,94,.16); border-color: rgba(244,63,94,.45); color: #fda4af; }
    button.primary { background: #0284c7; border-color: #0284c7; color: #fff; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #1e293b; }
    th { color: #94a3b8; font-weight: 600; font-size: 11px; text-transform: uppercase; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .empty { color: #64748b; font-size: 13px; padding: 8px 0; }
    .toast { position: fixed; bottom: 18px; right: 18px; background: #0284c7; color: #fff; padding: 10px 14px; border-radius: 10px; font-size: 13px; display: none; box-shadow: 0 8px 24px rgba(0,0,0,.5); }
  </style>
</head>
<body>
  <header>
    <h1>WebVNA Antenna DB <span class="badge b-blue">Moderation</span></h1>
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
      <h2>Pending Measurements <span class="badge b-amber" id="pending-meas-count">0</span></h2>
      <div id="pending-meas" class="empty">Loading…</div>
    </section>

    <section>
      <h2>Recent Measurements (All Statuses) <button onclick="recomputeAll()">Recompute All Medians</button></h2>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr>
              <th>Antenna</th>
              <th>Grade / Setup</th>
              <th>Min SWR</th>
              <th>Span</th>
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
        ['Approved Sweeps', c.approvedMeasurements || 0],
        ['Pending Sweeps', c.pendingMeasurements || 0],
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
            <div>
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

      document.getElementById('pending-meas-count').textContent = state.pendingMeasurements.length;
      const pmeEl = document.getElementById('pending-meas');
      if (!state.pendingMeasurements.length) {
        pmeEl.innerHTML = '<div class="empty">No pending measurements.</div>';
      } else {
        pmeEl.innerHTML = state.pendingMeasurements.map((m) => \`
          <div class="item">
            <div>
              <div><strong>\${esc(m.brand_name)} — \${esc(m.model)}</strong> <span class="badge b-blue">Grade \${esc(m.quality_grade)}</span></div>
              <div class="meta mono">Min SWR \${m.min_swr} @ \${fmtHz(m.min_swr_hz)} · Span \${fmtHz(m.start_hz)}–\${fmtHz(m.stop_hz)} (\${m.point_count} pts) · \${esc(m.cal_quality)} / \${esc(m.mount_env)} / \${esc(m.adapter_type)}</div>
              <div class="meta">VNA: \${esc(m.vna_model)} · By: \${esc(m.contributor || 'Anonymous')} · Note: \${esc(m.notes || '—')}</div>
            </div>
            <div class="actions">
              <button class="approve" onclick="approveMeas('\${esc(m.id)}')">Approve</button>
              <button class="reject" onclick="deleteMeas('\${esc(m.id)}')">Delete</button>
            </div>
          </div>\`).join('');
      }

      const tbody = document.getElementById('recent-meas');
      tbody.innerHTML = state.recentMeasurements.map((m) => \`
        <tr>
          <td><strong>\${esc(m.brand_name)}</strong> \${esc(m.model)}<div class="meta">\${esc(m.notes || '')}</div></td>
          <td><span class="badge \${m.quality_grade === 'A' ? 'b-green' : m.quality_grade === 'B' ? 'b-blue' : 'b-amber'}">Grade \${esc(m.quality_grade)}</span><div class="meta">\${esc(m.cal_quality)} · \${esc(m.mount_env)}</div></td>
          <td class="mono">\${m.min_swr} @ \${fmtHz(m.min_swr_hz)}</td>
          <td class="mono">\${fmtHz(m.start_hz)}–\${fmtHz(m.stop_hz)}</td>
          <td>\${esc(m.vna_model)}<div class="meta">\${esc(m.contributor || 'Anon')}</div></td>
          <td><span class="badge \${m.status === 'approved' ? 'b-green' : m.status === 'pending' ? 'b-amber' : 'b-red'}">\${esc(m.status)}</span></td>
          <td class="actions">
            \${m.status !== 'approved' ? \`<button class="approve" onclick="approveMeas('\${esc(m.id)}')">Approve</button>\` : ''}
            <button class="reject" onclick="deleteMeas('\${esc(m.id)}')">Delete</button>
          </td>
        </tr>\`).join('');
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
      toast('Measurement approved');
      loadAll();
    }
    async function deleteMeas(id) {
      if (!confirm('Permanently delete this measurement?')) return;
      await api('/admin/api/measurements/' + id, 'DELETE');
      toast('Measurement deleted & median updated');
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
