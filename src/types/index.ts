/**
 * WAGMI Club — domain models.
 *
 * These types mirror the Supabase schema we intend to ship with.
 * Services use Supabase for configured, database-backed features and retain
 * mock implementations for local development without project credentials.
 */

export type AdminRole = "super_admin" | "event_manager" | "content_moderator" | "member";

export type EventCategory =
  | "Community Run"
  | "Training Session"
  | "Race"
  | "Social"
  | "Community Event"
  | "Special Event"
  // Legacy values stay supported while existing admin records are migrated.
  | "Run"
  | "Trail"
  | "Strength"
  | "Community"
  | "Recovery";

export type EventStatus = "draft" | "published" | "archived";

export type EventRecurrenceUnit = "days" | "weeks" | "months";

export interface EventRecurrence {
  frequency: "weekly" | "custom";
  interval: number;
  unit: EventRecurrenceUnit;
  endDate: string | null;
  forever: boolean;
}

export type RsvpStatus = "going" | "interested" | "canceled";

export type ContentStatus = "published" | "pending" | "removed";

export interface User {
  id: string;
  email: string;
  username: string;
  displayName: string;
  role: AdminRole;
  avatarUrl: string | null;
  createdAt: string;
}

export interface Profile {
  id: string;
  userId: string;
  displayName: string;
  firstName?: string;
  lastName?: string;
  username: string;
  bio: string;
  location: string;
  avatarUrl: string | null;
  runningExperience?: "starting" | "occasional" | "regular" | "race_training" | null;
  runningReasons?: string[];
  runningGoals?: string[];
  onboardingCompletedAt?: string | null;
  runningInterests: string[];
  favouriteActivities: string[];
  streak: number;
  joinedAt: string;
}

export interface Event {
  id: string;
  /** Root event ID shared by all occurrences in a recurring series. */
  seriesId?: string | null;
  recurrence?: EventRecurrence | null;
  title: string;
  slug: string;
  category: EventCategory;
  /** ISO date, YYYY-MM-DD */
  date: string;
  /** 24h clock, HH:MM */
  time: string;
  /** 24h clock, HH:MM. Optional until supplied by the event editor. */
  endTime?: string | null;
  location: string;
  address?: string | null;
  meetingPoint?: string | null;
  mapsUrl?: string | null;
  registrationUrl?: string | null;
  registrationLabel?: string | null;
  cancelled?: boolean;
  description: string;
  capacity: number;
  attending: number;
  featured: boolean;
  published: boolean;
  status: EventStatus;
  /** Supabase Storage URL once wired up; null while using mock gradients. */
  imageUrl: string | null;
  /** Tailwind gradient classes used as a placeholder until real images exist. */
  imageClass: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventInput {
  recurrence?: EventRecurrence | null;
  title: string;
  category: EventCategory;
  date: string;
  time: string;
  endTime?: string | null;
  location: string;
  address?: string | null;
  meetingPoint?: string | null;
  mapsUrl?: string | null;
  registrationUrl?: string | null;
  registrationLabel?: string | null;
  cancelled?: boolean;
  description: string;
  capacity: number;
  featured: boolean;
  published: boolean;
  imageUrl?: string | null;
  imageClass?: string;
}

/** An RSVP / attendance record. */
export interface EventParticipant {
  id: string;
  eventId: string;
  userId: string;
  displayName: string;
  status: RsvpStatus;
  plusGuests: number;
  confirmedAt: string;
}

export interface RsvpInput {
  userId: string;
  displayName: string;
  status: RsvpStatus;
  plusGuests?: number;
}

export interface GalleryItem {
  id: string;
  title: string;
  caption: string;
  tag: string;
  imageUrl: string | null;
  imageClass: string;
  status: ContentStatus;
  uploadedBy: string | null;
  createdAt: string;
}

export interface GalleryItemInput {
  title: string;
  caption: string;
  tag: string;
  imageUrl?: string | null;
  imageClass?: string;
}

export type GalleryAlbumStatus = "draft" | "published";

export interface GalleryPhoto {
  id: string;
  albumId: string;
  originalName: string;
  altText: string;
  caption: string;
  mimeType: string;
  fileSize: number;
  width: number;
  height: number;
  position: number;
  thumbnailUrl: string;
  displayUrl: string;
  downloadUrl: string;
}

export interface GalleryAlbum {
  id: string;
  slug: string;
  title: string;
  description: string;
  eventId: string | null;
  eventTitle: string | null;
  eventCategory: string | null;
  eventDate: string | null;
  raceProgramme: string | null;
  year: number;
  photographerCredit: string;
  coverPhotoId: string | null;
  status: GalleryAlbumStatus;
  publishedAt: string | null;
  photos: GalleryPhoto[];
  photoCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface GalleryAdminAlbum extends GalleryAlbum {
  permissionConfirmed: boolean;
  permissionNote: string;
}

export interface GalleryAlbumInput {
  title: string;
  slug: string;
  description: string;
  eventId: string | null;
  eventTitle: string | null;
  eventCategory: string | null;
  eventDate: string | null;
  raceProgramme: string | null;
  year: number;
  photographerCredit: string;
  coverPhotoId: string | null;
  status: GalleryAlbumStatus;
  permissionConfirmed: boolean;
  permissionNote: string;
}

export type EditorialStatus = "draft" | "published";

export interface Programme {
  id: string;
  slug: string;
  title: string;
  raceName: string;
  raceDate: string;
  communityPlaces: number;
  introduction: string;
  purpose: string;
  objectives: string[];
  raceInformation: string;
  trainingJourney: string;
  updates: string;
  heroPhotoUrl: string | null;
  additionalPhotoUrls: string[];
  videoEmbeds: string[];
  featured: boolean;
  status: EditorialStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ProgrammeInput {
  slug: string;
  title: string;
  raceName: string;
  raceDate: string;
  communityPlaces: number;
  introduction: string;
  purpose: string;
  objectives: string[];
  raceInformation: string;
  trainingJourney: string;
  updates: string;
  heroPhotoUrl: string | null;
  additionalPhotoUrls: string[];
  videoEmbeds: string[];
  featured: boolean;
  status: EditorialStatus;
}

export const RUNNER_STORY_CATEGORIES = [
  "First Race",
  "Personal Milestones",
  "Why I Run",
  "Overcoming Setbacks",
  "Community Stories",
  "Race Diaries",
] as const;

export type RunnerStoryCategory = (typeof RUNNER_STORY_CATEGORIES)[number];

export interface RunnerStory {
  id: string;
  slug: string;
  title: string;
  runnerName: string;
  category: RunnerStoryCategory;
  profilePhotoUrl: string | null;
  content: string;
  additionalPhotoUrls: string[];
  videoEmbeds: string[];
  programmeId: string | null;
  publicationDate: string | null;
  tags: string[];
  consentConfirmed: boolean;
  consentNote: string;
  consentRecordedAt: string | null;
  consentRecordedBy: string | null;
  status: EditorialStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RunnerStoryInput {
  slug: string;
  title: string;
  runnerName: string;
  category: RunnerStoryCategory;
  profilePhotoUrl: string | null;
  content: string;
  additionalPhotoUrls: string[];
  videoEmbeds: string[];
  programmeId: string | null;
  publicationDate: string | null;
  tags: string[];
  consentConfirmed: boolean;
  consentNote: string;
  status: EditorialStatus;
}

export interface CommunityContent {
  id: string;
  authorId: string;
  authorName: string;
  title: string;
  body: string;
  likes: number;
  comments: number;
  status: ContentStatus;
  createdAt: string;
}

export interface CommunityInput {
  title: string;
  body: string;
  authorId: string;
  authorName: string;
}

export interface MetricCard {
  label: string;
  value: string;
  change: string;
}

export interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  status: "Admin" | "Member";
  lastActive: string;
}

export interface AdminEventRow {
  id: string;
  title: string;
  date: string;
  status: "Published" | "Draft";
  attendees: number;
}

export interface DashboardSummary {
  totalEvents: number;
  publishedEvents: number;
  totalMembers: number;
  totalRsvps: number;
}

/* ------------------------------------------------------------------ */
/* Legacy aliases — kept so existing views can migrate incrementally.  */
/* ------------------------------------------------------------------ */

export type UserProfile = Profile;
export type EventItem = Event;
export type CommunityPost = CommunityContent;
