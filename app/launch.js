// Which locations DUZA is open in right now.
// Put the exact university name inside the brackets, for example:
//   export const LAUNCH_LOCATIONS = ['University of Ibadan']
// To open more places later, add more names.
// To open EVERYWHERE again, leave the brackets empty: []
export const LAUNCH_LOCATIONS = ['Kwara State University']

export function isLaunchOpen(name) {
  if (LAUNCH_LOCATIONS.length === 0) return true
  return LAUNCH_LOCATIONS.includes(String(name || ''))
}