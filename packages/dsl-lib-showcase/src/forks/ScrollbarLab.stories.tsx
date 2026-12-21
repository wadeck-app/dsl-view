// @experiment ab-variant 2026-12-21 story of the throwaway scrollbar lab, deleted with it once a variant is picked
import { ScrollbarLab } from './ScrollbarLab.tsx';

export default { title: 'showcase/ScrollbarLab', component: ScrollbarLab };

// The lab has one state per variant, chosen with its floating switcher (and remembered in localStorage).
export const Default = {};
