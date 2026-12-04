import { LegalHeading, LegalPage, LegalParagraph } from '../src/components/LegalPage';

export default function TermsScreen() {
  return (
    <LegalPage title="Terms of Service">
      <LegalParagraph>
        These terms govern your use of Cadence. By using the app you agree to them. If you do not agree, please do not use the app.
      </LegalParagraph>
      <LegalHeading>The service</LegalHeading>
      <LegalParagraph>
        Cadence provides focus timers, study tracking, planning tools, and reminders. It is a productivity aid, not medical or professional advice. You are responsible for how you use it.
      </LegalParagraph>
      <LegalHeading>Accounts</LegalHeading>
      <LegalParagraph>
        You may use Cadence as a guest, with data saved on your device, or create an account to sync. Keep your credentials secure and let us know about any unauthorized use.
      </LegalParagraph>
      <LegalHeading>Subscriptions & billing</LegalHeading>
      <LegalParagraph>
        Cadence Pro subscriptions are processed through the Apple App Store or Google Play on mobile, and through RevenueCat-hosted checkout on the web. The price, billing period, renewal terms, and applicable cancellation details are shown by the checkout provider before you confirm a purchase. Subscription access is linked to the Cadence account used at checkout. Manage or cancel a subscription through the provider where you purchased it.
      </LegalParagraph>
      <LegalHeading>Acceptable use</LegalHeading>
      <LegalParagraph>
        Do not misuse the service, attempt to access other people's data, disrupt the service, or use it for anything unlawful.
      </LegalParagraph>
      <LegalHeading>Availability</LegalHeading>
      <LegalParagraph>
        We aim to keep Cadence available but provide it “as is” without warranties. Features may change or be withdrawn.
      </LegalParagraph>
      <LegalHeading>Limitation of liability</LegalHeading>
      <LegalParagraph>
        To the maximum extent permitted by law, Cadence is not liable for indirect or consequential losses arising from your use of the app.
      </LegalParagraph>
      <LegalHeading>Changes</LegalHeading>
      <LegalParagraph>We may update these terms; continued use means you accept the updated terms.</LegalParagraph>
      <LegalHeading>Contact</LegalHeading>
      <LegalParagraph>Questions about these terms? Contact us using the support address below.</LegalParagraph>
    </LegalPage>
  );
}
