/**
 * Both apps are published in one repository. Windows versions have a plain number as their tag,
 * such as 1.5.0, and Android versions have this in front of it. docs/maintenance.md explains why
 * an Android version must never be marked as the latest release.
 */
const ANDROID = /^android-(\d+\.\d+\.\d+)$/

/** The version of an Android release, or undefined for any other tag. */
export const androidVersion = (tag: string): string | undefined => ANDROID.exec(tag)?.[1]
