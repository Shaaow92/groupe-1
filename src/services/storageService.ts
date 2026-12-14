import { ClothingItem, LoyaltyTransaction, StockMovement, StudentMember } from '../types/inventory';
import {
  INITIAL_ITEMS,
  INITIAL_LOYALTY_TRANSACTIONS,
  INITIAL_MOVEMENTS,
  INITIAL_STUDENTS,
} from '../data/mockData';

const ITEMS_KEY = 'e2c_vestiaire_g1_items_v2';
const MOVEMENTS_KEY = 'e2c_vestiaire_g1_movements_v2';
const STUDENTS_KEY = 'e2c_vestiaire_g1_students_v2';
const LOYALTY_TX_KEY = 'e2c_vestiaire_g1_loyalty_tx_v2';
const SESSION_KEY = 'e2c_vestiaire_g1_session_student_id_v2';

export interface InventoryRepository {
  loadItems(): Promise<ClothingItem[]>;
  saveItems(items: ClothingItem[]): Promise<void>;
  loadMovements(): Promise<StockMovement[]>;
  saveMovements(movements: StockMovement[]): Promise<void>;
  loadStudents(): Promise<StudentMember[]>;
  saveStudents(students: StudentMember[]): Promise<void>;
  loadLoyaltyTransactions(): Promise<LoyaltyTransaction[]>;
  saveLoyaltyTransactions(transactions: LoyaltyTransaction[]): Promise<void>;
  getSessionStudentId(): string;
  setSessionStudentId(studentId: string): void;
  resetDemoData(): Promise<{
    items: ClothingItem[];
    movements: StockMovement[];
    students: StudentMember[];
    loyaltyTransactions: LoyaltyTransaction[];
  }>;
}

export const localInventoryRepository: InventoryRepository = {
  async loadItems(): Promise<ClothingItem[]> {
    try {
      const raw = localStorage.getItem(ITEMS_KEY);
      if (!raw) {
        localStorage.setItem(ITEMS_KEY, JSON.stringify(INITIAL_ITEMS));
        return INITIAL_ITEMS;
      }
      return JSON.parse(raw) as ClothingItem[];
    } catch {
      return INITIAL_ITEMS;
    }
  },

  async saveItems(items: ClothingItem[]): Promise<void> {
    localStorage.setItem(ITEMS_KEY, JSON.stringify(items));
  },

  async loadMovements(): Promise<StockMovement[]> {
    try {
      const raw = localStorage.getItem(MOVEMENTS_KEY);
      if (!raw) {
        localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(INITIAL_MOVEMENTS));
        return INITIAL_MOVEMENTS;
      }
      return JSON.parse(raw) as StockMovement[];
    } catch {
      return INITIAL_MOVEMENTS;
    }
  },

  async saveMovements(movements: StockMovement[]): Promise<void> {
    localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(movements.slice(0, 50)));
  },

  async loadStudents(): Promise<StudentMember[]> {
    try {
      const raw = localStorage.getItem(STUDENTS_KEY);
      if (!raw) {
        localStorage.setItem(STUDENTS_KEY, JSON.stringify(INITIAL_STUDENTS));
        return INITIAL_STUDENTS;
      }
      return JSON.parse(raw) as StudentMember[];
    } catch {
      return INITIAL_STUDENTS;
    }
  },

  async saveStudents(students: StudentMember[]): Promise<void> {
    localStorage.setItem(STUDENTS_KEY, JSON.stringify(students));
  },

  async loadLoyaltyTransactions(): Promise<LoyaltyTransaction[]> {
    try {
      const raw = localStorage.getItem(LOYALTY_TX_KEY);
      if (!raw) {
        localStorage.setItem(LOYALTY_TX_KEY, JSON.stringify(INITIAL_LOYALTY_TRANSACTIONS));
        return INITIAL_LOYALTY_TRANSACTIONS;
      }
      return JSON.parse(raw) as LoyaltyTransaction[];
    } catch {
      return INITIAL_LOYALTY_TRANSACTIONS;
    }
  },

  async saveLoyaltyTransactions(transactions: LoyaltyTransaction[]): Promise<void> {
    localStorage.setItem(LOYALTY_TX_KEY, JSON.stringify(transactions.slice(0, 120)));
  },

  getSessionStudentId(): string {
    return localStorage.getItem(SESSION_KEY) || '';
  },

  setSessionStudentId(studentId: string): void {
    if (studentId) {
      localStorage.setItem(SESSION_KEY, studentId);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  },

  async resetDemoData() {
    localStorage.setItem(ITEMS_KEY, JSON.stringify(INITIAL_ITEMS));
    localStorage.setItem(MOVEMENTS_KEY, JSON.stringify(INITIAL_MOVEMENTS));
    localStorage.setItem(STUDENTS_KEY, JSON.stringify(INITIAL_STUDENTS));
    localStorage.setItem(LOYALTY_TX_KEY, JSON.stringify(INITIAL_LOYALTY_TRANSACTIONS));
    return {
      items: INITIAL_ITEMS,
      movements: INITIAL_MOVEMENTS,
      students: INITIAL_STUDENTS,
      loyaltyTransactions: INITIAL_LOYALTY_TRANSACTIONS,
    };
  },
};
