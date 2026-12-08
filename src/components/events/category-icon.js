import {
  Activity,
  BookOpen,
  Briefcase,
  Compass,
  GraduationCap,
  HandHeart,
  Hash,
  HeartHandshake,
  MapPin,
  Mic,
  Music,
  Palette,
  Sparkles,
  Ticket,
  Trophy,
  Users,
  Utensils,
} from "lucide-react";

export default function CategoryIcon({ categoryId, className = "h-5 w-5" }) {
  switch (categoryId) {
    case "musik":
      return <Music className={className} aria-hidden="true" />;
    case "kajian":
      return <HeartHandshake className={className} aria-hidden="true" />;
    case "festival":
      return <Utensils className={className} aria-hidden="true" />;
    case "workshop":
      return <BookOpen className={className} aria-hidden="true" />;
    case "konferensi":
      return <Briefcase className={className} aria-hidden="true" />;
    case "olahraga":
      return <Activity className={className} aria-hidden="true" />;
    case "kompetisi":
      return <Trophy className={className} aria-hidden="true" />;
    case "hiburan":
      return <Mic className={className} aria-hidden="true" />;
    case "seni":
      return <Palette className={className} aria-hidden="true" />;
    case "keluarga":
      return <Users className={className} aria-hidden="true" />;
    case "wisata":
      return <Compass className={className} aria-hidden="true" />;
    case "kampus":
      return <GraduationCap className={className} aria-hidden="true" />;
    case "relawan":
      return <HandHeart className={className} aria-hidden="true" />;
    case "presale":
      return <Ticket className={className} aria-hidden="true" />;
    case "city":
      return <MapPin className={className} aria-hidden="true" />;
    case "tag":
      return <Hash className={className} aria-hidden="true" />;
    case "all":
    default:
      return <Sparkles className={className} aria-hidden="true" />;
  }
}
