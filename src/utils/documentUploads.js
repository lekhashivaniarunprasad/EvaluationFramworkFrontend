export const PDF_ACCEPT = 'application/pdf,.pdf';

export function formatFileSize(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / (1024 ** exponent);
  return `${value.toFixed(value >= 10 || exponent === 0 ? 0 : 1)} ${units[exponent]}`;
}

export function getPdfFiles(fileList) {
  return Array.from(fileList || []).filter((file) => (
    file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  ));
}

function getFileKey(file) {
  return `${file.name}-${file.size}-${file.lastModified}`;
}

export function mergePdfFiles(currentFiles, selectedFiles) {
  const mergedFiles = [...currentFiles];
  const existingKeys = new Set(currentFiles.map(getFileKey));

  selectedFiles.forEach((file) => {
    const fileKey = getFileKey(file);
    if (!existingKeys.has(fileKey)) {
      mergedFiles.push(file);
      existingKeys.add(fileKey);
    }
  });

  return mergedFiles;
}

export function buildChatRequestBody(message, pdfFiles) {
  if (!pdfFiles.length) {
    return {
      headers: {
        accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message,
        reset: true,
      }),
    };
  }

  const formData = new FormData();
  formData.append('message', message);
  formData.append('reset', 'true');
  pdfFiles.forEach((file) => {
    formData.append('files', file, file.name);
  });

  return {
    headers: {
      accept: 'application/json',
    },
    body: formData,
  };
}

export function createDocumentMetadata(pdfFiles) {
  return pdfFiles.map((file) => ({
    name: file.name,
    size: file.size,
    type: file.type || 'application/pdf',
  }));
}
