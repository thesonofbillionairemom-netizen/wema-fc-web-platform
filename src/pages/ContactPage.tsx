import { useState } from 'react';
import { CheckCircle2, Mail, MapPin, Send, ShieldCheck } from 'lucide-react';
import { CLUB_IDENTITY, ContactCategory } from '@/src/types/club';
import { submitContactForm } from '@/src/services/contentService';
import { PageMeta } from '@/src/components/common/PageMeta';
import { PublicPageHero } from '@/src/components/common/PublicPageHero';

const CONTACT_CATEGORIES: ContactCategory[] = [
  'General Enquiry',
  'Partnership & Sponsorship',
  'Club History & Photos',
  'Photo Consent / Removal Request',
  'Fixtures & Trials',
];

export default function ContactPage() {
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [category, setCategory] = useState<ContactCategory>('General Enquiry');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const id = await submitContactForm({
        senderName,
        senderEmail,
        category,
        subject,
        message,
      });
      setSubmittedId(id);
      setSenderName('');
      setSenderEmail('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to send your message right now. Please try again shortly.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Contact WEMA FC"
        description="Contact WEMA FC administration for fixtures, club history contributions, partnerships, or photograph consent and removal requests."
      />

      <PublicPageHero
        kicker="Official Enquiries"
        title="Contact WEMA FC"
        description="Reach WEMA FC club administration regarding matches, historical photographs, partnerships, or photo consent and removal requests."
      />

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6">
              <div className="flex items-center gap-2 font-sans text-xs font-semibold text-[#9A7220] uppercase">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>Club Home</span>
              </div>
              <h2 className="type-card-title mt-2 uppercase text-[#0B162C]">
                {CLUB_IDENTITY.officialName}
              </h2>
              <p className="mt-2 font-sans text-sm leading-relaxed text-slate-600">
                {CLUB_IDENTITY.location} · Established {CLUB_IDENTITY.establishedYear}.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6">
              <div className="flex items-center gap-2 font-sans text-xs font-semibold text-[#9A7220] uppercase">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Photograph Consent &amp; Archive</span>
              </div>
              <p className="mt-2 font-sans text-sm leading-relaxed text-slate-600">
                Have authentic historical WEMA FC photographs to share, or wish to request consent
                updates or removal of a photograph? Select{' '}
                <strong>Club History &amp; Photos</strong> or{' '}
                <strong>Photo Consent / Removal Request</strong> in the form. Submissions are
                reviewed privately by WEMA FC club administrators.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            {submittedId ? (
              <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50 p-8">
                <div className="flex items-center gap-2 font-sans text-sm font-bold text-emerald-800">
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span>Message Received by WEMA FC Administration</span>
                </div>
                <p className="font-sans text-sm leading-relaxed text-emerald-900">
                  Thank you for contacting WEMA FC. Your submission has been securely recorded for
                  administrative review.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmittedId(null)}
                  className="min-h-[42px] rounded-lg bg-[#0B162C] px-4 py-2 font-sans text-sm font-semibold text-white"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="space-y-5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8"
              >
                <div className="flex items-center gap-2 font-sans text-xs font-semibold text-[#9A7220] uppercase">
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  <span>Direct Administrative Enquiry</span>
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3 font-sans text-xs text-red-800"
                  >
                    {errorMsg}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block font-sans text-xs font-semibold text-slate-700">
                      Your Name *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      maxLength={120}
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-sans text-xs font-semibold text-slate-700">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      minLength={5}
                      maxLength={200}
                      value={senderEmail}
                      onChange={(e) => setSenderEmail(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block font-sans text-xs font-semibold text-slate-700">
                      Enquiry Category *
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as ContactCategory)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                    >
                      {CONTACT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-sans text-xs font-semibold text-slate-700">
                      Subject *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={160}
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-sans text-xs font-semibold text-slate-700">
                    Message * (minimum 10 characters)
                  </label>
                  <textarea
                    rows={5}
                    required
                    minLength={10}
                    maxLength={4000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-sans text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#0B162C] px-6 py-3 font-sans text-sm font-semibold text-white transition-colors hover:bg-[#132240] disabled:opacity-60"
                >
                  <Send className="h-4 w-4 text-[#C89B3C]" aria-hidden="true" />
                  <span>{submitting ? 'Sending...' : 'Send Message to Club'}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
