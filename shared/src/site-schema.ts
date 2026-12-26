import { z } from 'zod'
import { isKnown, type Site } from './sites'

/** A site that Grabmux knows, or the address of one that nobody tested. */
export const siteSchema = z.custom<Site>(
  (site) =>
    typeof site === 'string' && (isKnown(site) || /^[a-z0-9.-]{1,250}\.[a-z0-9-]+$/i.test(site)),
)
