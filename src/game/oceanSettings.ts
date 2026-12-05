// Safe presentation/feel controls: these do NOT change permanent site addresses.
export const SCENERY_SPACING = 15; // Minimum scenery-center separation; lower = more islands.
export const BOAT_SPEED = 10; // World units per second, independent of zoom and frame rate.
export const BOAT_TURN_RESPONSE = 8; // Lower = softer/slower turns; higher = quicker turns.
export const BOAT_SCALE = 0.7;
export const BOAT_CLEARANCE = 1.3; // Hull clearance outside each island's dry-land bounding box.
export const STEER_LOOKAHEAD = 12; // Local route distance used to slip around islands.
export const HOLD_TO_SAIL_MS = 240; // Separates quick island taps from steering holds.
export const STEER_DEAD_ZONE = 18; // Pixels around the boat where holding stays still.
