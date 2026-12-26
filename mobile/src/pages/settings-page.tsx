import { PageLayout } from '../components/page-layout'
import { AppSettings, HelpSettings, ListSettings } from '../components/settings/app-settings'
import { InternetSettings } from '../components/settings/internet-settings'
import { SavingSettings } from '../components/settings/saving-settings'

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
