// Smallest size of the generated image in pixels, quiet zone included
const QR_MIN_SIZE = 320;
// Smallest size of one module in pixels, so that a dense code stays scannable
const QR_MIN_SCALE = 4;
// Width of the quiet zone around the code, in modules
const QR_MARGIN = 4;
// Error correction levels, strongest first. A long text may only fit a weaker one.
const QR_LEVELS = ['H', 'Q', 'M', 'L'];

const textInput = document.getElementById('textInput');
const generateBtn = document.getElementById('generateBtn');
const qrContainer = document.getElementById('qrContainer');
const qrCodeDiv = document.getElementById('qrcode');
const downloadBtn = document.getElementById('downloadBtn');
const clearBtn = document.getElementById('clearBtn');
const generatorPanel = document.getElementById('generator');
const genStatus = document.getElementById('genStatus');

// Generate QR code when button is clicked
generateBtn.addEventListener('click', generateQRCode);

// Generate QR code when Enter key is pressed
textInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        generateQRCode();
    }
});

// Clear QR code
clearBtn.addEventListener('click', clearQRCode);

// Download QR code
downloadBtn.addEventListener('click', downloadQRCode);

async function generateQRCode() {
    const text = textInput.value.trim();

    if (text === '') {
        showGenerateError('Enter a URL or text first.');
        textInput.focus();
        return;
    }

    if (typeof QRCode === 'undefined') {
        showGenerateError('The QR code generator could not be loaded. Check your internet connection and reload the page.');
        return;
    }

    const canvas = await createQRCanvas(text);

    if (!canvas) {
        showGenerateError('This text is too long to fit in a QR code. Shorten it and try again.');
        return;
    }

    // Replace the previous QR code, if any, with the new one
    qrCodeDiv.innerHTML = '';
    qrCodeDiv.appendChild(canvas);
    qrCodeDiv.title = text;

    // Show QR container
    genStatus.classList.add('hidden');
    qrContainer.classList.remove('hidden');
    generatorPanel.dataset.state = 'ready';
}

// Shows a message in the generator panel in place of the QR code
function showGenerateError(message) {
    qrCodeDiv.innerHTML = '';
    qrCodeDiv.removeAttribute('title');
    qrContainer.classList.add('hidden');
    genStatus.textContent = message;
    genStatus.classList.add('error');
    genStatus.classList.remove('hidden');
    generatorPanel.dataset.state = 'error';
}

// Draws the text as a QR code on a new canvas, at the strongest error
// correction level that fits. Returns null when the text fits none of them.
async function createQRCanvas(text) {
    for (const level of QR_LEVELS) {
        try {
            // A whole number of pixels per module keeps the image crisp, so
            // the image grows with the amount of text instead of blurring.
            const modules = QRCode.create(text, { errorCorrectionLevel: level }).modules.size;
            const scale = Math.max(QR_MIN_SCALE, Math.ceil(QR_MIN_SIZE / (modules + QR_MARGIN * 2)));

            const canvas = await QRCode.toCanvas(document.createElement('canvas'), text, {
                errorCorrectionLevel: level,
                scale: scale,
                margin: QR_MARGIN,
                color: {
                    dark: '#000000',
                    light: '#ffffff'
                }
            });

            // The library fixes the size with inline styles; drop them so
            // that the stylesheet can shrink the canvas on a narrow screen.
            canvas.style.width = '';
            canvas.style.height = '';
            canvas.setAttribute('role', 'img');
            canvas.setAttribute('aria-label', 'QR code');
            return canvas;
        } catch (error) {
            // Too much data for this level: try the next, weaker one
        }
    }

    return null;
}

function clearQRCode() {
    qrCodeDiv.innerHTML = '';
    qrCodeDiv.removeAttribute('title');
    qrContainer.classList.add('hidden');
    genStatus.classList.add('hidden');
    generatorPanel.dataset.state = 'empty';
    textInput.value = '';
    textInput.focus();
}

function downloadQRCode() {
    const canvas = qrCodeDiv.querySelector('canvas');
    const img = qrCodeDiv.querySelector('img');

    if (canvas) {
        // If canvas exists, use it
        const url = canvas.toDataURL('image/png');
        downloadImage(url);
    } else if (img) {
        // If image exists, use it
        downloadImage(img.src);
    } else {
        showGenerateError('Generate a QR code first.');
    }
}

function downloadImage(url) {
    const link = document.createElement('a');
    const timestamp = new Date().getTime();
    link.download = `qrcode-${timestamp}.png`;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// ---------------------------------------------------------------------------
// Read a QR code from an uploaded image
// ---------------------------------------------------------------------------

const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');
const readStatus = document.getElementById('readStatus');
const readResult = document.getElementById('readResult');
const readPreview = document.getElementById('readPreview');
const readText = document.getElementById('readText');
const openLink = document.getElementById('openLink');
const copyBtn = document.getElementById('copyBtn');
const readClearBtn = document.getElementById('readClearBtn');
const readerPanel = document.getElementById('reader');

// Longest image side, in pixels, for each decoding attempt. A code that is
// missed at one size is often found at another, so several are tried in turn.
const READ_SIZES = [1000, 1800, 500];
// Images smaller than this are enlarged first: tiny codes are hard to locate.
const READ_MIN_SIDE = 400;

let previewUrl = null;
let readRequest = 0;

fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    // Reset so that choosing the same file again fires "change" again
    fileInput.value = '';
    if (file) {
        readQRCodeFromFile(file);
    }
});

readClearBtn.addEventListener('click', clearReadResult);
copyBtn.addEventListener('click', copyReadText);

// Accept an image dropped anywhere on the page, so that a drop that misses
// the box does not make the browser navigate away to the image.
document.addEventListener('dragover', (e) => {
    if (hasFiles(e.dataTransfer)) {
        e.preventDefault();
        dropZone.classList.add('dragover');
    }
});

document.addEventListener('dragleave', (e) => {
    // relatedTarget is null when the pointer leaves the window
    if (!e.relatedTarget) {
        dropZone.classList.remove('dragover');
    }
});

document.addEventListener('drop', (e) => {
    if (!hasFiles(e.dataTransfer)) {
        return;
    }
    e.preventDefault();
    dropZone.classList.remove('dragover');
    readQRCodeFromFile(e.dataTransfer.files[0]);
});

// Accept an image pasted from the clipboard (a screenshot, for example)
document.addEventListener('paste', (e) => {
    const files = e.clipboardData ? Array.from(e.clipboardData.files) : [];
    const image = files.find((file) => file.type.startsWith('image/'));
    if (image) {
        e.preventDefault();
        readQRCodeFromFile(image);
    }
});

function hasFiles(dataTransfer) {
    return Boolean(dataTransfer) && Array.from(dataTransfer.types || []).includes('Files');
}

async function readQRCodeFromFile(file) {
    const request = ++readRequest;

    if (!file || !file.type.startsWith('image/')) {
        showReadError('That file is not an image. Choose a PNG, JPG, WebP or similar file.');
        return;
    }

    if (typeof jsQR !== 'function') {
        showReadError('The QR reader could not be loaded. Check your internet connection and reload the page.');
        return;
    }

    hideReadResult();
    setReadStatus('Reading the image...', false);
    readerPanel.dataset.state = 'reading';

    const url = URL.createObjectURL(file);
    let image;
    try {
        image = await loadImage(url);
    } catch (error) {
        URL.revokeObjectURL(url);
        if (request === readRequest) {
            showReadError('This image could not be opened. Try a PNG or JPG file.');
        }
        return;
    }

    // Let the browser paint the status before the decoding work starts
    await new Promise((resolve) => setTimeout(resolve, 30));

    let text = null;
    try {
        text = decodeQRCode(image);
    } catch (error) {
        text = null;
    }

    if (request !== readRequest) {
        // A newer image was chosen in the meantime
        URL.revokeObjectURL(url);
        return;
    }

    if (text === null) {
        URL.revokeObjectURL(url);
        showReadError('No QR code was found in this image. Try a sharper or more closely cropped picture.');
        return;
    }

    showReadResult(text, url);
}

function loadImage(url) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Image failed to load'));
        image.src = url;
    });
}

// Returns the text of the first QR code found in the image, or null
function decodeQRCode(image) {
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    const longest = Math.max(width, height);

    if (!longest) {
        return null;
    }

    const scales = [];
    if (longest < READ_MIN_SIDE) {
        // Enlarge by a whole factor so that the modules stay crisp
        scales.push(Math.ceil(READ_MIN_SIDE / longest));
    }
    READ_SIZES.forEach((size) => {
        const scale = Math.min(1, size / longest);
        if (!scales.includes(scale)) {
            scales.push(scale);
        }
    });

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d', { willReadFrequently: true });

    for (const scale of scales) {
        const drawWidth = Math.max(1, Math.round(width * scale));
        const drawHeight = Math.max(1, Math.round(height * scale));
        // A white margin gives a code that touches the image edge its quiet zone
        const margin = Math.round(Math.max(drawWidth, drawHeight) * 0.08);

        canvas.width = drawWidth + margin * 2;
        canvas.height = drawHeight + margin * 2;

        // The white fill also makes a transparent background readable
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.imageSmoothingEnabled = scale <= 1;
        context.drawImage(image, margin, margin, drawWidth, drawHeight);

        const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(pixels.data, pixels.width, pixels.height, {
            inversionAttempts: 'attemptBoth'
        });

        if (code) {
            return qrCodeText(code);
        }
    }

    return null;
}

function qrCodeText(code) {
    let text = code.data;

    // jsQR returns no text for bytes that are not valid UTF-8; such codes
    // use ISO-8859-1, the default byte encoding of the QR standard.
    if (text === '' && code.binaryData && code.binaryData.length > 0) {
        text = new TextDecoder('iso-8859-1').decode(new Uint8Array(code.binaryData));
    }

    // Some generators put a byte order mark before the text
    return text.replace(/^\uFEFF/, '');
}

function showReadResult(text, url) {
    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
    }
    previewUrl = url;
    readPreview.src = url;

    readText.value = text;

    if (isWebLink(text)) {
        openLink.href = text.trim();
        openLink.classList.remove('hidden');
    } else {
        openLink.removeAttribute('href');
        openLink.classList.add('hidden');
    }

    if (text === '') {
        setReadStatus('A QR code was found, but it holds no text.', false);
    } else {
        readStatus.classList.add('hidden');
    }
    copyBtn.textContent = 'Copy Text';
    readResult.classList.remove('hidden');
    readerPanel.dataset.state = 'done';
}

function hideReadResult() {
    readResult.classList.add('hidden');
    readText.value = '';
    readPreview.removeAttribute('src');
    openLink.removeAttribute('href');
    openLink.classList.add('hidden');
    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }
}

function clearReadResult() {
    readRequest++;
    hideReadResult();
    readStatus.classList.add('hidden');
    readerPanel.dataset.state = 'idle';
}

function showReadError(message) {
    hideReadResult();
    setReadStatus(message, true);
    readerPanel.dataset.state = 'error';
}

function setReadStatus(message, isError) {
    readStatus.textContent = message;
    readStatus.classList.toggle('error', isError);
    readStatus.classList.remove('hidden');
}

// Only http and https links are offered as a clickable link
function isWebLink(text) {
    try {
        const url = new URL(text.trim());
        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch (error) {
        return false;
    }
}

async function copyReadText() {
    let copied = false;

    try {
        await navigator.clipboard.writeText(readText.value);
        copied = true;
    } catch (error) {
        // Clipboard API unavailable or refused: fall back to the selection
        readText.select();
        copied = document.execCommand('copy');
    }

    copyBtn.textContent = copied ? 'Copied' : 'Press Ctrl+C to copy';
    setTimeout(() => {
        copyBtn.textContent = 'Copy Text';
    }, 2000);
}

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

// The icon library loads asynchronously and may arrive after this script
function renderIcons() {
    if (window.lucide) {
        window.lucide.createIcons();
    }
}

window.addEventListener('load', renderIcons);
renderIcons();
