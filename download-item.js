// One DOM node per download, created once and patched in place on every event.
// Nothing is ever detached, so an open metadata editor (and its focus) survives updates.

function el(tag, className, text = '') {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function button(className, text, title, onClick) {
  const btn = el('button', className, text);
  btn.title = title;
  btn.onclick = onClick;
  return btn;
}

function createDownloadItem(dl, { onPriority, onRetry, onEdit, onCancel, onRemove }) {
  const item = el('div', 'download-item');
  item.dataset.id = dl.id;

  const header = el('div', 'download-header');
  header.append(
    el('span', 'download-name'),
    el('span', 'download-status'),
    button('btn btn-sm btn-priority', '⚡', '', () => onPriority(dl.id)),
    button('btn btn-sm btn-retry', '↻', 'Retry now', () => onRetry(dl.id)),
    button('btn btn-sm btn-edit', '✎', 'Edit metadata', () => onEdit(dl.id)),
    button('btn btn-sm btn-danger', 'Cancel', 'Cancel download', () => onCancel(dl.id)),
    button('btn btn-sm btn-remove', '✕', 'Remove', () => onRemove(dl.id)),
  );

  const bar = el('div', 'progress-bar');
  bar.appendChild(el('div', 'progress-fill'));

  const details = el('div', 'download-details');
  details.append(el('span', 'download-pct'), el('span', 'download-speed'), el('span', 'download-eta'));

  item.append(header, bar, details, el('div', 'download-metadata'));
  updateDownloadItem(item, dl);
  return item;
}

function updateDownloadItem(item, dl) {
  const q = (selector) => item.querySelector(selector);

  const name = q('.download-name');
  name.textContent = dl.fileName || 'Resolving...';
  name.title = dl.fileName || '';

  const status = q('.download-status');
  status.className = `download-status status-${dl.status}`;
  status.textContent = dl.status;

  const priority = q('.btn-priority');
  priority.hidden = TERMINAL_STATUSES.includes(dl.status);
  priority.classList.toggle('active', Boolean(dl.priority));
  priority.title = dl.priority ? 'Remove priority' : 'Download now, before the others';

  q('.btn-retry').hidden = dl.status !== 'failed' && !dl.retryAt;
  q('.btn-edit').hidden = dl.status === 'completed';
  q('.btn-danger').hidden = !CANCELLABLE_STATUSES.includes(dl.status);
  q('.btn-remove').hidden = !TERMINAL_STATUSES.includes(dl.status);

  updateProgress(q('.progress-bar'), dl);
  updateDetails(q('.download-details'), dl);
  updateMetadataTags(q('.download-metadata'), dl.metadata);
}

const hasPartial = (dl) => WAITING_STATUSES.includes(dl.status) && dl.progress > 0;

function progressFillClass(dl) {
  if (dl.status === 'completed') return 'completed';
  if (dl.status === 'suspended' || hasPartial(dl)) return 'suspended';
  if (dl.status === 'extracting') return dl.progress == null ? 'indeterminate extracting' : 'extracting';
  if (dl.status === 'downloading') return 'downloading';
  return 'indeterminate downloading';
}

function updateProgress(bar, dl) {
  bar.hidden = !ACTIVE_STATUSES.includes(dl.status) && dl.status !== 'completed';
  if (bar.hidden) return;
  const fill = bar.firstElementChild;
  fill.className = `progress-fill ${progressFillClass(dl)}`;
  const sized = hasPartial(dl) || (['downloading', 'extracting'].includes(dl.status) && dl.progress != null);
  fill.style.width = sized ? `${(dl.progress ?? 0) * 100}%` : '';
}

function updateDetails(details, dl) {
  const [pct, speed, eta] = details.children;
  const downloading = dl.status === 'downloading';

  pct.className = 'download-pct';
  pct.textContent = detailLabel(dl);
  speed.textContent = downloading && dl.speed ? formatSpeed(dl.speed) : '';
  eta.textContent = downloading && dl.eta ? `ETA ${formatEta(dl.eta)}` : '';
  pct.title = dl.error ?? '';
  if (dl.status === 'failed') pct.classList.add('download-error');

  details.hidden = !pct.textContent && !speed.textContent && !eta.textContent;
}

function waitingReason(dl) {
  if (dl.paused) return 'Paused';
  if (dl.retryAt) return `Interrupted, retry at ${new Date(dl.retryAt).toLocaleTimeString()}`;
  return dl.status === 'suspended' ? 'Waiting for download slot' : '';
}

function waitingLabel(dl) {
  const reason = waitingReason(dl);
  return [hasPartial(dl) && `${Math.round(dl.progress * 100)}%`, reason, reason && dl.size && formatSize(dl.size)]
    .filter(Boolean)
    .join(' — ');
}

function detailLabel(dl) {
  switch (dl.status) {
    case 'downloading':
      return dl.progress != null ? `${Math.round(dl.progress * 100)}%` : '';
    case 'extracting':
      return dl.progress != null ? `Extracting ${Math.round(dl.progress * 100)}%` : 'Extracting...';
    case 'suspended':
    case 'queued':
    case 'resolving':
      return waitingLabel(dl);
    case 'failed':
      return dl.error ?? '';
    default:
      return '';
  }
}

function updateMetadataTags(wrap, metadata) {
  const serialized = JSON.stringify(metadata ?? {});
  if (wrap.dataset.metadata === serialized) return;
  wrap.dataset.metadata = serialized;
  wrap.innerHTML = '';
  const entries = Object.entries(metadata ?? {});
  if (entries.length === 0) {
    wrap.appendChild(el('span', 'metadata-none', 'no metadata'));
    return;
  }
  for (const [key, value] of entries) {
    const tag = el('span', 'metadata-tag readonly', `${key}: ${value}`);
    tag.title = tag.textContent;
    wrap.appendChild(tag);
  }
}
