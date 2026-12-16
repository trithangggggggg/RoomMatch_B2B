// Pseudonymous installation ID, sent only when drafting and signing a lease.
export function contractDeviceHeaders() {
  const key = 'roommatch.contractDevice';
  try {
    let id = localStorage.getItem(key);
    if (!id || !/^[0-9a-f]{32}$/.test(id)) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(key, id);
    }
    return { 'X-RoomMatch-Device': id };
  } catch {
    // Browsers can disable storage. The server still checks identity and network signals.
    return {};
  }
}
