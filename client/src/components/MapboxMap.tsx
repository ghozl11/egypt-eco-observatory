import { useEffect, useRef } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN;

// Category colors
export const CATEGORY_COLORS: Record<string, string> = {
  "NGO": "#22c55e",
  "Eco-Startup": "#3b82f6",
  "Research & Academia": "#a855f7",
  "Government Body": "#f59e0b",
  "Student Activity": "#f97316",
};

export const CATEGORY_ICONS: Record<string, string> = {
  "NGO": "🌿",
  "Eco-Startup": "🚀",
  "Research & Academia": "🔬",
  "Government Body": "🏛️",
  "Student Activity": "🎓",
};

export interface MapEntity {
  id: number;
  name: string;
  type: string;
  latitude: number;
  longitude: number;
  governorate?: string;
  foundingYear?: number;
  profile?: {
    description?: string;
    latestAchievements?: string;
    website?: string;
    contactEmail?: string;
    contactPhone?: string;
    socialLinks?: Record<string, string>;
    tags?: string[];
  };
}

interface MapboxMapProps {
  entities: MapEntity[];
  onEntityClick?: (entity: MapEntity) => void;
  className?: string;
  filterType?: string;
  filterGovernorate?: string;
  filterKeyword?: string;
}

export default function MapboxMap({
  entities,
  onEntityClick,
  className,
  filterType,
  filterGovernorate,
  filterKeyword,
}: MapboxMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const entitiesRef = useRef<MapEntity[]>(entities);
  entitiesRef.current = entities;

  useEffect(() => {
    if (!mapContainer.current || !MAPBOX_TOKEN) return;

    // Explicitly size the container to ensure Mapbox renders
    mapContainer.current.style.width = "100%";
    mapContainer.current.style.height = "100%";
    mapContainer.current.style.position = "absolute";
    mapContainer.current.style.top = "0";
    mapContainer.current.style.left = "0";
    mapContainer.current.style.bottom = "0";
    mapContainer.current.style.right = "0";

    // Check WebGL support
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");

    if (!gl) {
      console.error("[MapboxMap] WebGL not available - cannot render map");
      return;
    }

    mapboxgl.accessToken = MAPBOX_TOKEN;

    // Create SVG icons for each category
    const createSvgIcon = (emoji: string, color: string): HTMLCanvasElement => {
      const size = 48;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        // Draw colored circle background
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = "#1e1b4b";
        ctx.lineWidth = 2;
        ctx.stroke();
        // Draw emoji
        ctx.font = `${size * 0.5}px Arial`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(emoji, size / 2, size / 2 + 2);
      }
      return canvas;
    };

    const iconDefinitions: [string, string, string][] = [
      ["NGO", "🌿", "#22c55e"],
      ["Eco-Startup", "🚀", "#3b82f6"],
      ["Research & Academia", "🔬", "#a855f7"],
      ["Government Body", "🏛️", "#f59e0b"],
      ["Student Activity", "🎓", "#f97316"],
    ];

    const newMap = new mapboxgl.Map({
      container: mapContainer.current,
      style: "mapbox://styles/mapbox/dark-v11",
      center: [30.0444, 26.8206], // Egypt center
      zoom: 5.5,
      maxBounds: [[24.0, 21.0], [37.0, 32.0]],
      attributionControl: false,
    });

    newMap.on("error", (e) => {
      console.error("[MapboxMap] Map error:", e.error);
    });

    newMap.on("style.load", () => {
      // Register category icons
      for (const [category, emoji, color] of iconDefinitions) {
        const canvas = createSvgIcon(emoji, color);
        if (!newMap.hasImage(`${category}-icon`)) {
          const ctx2d = canvas.getContext("2d");
          const imageData = ctx2d!.getImageData(0, 0, canvas.width, canvas.height);
          newMap.addImage(`${category}-icon`, {
            width: canvas.width,
            height: canvas.height,
            data: new Uint8Array(imageData.data),
          });
        }
      }
      // Default icon
      const defaultCanvas = createSvgIcon("🌍", "#6366f1");
      if (!newMap.hasImage("default-icon")) {
        const ctx2d = defaultCanvas.getContext("2d");
        const imageData = ctx2d!.getImageData(0, 0, defaultCanvas.width, defaultCanvas.height);
        newMap.addImage("default-icon", {
          width: defaultCanvas.width,
          height: defaultCanvas.height,
          data: new Uint8Array(imageData.data),
        });
      }
    });



    newMap.addControl(new mapboxgl.AttributionControl(), "bottom-right");
    newMap.addControl(new mapboxgl.NavigationControl(), "top-right");

    newMap.on("load", () => {
      newMap.addSource("entities", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [],
        },
        cluster: true,
        clusterMaxZoom: 14,
        clusterRadius: 50,
      });

      // Cluster circles
      newMap.addLayer({
        id: "clusters",
        type: "circle",
        source: "entities",
        filter: ["has", "point_count"],
        paint: {
          "circle-color": [
            "step",
            ["get", "point_count"],
            "#6366f1",
            10,
            "#8b5cf6",
            50,
            "#a855f7",
          ],
          "circle-radius": ["step", ["get", "point_count"], 20, 10, 30, 50, 40],
          "circle-stroke-width": 2,
          "circle-stroke-color": "#1e1b4b",
        },
      });

      // Cluster count
      newMap.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "entities",
        filter: ["has", "point_count"],
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["DIN Offc Pro Medium", "Arial Unicode MS Bold"],
          "text-size": 14,
        },
        paint: {
          "text-color": "#ffffff",
        },
      });

      // Individual entity points with category icons (SVG symbols)
      newMap.addLayer({
        id: "unclustered-point",
        type: "symbol",
        source: "entities",
        filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": [
            "coalesce",
            ["concat", ["get", "type"], "-icon"],
            "default-icon",
          ],
          "icon-size": 0.6,
          "icon-anchor": "bottom",
          "icon-allow-overlap": false,
          "icon-ignore-placement": false,
          "text-field": ["get", "name"],
          "text-font": ["DIN Offc Pro Medium", "Arial Unicode MS Bold"],
          "text-size": 10,
          "text-offset": [0, 1.2],
          "text-anchor": "top",
          "text-max-width": 8,
          "text-allow-overlap": false,
          "text-ignore-placement": false,
        },
        paint: {
          "text-color": "#ffffff",
          "text-halo-color": "#0f172a",
          "text-halo-width": 2,
        },
      });

      // Click on cluster
      newMap.on("click", "clusters", (e) => {
        const features = newMap.queryRenderedFeatures(e.point, {
          layers: ["clusters"],
        });
        const clusterId = features[0]?.properties?.cluster_id;
        if (clusterId) {
          const source = newMap.getSource("entities") as mapboxgl.GeoJSONSource;
          source.getClusterExpansionZoom(clusterId, (err, zoom) => {
            if (err) return;
            const coordinates = (features[0]?.geometry as GeoJSON.Point).coordinates as [number, number];
            newMap.easeTo({
              center: coordinates as mapboxgl.LngLatLike,
              zoom: zoom ?? (newMap.getZoom() + 1),
            });
          });
        }
      });

      // Click on entity
      newMap.on("click", "unclustered-point", (e) => {
        const features = newMap.queryRenderedFeatures(e.point, {
          layers: ["unclustered-point"],
        });
        if (features.length > 0 && onEntityClick) {
          const props = features[0].properties;
          const entity = entitiesRef.current.find(ent => ent.id === props?.id);
          if (entity) {
            onEntityClick(entity);
          }
        }
      });

      newMap.on("mouseenter", "unclustered-point", () => {
        if (newMap.getCanvas()) {
          newMap.getCanvas().style.cursor = "pointer";
        }
      });
      newMap.on("mouseleave", "unclustered-point", () => {
        if (newMap.getCanvas()) {
          newMap.getCanvas().style.cursor = "";
        }
      });

      // Apply filtered data
      updateMapData();
    });

    map.current = newMap;

    // Resize after mount to handle any layout timing issues
    requestAnimationFrame(() => {
      newMap.resize();
    });

    // Watch for container resize
    const observer = new ResizeObserver(() => {
      newMap.resize();
    });
    observer.observe(mapContainer.current);

    return () => {
      observer.disconnect();
      newMap.remove();
    };
  }, []);

  const getFilteredEntities = () => {
    return entitiesRef.current.filter(entity => {
      if (filterType && entity.type !== filterType) return false;
      if (filterGovernorate && entity.governorate !== filterGovernorate) return false;
      if (filterKeyword) {
        const kw = filterKeyword.toLowerCase();
        const nameMatch = entity.name.toLowerCase().includes(kw);
        const descMatch = entity.profile?.description?.toLowerCase().includes(kw) ?? false;
        const tagMatch = entity.profile?.tags?.some(t => t.toLowerCase().includes(kw)) ?? false;
        const govMatch = entity.governorate?.toLowerCase().includes(kw) ?? false;
        if (!nameMatch && !descMatch && !tagMatch && !govMatch) return false;
      }
      return true;
    });
  };

  const updateMapData = () => {
    if (!map.current || !map.current.isStyleLoaded()) return;

    const filtered = getFilteredEntities();
    const source = map.current.getSource("entities") as mapboxgl.GeoJSONSource;

    const geojsonData: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: filtered.map(entity => ({
        type: "Feature" as const,
        geometry: {
          type: "Point" as const,
          coordinates: [entity.longitude, entity.latitude],
        },
        properties: {
          id: entity.id,
          name: entity.name,
          type: entity.type,
          governorate: entity.governorate,
          foundingYear: entity.foundingYear,
        },
      })),
    };

    source.setData(geojsonData);

    // Fit bounds to show all entities
    if (filtered.length > 0) {
      const coordinates: [number, number][] = filtered.map(e => [e.longitude, e.latitude] as [number, number]);
      const bounds = new mapboxgl.LngLatBounds(
        coordinates[0] as mapboxgl.LngLatLike,
        coordinates[0] as mapboxgl.LngLatLike
      );
      coordinates.forEach(coord => bounds.extend(coord as mapboxgl.LngLatLike));
      map.current.fitBounds(bounds, {
        padding: 80,
        maxZoom: 12,
        duration: 1000,
      });
    }
  };

  // Update when filters change
  useEffect(() => {
    updateMapData();
  }, [entities, filterType, filterGovernorate, filterKeyword]);

  return (
    <div
      ref={mapContainer}
      className={`w-full h-full rounded-xl overflow-hidden ${className || ""}`}
      style={{ minHeight: "500px" }}
    />
  );
}
