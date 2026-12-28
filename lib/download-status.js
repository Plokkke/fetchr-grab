// Status groups shared by the worker and the popup.

const ACTIVE_STATUSES = ['downloading', 'extracting', 'resolving', 'queued', 'suspended'];
const CANCELLABLE_STATUSES = ['downloading', 'queued', 'resolving', 'suspended'];
const WAITING_STATUSES = ['queued', 'resolving', 'suspended'];
const TERMINAL_STATUSES = ['completed', 'failed'];

// `suspended` also covers downloads waiting for a slot; only a manual pause sets `paused`.
const isActive = (dl) => ACTIVE_STATUSES.includes(dl.status) && !dl.paused;
