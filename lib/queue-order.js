// Display order of the downloads: running, waiting, paused, failed, completed.
// Waiting ones follow Fetchr's scheduler (download-scheduler.ts): priority, then the least left.

function displayGroup(dl) {
  if (dl.status === 'completed') return 4;
  if (dl.status === 'failed') return 3;
  if (dl.paused) return 2;
  return WAITING_STATUSES.includes(dl.status) ? 1 : 0;
}

const remainingBytes = (dl) => (dl.size == null ? Number.MAX_SAFE_INTEGER : Math.max(dl.size - (dl.downloaded ?? 0), 0));

// Other groups keep the registration order, so running rows do not swap as they progress.
function compareDownloads(a, b) {
  const group = displayGroup(a);
  if (group !== displayGroup(b)) return group - displayGroup(b);
  if (group !== 1) return 0;
  return Number(b.priority ?? false) - Number(a.priority ?? false) || remainingBytes(a) - remainingBytes(b);
}
