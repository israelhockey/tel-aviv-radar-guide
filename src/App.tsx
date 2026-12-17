import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Now from "./pages/Now";
import Live from "./pages/Live";
import WhatsOn from "./pages/WhatsOn";
import News from "./pages/News";
import Beach from "./pages/Beach";
import Food from "./pages/Food";
import Shabbat from "./pages/Shabbat";
import GettingAround from "./pages/GettingAround";
import Guide from "./pages/Guide";
import CinemaPage from "./pages/CinemaPage";
import Magazine from "./pages/Magazine";
import ArticlePage from "./pages/ArticlePage";
import PlacePage from "./pages/PlacePage";
import { Hotels, HotelPage } from "./pages/Hotels";
import { Walks, WalkPage } from "./pages/Walks";
import EventPage from "./pages/EventPage";
import AreaPage from "./pages/Area";
import About from "./pages/About";
import Search from "./pages/Search";
import Nightlife from "./pages/Nightlife";
import Check from "./pages/Check";
import Report from "./pages/Report";
import Manage from "./pages/Manage";
import ConstructionReport from "./pages/ConstructionReport";
import ThisWeek from "./pages/ThisWeek";
import HealthAdmin from "./pages/admin/HealthAdmin";
import Compare from "./pages/Compare";
import NoiseRules from "./pages/NoiseRules";
import Street from "./pages/Street";
import { ScrollToTop } from "./components/site/ScrollToTop";
import { AnalyticsNotice, AnalyticsTracker } from "./components/site/Analytics";
import Jobs from "./pages/Jobs";
import Weekend from "./pages/Weekend";
import { I18nProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import Category from "./pages/Category";
import Post from "./pages/Post";
import Submit from "./pages/Submit";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import AdminOverview from "./pages/admin/AdminOverview";
import ImportCenter from "./pages/admin/ImportCenter";
import ReviewQueue from "./pages/admin/ReviewQueue";
import ContentAdmin from "./pages/admin/ContentAdmin";
import NewsletterAdmin from "./pages/admin/NewsletterAdmin";
import SourcesAdmin from "./pages/admin/SourcesAdmin";
import SignupsAdmin from "./pages/admin/SignupsAdmin";
import Newsletter from "./pages/Newsletter";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: true, retry: 2 } },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <I18nProvider>
    <ThemeProvider>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <ScrollToTop />
        <AnalyticsTracker />
        <AnalyticsNotice />
        <Routes>
          <Route path="/" element={<Now />} />
          <Route path="/live" element={<Live />} />
          <Route path="/news" element={<News />} />
          <Route path="/beach" element={<Beach />} />
          <Route path="/events" element={<WhatsOn key="events" />} />
          <Route path="/food" element={<Food />} />
          <Route path="/shabbat" element={<Shabbat />} />
          <Route path="/getting-around" element={<GettingAround />} />
          <Route path="/guide" element={<Guide />} />
          <Route path="/cinema" element={<CinemaPage />} />
          <Route path="/magazine" element={<Magazine />} />
          <Route path="/magazine/:slug" element={<ArticlePage />} />
          <Route path="/place/:slug" element={<PlacePage />} />
          <Route path="/hotels" element={<Hotels />} />
          <Route path="/walks" element={<Walks />} />
          <Route path="/jobs" element={<Jobs />} />
          <Route path="/walks/:slug" element={<WalkPage />} />
          <Route path="/hotel/:id" element={<HotelPage />} />
          <Route path="/about" element={<About />} />
          <Route path="/search" element={<Search />} />
          <Route path="/check" element={<Check />} />
          <Route path="/report" element={<Report />} />
          <Route path="/manage" element={<Manage />} />
          <Route path="/this-week" element={<ThisWeek />} />
          <Route path="/construction-report" element={<ConstructionReport />} />
          <Route path="/construction-report/:hood" element={<ConstructionReport />} />
          <Route path="/construction-report/:hood/:month" element={<ConstructionReport />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/construction-noise-rules" element={<NoiseRules />} />
          <Route path="/street" element={<Street />} />
          <Route path="/street/:slug" element={<Street />} />
          <Route path="/he/street/:slug" element={<Street />} />
          <Route path="/privacy" element={<About />} />
          <Route path="/event/:slug" element={<EventPage />} />
          <Route path="/area" element={<AreaPage />} />
          <Route path="/area/:hood" element={<AreaPage />} />
          <Route path="/area/:hood/:kind" element={<AreaPage />} />
          <Route path="/eat/:craving" element={<AreaPage />} />
          <Route path="/nightlife" element={<Nightlife />} />
          <Route path="/business" element={<Category />} />
          <Route path="/weekend" element={<Weekend />} />
          <Route path="/free" element={<WhatsOn key="free" />} />
          <Route path="/newsletter" element={<Newsletter />} />
          <Route path="/post/:slug" element={<Post />} />
          <Route path="/submit" element={<Submit />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/admin" element={<AdminOverview />} />
          <Route path="/admin/import" element={<ImportCenter />} />
          <Route path="/admin/queue" element={<ReviewQueue />} />
          <Route path="/admin/content" element={<ContentAdmin />} />
          <Route path="/admin/newsletter" element={<NewsletterAdmin />} />
          <Route path="/admin/sources" element={<SourcesAdmin />} />
          <Route path="/admin/signups" element={<SignupsAdmin />} />
          <Route path="/admin/health" element={<HealthAdmin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
    </ThemeProvider>
    </I18nProvider>
  </QueryClientProvider>
);

export default App;
