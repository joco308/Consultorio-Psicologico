import type { MimeComprobante } from './types'

export const MAX_FILE_SIZE = 5 * 1024 * 1024

const mimeByExtension: Record<string, MimeComprobante> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  pdf: 'application/pdf',
}

export async function validarArchivoComprobante(file: File): Promise<{ mime_type: MimeComprobante }> {
  if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
    throw new Error('El comprobante debe pesar más de 0 y como máximo 5 MiB.')
  }
  const dot = file.name.lastIndexOf('.')
  const extension = dot >= 0 ? file.name.slice(dot + 1).toLowerCase() : ''
  const expectedMime = mimeByExtension[extension]
  if (!expectedMime || file.type !== expectedMime) {
    throw new Error('El comprobante debe ser JPG, PNG o PDF con extensión y tipo MIME coincidentes.')
  }
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer())
  if (!matchesSignature(expectedMime, bytes)) {
    throw new Error('El contenido del archivo no coincide con el tipo declarado.')
  }
  return { mime_type: expectedMime }
}

function matchesSignature(mime: MimeComprobante, bytes: Uint8Array): boolean {
  if (mime === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (mime === 'image/png') {
    return bytes.length >= 8 &&
      bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  }
  return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 &&
    bytes[3] === 0x46 && bytes[4] === 0x2d
}
