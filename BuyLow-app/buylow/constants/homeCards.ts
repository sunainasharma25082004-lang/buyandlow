// All home screen card images in one place.
// image: set a URL to force that image.
// Leave image '' to use the first catalog product matching `keyword` (from the admin product data).

export type HomeCard = {
  id: string;
  name: string;
  image: string;
  keyword: string;
  route: string;
  bgColor: string;
};

// "Household & Kitchen Essentials" grid
export const ESSENTIALS_CARDS: HomeCard[] = [
  { id: 'kettles', name: 'Electric Kettles', image: '', keyword: 'kettle', route: '/category/Electronics', bgColor: '#E0F2FE' },
  { id: 'crockery', name: 'Table Crockery', image: '', keyword: 'dip bowl', route: '/category/crockry', bgColor: '#FEF3C7' },
  { id: 'kitchenware', name: 'Vegetable Choppers', image: '', keyword: 'vegetable chopper', route: '/category/crockry', bgColor: '#FFE4E6' },
  { id: 'audio', name: 'Sound & Audio', image: '', keyword: 'speaker', route: '/category/Electronics', bgColor: '#CCFBF1' },
  { id: 'stands', name: 'Napkin Stands', image: '', keyword: 'napkin stand', route: '/category/crockry', bgColor: '#FFEDD5' },
  { id: 'storage', name: 'Cutlery & Storage', image: '', keyword: 'cutlery holder', route: '/category/crockry', bgColor: '#F3E8FF' },
  { id: 'glassware', name: 'Dining Glassware', image: '', keyword: 'glass tumbler', route: '/category/crockry', bgColor: '#DBEAFE' },
  { id: 'appliances', name: 'Home Utility', image: '', keyword: 'ironing', route: '/category/Electronics', bgColor: '#DCFCE7' },
];

// "Celebrate With Direct Mill Deals" festive grid
export const FESTIVE_CARDS = {
  featured: { image: '', keyword: 'kettle' },
  kitchen: { image: '', keyword: 'tiffin' },
  crockery: { image: '', keyword: 'dip bowl' },
  audio: { image: '', keyword: 'speaker' },
  storage: { image: '', keyword: 'storage box' },
};

export type QuickPick = {
  id: string;
  label: string;
  image: string;
  keyword: string;
  route: string;
};

// "Festive Quick Picks" circle rail
export const QUICK_PICKS: QuickPick[] = [
  { id: 'kettles', label: 'Kettles', image: '', keyword: 'kettle', route: '/category/Electronics' },
  { id: 'crockery', label: 'Crockery', image: '', keyword: 'dip bowl', route: '/category/crockry' },
  { id: 'choppers', label: 'Choppers', image: '', keyword: 'vegetable chopper', route: '/category/crockry' },
  { id: 'audio', label: 'Sound & Audio', image: '', keyword: 'speaker', route: '/category/Electronics' },
  { id: 'storage', label: 'Storage', image: '', keyword: 'storage box', route: '/category/crockry' },
  { id: 'dining', label: 'Dining Set', image: '', keyword: 'rajbhog plate', route: '/category/crockry' },
  { id: 'holders', label: 'Cutlery Stand', image: '', keyword: 'cutlery holder', route: '/category/crockry' },
];
