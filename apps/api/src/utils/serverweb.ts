export function getStatusPage(): string {
  const uptimeSeconds = Math.floor(process.uptime());
  const environment = process.env.NODE_ENV || 'production';
  const nodeVersion = process.version;
  const startTimestamp = Date.now() - uptimeSeconds * 1000;
  const storage = process.env.STORAGE_DRIVER === 'local' || (!process.env.STORAGE_DRIVER && !process.env.AWS_ACCESS_KEY_ID)
    ? 'Local disk'
    : 'S3-compatible object storage';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>PharmaFlow API</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }

    :root {
      --bg:         #080d17;
      --surface:    #0f1623;
      --surface-2:  #161f30;
      --surface-3:  #1c2840;
      --border:     rgba(148,163,184,.10);
      --border-hi:  rgba(148,163,184,.18);
      --primary:    #3b82f6;
      --primary-d:  #2563eb;
      --primary-bg: rgba(59,130,246,.10);
      --primary-glow: rgba(59,130,246,.15);
      --success:    #22c55e;
      --success-bg: rgba(34,197,94,.10);
      --warning:    #f59e0b;
      --muted:      #64748b;
      --text:       #e2e8f0;
      --text-dim:   #94a3b8;
      --mono:       "SF Mono","Fira Code",ui-monospace,monospace;
    }

    html { font-size: 15px; scroll-behavior: smooth; }
    body {
      min-height: 100vh;
      background: var(--bg);
      color: var(--text);
      font-family: "Inter", ui-sans-serif, system-ui, sans-serif;
      -webkit-font-smoothing: antialiased;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 36px 20px 64px;
    }

    /* ── TOPBAR ── */
    .topbar {
      width: 100%; max-width: 900px;
      display: flex; align-items: center; justify-content: space-between;
      margin-bottom: 52px;
    }
    .brand { display: flex; align-items: center; gap: 11px; text-decoration: none; }
    .brand-icon {
      width: 36px; height: 36px;
      background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
      border-radius: 10px;
      display: flex; align-items: center; justify-content: center;
      font-size: 16px; font-weight: 800; color: #fff;
      box-shadow: 0 0 20px rgba(59,130,246,.3);
    }
    .brand-text { font-weight: 700; font-size: 1.05rem; letter-spacing: -.3px; color: var(--text); }
    .brand-text span { color: var(--primary); }
    .brand-sub { font-size: .7rem; color: var(--muted); font-weight: 500; letter-spacing: .2px; margin-top: 1px; }

    .status-pill {
      display: inline-flex; align-items: center; gap: 7px;
      border: 1px solid rgba(34,197,94,.25);
      background: rgba(34,197,94,.08);
      color: var(--success);
      padding: 5px 14px; border-radius: 99px;
      font-size: .75rem; font-weight: 600; letter-spacing: .2px;
      transition: all .2s;
    }
    .status-pill.loading { border-color: rgba(100,116,139,.2); background: rgba(100,116,139,.08); color: var(--muted); }
    .status-pill.error   { border-color: rgba(239,68,68,.25);  background: rgba(239,68,68,.08);  color: #ef4444; }
    .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; animation: pulse 2s ease-in-out infinite; }
    @keyframes pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:.35; transform:scale(.85); } }

    /* ── HERO ── */
    .hero {
      width: 100%; max-width: 900px;
      text-align: center; margin-bottom: 44px;
    }
    .hero-badge {
      display: inline-flex; align-items: center; gap: 6px;
      background: var(--primary-bg); border: 1px solid rgba(59,130,246,.2);
      color: var(--primary); padding: 4px 14px;
      border-radius: 99px; font-size: .73rem; font-weight: 600;
      letter-spacing: .3px; margin-bottom: 18px;
    }
    .hero h1 {
      font-size: 2.6rem; font-weight: 700;
      letter-spacing: -.7px; line-height: 1.12; margin-bottom: 14px;
    }
    .hero h1 .accent { color: var(--primary); }
    .hero p {
      color: var(--text-dim); font-size: .95rem;
      max-width: 540px; margin: 0 auto 28px; line-height: 1.7;
    }
    .hero-metrics {
      display: inline-flex; gap: 0; border: 1px solid var(--border-hi);
      border-radius: 12px; overflow: hidden; background: var(--surface);
    }
    .metric {
      padding: 14px 28px; text-align: center;
      border-right: 1px solid var(--border);
    }
    .metric:last-child { border-right: none; }
    .metric-val {
      font-size: 1.5rem; font-weight: 700;
      font-family: var(--mono); color: var(--primary); line-height: 1;
    }
    .metric-label { font-size: .68rem; color: var(--muted); font-weight: 600; text-transform: uppercase; letter-spacing: .5px; margin-top: 4px; }

    /* ── STAT CARDS ── */
    .stats {
      width: 100%; max-width: 900px;
      display: grid; grid-template-columns: repeat(4,1fr); gap: 10px;
      margin-bottom: 28px;
    }
    .stat {
      background: var(--surface); border: 1px solid var(--border);
      border-radius: 12px; padding: 18px 20px;
      transition: border-color .15s, background .15s;
    }
    .stat:hover { border-color: var(--border-hi); background: var(--surface-2); }
    .stat .s-label { font-size: .68rem; text-transform: uppercase; letter-spacing: .6px; color: var(--muted); font-weight: 600; margin-bottom: 8px; }
    .stat .s-val { font-size: 1rem; font-weight: 700; font-family: var(--mono); color: var(--text); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .stat .s-val.green  { color: var(--success); }
    .stat .s-val.blue   { color: var(--primary); }
    .stat .s-val.yellow { color: var(--warning); }

    /* ── URL BAR ── */
    .url-wrap { width: 100%; max-width: 900px; margin-bottom: 36px; }
    .url-bar {
      background: var(--surface); border: 1px solid var(--border-hi);
      border-radius: 10px; padding: 12px 18px;
      display: flex; align-items: center; gap: 12px;
    }
    .url-tag { font-size: .68rem; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; color: var(--muted); white-space: nowrap; padding: 3px 8px; background: var(--surface-3); border-radius: 4px; }
    .url-val { font-family: var(--mono); font-size: .82rem; color: var(--primary); flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .copy-btn {
      background: var(--primary-bg); border: 1px solid rgba(59,130,246,.2);
      color: var(--primary); border-radius: 6px; padding: 5px 14px;
      font-size: .73rem; font-weight: 600; cursor: pointer; white-space: nowrap;
      transition: all .15s; font-family: inherit;
    }
    .copy-btn:hover { background: rgba(59,130,246,.18); border-color: rgba(59,130,246,.35); }
    .copy-btn.copied { background: var(--success-bg); border-color: rgba(34,197,94,.3); color: var(--success); }

    /* ── SECTION HEADER ── */
    .sec-head {
      width: 100%; max-width: 900px;
      display: flex; align-items: center; gap: 10px;
      font-size: .7rem; font-weight: 700; text-transform: uppercase;
      letter-spacing: .6px; color: var(--muted); margin-bottom: 14px;
    }
    .sec-head::after { content: ""; flex: 1; height: 1px; background: var(--border); }
    .sec-count { background: var(--surface-3); color: var(--text-dim); padding: 1px 7px; border-radius: 4px; font-size: .65rem; }

    /* ── MODULE GROUPS ── */
    .groups { width: 100%; max-width: 900px; display: flex; flex-direction: column; gap: 20px; margin-bottom: 36px; }
    .group { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; overflow: hidden; }
    .group-head {
      display: flex; align-items: center; gap: 10px;
      padding: 14px 20px; border-bottom: 1px solid var(--border);
      background: var(--surface-2);
    }
    .group-icon { font-size: 16px; width: 32px; height: 32px; background: var(--primary-bg); border-radius: 8px; display: flex; align-items: center; justify-content: center; }
    .group-name { font-size: .88rem; font-weight: 700; color: var(--text); flex: 1; }
    .group-badge { font-size: .65rem; font-weight: 600; color: var(--primary); background: var(--primary-bg); border: 1px solid rgba(59,130,246,.2); padding: 2px 8px; border-radius: 99px; white-space: nowrap; }
    .module-grid { display: grid; grid-template-columns: repeat(4,1fr); }
    .mod {
      padding: 14px 18px; border-right: 1px solid var(--border); border-bottom: 1px solid var(--border);
      transition: background .12s;
    }
    .mod:hover { background: var(--surface-2); }
    .mod:nth-child(4n),.mod:last-child { border-right: none; }
    .mod-row:last-child .mod { border-bottom: none; }
    .mod-name { font-size: .82rem; font-weight: 600; color: var(--text); margin-bottom: 3px; }
    .mod-path { font-size: .7rem; color: var(--primary); font-family: var(--mono); }
    .mod-eps  { font-size: .65rem; color: var(--muted); margin-top: 4px; }

    /* ── STACK / INFO ── */
    .two-col { width: 100%; max-width: 900px; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 36px; }
    .info-card { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 20px 22px; }
    .info-title { font-size: .72rem; font-weight: 700; text-transform: uppercase; letter-spacing: .6px; color: var(--muted); margin-bottom: 14px; }
    .stack-row { display: flex; align-items: center; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid var(--border); }
    .stack-row:last-child { border-bottom: none; }
    .stack-label { font-size: .8rem; color: var(--text-dim); }
    .stack-val { font-size: .78rem; font-weight: 600; color: var(--text); font-family: var(--mono); }
    .stack-val.blue { color: var(--primary); }
    .stack-val.green { color: var(--success); }

    /* ── ACTIONS ── */
    .actions { width: 100%; max-width: 900px; display: flex; gap: 10px; margin-bottom: 52px; }
    .btn {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 10px 22px; border-radius: 8px;
      font-size: .83rem; font-weight: 600; text-decoration: none;
      transition: all .15s; border: 1px solid transparent; font-family: inherit; cursor: pointer;
    }
    .btn-primary { background: var(--primary); color: #fff; }
    .btn-primary:hover { background: var(--primary-d); box-shadow: 0 0 20px rgba(59,130,246,.3); }
    .btn-outline { background: transparent; border-color: var(--border-hi); color: var(--text-dim); }
    .btn-outline:hover { border-color: rgba(59,130,246,.3); color: var(--text); background: var(--surface); }

    /* ── FOOTER ── */
    footer { color: var(--muted); font-size: .73rem; text-align: center; line-height: 1.8; }
    footer strong { color: var(--text-dim); font-weight: 600; }
    .footer-dot { margin: 0 6px; opacity: .5; }

    /* ── RESPONSIVE ── */
    @media (max-width: 720px) {
      .stats      { grid-template-columns: 1fr 1fr; }
      .hero h1    { font-size: 1.9rem; }
      .hero-metrics { flex-direction: column; }
      .topbar     { flex-direction: column; gap: 14px; align-items: flex-start; }
      .actions    { flex-direction: column; }
      .two-col    { grid-template-columns: 1fr; }
      .module-grid { grid-template-columns: 1fr 1fr; }
    }
    @media (max-width: 460px) {
      .stats { grid-template-columns: 1fr; }
      .module-grid { grid-template-columns: 1fr; }
      .hero-metrics { display: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: .01ms !important; transition-duration: .01ms !important; }
    }
  </style>
</head>
<body>

  <!-- TOPBAR -->
  <div class="topbar">
    <div class="brand">
      <div class="brand-icon">P</div>
      <div>
        <div class="brand-text">Pharma<span>Flow</span></div>
        <div class="brand-sub">Open-source Manufacturing ERP</div>
      </div>
    </div>
    <div class="status-pill loading" id="status-pill">
      <span class="dot"></span>
      <span id="pill-text">Connecting…</span>
    </div>
  </div>

  <!-- HERO -->
  <div class="hero">
    <div class="hero-badge">&#9679; REST API &mdash; v1.0.0</div>
    <h1>PharmaFlow <span class="accent">API Server</span></h1>
    <p>Backend for PharmaFlow, an open-source ERP for pharma &amp; nutraceutical manufacturers. Covers the complete molecule-to-money lifecycle — from customer inquiry to batch production to invoice payment.</p>
    <div class="hero-metrics">
      <div class="metric"><div class="metric-val">149</div><div class="metric-label">Endpoints</div></div>
      <div class="metric"><div class="metric-val">30</div><div class="metric-label">DB Models</div></div>
      <div class="metric"><div class="metric-val">20</div><div class="metric-label">Modules</div></div>
      <div class="metric"><div class="metric-val">5</div><div class="metric-label">User Roles</div></div>
    </div>
  </div>

  <!-- LIVE STATS -->
  <div class="stats">
    <div class="stat">
      <div class="s-label">Health</div>
      <div class="s-val green" id="stat-health">&#8212;</div>
    </div>
    <div class="stat">
      <div class="s-label">Uptime</div>
      <div class="s-val blue" id="stat-uptime">&#8212;</div>
    </div>
    <div class="stat">
      <div class="s-label">Environment</div>
      <div class="s-val yellow">${environment}</div>
    </div>
    <div class="stat">
      <div class="s-label">Node.js</div>
      <div class="s-val">${nodeVersion}</div>
    </div>
  </div>

  <!-- BASE URL -->
  <div class="url-wrap">
    <div class="url-bar">
      <span class="url-tag">API v1</span>
      <span class="url-val" id="base-url"></span>
      <button class="copy-btn" id="copy-btn" onclick="copyBase()">Copy</button>
    </div>
  </div>

  <!-- MODULES -->
  <div class="sec-head">API Modules <span class="sec-count">20 modules</span></div>
  <div class="groups">

    <div class="group">
      <div class="group-head">
        <div class="group-icon">&#128272;</div>
        <span class="group-name">Auth &amp; Security</span>
        <span class="group-badge">8 endpoints</span>
      </div>
      <div class="module-grid">
        <div class="mod"><div class="mod-name">Authentication</div><div class="mod-path">/api/v1/auth</div><div class="mod-eps">Login, refresh, logout, password reset</div></div>
        <div class="mod"><div class="mod-name">Users</div><div class="mod-path">/api/v1/users</div><div class="mod-eps">Admin user management, RBAC</div></div>
      </div>
    </div>

    <div class="group">
      <div class="group-head">
        <div class="group-icon">&#128188;</div>
        <span class="group-name">Sales &amp; CRM</span>
        <span class="group-badge">35 endpoints</span>
      </div>
      <div class="module-grid">
        <div class="mod"><div class="mod-name">Customers</div><div class="mod-path">/api/v1/customers</div><div class="mod-eps">Customer directory &amp; profiles</div></div>
        <div class="mod"><div class="mod-name">Inquiries</div><div class="mod-path">/api/v1/inquiries</div><div class="mod-eps">Lead pipeline, follow-ups, items</div></div>
        <div class="mod"><div class="mod-name">Quotations</div><div class="mod-path">/api/v1/quotations</div><div class="mod-eps">GST-compliant quotation generation</div></div>
        <div class="mod"><div class="mod-name">Invoices</div><div class="mod-path">/api/v1/invoices</div><div class="mod-eps">Tax invoices &amp; PDF generation</div></div>
        <div class="mod"><div class="mod-name">Payments</div><div class="mod-path">/api/v1/payments</div><div class="mod-eps">Receipt tracking, payment status</div></div>
      </div>
    </div>

    <div class="group">
      <div class="group-head">
        <div class="group-icon">&#128230;</div>
        <span class="group-name">Procurement &amp; Inventory</span>
        <span class="group-badge">18 endpoints</span>
      </div>
      <div class="module-grid">
        <div class="mod"><div class="mod-name">Suppliers</div><div class="mod-path">/api/v1/suppliers</div><div class="mod-eps">Supplier directory, rate cards</div></div>
        <div class="mod"><div class="mod-name">Purchase Orders</div><div class="mod-path">/api/v1/purchase-orders</div><div class="mod-eps">PO creation, PDF, goods receipt</div></div>
        <div class="mod"><div class="mod-name">Raw Materials</div><div class="mod-path">/api/v1/raw-materials</div><div class="mod-eps">Stock ledger, 7 movement types</div></div>
      </div>
    </div>

    <div class="group">
      <div class="group-head">
        <div class="group-icon">&#129514;</div>
        <span class="group-name">Production</span>
        <span class="group-badge">32 endpoints</span>
      </div>
      <div class="module-grid">
        <div class="mod"><div class="mod-name">Formulations</div><div class="mod-path">/api/v1/formulations</div><div class="mod-eps">Recipes, ingredients, stock check</div></div>
        <div class="mod"><div class="mod-name">Batches</div><div class="mod-path">/api/v1/batches</div><div class="mod-eps">Batch records, QC workflow, stock OUT</div></div>
        <div class="mod"><div class="mod-name">Equipment</div><div class="mod-path">/api/v1/equipment</div><div class="mod-eps">Manufacturing equipment registry</div></div>
        <div class="mod"><div class="mod-name">Products</div><div class="mod-path">/api/v1/products</div><div class="mod-eps">Finished goods catalogue</div></div>
      </div>
    </div>

    <div class="group">
      <div class="group-head">
        <div class="group-icon">&#128196;</div>
        <span class="group-name">Documents &amp; Packaging</span>
        <span class="group-badge">13 endpoints</span>
      </div>
      <div class="module-grid">
        <div class="mod"><div class="mod-name">Documents</div><div class="mod-path">/api/v1/documents</div><div class="mod-eps">COA, test reports, Azure Blob</div></div>
        <div class="mod"><div class="mod-name">Packaging</div><div class="mod-path">/api/v1/packaging</div><div class="mod-eps">Artwork approval workflow, CDR files</div></div>
      </div>
    </div>

    <div class="group">
      <div class="group-head">
        <div class="group-icon">&#128202;</div>
        <span class="group-name">Insights &amp; Administration</span>
        <span class="group-badge">12 endpoints</span>
      </div>
      <div class="module-grid">
        <div class="mod"><div class="mod-name">Dashboard</div><div class="mod-path">/api/v1/dashboard</div><div class="mod-eps">KPIs, sales &amp; production charts</div></div>
        <div class="mod"><div class="mod-name">Reports</div><div class="mod-path">/api/v1/reports</div><div class="mod-eps">GST, inventory &amp; batch reports</div></div>
        <div class="mod"><div class="mod-name">Audit Logs</div><div class="mod-path">/api/v1/audit-logs</div><div class="mod-eps">Append-only, 90-day retention</div></div>
        <div class="mod"><div class="mod-name">Company Settings</div><div class="mod-path">/api/v1/company-settings</div><div class="mod-eps">Singleton config, logo, banking</div></div>
      </div>
    </div>

  </div>

  <!-- TECH STACK + DEPLOYMENT -->
  <div class="sec-head">Server Info</div>
  <div class="two-col">
    <div class="info-card">
      <div class="info-title">Tech Stack</div>
      <div class="stack-row"><span class="stack-label">Runtime</span><span class="stack-val blue">${nodeVersion} (Bun)</span></div>
      <div class="stack-row"><span class="stack-label">Framework</span><span class="stack-val">Express ^4.21</span></div>
      <div class="stack-row"><span class="stack-label">Database</span><span class="stack-val">PostgreSQL + Prisma</span></div>
      <div class="stack-row"><span class="stack-label">Auth</span><span class="stack-val">JWT + bcrypt (cost 12)</span></div>
      <div class="stack-row"><span class="stack-label">Storage</span><span class="stack-val">${storage}</span></div>
      <div class="stack-row"><span class="stack-label">PDF</span><span class="stack-val">@react-pdf/renderer</span></div>
    </div>
    <div class="info-card">
      <div class="info-title">Deployment</div>
      <div class="stack-row"><span class="stack-label">Container</span><span class="stack-val">Docker (oven/bun:alpine)</span></div>
      <div class="stack-row"><span class="stack-label">License</span><span class="stack-val green">MIT</span></div>
      <div class="stack-row"><span class="stack-label">Environment</span><span class="stack-val yellow">${environment}</span></div>
    </div>
  </div>

  <!-- ACTIONS -->
  <div class="actions">
    <a href="/health" class="btn btn-primary">&#9889; Health Check</a>
    <a href="/api/v1/auth/me" class="btn btn-outline">&#128274; Auth Test</a>
  </div>

  <!-- FOOTER -->
  <footer>
    <strong>PharmaFlow</strong>
    <span class="footer-dot">&bull;</span>
    Open source under the MIT License
  </footer>

  <script>
    const START_TS = ${startTimestamp};

    document.getElementById('base-url').textContent = location.origin + '/api/v1';

    function fmtUptime(ms) {
      const s = Math.floor(ms / 1000);
      if (s < 60)   return s + 's';
      if (s < 3600) return Math.floor(s/60) + 'm ' + (s%60) + 's';
      const h = Math.floor(s/3600), m = Math.floor((s%3600)/60);
      return h + 'h ' + m + 'm';
    }

    function tickUptime() {
      document.getElementById('stat-uptime').textContent = fmtUptime(Date.now() - START_TS);
    }

    function copyBase() {
      const url = location.origin + '/api/v1';
      const btn = document.getElementById('copy-btn');
      navigator.clipboard.writeText(url).then(() => {
        btn.textContent = 'Copied!';
        btn.classList.add('copied');
        setTimeout(() => { btn.textContent = 'Copy'; btn.classList.remove('copied'); }, 1800);
      }).catch(() => {
        btn.textContent = 'Copy';
      });
    }

    async function ping() {
      const pill = document.getElementById('status-pill');
      const pillTxt = document.getElementById('pill-text');
      try {
        const r = await fetch('/health');
        const d = await r.json();
        pill.className = 'status-pill';
        pillTxt.textContent = 'Online';
        document.getElementById('stat-health').textContent = d.status || 'OK';
      } catch {
        pill.className = 'status-pill error';
        pillTxt.textContent = 'Offline';
        document.getElementById('stat-health').textContent = 'ERROR';
        document.getElementById('stat-health').style.color = '#ef4444';
      }
    }

    ping();
    setInterval(ping, 30000);
    tickUptime();
    setInterval(tickUptime, 1000);
  </script>
</body>
</html>`;
}
