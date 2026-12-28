// Toolbar icon: overall progress bar on top, number of active downloads in the native badge.

const ICON_PATH = 'icon.png';
const ICON_SIZES = [16, 32];
const BAR_HEIGHT_RATIO = 1 / 4;
const BAR_STEPS = Math.max(...ICON_SIZES);
const ICON_COLORS = { track: '#263238', downloading: '#4caf50', extracting: '#ff9800', badgeText: '#ffffff' };

let baseIcon = null;
let lastIconKey = null;

// Extraction has its own 0..1 progress: the transfer is over, so it counts as done.
function completion(dl) {
  return ['extracting', 'completed'].includes(dl.status) ? 1 : (dl.progress ?? 0);
}

// The batch keeps finished downloads in the average until everything is done,
// otherwise the bar would jump back each time one completes.
function summarizeDownloads(downloads, batch) {
  const active = [...downloads.values()].filter(isActive);
  if (active.length === 0) batch.clear();
  for (const { id } of active) batch.add(id);

  const counted = [...batch]
    .map((id) => downloads.get(id))
    .filter((dl) => dl && (isActive(dl) || dl.status === 'completed'));
  const total = counted.reduce((sum, dl) => sum + completion(dl), 0);
  return {
    count: active.length,
    progress: counted.length > 0 ? total / counted.length : 0,
    extracting: active.filter((dl) => dl.status === 'extracting').length,
  };
}

function loadBaseIcon() {
  baseIcon ??= fetch(chrome.runtime.getURL(ICON_PATH))
    .then((response) => response.blob())
    .then(createImageBitmap);
  return baseIcon;
}

function drawIcon(bitmap, size, progress, color) {
  const ctx = new OffscreenCanvas(size, size).getContext('2d');
  const barHeight = size * BAR_HEIGHT_RATIO;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, size, size);
  ctx.fillStyle = ICON_COLORS.track;
  ctx.fillRect(0, 0, size, barHeight);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, Math.floor(progress * size), barHeight);
  return ctx.getImageData(0, 0, size, size);
}

function iconTitle({ count, progress, extracting }) {
  const name = chrome.runtime.getManifest().action.default_title;
  if (count === 0) return name;
  const suffix = extracting > 0 ? ` (${extracting} extracting)` : '';
  return `${name}: ${count} active, ${Math.floor(progress * 100)}%${suffix}`;
}

async function refreshActionIcon() {
  const summary = summarizeDownloads(state.downloads, state.batch);
  const { count, progress, extracting } = summary;
  chrome.action.setTitle({ title: iconTitle(summary) });

  const key = [count, Math.floor(progress * BAR_STEPS), extracting > 0].join('|');
  if (key === lastIconKey) return;
  lastIconKey = key;

  const color = extracting > 0 ? ICON_COLORS.extracting : ICON_COLORS.downloading;
  chrome.action.setBadgeText({ text: count > 0 ? String(count) : '' });
  chrome.action.setBadgeBackgroundColor({ color });
  chrome.action.setBadgeTextColor({ color: ICON_COLORS.badgeText });

  if (count === 0) return chrome.action.setIcon({ path: ICON_PATH });
  const bitmap = await loadBaseIcon();
  if (key !== lastIconKey) return;
  const imageData = Object.fromEntries(ICON_SIZES.map((size) => [size, drawIcon(bitmap, size, progress, color)]));
  return chrome.action.setIcon({ imageData });
}
