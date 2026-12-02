import { Award, MapPin, ShieldCheck, Users } from 'lucide-react';
import { useClubBranding } from '@/src/contexts/ClubBrandingContext';
import { CLUB_IDENTITY } from '@/src/types/club';
import { ClubCrest } from '@/src/components/common/ClubCrest';
import { ManagedImage } from '@/src/components/common/ManagedImage';
import { PageMeta } from '@/src/components/common/PageMeta';
import { PublicPageHero } from '@/src/components/common/PublicPageHero';
import { SectionHeader } from '@/src/components/common/SectionHeader';
import { StatusNotice } from '@/src/components/common/StatusNotice';

export function AboutPage() {
  const { settings, heroMedia, mediaMap } = useClubBranding();
  const altLogos = (settings.altLogoMediaIds || [])
    .map((id) => mediaMap[id])
    .filter((item): item is NonNullable<typeof item> => Boolean(item?.url));

  return (
    <>
      <PageMeta
        title="About WEMA FC"
        description="Official identity, heritage since 2010, and football purpose of WEMA FC in Benane Town, Garissa County, Kenya."
      />
      <PublicPageHero
        kicker={`Club Identity · Est. ${settings.establishedYear || CLUB_IDENTITY.establishedYear}`}
        title={`About ${settings.officialName || CLUB_IDENTITY.officialName}`}
        description={settings.primaryTagline || CLUB_IDENTITY.primaryTagline}
      />

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-6">
              <div className="flex items-center gap-4">
                <ClubCrest size={56} />
                <div>
                  <p className="font-sans text-xs font-semibold text-[#9A7220] uppercase">
                    {settings.secondaryIdentity}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1.5 font-sans text-sm text-slate-600">
                    <MapPin className="h-4 w-4 text-[#9A7220]" aria-hidden="true" />
                    <span>{settings.location}</span>
                  </p>
                </div>
              </div>

              <h2 className="type-section-title uppercase text-[#0B162C]">
                Football Heritage Rooted in Community
              </h2>
              <p className="font-sans text-base leading-relaxed text-slate-700">
                Established in {settings.establishedYear || 2010} in{' '}
                {settings.location || CLUB_IDENTITY.location}, WEMA FC exists to unite players,
                supporters, and families through disciplined football and lasting pride.
              </p>
              <p className="font-sans text-base leading-relaxed text-slate-700">
                Every photograph, player profile, trophy record, and historical milestone showcased
                on this portal is curated and verified by WEMA FC administrators so future
                generations inherit an authentic record of the club.
              </p>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200 lg:col-span-6">
              <ManagedImage
                src={heroMedia?.url || null}
                alt={heroMedia?.altText || 'Official WEMA FC photograph'}
                focalX={heroMedia?.focalX}
                focalY={heroMedia?.focalY}
                aspectClassName="aspect-[16/10]"
                fallbackTitle="Official WEMA FC Photograph"
                fallbackSubtitle="Upload and assign an official club team photograph in the Admin Media Library."
                caption={heroMedia?.caption}
              />
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                Icon: Award,
                title: 'Sporting Discipline',
                body: 'Honest competition, team spirit, and continuous development across senior and youth ranks.',
              },
              {
                Icon: Users,
                title: 'Community Ownership',
                body: 'Anchored in Benane Town and Garissa County, standing alongside supporters and local families.',
              },
              {
                Icon: ShieldCheck,
                title: 'Archival Accuracy',
                body: 'Preserving real WEMA FC photographs, real honours, and verified club milestones without fabrication.',
              },
            ].map(({ Icon, title, body }) => (
              <div
                key={title}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-6"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B162C] text-[#C89B3C]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="type-card-title mt-4 uppercase text-[#0B162C]">{title}</h3>
                <p className="mt-2 font-sans text-sm leading-relaxed text-slate-600">{body}</p>
              </div>
            ))}
          </div>

          {altLogos.length > 0 && (
            <div className="border-t border-slate-200 pt-10">
              <SectionHeader
                kicker="Club Identity Marks"
                title="Alternative Crests & Official Badges"
                subtitle="Verified secondary marks and commemorative variations maintained by WEMA FC branding administration."
              />
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {altLogos.map((logo) => (
                  <div
                    key={logo.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-[#0B162C] p-6 text-white"
                  >
                    <div className="flex aspect-4/3 items-center justify-center rounded-lg bg-white/5 p-4">
                      <img
                        src={logo.url}
                        alt={logo.altText || logo.title}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <p className="mt-3 font-sans text-sm font-semibold text-white">{logo.title}</p>
                    {logo.caption && (
                      <p className="mt-1 font-sans text-xs text-slate-300">{logo.caption}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export function ManagementPage() {
  const { publishedMedia } = useClubBranding();
  const mgmtPhotos = publishedMedia.filter(
    (m) => m.category === 'Club management' || m.category === 'Coaching staff',
  );

  return (
    <>
      <PageMeta
        title="Club Management"
        description="Verified leadership, administration, and coaching stewardship of WEMA FC."
      />
      <PublicPageHero
        kicker="Leadership & Governance"
        title="Club Management"
        description="WEMA FC leadership and technical governance records. Officials and leadership details are published strictly upon verification."
      />

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Governance"
            title="Leadership & Technical Stewardship"
            subtitle="Photographs and verified biographies of club officials and coaching leadership appear here once confirmed."
          />

          {mgmtPhotos.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {mgmtPhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC]"
                >
                  <ManagedImage
                    src={photo.url}
                    alt={photo.altText}
                    focalX={photo.focalX}
                    focalY={photo.focalY}
                    cropAspect={photo.cropAspect}
                    caption={photo.caption || photo.title}
                    photoDate={photo.photoDate}
                  />
                </div>
              ))}
            </div>
          ) : (
            <StatusNotice
              title="Club Leadership Records Pending Confirmation"
              description="WEMA FC does not publish invented names or unconfirmed leadership titles. Administrators can upload verified leadership and coaching photographs via the Club Media Library."
              actionLabel="Submit Verified Information"
              actionTo="/contact"
            />
          )}
        </div>
      </section>
    </>
  );
}

export function CommunityPage() {
  const { publishedMedia } = useClubBranding();
  const communityPhotos = publishedMedia.filter(
    (m) => m.category === 'Supporters and community',
  );

  return (
    <>
      <PageMeta
        title="Community & Supporters"
        description="WEMA FC supporters, Benane Town events, and local community initiatives."
      />
      <PublicPageHero
        kicker="Benane Town & Garissa County"
        title="Community & Supporters"
        description="Celebrating the supporters, families, and community events behind WEMA FC with full respect for participant consent."
      />

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Supporter Gallery"
            title="Standing Behind WEMA FC"
            subtitle="Matchday supporters, community gatherings, and youth initiatives published with verified consent."
          />

          {communityPhotos.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {communityPhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC]"
                >
                  <ManagedImage
                    src={photo.url}
                    alt={photo.altText}
                    focalX={photo.focalX}
                    focalY={photo.focalY}
                    cropAspect={photo.cropAspect}
                    caption={photo.caption || photo.title}
                    photoDate={photo.photoDate}
                  />
                </div>
              ))}
            </div>
          ) : (
            <StatusNotice
              title="Community Photographs Awaiting Upload"
              description="Verified photographs of supporters and community programmes can be uploaded in the Media Library under Supporters and community. Need a photo updated or removed? Reach out via Contact."
              actionLabel="Photo Consent & Contact"
              actionTo="/contact"
            />
          )}
        </div>
      </section>
    </>
  );
}

export function SponsorsPage() {
  const { publishedMedia } = useClubBranding();
  const sponsorPhotos = publishedMedia.filter((m) => m.category === 'Sponsors and partners');

  return (
    <>
      <PageMeta
        title="Sponsors & Partners"
        description="Officially confirmed sponsors and community partners supporting WEMA FC."
      />
      <PublicPageHero
        kicker="Official Partnerships"
        title="Sponsors & Partners"
        description="Organizations and community partners officially supporting WEMA FC's sporting mission."
      />

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6 lg:px-8">
          {sponsorPhotos.length > 0 ? (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {sponsorPhotos.map((photo) => (
                <div
                  key={photo.id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-[#F8FAFC]"
                >
                  <ManagedImage
                    src={photo.url}
                    alt={photo.altText}
                    focalX={photo.focalX}
                    focalY={photo.focalY}
                    cropAspect={photo.cropAspect}
                    caption={photo.caption || photo.title}
                    photoDate={photo.photoDate}
                  />
                </div>
              ))}
            </div>
          ) : (
            <StatusNotice
              title="Confirmed Partners Will Appear Here"
              description="WEMA FC lists only officially confirmed sponsors and partners. Organizations wishing to collaborate with the club in Benane Town and Garissa County are welcome to contact club administration."
              actionLabel="Partner With WEMA FC"
              actionTo="/contact"
            />
          )}
        </div>
      </section>
    </>
  );
}
