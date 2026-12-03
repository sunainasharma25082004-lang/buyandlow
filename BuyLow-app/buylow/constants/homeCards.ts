// All home screen card images in one place.
// image: set a URL to force that image.
// Leave image '' to use the first catalog product matching `keyword` (from the admin product data).

export type HomeCard = {
  id: string;
  name: string;
  image: string;
  keyword: string;
  bgColor: string;
};

// "Household & Kitchen Essentials" grid
export const ESSENTIALS_CARDS: HomeCard[] = [
  { id: 'kettles', name: 'Electric Kettles', image: '', keyword: 'kettle', bgColor: '#E0F2FE' },
  { id: 'crockery', name: 'Table Crockery', image: '', keyword: 'dip bowl', bgColor: '#FEF3C7' },
  { id: 'kitchenware', name: 'Vegetable Choppers', image: '', keyword: 'vegetable chopper', bgColor: '#FFE4E6' },
  { id: 'audio', name: 'Sound & Audio', image: '', keyword: 'speaker', bgColor: '#CCFBF1' },
  { id: 'stands', name: 'Napkin Stands', image: '', keyword: 'napkin stand', bgColor: '#FFEDD5' },
  { id: 'storage', name: 'Cutlery & Storage', image: '', keyword: 'cutlery holder', bgColor: '#F3E8FF' },
  { id: 'glassware', name: 'Dining Glassware', image: '', keyword: 'glass tumbler', bgColor: '#DBEAFE' },
  { id: 'appliances', name: 'Home Utility', image: '', keyword: 'ironing', bgColor: '#DCFCE7' },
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
};

// "Festive Quick Picks" circle rail
export const QUICK_PICKS: QuickPick[] = [
  { id: 'kettles', label: 'Kettles', image: '', keyword: 'kettle' },
  { id: 'crockery', label: 'Crockery', image: '', keyword: 'dip bowl' },
  { id: 'choppers', label: 'Choppers', image: '', keyword: 'vegetable chopper' },
  { id: 'audio', label: 'Sound & Audio', image: '', keyword: 'speaker' },
  { id: 'storage', label: 'Storage', image: '', keyword: 'storage box' },
  { id: 'dining', label: 'Dining Set', image: '', keyword: 'rajbhog plate' },
  { id: 'holders', label: 'Cutlery Stand', image: '', keyword: 'cutlery holder' },
];

// "Bestsellers" collages: 4 most popular products + real count from each category
export type CollageCard = {
  id: string;
  title: string;
  category: string;
};

export const BESTSELLER_CARDS: CollageCard[] = [
  { id: 'crockery', title: 'Crockery & Dining', category: 'crockry' },
  { id: 'electronics', title: 'Electronics', category: 'Electronics' },
  { id: 'kitchen', title: 'Kitchen Appliances', category: 'Kitchen Appliance' },
];
