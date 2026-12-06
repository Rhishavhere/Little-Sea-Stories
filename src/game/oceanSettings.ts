// Safe presentation/feel controls: these do NOT change permanent site addresses.
export const SCENERY_SPACING = 15; // Minimum scenery-center separation; lower = more islands.
export const BOAT_SPEED = 10; // World units per second, independent of zoom and frame rate.
export const BOAT_TURN_RESPONSE = 8; // Lower = softer/slower turns; higher = quicker turns.
export const BOAT_SCALE = 0.7;
export const BOAT_CLEARANCE = 1.3; // Hull clearance outside each island's dry-land bounding box.
export const STEER_LOOKAHEAD = 12; // Local route distance used to slip around islands.
export const HOLD_TO_SAIL_MS = 240; // Separates quick island taps from steering holds.
export const STEER_DEAD_ZONE = 18; // Pixels around the boat where holding stays still.
export const PREVIEW_HEIGHT_RATIO = 0.3; // Same island height/radius ratio under the shared camera.

// Wildlife. Toggles affect visuals; seagulls off also stops their flight-triggered calls.
export const FISH_ENABLED = false;
export const FISH_OPACITY = 0.23; // 0–1, underwater silhouette visibility.
export const SEAGULLS_ENABLED = true;
export const SEAGULL_MAX_ACTIVE = 4;
export const SEAGULL_INITIAL_DELAY = 6; // Seconds before the first offscreen arrival.
export const SEAGULL_INTERVAL_MIN = 10; // Seconds between new flights.
export const SEAGULL_INTERVAL_MAX = 30;
export const SEAGULL_SPEED = 3.2; // World units/second. Zoom never changes an active flight.
export const SEAGULL_SPAWN_MARGIN = 4; // World units beyond the visible edge, including wings.

// Water palette and saturation (water only; 0 = grayscale, 1 = original, >1 = richer).
export const WATER_DEEP_COLOR = '#137eaa';
export const WATER_BLUE_COLOR = '#209fbd';
export const WATER_LAGOON_COLOR = '#4dcfbd';
export const WATER_SHALLOW_COLOR = '#8cddc5';
export const WATER_SATURATION = 1;
export const WATER_ANIMATION_SPEED = 1; // 0 freezes water shading, not sailing/wildlife.

// Surface wave math. These are artistic shading waves, not physical displacement.
export const WAVE_SPATIAL_SCALE = 1; // Higher = smaller, more frequent ripples/glints.
export const WAVE_SPEED = 1; // Surface glint movement multiplier; 0 holds their motion.
export const WAVE_DISTORTION = 0.65; // Bend in the main wave pattern.
export const WAVE_GLINT_STRENGTH = 1; // 0 hides sparkles.
export const SHORE_WAVE_AMPLITUDE = 0.055;
export const SHORE_WAVE_SPEED = 0.7;
export const CAUSTICS_STRENGTH = 1;
export const GLAZE_STRENGTH = 0.11;
export const REEF_STRENGTH = 1; // 0 hides the seabed reef shading.
export const BOAT_RIPPLE_STRENGTH = 0.16;
export const BOAT_RIPPLE_FREQUENCY = 10;
export const BOAT_RIPPLE_SPEED = 1.6;

// World-space foam behind the boat, independent of surface wave shading.
export const BOAT_WAKE_ENABLED = true;
export const BOAT_WAKE_OPACITY = 0.5;
export const BOAT_WAKE_LIFETIME = 4.5; // Seconds for old foam to fade after stopping.
export const BOAT_WAKE_SPREAD = 0.34; // Sideways expansion per second.
