import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { motion } from "framer-motion";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import GamemodesPage from "@/pages/GamemodesPage";
import StorePage from "@/pages/StorePage";
import StaffPage from "@/pages/StaffPage";
import VotePage from "@/pages/VotePage";
import AnnouncementsPage from "@/pages/AnnouncementsPage";
import AdminPage from "@/pages/AdminPage";
import FaqPage from "@/pages/FaqPage";
import MaintenancePage from "@/pages/MaintenancePage";
import StaffApplyPage from "@/pages/StaffApplyPage";
import BuilderApplyPage from "@/pages/BuilderApplyPage";
import DeveloperApplyPage from "@/pages/DeveloperApplyPage";
import ApplyPage from "@/pages/ApplyPage";
import RulesPage from "@/pages/RulesPage";
import BanAppealPage from "@/pages/BanAppealPage";
import PartnersPage from "@/pages/PartnersPage";
import TierTestPage from "@/pages/TierTestPage";
import SupportPage from "@/pages/SupportPage";
import MuteAppealPage from "@/pages/MuteAppealPage";
import ReportPlayerPage from "@/pages/ReportPlayerPage";
import SuggestionPage from "@/pages/SuggestionPage";
import FeedbackPage from "@/pages/FeedbackPage";
import { ProfilePage } from "@/pages/ProfilePage";
import LinkPage from "@/pages/LinkPage";
import { PlayerAuthProvider } from "@/contexts/PlayerAuthContext";
import { ServerSettingsProvider, useServerSettings } from "@/contexts/ServerSettingsContext";
import { CartProvider } from "@/contexts/CartContext";
import { BannerBar } from "@/components/BannerBar";
import { CartDrawer } from "@/components/CartDrawer";

const queryClient = new QueryClient();

function AnimatedRoutes() {
  const [location] = useLocation();
  const { maintenanceMode } = useServerSettings();

  if (maintenanceMode && !location.startsWith("/admin")) {
    return <MaintenancePage />;
  }

  return (
    <>
      {location !== "/" && <BannerBar />}
      <motion.div
        key={location}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
        className="min-h-screen flex flex-col"
      >
        <Switch location={location}>
          <Route path="/" component={Home} />
          <Route path="/gamemodes" component={GamemodesPage} />
          <Route path="/store" component={StorePage} />
          <Route path="/staff" component={StaffPage} />
          <Route path="/vote" component={VotePage} />
          <Route path="/announcements" component={AnnouncementsPage} />
          <Route path="/faq" component={FaqPage} />
          <Route path="/rules" component={RulesPage} />
          <Route path="/staff-apply" component={StaffApplyPage} />
          <Route path="/builder-apply" component={BuilderApplyPage} />
          <Route path="/developer-apply" component={DeveloperApplyPage} />
          <Route path="/apply" component={ApplyPage} />
          <Route path="/support" component={SupportPage} />
          <Route path="/mute-appeal" component={MuteAppealPage} />
          <Route path="/report-player" component={ReportPlayerPage} />
          <Route path="/suggestion" component={SuggestionPage} />
          <Route path="/feedback" component={FeedbackPage} />
          <Route path="/ban-appeal" component={BanAppealPage} />
          <Route path="/partners" component={PartnersPage} />
          <Route path="/tier-test" component={TierTestPage} />
          <Route path="/profile" component={ProfilePage} />
          <Route path="/link" component={LinkPage} />
          <Route path="/admin" component={AdminPage} />
          <Route component={NotFound} />
        </Switch>
        <CartDrawer />
      </motion.div>
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ServerSettingsProvider>
        <CartProvider>
        <PlayerAuthProvider>
          <TooltipProvider>
            <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
              <AnimatedRoutes />
            </WouterRouter>
            <Toaster />
          </TooltipProvider>
        </PlayerAuthProvider>
        </CartProvider>
      </ServerSettingsProvider>
    </QueryClientProvider>
  );
}

export default App;
