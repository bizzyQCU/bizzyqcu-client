import { uploadVerificationDocument } from './api';
import { getErrorMessage } from '../../lib/api-client';
import { cacheDevPreview } from '../../lib/mediaUrl.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png'];
export const ACCEPTED_DOCUMENT_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];

export const isImageUploadConfigured = true;

/** Validates a QCU ID or selfie image (JPG or PNG, max 5MB). */
export function validateImageFile(file) {
  if (!file) return 'Please choose an image.';
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return 'Only JPG or PNG images are allowed.';
  }
  if (file.size > MAX_IMAGE_BYTES) return 'File must not exceed 5MB.';
  return null;
}

/** Validates a seller endorsement document (JPG, PNG, or PDF, max 5MB). */
export function validateDocumentFile(file) {
  if (!file) return 'Please choose a document.';
  if (!ACCEPTED_DOCUMENT_TYPES.includes(file.type)) {
    return 'Only JPG, PNG, or PDF files are allowed.';
  }
  if (file.size > MAX_IMAGE_BYTES) return 'File must not exceed 5MB.';
  return null;
}

const TAG_TO_DOC_TYPE = {
  'qcu-id': 'QCU_ID',
  selfie: 'LIVE_SELFIE',
  endorsement: 'SELLER_ENDORSEMENT',
  QCU_ID: 'QCU_ID',
  LIVE_SELFIE: 'LIVE_SELFIE',
  SELLER_ENDORSEMENT: 'SELLER_ENDORSEMENT',
};

function readSmallPreviewDataUrl(file) {
  return new Promise((resolve) => {
    if (!file || typeof FileReader === 'undefined') {
      resolve('');
      return;
    }
    if (file.type === 'application/pdf') {
      if (file.size <= 300 * 1024) {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      } else {
        resolve('');
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl || typeof Image === 'undefined') {
        resolve(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 480;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        } catch {
          resolve(rawUrl);
        }
      };
      img.onerror = () => resolve('');
      img.src = rawUrl;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads a verification image or endorsement document via POST /auth/uploads/verification
 * and returns its public HTTPS URL.
 */
export async function uploadVerificationImage(file, { tag, documentType, qcuIdNumber } = {}) {
  const resolvedType = documentType || TAG_TO_DOC_TYPE[tag] || 'QCU_ID';

  try {
    const res = await uploadVerificationDocument(file, resolvedType);
    if (res?.data?.url) {
      return res.data.url;
    }
  } catch (err) {
    const status = err?.response?.status;
    if (import.meta.env.DEV && (status === 404 || status === 502 || status === 503)) {
      const safeId = encodeURIComponent(qcuIdNumber || 'user');
      const ext = file?.type === 'application/pdf' ? 'pdf' : 'jpg';
      const fallbackUrl = `https://res.cloudinary.com/bizzyqcu/image/upload/v1/verification/${resolvedType.toLowerCase()}/${safeId}-${Date.now()}.${ext}`;
      const previewDataUrl = await readSmallPreviewDataUrl(file);
      if (previewDataUrl) {
        cacheDevPreview(fallbackUrl, previewDataUrl);
      }
      return fallbackUrl;
    }
    throw new Error(getErrorMessage(err));
  }

  throw new Error('Document upload did not return a valid URL.');
}
