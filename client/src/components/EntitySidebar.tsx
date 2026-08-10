import { CATEGORY_COLORS, CATEGORY_ICONS, type MapEntity } from "./MapboxMap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  X,
  Globe,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Trophy,
  ExternalLink,
} from "lucide-react";

interface EntitySidebarProps {
  entity: MapEntity;
  onClose: () => void;
}

export default function EntitySidebar({ entity, onClose }: EntitySidebarProps) {
  const categoryColor = CATEGORY_COLORS[entity.type] || "#6366f1";
  const categoryIcon = CATEGORY_ICONS[entity.type] || "📍";

  return (
    <div className="h-full flex flex-col bg-card/95 backdrop-blur-xl border-l border-border overflow-y-auto">
      {/* Header */}
      <div className="p-5 flex-shrink-0">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{categoryIcon}</span>
            <div>
              <h2 className="text-lg font-bold text-card-foreground font-display leading-tight">
                {entity.name}
              </h2>
              <Badge
                className="mt-1 text-xs font-medium"
                style={{
                  backgroundColor: categoryColor,
                  color: "#fff",
                }}
              >
                {entity.type}
              </Badge>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-8 w-8 text-muted-foreground hover:text-card-foreground"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <Separator className="mb-4" />
      </div>

      {/* Details */}
      <div className="px-5 pb-5 space-y-5 flex-1 overflow-y-auto">
        {/* Location */}
        {entity.governorate && (
          <div className="flex items-center gap-3 text-sm">
            <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            <span className="text-card-foreground/80">
              {entity.governorate} Governorate, Egypt
            </span>
          </div>
        )}

        {/* Founding Year */}
        {entity.foundingYear && (
          <div className="flex items-center gap-3 text-sm">
            <Calendar className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            <span className="text-card-foreground/80">
              Founded in {entity.foundingYear}
            </span>
          </div>
        )}

        {/* Coordinates */}
        <div className="flex items-center gap-3 text-sm">
          <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          <span className="text-card-foreground/60 text-xs font-mono">
            {entity.latitude.toFixed(4)}, {entity.longitude.toFixed(4)}
          </span>
        </div>

        {/* Description */}
        {entity.profile?.description && (
          <div>
            <h3 className="text-sm font-semibold text-card-foreground/90 mb-2">
              About
            </h3>
            <p className="text-sm text-card-foreground/70 leading-relaxed">
              {entity.profile.description}
            </p>
          </div>
        )}

        {/* Latest Achievements */}
        {entity.profile?.latestAchievements && (
          <div>
            <h3 className="text-sm font-semibold text-card-foreground/90 mb-2 flex items-center gap-2">
              <Trophy className="h-4 w-4" />
              Latest Achievements
            </h3>
            <p className="text-sm text-card-foreground/70 leading-relaxed">
              {entity.profile.latestAchievements}
            </p>
          </div>
        )}

        {/* Tags */}
        {entity.profile?.tags && entity.profile.tags.length > 0 && (
          <div>
            <h3 className="text-sm font-semibold text-card-foreground/90 mb-2">
              Tags
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {entity.profile.tags.map((tag, i) => (
                <Badge key={i} variant="secondary" className="text-xs">
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <Separator />

        {/* Contact Info */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-card-foreground/90">
            Contact
          </h3>

          {entity.profile?.website && (
            <a
              href={entity.profile.website}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 text-sm text-card-foreground/70 hover:text-primary transition-colors"
            >
              <Globe className="h-4 w-4 flex-shrink-0" />
              <span className="truncate">{entity.profile.website.replace(/^https?:\/\//, "")}</span>
              <ExternalLink className="h-3 w-3 ml-auto flex-shrink-0 opacity-50" />
            </a>
          )}

          {entity.profile?.contactEmail && (
            <a
              href={`mailto:${entity.profile.contactEmail}`}
              className="flex items-center gap-3 text-sm text-card-foreground/70 hover:text-primary transition-colors"
            >
              <Mail className="h-4 w-4 flex-shrink-0" />
              <span className="truncate">{entity.profile.contactEmail}</span>
            </a>
          )}

          {entity.profile?.contactPhone && (
            <a
              href={`tel:${entity.profile.contactPhone}`}
              className="flex items-center gap-3 text-sm text-card-foreground/70 hover:text-primary transition-colors"
            >
              <Phone className="h-4 w-4 flex-shrink-0" />
              <span>{entity.profile.contactPhone}</span>
            </a>
          )}

          {!entity.profile?.website &&
            !entity.profile?.contactEmail &&
            !entity.profile?.contactPhone && (
              <p className="text-sm text-muted-foreground">
                Contact information not available
              </p>
            )}
        </div>

        {/* Social Links */}
        {entity.profile?.socialLinks &&
          Object.keys(entity.profile.socialLinks).length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-card-foreground/90 mb-2">
                Social Media
              </h3>
              <div className="flex flex-wrap gap-2">
                {Object.entries(entity.profile.socialLinks).map(
                  ([platform, url]) => (
                    <a
                      key={platform}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-xs bg-secondary px-3 py-1.5 rounded-full text-card-foreground/80 hover:bg-accent transition-colors"
                    >
                      <ExternalLink className="h-3 w-3" />
                      {platform}
                    </a>
                  )
                )}
              </div>
            </div>
          )}
      </div>
    </div>
  );
}
