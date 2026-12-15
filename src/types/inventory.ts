export type RayonType = 'Homme' | 'Femme' | 'Mixte' | 'Enfant';

export type CategoryType =
  | 'Chaussures'
  | 'Vestes / Manteaux'
  | 'T-shirts'
  | 'Chemises'
  | 'Pantalons'
  | 'Pulls / Sweats'
  | 'Accessoires';

export type ConditionType = 'Neuf' | 'Très bon état' | 'Bon état';

export interface ClothingItem {
  id: string;
  rayon: RayonType;
  category: CategoryType;
  size: string;
  name: string;
  brand?: string;
  condition: ConditionType;
  quantity: number;
  createdAt: string;
  updatedAt: string;
  imageUrl?: string;
}

export interface StockMovement {
  id: string;
  itemId: string;
  itemName: string;
  rayon: RayonType;
  size: string;
  delta: number;
  type: 'entree' | 'sortie' | 'creation' | 'import';
  studentId?: string;
  studentName?: string;
  pointsAwarded?: number;
  timestamp: string;
}

export type LoyaltyEventCategory = 'assiduite' | 'prise_tenue' | 'don_retour' | 'invite_e2c';

export interface StudentMember {
  id: string;
  fullName: string;
  pin: string;
  referent?: string;
  points: number;
  daysPresent: number;
  itemsTaken: number;
  itemsDonated: number;
  createdAt: string;
}

export interface LoyaltyTransaction {
  id: string;
  studentId: string;
  studentName: string;
  category: LoyaltyEventCategory;
  label: string;
  points: number;
  timestamp: string;
}

export interface LoyaltyRule {
  id: string;
  category: LoyaltyEventCategory;
  label: string;
  description: string;
  points: number;
}

export const LOYALTY_RULES: LoyaltyRule[] = [
  {
    id: 'presence-e2c',
    category: 'assiduite',
    label: 'Présence à l’E2C',
    description: 'Journée de présence validée à l’école',
    points: 50,
  },
  {
    id: 'take-std',
    category: 'prise_tenue',
    label: 'Prise d’un vêtement du quotidien',
    description: 'T-shirt, pull, pantalon ou accessoire au vestiaire',
    points: 10,
  },
  {
    id: 'take-pro',
    category: 'prise_tenue',
    label: 'Prise d’une tenue pro / entretien',
    description: 'Veste, manteau, chemise ou chaussures de ville',
    points: 20,
  },
  {
    id: 'don-vetement',
    category: 'don_retour',
    label: 'Vêtement apporté au vestiaire (don)',
    description: 'Par vêtement propre et en bon état apporté',
    points: 5,
  },
  {
    id: 'retour-vetement',
    category: 'don_retour',
    label: 'Vêtement ramené au vestiaire (retour)',
    description: 'Par vêtement rendu après emprunt',
    points: 2,
  },
  {
    id: 'invite-jeune-e2c',
    category: 'invite_e2c',
    label: 'Ramener un jeune de l’E2C',
    description: 'Accompagner un jeune de l’E2C au vestiaire solidaire',
    points: 10,
  },
];

export function isProCategory(category: CategoryType): boolean {
  return category === 'Vestes / Manteaux' || category === 'Chemises' || category === 'Chaussures';
}

export function getLoyaltyBadge(points: number): { label: string; colorClass: string } {
  if (points >= 500) {
    return { label: 'Ambassadeur Solidaire', colorClass: 'bg-amber-100 text-amber-800 border-amber-300' };
  }
  if (points >= 250) {
    return { label: 'Engagé', colorClass: 'bg-[#EBF3F0] text-[#385C52] border-[#4D7C6F]/30' };
  }
  if (points >= 100) {
    return { label: 'Actif', colorClass: 'bg-sky-50 text-sky-700 border-sky-200' };
  }
  return { label: 'Participant', colorClass: 'bg-slate-100 text-slate-600 border-slate-200' };
}

export const CATEGORIES: CategoryType[] = [
  'Chaussures',
  'Vestes / Manteaux',
  'T-shirts',
  'Chemises',
  'Pantalons',
  'Pulls / Sweats',
  'Accessoires',
];

export const CLOTHING_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
export const SHOE_SIZES = ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46'];

export function getSizesForCategory(category: CategoryType): string[] {
  if (category === 'Chaussures') return SHOE_SIZES;
  if (category === 'Accessoires') return ['Unique', ...CLOTHING_SIZES];
  return CLOTHING_SIZES;
}
