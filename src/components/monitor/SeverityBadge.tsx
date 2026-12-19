/**
 * The damage-severity pill now lives with the rest of the severity system in
 * components/severity.tsx (colour + icon + word). Re-exported here so the
 * monitoring screens keep their import path.
 */
export { SeverityBadge, DamageIcon, damageClasses } from '../severity'
