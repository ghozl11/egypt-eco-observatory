import { useState, useMemo, useCallback } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import MapboxMap, { type MapEntity, CATEGORY_COLORS } from "@/components/MapboxMap";
import EntitySidebar from "@/components/EntitySidebar";
import FilterControls from "@/components/FilterControls";
import EntityCard from "@/components/EntityCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, Layers, Leaf } from "lucide-react";

export default function Observatory() {
  const [, setLocation] = useLocation();
  const { data: organizations, isLoading } = trpc.organizations.list.useQuery();

  const [selectedEntity, setSelectedEntity] = useState<MapEntity | null>(null);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);
  const [filterType, setFilterType] = useState("All Types");
  const [filterGovernorate, setFilterGovernorate] = useState("All Governorates");
  const [filterKeyword, setFilterKeyword] = useState("");

  const entities: MapEntity[] = useMemo(() => {
    if (!organizations) return [];
    return organizations
      .filter(o => o.latitude && o.longitude)
      .map(o => ({
        id: o.id,
        name: o.name,
        type: o.type,
        latitude: o.latitude!,
        longitude: o.longitude!,
        governorate: o.governorate ?? undefined,
        foundingYear: o.foundingYear ?? undefined,
        profile: o.profile
          ? {
              description: o.profile.description ?? undefined,
              latestAchievements: o.profile.latestAchievements ?? undefined,
              website: o.profile.website ?? undefined,
              contactEmail: o.profile.contactEmail ?? undefined,
              contactPhone: o.profile.contactPhone ?? undefined,
              socialLinks: (o.profile.socialLinks as Record<string, string> | null) ?? undefined,
              tags: (o.profile.tags as string[] | null) ?? undefined,
            }
          : undefined,
      }));
  }, [organizations]);

  const filteredCount = useMemo(() => {
    return entities.filter(entity => {
      if (filterType !== "All Types" && entity.type !== filterType) return false;
      if (filterGovernorate !== "All Governorates" && entity.governorate !== filterGovernorate) return false;
      if (filterKeyword) {
        const kw = filterKeyword.toLowerCase();
        return (
          entity.name.toLowerCase().includes(kw) ||
          entity.profile?.description?.toLowerCase().includes(kw) ||
          entity.governorate?.toLowerCase().includes(kw) ||
          entity.profile?.tags?.some(t => t.toLowerCase().includes(kw))
        );
      }
      return true;
    }).length;
  }, [entities, filterType, filterGovernorate, filterKeyword]);

  const handleEntityClick = useCallback((entity: MapEntity) => {
    setSelectedEntity(entity);
    setSidebarExpanded(true);
  }, []);

  const handleCloseSidebar = useCallback(() => {
    setSelectedEntity(null);
    setSidebarExpanded(false);
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col bg-background overflow-hidden">
      {/* Top bar */}
      <header className="flex-shrink-0 z-50 flex items-center justify-between px-4 py-3 bg-card/80 backdrop-blur-xl border-b border-border/50">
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
            <h1 className="text-sm font-semibold font-display text-card-foreground">
              Egypt Eco Observatory
            </h1>
          </div>
        </div>

        {/* Category legend */}
        <div className="hidden md:flex items-center gap-3">
          <Layers className="h-4 w-4 text-muted-foreground" />
          {Object.entries(CATEGORY_COLORS).map(([type, color]) => (
            <button
              key={type}
              onClick={() => setFilterType(filterType === type ? "All Types" : type)}
              className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-full transition-all ${
                filterType === type
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:text-card-foreground"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: color }}
              />
              {type}
            </button>
          ))}
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 relative overflow-hidden">
        {/* Map */}
        <div className="absolute inset-0">
          {isLoading ? (
            <div className="w-full h-full flex items-center justify-center bg-background">
              <Skeleton className="w-full h-full" />
            </div>
          ) : (
            <MapboxMap
              entities={entities}
              onEntityClick={handleEntityClick}
              filterType={filterType === "All Types" ? undefined : filterType}
              filterGovernorate={filterGovernorate === "All Governorates" ? undefined : filterGovernorate}
              filterKeyword={filterKeyword}
            />
          )}
        </div>

        {/* Filter sidebar (left) */}
        <div className="absolute top-4 left-4 z-40 w-72 max-h-[calc(100vh-8rem)]">
          <div className="bg-card/90 backdrop-blur-xl rounded-xl border border-border/50 p-4 shadow-2xl">
            <FilterControls
              filterType={filterType}
              filterGovernorate={filterGovernorate}
              filterKeyword={filterKeyword}
              onTypeChange={setFilterType}
              onGovernorateChange={setFilterGovernorate}
              onKeywordChange={setFilterKeyword}
              resultCount={filteredCount}
            />

            {/* Results list */}
            <div className="mt-4 space-y-2 overflow-y-auto max-h-[calc(100vh-22rem)]">
              {entities
                .filter(entity => {
                  if (filterType !== "All Types" && entity.type !== filterType) return false;
                  if (filterGovernorate !== "All Governorates" && entity.governorate !== filterGovernorate) return false;
                  if (filterKeyword) {
                    const kw = filterKeyword.toLowerCase();
                    return (
                      entity.name.toLowerCase().includes(kw) ||
                      entity.profile?.description?.toLowerCase().includes(kw) ||
                      entity.governorate?.toLowerCase().includes(kw) ||
                      entity.profile?.tags?.some(t => t.toLowerCase().includes(kw))
                    );
                  }
                  return true;
                })
                .slice(0, 20)
                .map(entity => (
                  <EntityCard
                    key={entity.id}
                    entity={entity}
                    onClick={() => handleEntityClick(entity)}
                  />
                ))}
              {filteredCount === 0 && !isLoading && (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  No entities match your filters
                </div>
              )}
              {filteredCount > 20 && (
                <p className="text-xs text-muted-foreground text-center pt-2">
                  Showing first 20 of {filteredCount} results
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Detail sidebar (right) */}
        <div
          className={`absolute top-4 right-4 z-40 h-[calc(100vh-8rem)] w-80 transition-transform duration-300 ${
            sidebarExpanded && selectedEntity ? "translate-x-0" : "translate-x-full"
          }`}
          style={{ transitionTimingFunction: "cubic-bezier(0.23, 1, 0.32, 1)" }}
        >
          {selectedEntity && (
            <div className="h-full bg-card/90 backdrop-blur-xl rounded-xl border border-border/50 shadow-2xl overflow-hidden">
              <EntitySidebar entity={selectedEntity} onClose={handleCloseSidebar} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
