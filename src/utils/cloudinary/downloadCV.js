const maxCvSize = 10 * 1024 * 1024;
const downloadTimeoutMs = 15000;

async function downloadCV(url) {
  let cvUrl;
  try {
    cvUrl = new URL(url);
  } catch {
    throw new Error('CV URL is invalid');
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  if (
    cvUrl.protocol !== 'https:' ||
    cvUrl.hostname !== 'res.cloudinary.com' ||
    cvUrl.port ||
    cvUrl.username ||
    cvUrl.password ||
    !cloudName ||
    cvUrl.pathname.split('/')[1] !== cloudName
  ) {
    throw new Error('CV must be hosted in the configured Cloudinary account');
  }

  const response = await fetch(cvUrl, {
    redirect: 'error',
    signal: AbortSignal.timeout(downloadTimeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Failed to download CV: ${response.status}`);
  }

  const contentType = response.headers.get('content-type')?.split(';')[0];
  if (contentType !== 'application/pdf') {
    throw new Error('Uploaded file is not a valid PDF');
  }

  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > maxCvSize) {
    throw new Error('CV file exceeds the 10MB limit');
  }

  if (!response.body) {
    throw new Error('CV download returned an empty response');
  }

  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    size += value.byteLength;
    if (size > maxCvSize) {
      await reader.cancel();
      throw new Error('CV file exceeds the 10MB limit');
    }

    chunks.push(Buffer.from(value));
  }

  const buffer = Buffer.concat(chunks);
  if (!buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
    throw new Error('Uploaded file is not a valid PDF');
  }

  return buffer;
}

export { downloadCV };
