const stamp = document.querySelector('[data-build-stamp]');
if (stamp) {
  const injectedStamp = window.__BUILD_STAMP__ || stamp.dataset.timestamp;
  const runtimeFallback = new Date().toISOString().slice(0, 10);
  stamp.textContent = injectedStamp || runtimeFallback;
}

for (const link of document.querySelectorAll('.nav-links a')) {
  const here = location.pathname.split('/').pop() || 'index.html';
  if (link.getAttribute('href') === here) link.setAttribute('aria-current', 'page');
}

const feedFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
  timeZoneName: 'short',
});

function formatFeedTime(value) {
  if (!value) return 'pending';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return feedFormat.format(parsed);
}

function text(selector, value) {
  const node = document.querySelector(selector);
  if (node) node.textContent = value;
}

function renderSparkline(series = []) {
  const values = Array.isArray(series) ? series.filter((value) => Number.isFinite(value)) : [];
  if (values.length === 0) return '';
  const max = Math.max(...values, 1);
  return `<div class="sparkline" aria-hidden="true">${values
    .slice(-8)
    .map((value) => `<span style="height:${Math.max(12, Math.round((value / max) * 100))}%"></span>`)
    .join('')}</div>`;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function metricCard(metric) {
  const label = escapeHtml(metric.label || metric['key'] || 'Metric');
  const mode = escapeHtml(metric.mode || 'public-safe');
  const display = escapeHtml(metric.display || 'tracked');
  return `<article class="panel metric-card">
    <div class="kicker">${mode}</div>
    <strong>${display}</strong>
    <h3>${label}</h3>
    ${renderSparkline(metric.series)}
  </article>`;
}

async function loadPublicFeed() {
  const metricRoot = document.querySelector('[data-feed-metrics]');
  if (!metricRoot) return;

  try {
    const response = await fetch(`feed.json?ts=${Date.now()}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`feed request failed: ${response.status}`);
    const feed = await response.json();
    const meta = feed.meta || {};
    const metrics = Array.isArray(feed.metrics) ? feed.metrics : [];

    text('[data-feed-milestone]', meta.milestone || 'FFE');
    text('[data-feed-milestone-label]', meta.milestone_label || 'Public-safe feed');
    text('[data-feed-mode]', (meta.mode || 'paper').toString());
    text('[data-feed-delay]', `${meta.delay_minutes || 15}+ min`);
    text('[data-feed-status]', `${meta.milestone || 'FFE'} · ${meta.milestone_label || 'public evidence'}`);
    text('[data-feed-meta]', `Generated ${formatFeedTime(meta.generated_at)} from source data as of ${formatFeedTime(meta.source_as_of)}.`);
    text('[data-feed-mode-pill]', meta.mode || 'paper');
    text('[data-feed-source-as-of]', `source as of: ${formatFeedTime(meta.source_as_of)}`);
    text('[data-feed-generated]', `generated: ${formatFeedTime(meta.generated_at)}`);

    metricRoot.innerHTML = metrics.length
      ? metrics.map(metricCard).join('')
      : '<article class="panel"><div class="kicker">Metrics</div><h3>No public metrics yet</h3><p>The feed loaded, but no allowlisted metrics were present.</p></article>';
  } catch (error) {
    text('[data-feed-status]', 'Feed unavailable');
    text('[data-feed-meta]', 'The portal is available, but feed.json could not be loaded in this browser session. The publication workflow remains fail-closed.');
    metricRoot.innerHTML = '<article class="panel"><div class="kicker">Metrics</div><h3>Unable to render feed</h3><p>Open feed.json directly or retry after the next workflow deployment.</p></article>';
  }
}

void loadPublicFeed();
