/** Browser upload helper for the admin (images go to the CDN via /api/upload-image). */

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/avif';

export interface UploadResult {
  url: string;
  mediaId: string | null;
}

export function uploadImage(file: File, onProgress?: (pct: number) => void): Promise<UploadResult> {
  if (file.size > MAX_UPLOAD_BYTES) {
    return Promise.reject(new Error('File is larger than 10 MB'));
  }
  if (!ACCEPTED_IMAGE_TYPES.split(',').includes(file.type)) {
    return Promise.reject(new Error('Only JPG, PNG, WebP, GIF or AVIF images can be uploaded'));
  }

  return new Promise((resolve, reject) => {
    const body = new FormData();
    body.append('file', file);
    const xhr = new XMLHttpRequest();
    // 0-80% is browser -> server; the server then forwards to the CDN.
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 80));
    });
    xhr.addEventListener('load', () => {
      let json: { success?: boolean; url?: string; mediaId?: string | null; error?: string; message?: string } = {};
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        // non-JSON error page
      }
      if (xhr.status >= 200 && xhr.status < 300 && json.success && json.url) {
        onProgress?.(100);
        resolve({ url: json.url, mediaId: json.mediaId ?? null });
      } else if (xhr.status === 401) {
        reject(new Error('Your session expired. Please log in again.'));
      } else {
        reject(new Error(json.error || json.message || `Upload failed (${xhr.status})`));
      }
    });
    xhr.addEventListener('error', () => reject(new Error('Network error during upload')));
    xhr.addEventListener('timeout', () => reject(new Error('Upload timed out. Try a smaller file.')));
    xhr.timeout = 60000;
    xhr.open('POST', '/api/upload-image');
    xhr.send(body);
    onProgress?.(1);
  });
}
