import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '@/src/components/common/ErrorBoundary';
import { LoadingSkeleton } from '@/src/components/common/LoadingSkeleton';
import { PublicLayout } from '@/src/components/layout/PublicLayout';

const HomePage = lazy(() => import('@/src/pages/HomePage'));
const TrophiesPage = lazy(() => import('@/src/pages/TrophiesPage'));
const HistoryPage = lazy(() => import('@/src/pages/HistoryPage'));
const TeamsPage = lazy(() => import('@/src/pages/TeamsPage'));
const HallOfFamePage = lazy(() => import('@/src/pages/HallOfFamePage'));
const FixturesPage = lazy(() => import('@/src/pages/FixturesPage'));
const CalendarPage = lazy(() => import('@/src/pages/CalendarPage'));
const SeasonsPage = lazy(() =>
  import('@/src/pages/FixturesPage').then((mod) => ({ default: mod.SeasonsPage })),
);
const MediaCentrePage = lazy(() => import('@/src/pages/MediaCentrePage'));
const NewsPage = lazy(() => import('@/src/pages/NewsPage'));
const AboutPage = lazy(() =>
  import('@/src/pages/ClubInfoPages').then((mod) => ({ default: mod.AboutPage })),
);
const ManagementPage = lazy(() =>
  import('@/src/pages/ClubInfoPages').then((mod) => ({ default: mod.ManagementPage })),
);
const CommunityPage = lazy(() =>
  import('@/src/pages/ClubInfoPages').then((mod) => ({ default: mod.CommunityPage })),
);
const SponsorsPage = lazy(() =>
  import('@/src/pages/ClubInfoPages').then((mod) => ({ default: mod.SponsorsPage })),
);
const ContactPage = lazy(() => import('@/src/pages/ContactPage'));
const AdminPortalPage = lazy(() => import('@/src/pages/AdminPortalPage'));
const PageShell = lazy(() => import('@/src/pages/PageShell'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <ErrorBoundary>
        <PublicLayout>
          <Suspense fallback={<LoadingSkeleton />}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/trophies" element={<TrophiesPage />} />
              <Route path="/teams" element={<TeamsPage />} />
              <Route path="/fixtures" element={<FixturesPage />} />
              <Route path="/calendar" element={<CalendarPage />} />
              <Route path="/seasons" element={<SeasonsPage />} />
              <Route path="/media" element={<MediaCentrePage />} />
              <Route path="/news" element={<NewsPage />} />
              <Route path="/hall-of-fame" element={<HallOfFamePage />} />
              <Route path="/community" element={<CommunityPage />} />
              <Route path="/management" element={<ManagementPage />} />
              <Route path="/sponsors" element={<SponsorsPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route
                path="/privacy"
                element={
                  <PageShell
                    title="Privacy Policy"
                    kicker="Data Protection"
                    description="How WEMA FC protects supporter, visitor, and player information."
                    isLegal="privacy"
                  />
                }
              />
              <Route
                path="/terms"
                element={
                  <PageShell
                    title="Terms & Conditions"
                    kicker="Portal Governance"
                    description="Guidelines governing the use of the WEMA FC official digital portal."
                    isLegal="terms"
                  />
                }
              />
              <Route path="/admin" element={<AdminPortalPage />} />
              <Route
                path="*"
                element={
                  <PageShell
                    title="Page Not Found"
                    kicker="404"
                    description="The page you requested could not be found on the WEMA FC portal."
                    isNotFound
                    noticeTitle="This Page Does Not Exist"
                    noticeDescription="Use the navigation menu above or return to the WEMA FC homepage."
                  />
                }
              />
            </Routes>
          </Suspense>
        </PublicLayout>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
