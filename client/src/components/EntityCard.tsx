import { CATEGORY_COLORS, CATEGORY_ICONS, type MapEntity } from "./MapboxMap";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, ChevronRight } from "lucide-react";

interface EntityCardProps {
  entity: MapEntity;
  onClick: () => void;
}

export default function EntityCard({ entity, onClick }: EntityCardProps) {
  const categoryColor = CATEGORY_COLORS[entity.type] || "#6366f1";
  const categoryIcon = CATEGORY_ICONS[entity.type] || "📍";

  return (
    <Card
      className="cursor-pointer hover:bg-accent/50 transition-all duration-200 border-border/50 active:scale-[0.98]"
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <span className="text-2xl flex-shrink-0 mt-0.5">{categoryIcon}</span>
            <div className="min-w-0">
              <h3 className="font-semibold text-sm text-card-foreground truncate">
                {entity.name}
              </h3>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <Badge
                  className="text-[10px] px-1.5 py-0"
                  style={{ backgroundColor: categoryColor, color: "#fff" }}
                >
                  {entity.type}
                </Badge>
                {entity.governorate && (
                  <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                    <MapPin className="h-3 w-3" />
                    {entity.governorate}
                  </span>
                )}
              </div>
              {entity.profile?.description && (
                <p className="text-xs text-muted-foreground mt-2 line-clamp-2 leading-relaxed">
                  {entity.profile.description}
                </p>
              )}
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground/50 flex-shrink-0 mt-1" />
        </div>
      </CardContent>
    </Card>
  );
}
