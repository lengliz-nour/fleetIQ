const EXTENSION_MESSAGE_ERRORS = [
  'A listener indicated an asynchronous response by returning true',
  'message channel closed before a response was received',
  'The message port closed before a response was received',
  'Extension context invalidated',
];

const getEventMessage = (event) => {
  const value = event?.reason || event?.error || event?.message || event;

  if (typeof value === 'string') return value;
  if (value?.message) return value.message;

  return '';
};

const isBrowserExtensionMessageError = (event) => {
  const message = getEventMessage(event);
  return EXTENSION_MESSAGE_ERRORS.some((knownMessage) => message.includes(knownMessage));
};

export const installBrowserExtensionErrorFilter = () => {
  if (typeof window === 'undefined' || window.__fleetIQExtensionErrorFilterInstalled) return;

  window.__fleetIQExtensionErrorFilterInstalled = true;

  const ignoreEvent = (event) => {
    if (!isBrowserExtensionMessageError(event)) return false;
    try {
      event.preventDefault();
      event.stopImmediatePropagation();
    } catch {}
    return true;
  };

  window.addEventListener('unhandledrejection', (event) => {
    if (!ignoreEvent(event)) return;
    if (event.promise) {
      event.promise.catch(() => {});
    }
  });

  window.addEventListener(
    'error',
    (event) => {
      ignoreEvent(event);
    },
    true
  );

  window.addEventListener('messageerror', (event) => {
    ignoreEvent(event);
  }, true);
};
