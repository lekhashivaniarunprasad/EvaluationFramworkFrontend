export function showTopNotice(message, severity = 'success') {
  window.dispatchEvent(
    new CustomEvent('app:notice', {
      detail: {
        message,
        severity,
      },
    })
  );
}
