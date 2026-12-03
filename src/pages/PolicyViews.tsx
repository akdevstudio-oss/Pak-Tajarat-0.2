import React from 'react';
import { ArrowLeft, ArrowRight, ChevronRight, FileText, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';

type PolicySection = { title: string; body: string[] };

const privacySections: PolicySection[] = [
  {
    title: '1. Introduction and our privacy commitment',
    body: [
      'Pak-Tajarat (“we”, “our” or “us”) respects the privacy of people who visit our website, create an account or place an order. This Privacy Policy explains, in straightforward language, what information may be handled through our online store and how it is used.',
      'Our guiding rule is simple: customer information is used to manage purchases, deliver orders and provide support related to those purchases. We do not sell customer personal information, rent customer lists or use order contact details for unrelated advertising or marketing.',
      'This policy applies to information collected through the Pak-Tajarat website and through communications you make with us about the store or an order.'
    ],
  },
  {
    title: '2. Information we may collect',
    body: [
      'Account and contact details: depending on the features you use, this may include your name, email address, phone number and account login details. We do not need your account password to discuss an order with you, and our support team will never ask you to disclose it.',
      'Order and delivery details: when you place an order, we may handle the products selected, quantities, order total, delivery address, recipient name, contact number, delivery instructions, order status and related correspondence. These details help us confirm and fulfil your purchase.',
      'Payment-related information: the payment method selected and the status or reference of a transaction may be recorded for order administration. If an online payment option is offered and you choose it, the payment provider may collect the payment details needed to process that transaction. We do not ask customers to send full card numbers, PINs or one-time passwords to us through chat or email.',
      'Messages and support information: if you contact us about an order, return, refund or website issue, we may keep the details you provide so we can understand and respond to your request.',
      'Basic technical information: when you browse the website, your browser or device may provide limited technical information such as browser type, device type, approximate usage events, IP address or essential session data. The information available depends on the website features and settings in use.'
    ],
  },
  {
    title: '3. How information is collected',
    body: [
      'Most customer information is provided directly by you when you register, enter checkout details, submit an order, update your account or contact customer support.',
      'Some information is generated as part of normal store operation, such as an order number, payment status, session information or website security logs. A courier or payment provider may separately process the details required to complete the service you selected.',
      'Please provide accurate and current contact and delivery details. Incorrect information can cause order confirmation or delivery problems.'
    ],
  },
  {
    title: '4. Why we use your information',
    body: [
      'We use customer information for the purposes connected with your shopping request: to create and manage your account, confirm an order, check order details, prepare the parcel, arrange delivery, communicate delivery updates and provide customer support.',
      'We may also use relevant order information to handle cancellations, returns, refunds, complaints, payment disputes, suspected fraud, website security and records that we are required to maintain under applicable law.',
      'We do not use your phone number or email address for unrelated promotional campaigns, sell customer profiles, or build advertising lists from order information. If this practice changes in the future, we will update this policy and seek any consent required before doing so.'
    ],
  },
  {
    title: '5. When information may be shared',
    body: [
      'Courier and delivery: to deliver an order, we may provide the courier company with only the details reasonably needed for delivery, such as the recipient name, delivery address, phone number and parcel or tracking reference. A courier uses those details to complete the delivery and its related service.',
      'Online payment processing: if you choose an online payment method, the payment provider may receive the payment information necessary to authorise and complete the transaction. The provider handles that information under its own privacy and security terms.',
      'Legal and safety requirements: we may disclose relevant information if we are legally required to do so by a valid legal process or an authorised government or regulatory request, or where disclosure is reasonably necessary to address fraud, protect the security of the store or protect people’s rights.',
      'Apart from these limited situations, we do not share customer personal information with other sellers, advertisers, marketing agencies, data brokers or unrelated businesses for their own use. We do not sell or rent customer personal information.'
    ],
  },
  {
    title: '6. Cookies, sessions and website preferences',
    body: [
      'The website may use cookies or similar browser storage to keep essential features working. These may help maintain a signed-in session, remember cart contents, support checkout, protect the website and remember basic preferences.',
      'You can usually view, restrict or clear cookies through your browser settings. If you block essential storage, some features—such as account access, the shopping cart or checkout—may not work as expected.',
      'This policy does not promise that every optional analytics or advertising technology is in use. If additional tools are introduced that materially change how personal information is collected or shared, this policy should be updated accordingly.'
    ],
  },
  {
    title: '7. How long information is kept',
    body: [
      'We keep personal information only for as long as it is reasonably needed for the purposes described in this policy, including completing an order, delivery, customer support, returns or refunds, resolving a dispute, maintaining security and meeting applicable record-keeping requirements.',
      'When information is no longer needed for those purposes, it should be securely deleted or de-identified where reasonably practicable. Some transaction or order records may need to be retained for a longer period where the law requires it or where they are needed to resolve an outstanding matter.'
    ],
  },
  {
    title: '8. Keeping information secure',
    body: [
      'We take reasonable steps intended to protect customer information against unauthorised access, loss, misuse or disclosure. Access to order details should be limited to people who need them to process the order or provide related support.',
      'No website, device or internet transmission can be guaranteed to be completely secure. You can help protect your account by choosing a strong password, keeping it private, signing out on shared devices and never sharing verification codes with anyone.'
    ],
  },
  {
    title: '9. Your privacy choices and requests',
    body: [
      'You may update account or delivery details through the available account features, or contact us if information is incorrect. You may also ask us what personal information we hold about you, request correction, or request deletion where we are able to do so.',
      'A deletion request may not apply to records that must be retained for an order, an unresolved return or refund, security reasons or a legal obligation. If we cannot fulfil a request in full, we will explain the reason where appropriate.',
      'For any privacy request, please use the Contact page on Pak-Tajarat and include enough information for us to identify the relevant account or order. Do not send your password, card PIN or one-time verification code.'
    ],
  },
  {
    title: '10. Children’s information',
    body: [
      'Our store is intended for people who can make purchases under the laws that apply to them. We do not knowingly seek personal information from children who are not legally able to place an order. A parent or legal guardian who believes a child has provided information to us may contact us and request that we review it.'
    ],
  },
  {
    title: '11. Links to other websites',
    body: [
      'The store may contain links to websites or services operated by other organisations. When you follow an external link, that organisation’s own privacy policy and terms apply. We are not responsible for the privacy, security or content practices of websites that we do not operate.'
    ],
  },
  {
    title: '12. Updates to this Privacy Policy',
    body: [
      'We may revise this policy if the store, its features or applicable requirements change. The current version will be published on this page, together with the date it was last updated. Please review this page occasionally so you understand the policy that applies when you use the store.'
    ],
  },
  {
    title: '13. Contact us about privacy',
    body: [
      'If you have a question, concern or request about personal information, please contact the Pak-Tajarat team through the Contact page on our website. For faster assistance, mention the order number if your question relates to a particular purchase, but do not include passwords or sensitive payment credentials.'
    ],
  },
];

const termsSections: PolicySection[] = [
  {
    title: '1. About these terms',
    body: [
      'These Terms & Conditions apply when you visit or shop through the Pak-Tajarat website. By using the store or placing an order, you agree to these terms. If you do not agree, please do not use the website.',
      'Pak-Tajarat is an online marketplace/storefront offering products across categories that may include fashion, electronics, home and kitchen, beauty and lifestyle.',
    ],
  },
  {
    title: '2. Accounts and accurate information',
    body: [
      'You are responsible for providing accurate contact, account and delivery details and for keeping your password confidential. Please notify us if you believe your account has been used without permission.',
      'We may restrict or suspend access where we reasonably believe an account is being misused, fraudulent activity is occurring or these terms are being breached.',
    ],
  },
  {
    title: '3. Products, prices and availability',
    body: [
      'Product descriptions, images, prices and availability are presented as carefully as possible. Screen settings, product batches or supplier updates may cause differences in appearance or availability.',
      'Prices, promotions, delivery charges and applicable payment options are displayed on the store or at checkout and may change before an order is accepted. If a material pricing or listing error affects an order, we may contact you to confirm or cancel it and arrange any payment reversal that is due.',
    ],
  },
  {
    title: '4. Orders and confirmation',
    body: [
      'Submitting an order is a request to purchase the selected items. An order confirmation message does not always mean the order has been finally accepted; we may need to verify stock, delivery details or payment.',
      'We may decline or cancel an order where an item is unavailable, details cannot be verified, a listing contains an obvious error, or misuse or fraud is reasonably suspected. If payment has already been collected, any amount due will be handled through the relevant payment method.',
    ],
  },
  {
    title: '5. Payments and cash on delivery',
    body: [
      'Available payment methods, including Cash on Delivery where offered, are shown during checkout. You agree to pay the displayed order total and any applicable delivery charges.',
      'For Cash on Delivery orders, please ensure someone is available at the delivery address to receive the parcel and pay the amount due. Do not make payments to personal accounts or numbers unless the official checkout or our verified support channel explicitly instructs you to do so.',
    ],
  },
  {
    title: '6. Shipping and delivery',
    body: [
      'Delivery estimates are indicative and may be affected by courier operations, weather, public holidays, remote locations or other circumstances outside our reasonable control.',
      'Please provide a complete address and reachable phone number. If delivery fails because the address or contact details are incorrect or the parcel cannot be received, additional delivery arrangements or charges may apply.',
    ],
  },
  {
    title: '7. Returns, refunds and cancellations',
    body: [
      'Return eligibility, time limits, item conditions and refund handling are explained in our separate 7-Day Return & Refund Policy. Please review that policy before placing an order.',
      'If you need to cancel or change an order, contact us as soon as possible. A request may not be possible once an order has been processed or handed to the courier.',
    ],
  },
  {
    title: '8. Acceptable use and intellectual property',
    body: [
      'You must not misuse the website, attempt unauthorised access, interfere with its operation, submit false information or use the service for unlawful or fraudulent activity.',
      'Unless otherwise stated, the website design, text, graphics, logos and other store materials are owned by or used with permission by their respective rights holders. You may not copy or commercially use them without permission.',
    ],
  },
  {
    title: '9. Liability and changes',
    body: [
      'To the extent permitted by applicable law, Pak-Tajarat is not responsible for indirect losses arising from temporary website interruptions, courier delays or events beyond our reasonable control. Nothing in these terms limits rights or remedies that cannot legally be excluded.',
      'We may update these terms as the store develops. Updated terms take effect when published on this page. Continued use of the website after an update means you accept the revised terms.',
    ],
  },
  {
    title: '10. Contact and applicable law',
    body: [
      'For questions about these terms, an order or a policy, please use the Contact page on the Pak-Tajarat website.',
      'These terms are intended to operate subject to the applicable laws of Pakistan and any mandatory consumer rights that apply to your purchase.',
    ],
  },
];

const PolicyPage: React.FC<{ kind: 'privacy' | 'terms'; title: string; intro: string; sections: PolicySection[] }> = ({
  kind,
  title,
  intro,
  sections,
}) => {
  const { staticPages, setCurrentView, siteSettings } = useStore();
  const page = staticPages.find((item) => item.slug === kind);
  const storeName = siteSettings.storeName || 'Pak-Tajarat';
  const Icon = kind === 'privacy' ? LockKeyhole : FileText;

  return (
    <main className="min-h-screen bg-[#f6faf7] pb-16 dark:bg-zinc-950">
      <section className="relative overflow-hidden bg-[#071b14] text-white">
        <div className="pointer-events-none absolute -right-20 -top-28 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-36 left-1/4 h-72 w-72 rounded-full bg-green-500/15 blur-3xl" />
        <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <button
            type="button"
            onClick={() => setCurrentView('home', '/')}
            className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-emerald-100/80 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back to store
          </button>
          <div className="flex max-w-3xl items-start gap-4">
            <div className="mt-1 rounded-2xl border border-emerald-200/20 bg-emerald-300/10 p-3 text-emerald-200">
              <Icon className="h-7 w-7" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-300">{storeName} · Customer information</p>
              <h1 className="mt-3 font-display text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl">
                {page?.title || title}
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-emerald-50/80 sm:text-base">{intro}</p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-emerald-50/80">
                <ShieldCheck className="h-4 w-4 text-emerald-300" /> Clear information. A more confident shopping experience.
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-7 px-4 pt-8 sm:px-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:px-8 lg:pt-10">
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:sticky lg:top-6">
          <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.16em] text-slate-400">On this page</p>
          <nav className="space-y-1">
            {sections.map((section, index) => (
              <a
                key={section.title}
                href={`#policy-section-${index + 1}`}
                className="flex items-start gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold leading-5 text-slate-600 transition hover:bg-emerald-50 hover:text-[#087342] dark:text-zinc-300 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300"
              >
                <ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0F9D58]" />
                {section.title.replace(/^\d+\.\s*/, '')}
              </a>
            ))}
          </nav>
        </aside>

        <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-8 lg:p-10">
          <div className="mb-7 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5 dark:border-zinc-800">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0F9D58]">Official store policy</p>
              <h2 className="mt-1 font-display text-lg font-extrabold text-slate-900 dark:text-white">{page?.title || title}</h2>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-[#087342] dark:bg-emerald-950/50 dark:text-emerald-300">
              Updated: 3 December 2026
            </span>
          </div>

          <div className="space-y-8">
            {sections.map((section, index) => (
              <section id={`policy-section-${index + 1}`} key={section.title} className="scroll-mt-8">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-xs font-extrabold text-[#087342] dark:bg-emerald-950/60 dark:text-emerald-300">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">{section.title}</h3>
                    <div className="mt-3 space-y-3">
                      {section.body.map((paragraph) => (
                        <p key={paragraph} className="text-sm leading-7 text-slate-600 dark:text-zinc-300">{paragraph}</p>
                      ))}
                    </div>
                  </div>
                </div>
                {index !== sections.length - 1 && <div className="ml-10 mt-7 border-b border-slate-100 dark:border-zinc-800" />}
              </section>
            ))}
          </div>

          <div className="mt-10 rounded-2xl border border-emerald-100 bg-[#f4fbf6] p-5 dark:border-emerald-900/50 dark:bg-emerald-950/20 sm:flex sm:items-center sm:justify-between sm:gap-5">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-white p-2.5 text-[#0F9D58] shadow-sm dark:bg-zinc-900"><Mail className="h-5 w-5" /></div>
              <div>
                <h3 className="font-display text-sm font-extrabold text-slate-900 dark:text-white">Need more help?</h3>
                <p className="mt-1 text-xs leading-6 text-slate-600 dark:text-zinc-300">Our team can help with questions about this policy or your shopping experience.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentView('contact', '/contact')}
              className="mt-4 inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0F9D58] px-4 py-3 text-xs font-extrabold text-white transition hover:bg-[#087342] sm:mt-0"
            >
              Contact us <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </article>
      </div>
    </main>
  );
};

export const PrivacyView: React.FC = () => (
  <PolicyPage
    kind="privacy"
    title="Privacy Policy"
    intro="Learn what information may be collected when you use our store, how it is used to support your orders, and the choices available to you."
    sections={privacySections}
  />
);

export const TermsView: React.FC = () => (
  <PolicyPage
    kind="terms"
    title="Terms & Conditions"
    intro="Please review the guidelines for browsing, creating an account and placing an order with Pak-Tajarat."
    sections={termsSections}
  />
);

export const RefundView: React.FC = () => <PolicyTemplateFallback title="7-Day Return & Refund Policy" slug="refund" />;
export const FaqView: React.FC = () => <PolicyTemplateFallback title="Frequently Asked Questions" slug="faq" />;

const PolicyTemplateFallback: React.FC<{ title: string; slug: string }> = ({ title, slug }) => {
  const { staticPages } = useStore();
  const page = staticPages.find((item) => item.slug === slug);
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:p-10">
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">{page?.title || title}</h1>
        <div className="mt-5 whitespace-pre-line text-sm leading-7 text-slate-600 dark:text-zinc-300">
          {page?.content || 'Details for this page will be published here. Please contact our team if you need assistance.'}
        </div>
      </div>
    </div>
  );
};
