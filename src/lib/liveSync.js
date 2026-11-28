const CHANNEL_NAME = 'bizzyqcu_live_sync';
const EVENT_NAME = 'bizzyqcu:live-sync';

let broadcastChannel = null;

function getChannel() {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!broadcastChannel) {
    try {
      broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
      if (typeof broadcastChannel.unref === 'function') {
        broadcastChannel.unref();
      }
    } catch {
      broadcastChannel = null;
    }
  }
  return broadcastChannel;
}

/**
 * Closes the shared BroadcastChannel instance (primarily for test teardown).
 */
export function closeLiveSyncChannel() {
  if (!broadcastChannel) return;
  try {
    broadcastChannel.close();
  } catch {
    // Ignore close errors
  } finally {
    broadcastChannel = null;
  }
}

/**
 * Broadcasts a domain change event across the current tab (CustomEvent) and
 * other open tabs/windows on the same origin (BroadcastChannel).
 *
 * @param {'products'|'orders'|'messages'|'verifications'|'complaints'|'cart'} topic
 * @param {object} [meta]
 */
export function emitLiveSync(topic, meta = {}) {
  if (!topic) return;
  const detail = { topic, meta, ts: Date.now() };

  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
    try {
      window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail }));
    } catch {
      // Ignore environments without CustomEvent constructor support
    }
  }

  const ch = getChannel();
  if (ch) {
    try {
      ch.postMessage(detail);
    } catch {
      // Channel might be closed
    }
  }
}

/**
 * Subscribes to one or more live sync topics. Returns an unsubscribe function.
 *
 * @param {string|string[]} topics
 * @param {(detail: { topic: string, meta?: object, ts: number }) => void} callback
 * @returns {() => void}
 */
export function subscribeLiveSync(topics, callback) {
  const topicSet = new Set(Array.isArray(topics) ? topics : [topics].filter(Boolean));
  if (topicSet.size === 0 || typeof callback !== 'function') {
    return () => {};
  }

  const dispatchIfMatch = (detail) => {
    if (detail && topicSet.has(detail.topic)) {
      callback(detail);
    }
  };

  const onWindowEvent = (event) => dispatchIfMatch(event?.detail);
  const onChannelMessage = (event) => dispatchIfMatch(event?.data);

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener(EVENT_NAME, onWindowEvent);
  }

  const ch = getChannel();
  if (ch && typeof ch.addEventListener === 'function') {
    ch.addEventListener('message', onChannelMessage);
  }

  return () => {
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener(EVENT_NAME, onWindowEvent);
    }
    if (ch && typeof ch.removeEventListener === 'function') {
      ch.removeEventListener('message', onChannelMessage);
    }
  };
}

