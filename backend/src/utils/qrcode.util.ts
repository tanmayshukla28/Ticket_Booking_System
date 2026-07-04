import QRCode from 'qrcode';

/**
 * Generates a QR code as a base64 data URL encoding the booking reference.
 * Data URL is stored directly on the booking row and embedded in the email —
 * no external file storage needed.
 */
export async function generateBookingQrCode(bookingReference: string): Promise<string> {
  return QRCode.toDataURL(bookingReference, {
    errorCorrectionLevel: 'H',
    width: 300,
    margin: 2,
  });
}
