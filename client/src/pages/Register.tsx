import { useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  ChevronLeft,
  Leaf,
  MapPin,
  Info,
  Lock,
  Send,
} from "lucide-react";

const ENTITY_TYPES = [
  "NGO",
  "Eco-Startup",
  "Research & Academia",
  "Government Body",
  "Student Activity",
];

const GOVERNORATES = [
  "Cairo",
  "Giza",
  "Alexandria",
  "Dakahlia",
  "Sharqia",
  "Qalyubia",
  "Kafr El-Sheikh",
  "Gharbia",
  "Monufia",
  "Beheira",
  "Ismailia",
  "Suez",
  "Damietta",
  "Fayoum",
  "Beni Suef",
  "Minya",
  "Asyut",
  "Sohag",
  "Qena",
  "Luxor",
  "Aswan",
  "Red Sea",
  "New Valley",
  "Matrouh",
  "North Sinai",
  "South Sinai",
];

// Egypt coordinates for common governorate capitals
const GOVERNORATE_COORDS: Record<string, { lat: number; lng: number }> = {
  "Cairo": { lat: 30.0444, lng: 31.2357 },
  "Giza": { lat: 30.0131, lng: 31.2089 },
  "Alexandria": { lat: 31.2001, lng: 29.9187 },
  "Dakahlia": { lat: 31.0364, lng: 31.3807 },
  "Sharqia": { lat: 30.5863, lng: 31.5021 },
  "Qalyubia": { lat: 30.2147, lng: 31.1847 },
  "Kafr El-Sheikh": { lat: 31.1107, lng: 30.9388 },
  "Gharbia": { lat: 30.8754, lng: 31.0335 },
  "Monufia": { lat: 30.4662, lng: 30.9635 },
  "Beheira": { lat: 31.0409, lng: 30.4680 },
  "Ismailia": { lat: 30.5965, lng: 32.2715 },
  "Suez": { lat: 29.9668, lng: 32.5498 },
  "Damietta": { lat: 31.4175, lng: 31.8144 },
  "Fayoum": { lat: 29.3084, lng: 30.8428 },
  "Beni Suef": { lat: 29.0661, lng: 31.0994 },
  "Minya": { lat: 28.0871, lng: 30.7618 },
  "Asyut": { lat: 27.1809, lng: 31.1837 },
  "Sohag": { lat: 26.5569, lng: 31.6948 },
  "Qena": { lat: 26.1551, lng: 32.7160 },
  "Luxor": { lat: 25.6872, lng: 32.6396 },
  "Aswan": { lat: 24.0889, lng: 32.8998 },
  "Red Sea": { lat: 27.2574, lng: 33.8129 },
  "New Valley": { lat: 25.4518, lng: 30.5362 },
  "Matrouh": { lat: 31.3543, lng: 27.2373 },
  "North Sinai": { lat: 31.0236, lng: 33.8252 },
  "South Sinai": { lat: 28.5567, lng: 33.9351 },
};

export default function Register() {
  const [, setLocation] = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Org fields
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [foundingYear, setFoundingYear] = useState("");
  const [governorate, setGovernorate] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  // Submitter fields
  const [submitterName, setSubmitterName] = useState("");
  const [submitterEmail, setSubmitterEmail] = useState("");

  // Public profile fields
  const [description, setDescription] = useState("");
  const [latestAchievements, setLatestAchievements] = useState("");
  const [website, setWebsite] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [tags, setTags] = useState("");

  // Private data fields
  const [challenges, setChallenges] = useState("");
  const [needsSupport, setNeedsSupport] = useState("");
  const [ongoingProjects, setOngoingProjects] = useState("");
  const [internalNotes, setInternalNotes] = useState("");

  const submitMutation = trpc.registration.submit.useMutation();

  const handleGovernorateChange = (gov: string) => {
    setGovernorate(gov);
    const coords = GOVERNORATE_COORDS[gov];
    if (coords) {
      setLatitude(coords.lat.toString());
      setLongitude(coords.lng.toString());
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const socialLinks: Record<string, string> = {};
      if (website) socialLinks["Website"] = website;

      await submitMutation.mutateAsync({
        org: {
          name,
          type: type as any,
          foundingYear: foundingYear ? parseInt(foundingYear) : undefined,
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
          governorate,
          submitterName: submitterName || undefined,
          submitterEmail: submitterEmail || undefined,
        },
        profile: {
          description: description || undefined,
          latestAchievements: latestAchievements || undefined,
          website: website || undefined,
          contactEmail: contactEmail || undefined,
          contactPhone: contactPhone || undefined,
          socialLinks: Object.keys(socialLinks).length > 0 ? socialLinks : undefined,
          tags: tags
            ? tags.split(",").map(t => t.trim()).filter(Boolean)
            : undefined,
        },
        privateData: {
          challenges: challenges || undefined,
          needsSupport: needsSupport || undefined,
          ongoingProjects: ongoingProjects || undefined,
          internalNotes: internalNotes || undefined,
        },
      });

      toast.success("Registration submitted successfully!");
      setSubmitted(true);
    } catch (error: any) {
      toast.error(error.message || "Failed to submit registration");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <Send className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="font-display text-xl">
              Registration Submitted!
            </CardTitle>
            <CardDescription>
              Your registration has been received and is now pending admin review.
              Once approved, your entity will appear on the interactive map.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="bg-secondary/50 rounded-lg p-4 text-sm text-card-foreground/80">
              <p className="font-medium mb-2">What happens next?</p>
              <ul className="space-y-1.5 list-disc list-inside">
                <li>Admin reviews your submission</li>
                <li>Upon approval, you'll receive a notification</li>
                <li>Your entity appears on the observatory map</li>
                <li>Your listing is valid for 1 year</li>
                <li>You'll be reminded to renew before expiry</li>
              </ul>
            </div>
            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setLocation("/")}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Back to Home
              </Button>
              <Button
                className="flex-1"
                onClick={() => setLocation("/observatory")}
              >
                Explore Map
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-card/80 backdrop-blur-xl border-b border-border/50">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/")}
            className="text-muted-foreground hover:text-card-foreground"
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Home
          </Button>
          <div className="flex items-center gap-2">
            <img
              src="/manus-storage/egyouth4climate-logo_965a1f2f.png"
              alt="EGYouth4Climate"
              className="h-7 w-7 rounded object-contain bg-white p-0.5"
            />
            <span className="font-semibold font-display text-card-foreground">
              Egypt Eco Observatory
            </span>
          </div>
        </div>
      </header>

      {/* Form */}
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold font-display text-card-foreground mb-2">
            Register Your Entity
          </h1>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Submit your organization for review. Once approved, you'll appear on
            the interactive Egypt environmental ecosystem map.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          {/* Organization Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" />
                Organization Details
              </CardTitle>
              <CardDescription>
                Core information about your entity
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Organization Name *</Label>
                  <Input
                    id="name"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Enter organization name"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>Entity Type *</Label>
                  <Select value={type} onValueChange={setType} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      {ENTITY_TYPES.map(t => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="foundingYear">Founding Year</Label>
                  <Input
                    id="foundingYear"
                    type="number"
                    min="1900"
                    max="2026"
                    value={foundingYear}
                    onChange={e => setFoundingYear(e.target.value)}
                    placeholder="e.g., 2015"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Governorate *</Label>
                  <Select value={governorate} onValueChange={handleGovernorateChange} required>
                    <SelectTrigger>
                      <SelectValue placeholder="Select governorate" />
                    </SelectTrigger>
                    <SelectContent>
                      {GOVERNORATES.map(g => (
                        <SelectItem key={g} value={g}>
                          {g}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="latitude">Latitude *</Label>
                  <Input
                    id="latitude"
                    type="number"
                    step="0.0001"
                    value={latitude}
                    onChange={e => setLatitude(e.target.value)}
                    placeholder="Auto-filled from governorate"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="longitude">Longitude *</Label>
                  <Input
                    id="longitude"
                    type="number"
                    step="0.0001"
                    value={longitude}
                    onChange={e => setLongitude(e.target.value)}
                    placeholder="Auto-filled from governorate"
                    required
                  />
                </div>
              </div>

              <Separator />

              {/* Submitter Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="submitterName">Your Name</Label>
                  <Input
                    id="submitterName"
                    value={submitterName}
                    onChange={e => setSubmitterName(e.target.value)}
                    placeholder="Representative name"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="submitterEmail">Your Email</Label>
                  <Input
                    id="submitterEmail"
                    type="email"
                    value={submitterEmail}
                    onChange={e => setSubmitterEmail(e.target.value)}
                    placeholder="For notifications"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Public Profile */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <Info className="h-5 w-5 text-primary" />
                Public Information
              </CardTitle>
              <CardDescription>
                This will be displayed on the public map
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Describe your organization's mission and activities..."
                  rows={4}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="achievements">Latest Achievements</Label>
                <Textarea
                  id="achievements"
                  value={latestAchievements}
                  onChange={e => setLatestAchievements(e.target.value)}
                  placeholder="Recent milestones and accomplishments..."
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="website">Website</Label>
                  <Input
                    id="website"
                    type="url"
                    value={website}
                    onChange={e => setWebsite(e.target.value)}
                    placeholder="https://"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactEmail">Contact Email</Label>
                  <Input
                    id="contactEmail"
                    type="email"
                    value={contactEmail}
                    onChange={e => setContactEmail(e.target.value)}
                    placeholder="contact@org.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contactPhone">Contact Phone</Label>
                  <Input
                    id="contactPhone"
                    value={contactPhone}
                    onChange={e => setContactPhone(e.target.value)}
                    placeholder="+20 XXX XXX XXXX"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="tags">Tags (comma-separated)</Label>
                <Input
                  id="tags"
                  value={tags}
                  onChange={e => setTags(e.target.value)}
                  placeholder="climate, sustainability, water, energy..."
                />
              </div>
            </CardContent>
          </Card>

          {/* Private Data */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg font-display flex items-center gap-2">
                <Lock className="h-5 w-5 text-amber-500" />
                Internal Information (Admin Only)
              </CardTitle>
              <CardDescription>
                This data is only visible to the National Committee
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="challenges">Challenges Faced</Label>
                <Textarea
                  id="challenges"
                  value={challenges}
                  onChange={e => setChallenges(e.target.value)}
                  placeholder="What challenges does your organization face?"
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="needsSupport">Needs & Support Required</Label>
                <Textarea
                  id="needsSupport"
                  value={needsSupport}
                  onChange={e => setNeedsSupport(e.target.value)}
                  placeholder="What support do you need from the ecosystem?"
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ongoingProjects">Ongoing Projects</Label>
                <Textarea
                  id="ongoingProjects"
                  value={ongoingProjects}
                  onChange={e => setOngoingProjects(e.target.value)}
                  placeholder="Current projects and initiatives..."
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="internalNotes">Internal Notes</Label>
                <Textarea
                  id="internalNotes"
                  value={internalNotes}
                  onChange={e => setInternalNotes(e.target.value)}
                  placeholder="Any additional information for the committee..."
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex justify-center">
            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting}
              className="px-8 text-base font-medium"
            >
              {isSubmitting ? "Submitting..." : "Submit Registration"}
              <Send className="h-4 w-4 ml-2" />
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
