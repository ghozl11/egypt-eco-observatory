import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, SlidersHorizontal } from "lucide-react";

const ENTITY_TYPES = [
  "All Types",
  "NGO",
  "Eco-Startup",
  "Research & Academia",
  "Government Body",
  "Student Activity",
];

const GOVERNORATES = [
  "All Governorates",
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

interface FilterControlsProps {
  filterType: string;
  filterGovernorate: string;
  filterKeyword: string;
  onTypeChange: (type: string) => void;
  onGovernorateChange: (gov: string) => void;
  onKeywordChange: (kw: string) => void;
  resultCount: number;
}

export default function FilterControls({
  filterType,
  filterGovernorate,
  filterKeyword,
  onTypeChange,
  onGovernorateChange,
  onKeywordChange,
  resultCount,
}: FilterControlsProps) {
  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search entities..."
          value={filterKeyword}
          onChange={e => onKeywordChange(e.target.value)}
          className="pl-10 bg-card/50 border-border/50 text-sm h-10"
        />
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2">
        <SlidersHorizontal className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        <Select value={filterType} onValueChange={onTypeChange}>
          <SelectTrigger className="flex-1 h-9 text-sm bg-card/50 border-border/50">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            {ENTITY_TYPES.map(type => (
              <SelectItem key={type} value={type}>
                {type}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filterGovernorate} onValueChange={onGovernorateChange}>
          <SelectTrigger className="flex-1 h-9 text-sm bg-card/50 border-border/50">
            <SelectValue placeholder="Governorate" />
          </SelectTrigger>
          <SelectContent>
            {GOVERNORATES.map(gov => (
              <SelectItem key={gov} value={gov}>
                {gov}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Result count */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{resultCount} entit{resultCount === 1 ? "y" : "ies"} found</span>
      </div>
    </div>
  );
}
