import { LegalBullets, LegalHeading, LegalPage, LegalParagraph } from '../src/components/LegalPage';

export default function PrivacyScreen() {
  return (
    <LegalPage title="Privacy Policy">
      <LegalParagraph>
        Cadence is a focus timer for students. This policy explains what information the app uses, why, and the choices you have.
      </LegalParagraph>
      <LegalHeading>What we collect</LegalHeading>
      <LegalBullets items={[
        { title: 'Account data', description: 'Your email address and, if you provide it, a display name.' },
        { title: 'Study data', description: 'Tasks, focus sessions, preferences, goals, and distraction-plan rules you create.' },
        { title: 'Local data', description: 'When you use Cadence as a guest, your data is saved on your device.' },
        { title: 'Synced data', description: 'When you sign in, account and study data may be stored in the Cadence Supabase service to sync your devices.' },
      ]} />
      <LegalHeading>How we use it</LegalHeading>
      <LegalParagraph>
        To run the app, save your focus history, sync data when you sign in, and keep the service reliable. Cadence does not sell your study data or use it for advertising.
      </LegalParagraph>
      <LegalHeading>Where it is stored</LegalHeading>
      <LegalParagraph>
        Guest data is stored locally on your device. If you sign in, data is also stored in the Cadence Supabase backend. Keep your account credentials secure.
      </LegalParagraph>
      <LegalHeading>Retention & deletion</LegalHeading>
      <LegalParagraph>
        Local data remains on your device until you remove it. Account data is retained while your account is active. To request account deletion, contact Cadence support.
      </LegalParagraph>
      <LegalHeading>Your rights</LegalHeading>
      <LegalParagraph>
        Depending on where you live, you may have the right to access, correct, export, or delete your personal data, and to object to certain processing. Contact us to exercise these rights.
      </LegalParagraph>
      <LegalHeading>Children</LegalHeading>
      <LegalParagraph>
        Cadence is intended for students and is not directed at children under the age required by local law to consent to data processing. If you believe a child has provided data, contact us.
      </LegalParagraph>
      <LegalHeading>Changes</LegalHeading>
      <LegalParagraph>Material changes to this policy will be reflected by the updated date above.</LegalParagraph>
    </LegalPage>
  );
}
