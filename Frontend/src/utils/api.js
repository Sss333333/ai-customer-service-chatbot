export const API_BASE = import.meta.env.VITE_API_BASE || '';
export const AVATAR_BASE = import.meta.env.VITE_AVATAR_BASE || '';

/**
 * Generate a unique case reference ID (e.g. WEB1ABC2XYZ)
 */
export function generateCaseRef() {
  return `WEB${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

/**
 * Upload an attachment (photo/video/PDF) via S3 pre-signed URL
 * @param {File} file
 * @param {string} caseRef
 */
export async function uploadFile(file, caseRef) {
  const res = await fetch(`${API_BASE}/upload-url`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      caseRef,
      filename: file.name,
      contentType: file.type,
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? 'Upload was refused.');
  }

  const data = await res.json();
  const { uploadUrl, key, s3Key, fileUrl } = data;

  const put = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });

  if (!put.ok) {
    throw new Error('Upload failed.');
  }

  return {
    key: key || s3Key,
    s3Key: s3Key || key,
    fileUrl,
    uploadUrl,
  };
}

/**
 * Notify backend to interrupt current TTS synthesis and LAM Avatar playback
 * @param {string} caseRef
 */
export async function interruptAvatar(caseRef) {
  if (!caseRef) return;
  try {
    await fetch(`${API_BASE}/api/avatar/interrupt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caseRef }),
    });
  } catch {
    // ignore network errors during interrupt
  }
}
