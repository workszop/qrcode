# QR Code Generator

A simple web application to generate QR codes for URLs and text, and to read the text of a QR code from an image.

## Features

- Generate QR codes from any URL or text
- Minimal interface in the edulab look: one panel to generate, one to read
- Download QR codes as PNG images
- Read the text of a QR code from an uploaded, dropped or pasted image
- Images are decoded in the browser and are never uploaded to a server
- Responsive design that works on all devices
- High error correction level for better scanning (lowered automatically when a long text would not fit)
- Full Unicode support: accented letters and emoji are encoded as UTF-8

## Usage

1. Open `index.html` in your web browser
2. Enter a URL or text in the input field
3. Click "Generate QR Code" or press Enter
4. Download the QR code using the "Download PNG" button
5. Click "Clear" to generate a new QR code

To read a QR code:

1. Click "Choose an image" and pick a picture of a QR code (or drop the file on the page, or paste a screenshot with Ctrl+V)
2. The text of the code appears below the picture
3. Use "Copy Text" to copy it, or "Open link" when the text is a web address

## Technologies Used

- HTML5
- CSS3, styled from the edulab design tokens in `colors_and_type.css`
- JavaScript (ES6+)
- node-qrcode library (generating)
- jsQR library (reading)
- Lucide icons

## How to Run

Simply open the `index.html` file in any modern web browser. No installation or server setup required!

Alternatively, you can serve it using a local server:

```bash
# Using Python 3
python -m http.server 8000

# Using Node.js http-server
npx http-server
```

Then open `http://localhost:8000` in your browser.
