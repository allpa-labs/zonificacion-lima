// One stroke weight and one 20 px grid for every icon.
import type { ReactNode } from 'react';
const icon = (d: ReactNode) => () => <svg className="icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;

export const LayersIcon = icon(<><path d="m10 3 7 3.8-7 3.8-7-3.8z" /><path d="m3 10.2 7 3.8 7-3.8M3 13.6l7 3.8 7-3.8" /></>);
export const ZoningIcon = icon(<><path d="M3 4.5h6.2v5H3zM12 4.5h5v8h-5zM3 12.3h6.2v3.2H3zM12 15.3h5" /></>);
export const HeightsIcon = icon(<><path d="M2.5 16.5h15M4.5 16.5V11h3v5.5M8.8 16.5V3.5h3.4v13M13.5 16.5V8h2.8v8.5" /></>);
export const SunIcon = icon(<><circle cx="10" cy="10" r="3.2" /><path d="M10 2.6v1.7M10 15.7v1.7M2.6 10h1.7M15.7 10h1.7M4.8 4.8 6 6M14 14l1.2 1.2M15.2 4.8 14 6M6 14l-1.2 1.2" /></>);
export const StreetsIcon = icon(<><path d="M5.6 3 3.4 17M14.4 3l2.2 14M10 3.4v2.4M10 8.8v2.4M10 14.2v2.6" /></>);
export const ParkIcon = icon(<><path d="M7 16.5v-4.2M7 12.5a4 4 0 1 1 0-8 4 4 0 0 1 0 8zM12.5 16.5v-6h5v6M2.5 16.5h15" /></>);
export const SearchIcon = icon(<><circle cx="9" cy="9" r="5" /><path d="m12.8 12.8 3.7 3.7" /></>);
export const CloseIcon = icon(<path d="m5.5 5.5 9 9M14.5 5.5l-9 9" />);
export const PullIcon = icon(<path d="m6.5 7.5 3.5-3.5 3.5 3.5M6.5 12.5l3.5 3.5 3.5-3.5" />);
export const PlanIcon = icon(<><path d="M3.5 3.5h13v13h-13zM3.5 9h5V3.5M8.5 12.5v4M12 9h4.5" /></>);
export const ModelIcon = icon(<><path d="m10 2.8 6.3 3.6v7.2L10 17.2l-6.3-3.6V6.4zM3.7 6.4 10 10l6.3-3.6M10 10v7.2" /></>);
export const DrawIcon = icon(<><path d="M4.5 15.5 6 5.5l9.5 2-2 8z" /><g fill="currentColor" stroke="none"><circle cx="4.5" cy="15.5" r="1.7" /><circle cx="6" cy="5.5" r="1.7" /><circle cx="15.5" cy="7.5" r="1.7" /><circle cx="13.5" cy="15.5" r="1.7" /></g></>);
export const UndoIcon = icon(<path d="M7 4 3.8 7.2 7 10.4M4 7.2h7.2a4.4 4.4 0 0 1 0 8.8H8" />);
export const BalanceIcon = icon(<><path d="m10 2.8 7 5.1-2.7 8.3H5.7L3 7.9z" /><path d="m10 6.6 3.8 2.5-2.2 4.2-3.8-.6-1.1-3.4z" fill="currentColor" stroke="none" /></>);
export const InfoIcon = icon(<><circle cx="10" cy="10" r="7.6" /><path d="M10 9.4v4.6M10 6.1v.2" /></>);
export const RuleIcon = icon(<><path d="M3.5 16.5v-5h4v5M8 16.5V7.5h4v9M12.5 16.5v-6h4v6M2.5 16.5h15" /><path d="M10 5V2.5M8.6 3.8 10 2.4l1.4 1.4" /></>);
export const CountIcon = icon(<><path d="M3 6.5h3l1.2-2h5.6l1.2 2h3v9H3z" /><circle cx="10" cy="10.8" r="2.6" /></>);
export const NextDoorIcon = icon(<><path d="M2.5 16.5h15M4 16.5v-5h4.5v5M11.5 16.5V4H16v12.5" /><path d="M11 6.5 7 9.4" strokeDasharray="1.5 2" /></>);
export const ShareIcon = icon(<><path d="M10 12.5V3M6.8 5.9 10 2.8l3.2 3.1" /><path d="M6 9H4.5v8h11V9H14" /></>);
export const LinkIcon = icon(<path d="M8.4 11.6a3 3 0 0 0 4.3 0l2.6-2.6a3 3 0 0 0-4.3-4.3l-.9.9M11.6 8.4a3 3 0 0 0-4.3 0L4.7 11A3 3 0 0 0 9 15.3l.9-.9" />);
export const SheetIcon = icon(<><path d="M5 2.8h7l3 3v11.4H5z" /><path d="M7.5 9h5M7.5 11.6h5M7.5 14.2h3" /></>);
export const PaperIcon = icon(<><path d="M4 10.4 8 14l8-8.4" /></>);
export const MinusIcon = icon(<path d="M5 10h10" />);
export const PlusIcon = icon(<path d="M5 10h10M10 5v10" />);
