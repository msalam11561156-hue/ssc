import { idbGet, idbSet } from './idbStorage';

const CONTROL_GUIDE_PRIMARY_URL = '/docs/control-work-guide.pdf';
const CONTROL_GUIDE_FALLBACK_URL = '/assets/aistudio/___________________________________________2026_-_2027_31965f02.pdf';
const CONTROL_GUIDE_IDB_KEY = 'offline_control_work_guide_pdf_2026_2027_v1';
const CONTROL_GUIDE_DOWNLOAD_FILENAME = 'دليل أعمال التقييم والإمتحانات 2026 - 2027.pdf';

let memoryPdfBuffer: ArrayBuffer | null = null;
let inflightFetchPromise: Promise<ArrayBuffer> | null = null;

function isValidPdfBuffer(input: ArrayBuffer | Uint8Array): boolean {
  const view = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (view.byteLength < 5) return false;
  // "%PDF-"
  return (
    view[0] === 0x25 &&
    view[1] === 0x50 &&
    view[2] === 0x44 &&
    view[3] === 0x46 &&
    view[4] === 0x2d
  );
}

async function fetchPdfBufferFromUrl(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch PDF (${response.status}): ${url}`);
  }
  const buffer = await response.arrayBuffer();
  if (!isValidPdfBuffer(buffer)) {
    throw new Error(`Invalid PDF file received from: ${url}`);
  }
  return buffer;
}

export async function getCachedControlWorkGuideBuffer(): Promise<ArrayBuffer> {
  if (memoryPdfBuffer && isValidPdfBuffer(memoryPdfBuffer)) {
    return memoryPdfBuffer;
  }

  try {
    const cached = await idbGet(CONTROL_GUIDE_IDB_KEY);
    if (cached instanceof ArrayBuffer && isValidPdfBuffer(cached)) {
      memoryPdfBuffer = cached;
      return cached;
    }
    if (cached instanceof Uint8Array && isValidPdfBuffer(cached)) {
      const copiedBuffer = new Uint8Array(cached).buffer;
      memoryPdfBuffer = copiedBuffer;
      return copiedBuffer;
    }
  } catch {
    // Continue to network/static asset fetch
  }

  if (!inflightFetchPromise) {
    inflightFetchPromise = (async () => {
      try {
        const buffer = await fetchPdfBufferFromUrl(CONTROL_GUIDE_PRIMARY_URL).catch(() =>
          fetchPdfBufferFromUrl(CONTROL_GUIDE_FALLBACK_URL)
        );
        memoryPdfBuffer = buffer;
        await idbSet(CONTROL_GUIDE_IDB_KEY, buffer);
        return buffer;
      } finally {
        inflightFetchPromise = null;
      }
    })();
  }

  return inflightFetchPromise;
}

export async function preloadControlWorkGuidePdf(): Promise<void> {
  try {
    await getCachedControlWorkGuideBuffer();
  } catch {
    // Ignore background preload errors when offline before first load
  }
}

function triggerAnchorDownload(href: string, filename: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    if (link.parentNode) {
      link.parentNode.removeChild(link);
    }
  }, 1500);
}

export async function downloadControlWorkGuide(): Promise<void> {
  try {
    const buffer = await getCachedControlWorkGuideBuffer();
    const blob = new Blob([buffer], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(blob);
    triggerAnchorDownload(blobUrl, CONTROL_GUIDE_DOWNLOAD_FILENAME);
    setTimeout(() => {
      URL.revokeObjectURL(blobUrl);
    }, 60000);
  } catch {
    triggerAnchorDownload(CONTROL_GUIDE_PRIMARY_URL, CONTROL_GUIDE_DOWNLOAD_FILENAME);
  }
}
