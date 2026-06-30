/**
 * @module modules/academy
 * "My Academy" — the enrolled-classes home (the shell the Stage 3 Class Home
 * plugs into). Pure enrollment logic (select) + the server data composition.
 */
export {
  orderEnrolled,
  orderManaged,
  resolveAcademyLanding,
  classHomeHref,
  type EnrolledClass,
  type ManagedCourse,
  type AcademyLanding,
} from './select';
export { getMyAcademy, getMyCourses, type MyAcademy } from './data';
