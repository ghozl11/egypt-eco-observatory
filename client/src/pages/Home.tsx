import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import {
  ArrowRight,
  MapPin,
  TreePine,
  FlaskConical,
  Building2,
  GraduationCap,
  Rocket,
  Heart,
  Globe,
  BarChart3,
  CalendarClock,
  Shield,
} from "lucide-react";
import { useLocation } from "wouter";

const CATEGORY_FEATURES = [
  {
    icon: Heart,
    title: "NGOs",
    color: "#22c55e",
    description: "Non-profit organizations driving environmental change across Egypt",
  },
  {
    icon: Rocket,
    title: "Eco-Startups",
    color: "#3b82f6",
    description: "Innovative businesses building sustainable solutions",
  },
  {
    icon: FlaskConical,
    title: "Research & Academia",
    color: "#a855f7",
    description: "Universities and research institutions leading climate science",
  },
  {
    icon: Building2,
    title: "Government Bodies",
    color: "#f59e0b",
    description: "Public institutions shaping environmental policy",
  },
  {
    icon: GraduationCap,
    title: "Student Activities",
    color: "#f97316",
    description: "Youth-led initiatives and university environmental clubs",
  },
];

export default function Home() {
  const [, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const { data: stats } = trpc.organizations.stats.useQuery();

  return (
    <div className="min-h-screen flex flex-col bg-background overflow-hidden">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 px-6 py-4 flex items-center justify-between bg-background/60 backdrop-blur-xl border-b border-border/30">
        <div className="flex items-center gap-3">
          <img
            src="/manus-storage/egyouth4climate-logo_965a1f2f.png"
            alt="EGYouth4Climate - National Committee"
            className="h-8 w-8 rounded-lg object-contain bg-white p-0.5"
          />
          <span className="font-display font-bold text-lg text-foreground">
            Egypt Eco Observatory
          </span>
          <span className="hidden sm:inline text-xs text-white/40 font-light ml-2">
            National Committee Initiative
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            onClick={() => setLocation("/observatory")}
            className="text-muted-foreground hover:text-foreground"
          >
            Explore Map
          </Button>
          <Button
            onClick={() => setLocation("/register")}
            className="bg-gradient-to-r from-violet-600 to-teal-500 text-white border-0 hover:opacity-90 transition-opacity"
          >
            Register Entity
          </Button>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative flex-1 flex items-end">
        {/* Gradient background */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#1a0b2e] via-[#0d1f3c] to-[#0a2f2e]" />
        {/* Radial glow */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] rounded-full bg-gradient-to-r from-violet-600/20 to-teal-400/20 blur-3xl" />

        {/* Content */}
        <div className="relative w-full px-8 md:px-16 lg:px-24 pb-16 pt-32">
          {/* Subtitle - upper right with logo */}
          <div className="absolute top-28 right-8 md:right-16 lg:right-24 text-right flex flex-col items-end gap-3">
            <img
              src="/manus-storage/egyouth4climate-logo_965a1f2f.png"
              alt="EGYouth4Climate - National Committee"
              className="h-14 w-14 md:h-20 md:w-20 rounded-xl object-contain bg-white/90 p-1 shadow-lg shadow-violet-500/10"
            />
            <div>
              <p className="text-xs md:text-sm text-white/50 font-light tracking-wide uppercase">
                Mapping Egypt's Environmental Ecosystem
              </p>
              <p className="text-xs text-white/30 mt-1">
                National Climate Committee Initiative
              </p>
            </div>
          </div>

          {/* Main title - bottom left */}
          <div className="max-w-3xl">
            <h1 className="font-display text-5xl md:text-7xl lg:text-8xl font-bold text-white leading-[0.95] mb-6">
              Egypt's Green
              <br />
              Ecosystem
              <br />
              <span className="bg-gradient-to-r from-violet-400 to-teal-300 bg-clip-text text-transparent">
                Mapped.
              </span>
            </h1>
            <p className="text-lg md:text-xl text-white/60 font-light max-w-lg mb-8">
              Discover NGOs, startups, research institutions, government bodies,
              and student activities driving environmental sustainability across Egypt.
            </p>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center gap-4">
              <Button
                size="lg"
                onClick={() => setLocation("/observatory")}
                className="h-12 px-8 text-base bg-gradient-to-r from-violet-600 to-teal-500 text-white border-0 hover:opacity-90 transition-all hover:shadow-lg hover:shadow-violet-500/20"
              >
                <MapPin className="h-5 w-5 mr-2" />
                Explore the Map
              </Button>
              <Button
                size="lg"
                variant="outline"
                onClick={() => setLocation("/register")}
                className="h-12 px-8 text-base border-white/20 text-white hover:bg-white/10 hover:text-white"
              >
                Register Your Entity
                <ArrowRight className="h-5 w-5 ml-2" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Counter */}
      <section className="relative py-16 px-8 md:px-16 lg:px-24 bg-card/50 border-t border-border/30">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 max-w-6xl mx-auto">
          <div className="text-center">
            <div className="text-4xl md:text-5xl font-bold font-display text-white mb-2">
              {stats?.total ?? 0}
            </div>
            <p className="text-sm text-muted-foreground">Total Entities</p>
          </div>
          <div className="text-center">
            <div className="text-4xl md:text-5xl font-bold font-display text-violet-400 mb-2">
              {Object.keys(stats?.byType ?? {}).length}
            </div>
            <p className="text-sm text-muted-foreground">Categories</p>
          </div>
          <div className="text-center">
            <div className="text-4xl md:text-5xl font-bold font-display text-teal-400 mb-2">
              {Object.keys(stats?.byGovernorate ?? {}).length}
            </div>
            <p className="text-sm text-muted-foreground">Governorates</p>
          </div>
          <div className="text-center">
            <div className="text-4xl md:text-5xl font-bold font-display text-emerald-400 mb-2">
              1yr
            </div>
            <p className="text-sm text-muted-foreground">Listing Validity</p>
          </div>
        </div>
      </section>

      {/* Categories Section */}
      <section className="py-20 px-8 md:px-16 lg:px-24">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl md:text-4xl font-bold font-display text-white mb-4">
              Five Pillars of Change
            </h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              The Egyptian environmental ecosystem spans five distinct categories,
              each playing a vital role in our collective sustainability journey.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CATEGORY_FEATURES.map((feature, i) => (
              <div
                key={feature.title}
                className="group p-6 rounded-2xl border border-border/50 bg-card/30 backdrop-blur-sm hover:bg-card/60 hover:border-primary/30 transition-all duration-300"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center mb-4"
                  style={{ backgroundColor: `${feature.color}20` }}
                >
                  <feature.icon className="h-6 w-6" style={{ color: feature.color }} />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2 font-display">
                  {feature.title}
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}

            {/* Extra card */}
            <div className="p-6 rounded-2xl border border-border/50 bg-gradient-to-br from-violet-900/20 to-teal-900/20 backdrop-blur-sm">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center mb-4 bg-white/5">
                <BarChart3 className="h-6 w-6 text-white/60" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2 font-display">
                & More
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                New entities are continuously added as the ecosystem grows. Register
                yours to be part of the map.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* How it Works */}
      <section className="py-20 px-8 md:px-16 lg:px-24 bg-secondary/20">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold font-display text-white text-center mb-12">
            How It Works
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-violet-600 to-violet-500 flex items-center justify-center mx-auto mb-4 text-xl font-bold text-white">
                1
              </div>
              <h3 className="font-semibold text-white mb-2">Submit Your Entity</h3>
              <p className="text-sm text-muted-foreground">
                Fill out the registration form with your organization details,
                location, and public information.
              </p>
            </div>
            <div className="text-center">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-indigo-600 to-indigo-500 flex items-center justify-center mx-auto mb-4 text-xl font-bold text-white">
                2
              </div>
              <h3 className="font-semibold text-white mb-2">Admin Review</h3>
              <p className="text-sm text-muted-foreground">
                The National Committee reviews your submission. Upon approval,
                you'll receive a notification.
              </p>
            </div>
            <div className="text-center">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-teal-600 to-teal-500 flex items-center justify-center mx-auto mb-4 text-xl font-bold text-white">
                3
              </div>
              <h3 className="font-semibold text-white mb-2">Go Live on the Map</h3>
              <p className="text-sm text-muted-foreground">
                Your entity appears on the interactive map with a listing valid
                for one year, renewable annually.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-8 md:px-16 lg:px-24">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="flex items-start gap-4">
            <Shield className="h-6 w-6 text-teal-400 flex-shrink-0 mt-1" />
            <div>
              <h3 className="font-semibold text-white mb-1">Verified Listings</h3>
              <p className="text-sm text-muted-foreground">
                Every entity is reviewed and approved by the National Committee
                before appearing on the map.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <CalendarClock className="h-6 w-6 text-violet-400 flex-shrink-0 mt-1" />
            <div>
              <h3 className="font-semibold text-white mb-1">Annual Renewal</h3>
              <p className="text-sm text-muted-foreground">
                Automated reminders ensure listings stay current. Entities are
                prompted to renew before expiry.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-4">
            <TreePine className="h-6 w-6 text-emerald-400 flex-shrink-0 mt-1" />
            <div>
              <h3 className="font-semibold text-white mb-1">Ecosystem Growth</h3>
              <p className="text-sm text-muted-foreground">
                Analytics track ecosystem growth across categories,
                governorates, and time periods.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Footer */}
      <section className="py-20 px-8 md:px-16 lg:px-24 text-center">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold font-display text-white mb-4">
            Ready to Join the Map?
          </h2>
          <p className="text-muted-foreground mb-8">
            Be part of Egypt's growing environmental ecosystem. Register your
            organization today and connect with like-minded entities across the country.
          </p>
          <Button
            size="lg"
            onClick={() => setLocation("/register")}
            className="h-14 px-10 text-lg bg-gradient-to-r from-violet-600 to-teal-500 text-white border-0 hover:opacity-90 transition-all hover:shadow-lg hover:shadow-violet-500/20"
          >
            Register Your Entity
            <ArrowRight className="h-5 w-5 ml-2" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-8 md:px-16 lg:px-24 border-t border-border/30">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <div className="flex items-center gap-3">
            <img
              src="/manus-storage/egyouth4climate-logo_965a1f2f.png"
              alt="EGYouth4Climate"
              className="h-6 w-6 rounded object-contain bg-white p-0.5"
            />
            <span>Egypt Climate & Environmental Ecosystem Observatory</span>
            <span className="hidden md:inline text-white/30">|</span>
            <span className="hidden md:inline text-white/30 text-xs">
              EGYouth4Climate National Committee
            </span>
          </div>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}
