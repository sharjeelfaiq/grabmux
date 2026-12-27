/**
 * A WhatsApp status that the Android app copied from the phone itself. It has no link, and Grabmux
 * does not keep who posted it. The name is the one of WhatsApp's own file.
 */
export const STATUS_NAME = 'WhatsApp Status'
/** Both when it is saved too late and when it goes while it is open. */
export const STATUS_GONE =
  'This status is not there any more. WhatsApp removes each one after about 24 hours.'
export const STATUS_FAILED = 'This status could not be copied. Try again.'
export const statusId = (fileName: string): string => `status:${fileName}`
export const isStatus = (videoId: string): boolean => videoId.startsWith('status:')
