import { PageLayout } from '../features/app/page-layout'
import { AppSettings, HelpSettings, ListSettings } from '../features/settings/app-settings'
import { InternetSettings } from '../features/settings/internet-settings'
import { SavingSettings } from '../features/settings/saving-settings'

/** All settings below each other, one line each. */
export const SettingsPage = () => (
  <PageLayout title="Settings">
    <SavingSettings />
    <InternetSettings />
    <AppSettings />
    <ListSettings />
    <HelpSettings />
  </PageLayout>
)
