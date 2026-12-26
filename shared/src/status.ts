/**
 * A WhatsApp status that the Android app copied from the phone itself. It has no link, and Grabmux
 * does not keep who posted it. The name is the one of WhatsApp's own file.
 */
export const STATUS_NAME = 'WhatsApp Status'
export const statusId = (fileName: string): string => `status:${fileName}`
export const isStatus = (videoId: string): boolean => videoId.startsWith('status:')
