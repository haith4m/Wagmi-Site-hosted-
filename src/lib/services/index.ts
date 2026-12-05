import { MockAuthService } from "@/lib/services/auth";
import { MockCommunityService } from "@/lib/services/community";
import { eventsDatabaseConfigured, MockEventsService, SupabaseEventsService, type EventsService } from "@/lib/services/events";
import { MockGalleryService } from "@/lib/services/gallery";
import { SupabaseProfilesService } from "@/lib/services/profiles";

export { CATEGORY_LABELS, GRADIENT_OPTIONS } from "@/lib/services/event-constants";

/**
 * Service taps — the single seam between the UI and the backend.
 *
 * Events use Supabase when project credentials are configured; mock services
 * remain available for local work without a connected backend.
 */
const auth = new MockAuthService();
const events: EventsService = eventsDatabaseConfigured() ? new SupabaseEventsService() : new MockEventsService();
const profiles = new SupabaseProfilesService();
const gallery = new MockGalleryService();
const community = new MockCommunityService();

export interface Services {
  auth: MockAuthService;
  events: EventsService;
  profiles: SupabaseProfilesService;
  gallery: MockGalleryService;
  community: MockCommunityService;
}

export const services: Services = {
  auth,
  events,
  profiles,
  gallery,
  community,
};

/** Cookie name we use in the mock session layer (Supabase swaps this in later). */
export const SESSION_COOKIE = "wagmi_session";
