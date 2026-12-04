export const MAX_FILE_SIZE = 5 * 1024 * 1024
export const QR_MIME_TYPES = ['image/jpeg', 'image/png'] as const

export async function validarArchivoQr(file: File): Promise<void> {
  if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
    throw new Error('El QR debe pesar más de 0 y como máximo 5 MiB.')
  }
  const extension = getExtension(file.name)
  const expectedMime = extension === 'jpg' || extension === 'jpeg'
    ? 'image/jpeg'
    : extension === 'png'
      ? 'image/png'
      : null
  if (!expectedMime || file.type !== expectedMime) {
    throw new Error('El QR debe ser una imagen JPG o PNG con extensión y tipo MIME coincidentes.')
  }
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  if (!matchesSignature(expectedMime, bytes)) {
    throw new Error('El contenido del archivo no coincide con el tipo de imagen declarado.')
  }
}

export function getExtension(filename: string): string {
  const separator = filename.lastIndexOf('.')
  return separator >= 0 ? filename.slice(separator + 1).toLowerCase() : ''
}

function matchesSignature(mime: string, bytes: Uint8Array): boolean {
  if (mime === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  return bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
}
