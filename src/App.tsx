import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Footprints,
  Gift,
  Home,
  KeyRound,
  Layers,
  Lock,
  LogOut,
  Minus,
  Package,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  User,
  UserPlus,
  Users,
  Watch,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  CategoryType,
  ClothingItem,
  ConditionType,
  getLoyaltyBadge,
  getSizesForCategory,
  isProCategory,
  LOYALTY_RULES,
  LoyaltyEventCategory,
  LoyaltyTransaction,
  RayonType,
  StockMovement,
  StudentMember,
} from './types/inventory';
import { localInventoryRepository } from './services/storageService';
import {
  downloadImportTemplate,
  exportInventoryToExcel,
  parseExcelImport,
} from './services/excelService';
import fidPointLogo from '../fidpoint.png';

const CATEGORY_ICONS: Record<CategoryType, React.ReactNode> = {
  Chaussures: <Footprints className="w-7 h-7" />,
  'Vestes / Manteaux': <Briefcase className="w-7 h-7" />,
  'T-shirts': <Shirt className="w-7 h-7" />,
  Chemises: <Tag className="w-7 h-7" />,
  Pantalons: <Layers className="w-7 h-7" />,
  'Pulls / Sweats': <ShoppingBag className="w-7 h-7" />,
  Accessoires: <Watch className="w-7 h-7" />,
};

export default function App() {
  const [items, setItems] = useState<ClothingItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [students, setStudents] = useState<StudentMember[]>([]);
  const [loyaltyTransactions, setLoyaltyTransactions] = useState<LoyaltyTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentStudentId, setCurrentStudentId] = useState<string>('');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [loginStudentId, setLoginStudentId] = useState<string>('stu-001');
  const [loginPin, setLoginPin] = useState<string>('');
  const [loginError, setLoginError] = useState<string>('');

  const [regName, setRegName] = useState<string>('');
  const [regReferent, setRegReferent] = useState<string>('');
  const [regPin, setRegPin] = useState<string>('');

  const [activeTab, setActiveTab] = useState<'vestiaire' | 'mes-points'>('vestiaire');
  const [historyFilter, setHistoryFilter] = useState<'all' | LoyaltyEventCategory>('all');

  const [selectedRayon, setSelectedRayon] = useState<RayonType | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | null>(null);
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [showExtraRayons, setShowExtraRayons] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [showOutOfStock, setShowOutOfStock] = useState(true);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'warning'; points?: number } | null>(null);

  const [formRayon, setFormRayon] = useState<RayonType>('Homme');
  const [formCategory, setFormCategory] = useState<CategoryType>('Chemises');
  const [formSize, setFormSize] = useState<string>('M');
  const [formName, setFormName] = useState('');
  const [formBrand, setFormBrand] = useState('');
  const [formCondition, setFormCondition] = useState<ConditionType>('Très bon état');
  const [formQuantity, setFormQuantity] = useState<number>(1);
  const [formImage, setFormImage] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const triggerToast = (message: string, type: 'success' | 'warning' = 'success', points?: number) => {
    setToast({ message, type, points });
    setTimeout(() => setToast(null), 3600);
  };

  useEffect(() => {
    Promise.all([
      localInventoryRepository.loadItems(),
      localInventoryRepository.loadMovements(),
      localInventoryRepository.loadStudents(),
      localInventoryRepository.loadLoyaltyTransactions(),
    ]).then(([loadedItems, loadedMovements, loadedStudents, loadedLoyaltyTx]) => {
      setItems(loadedItems);
      setMovements(loadedMovements);
      setStudents(loadedStudents);
      setLoyaltyTransactions(loadedLoyaltyTx);
      const savedSession = localInventoryRepository.getSessionStudentId();
      if (savedSession && loadedStudents.some((s) => s.id === savedSession)) {
        setCurrentStudentId(savedSession);
      } else if (loadedStudents.length > 0) {
        setLoginStudentId(loadedStudents[0].id);
      }
      setLoading(false);
    });
  }, []);

  const currentStudent = useMemo(
    () => students.find((s) => s.id === currentStudentId) || null,
    [students, currentStudentId]
  );

  const myTransactions = useMemo(() => {
    if (!currentStudent) return [];
    return loyaltyTransactions.filter((tx) => {
      if (tx.studentId !== currentStudent.id) return false;
      if (historyFilter !== 'all' && tx.category !== historyFilter) return false;
      return true;
    });
  }, [loyaltyTransactions, currentStudent, historyFilter]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const target = students.find((s) => s.id === loginStudentId);
    if (!target) {
      setLoginError('Veuillez sélectionner votre profil.');
      return;
    }
    if (target.pin !== loginPin.trim()) {
      setLoginError('Code PIN incorrect (code démo : 1234).');
      return;
    }
    setLoginError('');
    setLoginPin('');
    setCurrentStudentId(target.id);
    localInventoryRepository.setSessionStudentId(target.id);
    setActiveTab('vestiaire');
    triggerToast(`Bienvenue ${target.fullName} !`);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || regPin.trim().length < 4) return;
    const created: StudentMember = {
      id: `stu-${Date.now()}`,
      fullName: regName.trim(),
      pin: regPin.trim(),
      referent: regReferent.trim() || undefined,
      points: 0,
      daysPresent: 0,
      itemsTaken: 0,
      itemsDonated: 0,
      createdAt: new Date().toISOString(),
    };
    const updated = [...students, created];
    setStudents(updated);
    await localInventoryRepository.saveStudents(updated);
    setCurrentStudentId(created.id);
    localInventoryRepository.setSessionStudentId(created.id);
    setRegName('');
    setRegReferent('');
    setRegPin('');
    setActiveTab('vestiaire');
    triggerToast(`Compte personnel créé pour ${created.fullName} !`);
  };

  const handleLogout = () => {
    if (currentStudent) {
      setLoginStudentId(currentStudent.id);
    }
    setCurrentStudentId('');
    localInventoryRepository.setSessionStudentId('');
    setLoginPin('');
    setLoginError('');
    setSelectedRayon(null);
    setSelectedCategory(null);
    setSelectedSize(null);
    setSearchQuery('');
  };

  const awardMyLoyaltyPoints = async (
    pointsToAdd: number,
    category: LoyaltyEventCategory,
    label: string,
    counters?: { days?: number; taken?: number; donated?: number }
  ) => {
    if (!currentStudent || pointsToAdd <= 0) return 0;

    const updatedStudents = students.map((s) =>
      s.id === currentStudent.id
        ? {
            ...s,
            points: s.points + pointsToAdd,
            daysPresent: s.daysPresent + (counters?.days ?? 0),
            itemsTaken: s.itemsTaken + (counters?.taken ?? 0),
            itemsDonated: s.itemsDonated + (counters?.donated ?? 0),
          }
        : s
    );

    const tx: LoyaltyTransaction = {
      id: `loy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentId: currentStudent.id,
      studentName: currentStudent.fullName,
      category,
      label,
      points: pointsToAdd,
      timestamp: new Date().toISOString(),
    };

    const updatedTx = [tx, ...loyaltyTransactions];
    setStudents(updatedStudents);
    setLoyaltyTransactions(updatedTx);
    await localInventoryRepository.saveStudents(updatedStudents);
    await localInventoryRepository.saveLoyaltyTransactions(updatedTx);
    return pointsToAdd;
  };

  const openAddModal = () => {
    if (selectedRayon) setFormRayon(selectedRayon);
    if (selectedCategory) {
      setFormCategory(selectedCategory);
      const availableSizes = getSizesForCategory(selectedCategory);
      setFormSize(selectedSize || availableSizes[Math.floor(availableSizes.length / 2)]);
    }
    setFormName('');
    setFormBrand('');
    setFormCondition('Très bon état');
    setFormQuantity(1);
    setFormImage('');
    setIsAddModalOpen(true);
  };

  const stats = useMemo(() => {
    const totalPieces = items.reduce((acc, it) => acc + it.quantity, 0);
    const lowStockItems = items.filter((it) => it.quantity > 0 && it.quantity <= 1);
    return { totalPieces, lowStockCount: lowStockItems.length };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (!showOutOfStock && item.quantity === 0) return false;
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          (item.brand && item.brand.toLowerCase().includes(q)) ||
          item.category.toLowerCase().includes(q) ||
          item.rayon.toLowerCase().includes(q) ||
          item.size.toLowerCase().includes(q)
        );
      }
      if (selectedRayon && item.rayon !== selectedRayon) return false;
      if (selectedCategory && item.category !== selectedCategory) return false;
      if (selectedSize && item.size !== selectedSize) return false;
      return true;
    });
  }, [items, searchQuery, selectedRayon, selectedCategory, selectedSize, showOutOfStock]);

  const handleAdjustQuantity = async (id: string, delta: number) => {
    if (!currentStudent) return;
    const target = items.find((i) => i.id === id);
    if (!target) return;
    const nextQty = Math.max(0, target.quantity + delta);
    if (nextQty === target.quantity) return;

    const updated = items.map((it) =>
      it.id === id ? { ...it, quantity: nextQty, updatedAt: new Date().toISOString() } : it
    );

    const pro = isProCategory(target.category);
    let earnedPts = 0;
    if (delta < 0) {
      earnedPts = pro ? 20 : 10;
      await awardMyLoyaltyPoints(
        earnedPts,
        'prise_tenue',
        `Prise tenue (${pro ? 'Pièce Pro' : 'Quotidien'}) : ${target.name}`,
        { taken: 1 }
      );
    } else if (delta > 0) {
      earnedPts = 2 * delta;
      await awardMyLoyaltyPoints(
        earnedPts,
        'don_retour',
        `Vêtement ramené au vestiaire (${delta}×) : ${target.name}`,
        { donated: delta }
      );
    }

    const newMovement: StockMovement = {
      id: `mov-${Date.now()}`,
      itemId: target.id,
      itemName: target.name,
      rayon: target.rayon,
      size: target.size,
      delta,
      type: delta > 0 ? 'entree' : 'sortie',
      studentId: currentStudent.id,
      studentName: currentStudent.fullName,
      pointsAwarded: earnedPts,
      timestamp: new Date().toISOString(),
    };
    const updatedMovements = [newMovement, ...movements];
    setItems(updated);
    setMovements(updatedMovements);
    await localInventoryRepository.saveItems(updated);
    await localInventoryRepository.saveMovements(updatedMovements);

    triggerToast(
      delta > 0 ? `Dépôt enregistré sur votre compte` : `Tenue enregistrée sur votre compte`,
      'success',
      earnedPts
    );
  };

  const handleDeleteItem = async (id: string) => {
    const target = items.find((i) => i.id === id);
    if (!target) return;
    const updated = items.filter((i) => i.id !== id);
    setItems(updated);
    await localInventoryRepository.saveItems(updated);
    triggerToast(`Article "${target.name}" supprimé`, 'warning');
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !currentStudent) return;
    const now = new Date().toISOString();
    const qty = Math.max(1, formQuantity);
    const newItem: ClothingItem = {
      id: `art-${Date.now()}`,
      rayon: formRayon,
      category: formCategory,
      size: formSize,
      name: formName.trim(),
      brand: formBrand.trim() || undefined,
      condition: formCondition,
      quantity: qty,
      createdAt: now,
      updatedAt: now,
      imageUrl: formImage.trim() || undefined,
    };

    const earnedPts = 5 * qty;
    await awardMyLoyaltyPoints(
      earnedPts,
      'don_retour',
      `Vêtement apporté au vestiaire (${qty}× ${formCategory}) : ${newItem.name}`,
      { donated: qty }
    );

    const newMovement: StockMovement = {
      id: `mov-${Date.now()}`,
      itemId: newItem.id,
      itemName: newItem.name,
      rayon: newItem.rayon,
      size: newItem.size,
      delta: newItem.quantity,
      type: 'creation',
      studentId: currentStudent.id,
      studentName: currentStudent.fullName,
      pointsAwarded: earnedPts,
      timestamp: now,
    };
    const updatedItems = [newItem, ...items];
    const updatedMovements = [newMovement, ...movements];
    setItems(updatedItems);
    setMovements(updatedMovements);
    await localInventoryRepository.saveItems(updatedItems);
    await localInventoryRepository.saveMovements(updatedMovements);
    setIsAddModalOpen(false);
    triggerToast(`Don enregistré sur votre compte !`, 'success', earnedPts);
  };

  const handleMyAttendanceReward = async (points: number, label: string, daysIncrement: number) => {
    await awardMyLoyaltyPoints(points, 'assiduite', `Assiduité E2C : ${label}`, {
      days: daysIncrement,
    });
    triggerToast(`Assiduité validée : ${label}`, 'success', points);
  };

  const handleInviteE2CReward = async () => {
    await awardMyLoyaltyPoints(10, 'invite_e2c', 'Ramener un jeune de l’E2C au vestiaire');
    triggerToast('Merci d’avoir ramené un jeune de l’E2C !', 'success', 10);
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { items: parsed, errors } = await parseExcelImport(file);
    if (parsed.length > 0) {
      const now = new Date().toISOString();
      const created: ClothingItem[] = parsed.map((p, idx) => ({
        ...p,
        id: `art-${Date.now()}-${idx}`,
        createdAt: now,
        updatedAt: now,
      }));
      const totalImportedQty = created.reduce((acc, it) => acc + it.quantity, 0);
      const newMovement: StockMovement = {
        id: `mov-${Date.now()}`,
        itemId: 'import-batch',
        itemName: `Import Excel (${created.length} réf. / ${totalImportedQty} pièces)`,
        rayon: 'Mixte',
        size: '-',
        delta: totalImportedQty,
        type: 'import',
        timestamp: now,
      };
      const updatedItems = [...created, ...items];
      const updatedMovements = [newMovement, ...movements];
      setItems(updatedItems);
      setMovements(updatedMovements);
      await localInventoryRepository.saveItems(updatedItems);
      await localInventoryRepository.saveMovements(updatedMovements);
      triggerToast(`${created.length} articles importés (${totalImportedQty} pièces) !`);
    }
    if (errors.length > 0) {
      alert(`Import terminé avec ${errors.length} avertissement(s) :\n` + errors.join('\n'));
    }
    setIsImportModalOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleResetDemo = async () => {
    const {
      items: demoItems,
      movements: demoMovements,
      students: demoStudents,
      loyaltyTransactions: demoTx,
    } = await localInventoryRepository.resetDemoData();
    setItems(demoItems);
    setMovements(demoMovements);
    setStudents(demoStudents);
    setLoyaltyTransactions(demoTx);
    triggerToast('Données de démonstration E2C restaurées');
  };

  const currentStep = searchQuery.trim()
    ? 4
    : !selectedRayon
    ? 1
    : !selectedCategory
    ? 2
    : !selectedSize
    ? 3
    : 4;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F7F4] text-[#1B2A4A]">
        <div className="animate-pulse text-lg font-medium">Chargement du Vestiaire Solidaire E2C...</div>
      </div>
    );
  }

  if (!currentStudent) {
    return (
      <div className="min-h-screen bg-[#F8F7F4] text-[#1B2A4A] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl max-w-md w-full p-7 shadow-xl border border-slate-200/80 space-y-6"
        >
          <div className="text-center space-y-2">
            <div className="w-16 h-16 rounded-2xl bg-[#EBF3F0] flex items-center justify-center mx-auto p-2.5">
              <img src={fidPointLogo} alt="Logo Fidélité E2C" className="w-11 h-11 object-contain" />
            </div>
            <span className="inline-block text-xs font-bold uppercase tracking-widest text-[#4D7C6F]">
              Vestiaire Solidaire • Groupe 1
            </span>
            <h1 className="text-2xl font-bold text-[#1B2A4A]">Espace Personnel Stagiaire</h1>
            <p className="text-xs text-slate-500 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#4D7C6F] shrink-0" />
              <span>Vos points et votre historique sont strictement personnels.</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-[#F8F7F4] p-1 rounded-2xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setLoginError('');
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-all ${
                authMode === 'login' ? 'bg-[#1B2A4A] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setLoginError('');
              }}
              className={`py-2 rounded-xl text-xs font-bold transition-all ${
                authMode === 'register' ? 'bg-[#4D7C6F] text-white shadow-sm' : 'text-slate-600'
              }`}
            >
              Créer mon compte
            </button>
          </div>

          {authMode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Votre profil stagiaire</label>
                <select
                  value={loginStudentId}
                  onChange={(e) => {
                    setLoginStudentId(e.target.value);
                    setLoginError('');
                  }}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold bg-[#F8F7F4] text-[#1B2A4A]"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} {s.referent ? `— ${s.referent}` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Code PIN personnel (4 chiffres)</label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={loginPin}
                    onChange={(e) => {
                      setLoginPin(e.target.value);
                      setLoginError('');
                    }}
                    placeholder="••••"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-[#4D7C6F]"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">Code PIN par défaut des comptes démo : 1234</p>
              </div>

              {loginError && (
                <p className="text-xs font-semibold text-[#E06D53] bg-[#FDF1EE] px-3 py-2 rounded-xl">{loginError}</p>
              )}

              <button
                type="submit"
                className="w-full py-3 rounded-xl text-sm font-bold bg-[#1B2A4A] hover:bg-[#2A3F6E] text-white shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>Accéder à mon espace</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Prénom & Initiale *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex : Camélia R."
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4D7C6F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Référent / Formateur (opt.)</label>
                <input
                  type="text"
                  placeholder="Ex : Julie R. (Référente)"
                  value={regReferent}
                  onChange={(e) => setRegReferent(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Choisir un code PIN (4 chiffres) *</label>
                <input
                  type="password"
                  inputMode="numeric"
                  minLength={4}
                  maxLength={6}
                  required
                  placeholder="Ex : 2580"
                  value={regPin}
                  onChange={(e) => setRegPin(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm tracking-widest"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 rounded-xl text-sm font-bold bg-[#4D7C6F] hover:bg-[#385C52] text-white shadow-sm transition-colors flex items-center justify-center gap-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>Créer et ouvrir mon espace</span>
              </button>
            </form>
          )}
        </motion.div>
      </div>
    );
  }

  const myBadge = getLoyaltyBadge(currentStudent.points);

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1B2A4A] pb-16">
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg text-white text-sm font-medium ${
              toast.type === 'success' ? 'bg-[#4D7C6F]' : 'bg-[#E06D53]'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast.message}</span>
            {toast.points && toast.points > 0 && (
              <span className="inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded-full bg-white/20 text-white font-extrabold text-xs">
                <img src={fidPointLogo} alt="Points fidélité" className="w-4 h-4 object-contain" />
                +{toast.points} pts
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <header className="bg-white border-b border-slate-200/80 sticky top-0 z-30 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div
              onClick={() => {
                setActiveTab('vestiaire');
                setSelectedRayon(null);
                setSelectedCategory(null);
                setSelectedSize(null);
                setSearchQuery('');
              }}
              className="flex items-center gap-3.5 cursor-pointer group"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#1B2A4A] text-white flex items-center justify-center shadow-sm group-hover:bg-[#4D7C6F] transition-colors">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight text-[#1B2A4A]">Vestiaire Solidaire</h1>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#EBF3F0] text-[#4D7C6F]">
                    Groupe 1
                  </span>
                </div>
                <p className="text-xs text-slate-500">Espace personnel de {currentStudent.fullName}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-[#F8F7F4] p-1 rounded-2xl border border-slate-200/80 self-start lg:self-auto">
              <button
                onClick={() => setActiveTab('vestiaire')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === 'vestiaire'
                    ? 'bg-[#1B2A4A] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#1B2A4A]'
                }`}
              >
                <Package className="w-4 h-4" />
                <span>Vestiaire</span>
              </button>
              <button
                onClick={() => setActiveTab('mes-points')}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                  activeTab === 'mes-points'
                    ? 'bg-[#4D7C6F] text-white shadow-sm'
                    : 'text-slate-600 hover:text-[#1B2A4A]'
                }`}
              >
                <img src={fidPointLogo} alt="FidPoint" className="w-5 h-5 object-contain" />
                <span>Mes Points & Historique</span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full font-extrabold ${
                    activeTab === 'mes-points' ? 'bg-white/20 text-white' : 'bg-[#EBF3F0] text-[#4D7C6F]'
                  }`}
                >
                  {currentStudent.points} pts
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setIsImportModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#EBF3F0] hover:bg-[#dcebe5] text-[#385C52] transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Excel</span>
              </button>

              <button
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#1B2A4A] hover:bg-[#2A3F6E] text-white shadow-sm transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Déposer un don</span>
              </button>

              <button
                onClick={handleLogout}
                title="Se déconnecter pour protéger vos points"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-[#FDF1EE] text-slate-700 hover:text-[#E06D53] transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Déconnexion</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2.5 bg-[#F8F7F4] px-3.5 py-2 rounded-xl border border-slate-200/70">
              <img src={fidPointLogo} alt="FidPoint" className="w-6 h-6 object-contain shrink-0" />
              <span className="text-xs font-bold text-[#1B2A4A]">Connecté : {currentStudent.fullName}</span>
              <button
                onClick={() => setActiveTab('mes-points')}
                className="inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-[#4D7C6F] text-white hover:bg-[#385C52]"
              >
                {currentStudent.points} pts
              </button>
              <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${myBadge.colorClass}`}>
                {myBadge.label}
              </span>
            </div>

            {activeTab === 'vestiaire' && (
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un article, une marque, une taille..."
                  className="w-full pl-10 pr-9 py-2 bg-[#F8F7F4] border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#4D7C6F] focus:bg-white transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-sm flex items-center justify-between"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Pièces en stock</p>
              <p className="text-2xl font-bold text-[#1B2A4A] mt-0.5">{stats.totalPieces}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#EBF3F0] text-[#4D7C6F] flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-sm flex items-center justify-between"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Stock faible (1 pièce)</p>
              <p className="text-2xl font-bold text-[#E06D53] mt-0.5">{stats.lowStockCount}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-[#FDF1EE] text-[#E06D53] flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            onClick={() => setActiveTab('mes-points')}
            className="bg-white rounded-2xl p-4 border border-slate-200/70 shadow-sm flex items-center justify-between cursor-pointer hover:border-[#4D7C6F] transition-colors"
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Mes Points Fidélité</p>
              <p className="text-2xl font-bold text-[#4D7C6F] mt-0.5">{currentStudent.points} pts</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-[#EBF3F0] flex items-center justify-center p-1.5">
              <img src={fidPointLogo} alt="Logo Points Fidélité" className="w-9 h-9 object-contain" />
            </div>
          </motion.div>
        </section>

        {activeTab === 'vestiaire' && (
          <section className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm sm:text-base font-bold text-[#1B2A4A] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#4D7C6F]" />
                <span>Barème des points de fidélité</span>
              </h2>
              <button onClick={() => setActiveTab('mes-points')} className="text-xs font-bold text-[#4D7C6F] hover:underline">Voir le détail →</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {LOYALTY_RULES.map((rule) => (
                <div key={rule.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F7F4] border border-slate-200/70 px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1B2A4A] truncate">{rule.label}</p>
                    <p className="text-[10px] text-slate-400">{rule.description}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#4D7C6F] text-white text-[11px] font-extrabold shrink-0">
                    <img src={fidPointLogo} alt="" className="w-3 h-3 object-contain" />
                    +{rule.points} pts
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'mes-points' ? (
          <section className="space-y-6">
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-2xl bg-[#EBF3F0] flex items-center justify-center p-2.5 shrink-0">
                    <img src={fidPointLogo} alt="FidPoint" className="w-11 h-11 object-contain" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-xl font-bold text-[#1B2A4A]">{currentStudent.fullName}</h2>
                      <span className={`text-xs font-semibold px-3 py-0.5 rounded-full border ${myBadge.colorClass}`}>
                        {myBadge.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {currentStudent.referent || 'Parcours E2C'} • Espace individuel confidentiel
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#EBF3F0] text-[#385C52] self-start md:self-auto">
                  <img src={fidPointLogo} alt="" className="w-7 h-7 object-contain" />
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#4D7C6F]">Mon solde personnel</p>
                    <p className="text-2xl font-extrabold text-[#1B2A4A]">{currentStudent.points} points</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl p-4 bg-[#F8F7F4] border border-slate-200/60">
                  <p className="text-xs text-slate-500 font-medium">Mes jours d’assiduité validés</p>
                  <p className="text-2xl font-extrabold text-[#1B2A4A] mt-1">{currentStudent.daysPresent} jours</p>
                </div>
                <div className="rounded-2xl p-4 bg-[#F8F7F4] border border-slate-200/60">
                  <p className="text-xs text-slate-500 font-medium">Mes tenues choisies au vestiaire</p>
                  <p className="text-2xl font-extrabold text-[#1B2A4A] mt-1">{currentStudent.itemsTaken} articles</p>
                </div>
                <div className="rounded-2xl p-4 bg-[#F8F7F4] border border-slate-200/60">
                  <p className="text-xs text-slate-500 font-medium">Mes dons / retours solidaires</p>
                  <p className="text-2xl font-extrabold text-[#4D7C6F] mt-1">{currentStudent.itemsDonated} articles</p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8F7F4] border border-slate-200/70 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#1B2A4A] flex items-center gap-1.5">
                    <CalendarCheck className="w-4 h-4 text-[#4D7C6F]" />
                    <span>Enregistrer ma présence à l’école (Assiduité E2C)</span>
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    onClick={() => handleMyAttendanceReward(50, 'Présence à l’E2C', 1)}
                    className="p-3 rounded-xl text-left bg-white hover:bg-[#1B2A4A] hover:text-white border border-slate-200 transition-colors group"
                  >
                    <span className="block text-sm font-bold">+1 Journée présente</span>
                    <span className="text-xs font-semibold text-[#4D7C6F] group-hover:text-amber-300">+50 points</span>
                  </button>
                  <button
                    onClick={handleInviteE2CReward}
                    className="p-3 rounded-xl text-left bg-[#EBF3F0] hover:bg-[#4D7C6F] hover:text-white border border-[#4D7C6F]/30 transition-colors group"
                  >
                    <span className="block text-sm font-bold">Ramener un jeune de l’E2C</span>
                    <span className="text-xs font-semibold text-[#385C52] group-hover:text-white">+10 points</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-lg font-bold text-[#1B2A4A] flex items-center gap-2">
                      <Gift className="w-5 h-5 text-[#4D7C6F]" />
                      <span>Comment j’ai gagné mes points ({myTransactions.length})</span>
                    </h3>
                    <p className="text-xs text-slate-500">Historique chronologique de vos points acquis</p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {([
                      { id: 'all', label: 'Tout' },
                      { id: 'assiduite', label: 'Assiduité' },
                      { id: 'prise_tenue', label: 'Tenues prises' },
                      { id: 'don_retour', label: 'Dons / Retours' },
                      { id: 'invite_e2c', label: 'Jeunes E2C' },
                    ] as const).map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setHistoryFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                          historyFilter === tab.id
                            ? 'bg-[#1B2A4A] text-white'
                            : 'bg-[#F8F7F4] text-slate-600 hover:bg-slate-200/70'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {myTransactions.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-400">
                    Aucun gain enregistré dans cette catégorie pour le moment.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-[460px] overflow-y-auto">
                    {myTransactions.map((tx) => (
                      <div key={tx.id} className="py-3.5 flex items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                                tx.category === 'assiduite'
                                  ? 'bg-[#1B2A4A] text-white'
                                  : tx.category === 'prise_tenue'
                                  ? 'bg-sky-100 text-sky-800'
                                  : tx.category === 'invite_e2c'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-[#EBF3F0] text-[#385C52]'
                              }`}
                            >
                              {tx.category === 'assiduite'
                                ? 'Assiduité École'
                                : tx.category === 'prise_tenue'
                                ? 'Prise tenue'
                                : tx.category === 'invite_e2c'
                                ? 'Jeune E2C'
                                : 'Don / Retour'}
                            </span>
                            <span className="text-xs text-slate-400">
                              {new Date(tx.timestamp).toLocaleString('fr-FR', {
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-[#1B2A4A]">{tx.label}</p>
                        </div>

                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EBF3F0] text-[#385C52] font-extrabold text-sm shrink-0">
                          <img src={fidPointLogo} alt="" className="w-4 h-4 object-contain" />
                          +{tx.points} pts
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm h-fit space-y-4">
                <h3 className="font-bold text-base text-[#1B2A4A] flex items-center gap-2 border-b border-slate-100 pb-3">
                  <Award className="w-5 h-5 text-[#4D7C6F]" />
                  <span>Barème officiel des points</span>
                </h3>
                <div className="space-y-4">
                  {([
                    { cat: 'assiduite', title: 'Assiduité École (E2C)', badge: 'bg-[#1B2A4A] text-white' },
                    { cat: 'prise_tenue', title: 'Prise d’une tenue', badge: 'bg-sky-700 text-white' },
                    { cat: 'don_retour', title: 'Don ou Retour au vestiaire', badge: 'bg-[#4D7C6F] text-white' },
                    { cat: 'invite_e2c', title: 'Ramener un jeune de l’E2C', badge: 'bg-amber-600 text-white' },
                  ] as const).map((grp) => (
                    <div key={grp.cat} className="space-y-2">
                      <span className={`inline-block text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-lg ${grp.badge}`}>
                        {grp.title}
                      </span>
                      <div className="space-y-2">
                        {LOYALTY_RULES.filter((r) => r.category === grp.cat).map((rule) => (
                          <div
                            key={rule.id}
                            className="rounded-2xl p-3.5 bg-[#F8F7F4] border border-slate-200/70 flex items-center justify-between gap-3"
                          >
                            <div>
                              <p className="text-sm font-bold text-[#1B2A4A]">{rule.label}</p>
                              <p className="text-xs text-slate-500 mt-0.5">{rule.description}</p>
                            </div>
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-extrabold shrink-0 ${grp.badge}`}>
                              <img src={fidPointLogo} alt="" className="w-3.5 h-3.5 object-contain" />
                              +{rule.points} pts
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        ) : (
          <>
            <nav aria-label="Fil d'Ariane" className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-2xl border border-slate-200/70 shadow-sm">
              <ol className="flex flex-wrap items-center gap-1.5 text-sm">
                <li>
                  <button
                    onClick={() => {
                      setSelectedRayon(null);
                      setSelectedCategory(null);
                      setSelectedSize(null);
                      setSearchQuery('');
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-medium transition-colors ${
                      !selectedRayon && !searchQuery
                        ? 'bg-[#1B2A4A] text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Home className="w-3.5 h-3.5" />
                    <span>Accueil Vestiaire</span>
                  </button>
                </li>

                {searchQuery.trim() ? (
                  <li className="flex items-center gap-1.5">
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                    <span className="px-2.5 py-1 rounded-lg bg-[#EBF3F0] text-[#4D7C6F] font-semibold">
                      Recherche : « {searchQuery} »
                    </span>
                  </li>
                ) : (
                  <>
                    {selectedRayon && (
                      <li className="flex items-center gap-1.5">
                        <ChevronRight className="w-4 h-4 text-slate-300" />
                        <button
                          onClick={() => {
                            setSelectedCategory(null);
                            setSelectedSize(null);
                          }}
                          className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                            !selectedCategory ? 'bg-[#1B2A4A] text-white' : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {selectedRayon}
                        </button>
                      </li>
                    )}

                    {selectedCategory && (
                      <li className="flex items-center gap-1.5">
                        <ChevronRight className="w-4 h-4 text-slate-300" />
                        <button
                          onClick={() => setSelectedSize(null)}
                          className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                            !selectedSize ? 'bg-[#1B2A4A] text-white' : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {selectedCategory}
                        </button>
                      </li>
                    )}

                    {selectedSize && (
                      <li className="flex items-center gap-1.5">
                        <ChevronRight className="w-4 h-4 text-slate-300" />
                        <span className="px-2.5 py-1 rounded-lg bg-[#4D7C6F] text-white font-semibold">
                          Taille {selectedSize}
                        </span>
                      </li>
                    )}
                  </>
                )}
              </ol>

              {currentStep > 1 && (
                <button
                  onClick={() => {
                    if (searchQuery) {
                      setSearchQuery('');
                    } else if (selectedSize) {
                      setSelectedSize(null);
                    } else if (selectedCategory) {
                      setSelectedCategory(null);
                    } else if (selectedRayon) {
                      setSelectedRayon(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1B2A4A] px-2.5 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Étape précédente</span>
                </button>
              )}
            </nav>

            <AnimatePresence mode="wait">
              {currentStep === 1 && (
                <motion.section
                  key="step-1"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.22 }}
                  className="py-4 space-y-6"
                >
                  <div className="text-center max-w-xl mx-auto">
                    <span className="text-xs font-bold uppercase tracking-widest text-[#4D7C6F]">Étape 1 sur 4</span>
                    <h2 className="text-2xl sm:text-3xl font-bold text-[#1B2A4A] mt-1">Choisissez un rayon</h2>
                    <p className="text-sm text-slate-500 mt-1">
                      Sélectionnez l'espace souhaité pour choisir une tenue ou déposer un vêtement.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                    {(['Homme', 'Femme'] as RayonType[]).map((rayon) => {
                      const count = items
                        .filter((i) => i.rayon === rayon)
                        .reduce((acc, i) => acc + i.quantity, 0);
                      const isHomme = rayon === 'Homme';
                      return (
                        <motion.button
                          key={rayon}
                          whileHover={{ y: -5, scale: 1.01 }}
                          whileTap={{ scale: 0.99 }}
                          onClick={() => setSelectedRayon(rayon)}
                          className="group relative overflow-hidden bg-white rounded-3xl p-8 text-left border border-slate-200/80 shadow-sm hover:shadow-xl transition-all"
                        >
                          <div
                            className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-6 transition-colors ${
                              isHomme
                                ? 'bg-[#1B2A4A] text-white group-hover:bg-[#2A3F6E]'
                                : 'bg-[#E06D53] text-white group-hover:bg-[#cf5c42]'
                            }`}
                          >
                            <User className="w-8 h-8" />
                          </div>
                          <div className="flex items-end justify-between">
                            <div>
                              <h3 className="text-2xl font-bold text-[#1B2A4A]">Rayon {rayon}</h3>
                              <p className="text-sm text-slate-500 mt-1">
                                Tenues professionnelles, quotidien & chaussures
                              </p>
                            </div>
                            <span className="px-3.5 py-1.5 rounded-full text-sm font-bold bg-[#EBF3F0] text-[#4D7C6F]">
                              {count} pièces
                            </span>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>

                  <div className="max-w-4xl mx-auto text-center">
                    {!showExtraRayons ? (
                      <button
                        onClick={() => setShowExtraRayons(true)}
                        className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-[#1B2A4A] px-4 py-2 rounded-full bg-white border border-slate-200 shadow-sm transition-colors"
                      >
                        <Users className="w-3.5 h-3.5 text-[#4D7C6F]" />
                        <span>Afficher les rayons secondaires (Mixte / Enfant)</span>
                      </button>
                    ) : (
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2"
                      >
                        {(['Mixte', 'Enfant'] as RayonType[]).map((rayon) => {
                          const count = items
                            .filter((i) => i.rayon === rayon)
                            .reduce((acc, i) => acc + i.quantity, 0);
                          return (
                            <button
                              key={rayon}
                              onClick={() => setSelectedRayon(rayon)}
                              className="bg-white hover:border-[#4D7C6F] rounded-2xl p-5 border border-slate-200 shadow-sm flex items-center justify-between transition-all"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-[#EBF3F0] text-[#4D7C6F] flex items-center justify-center">
                                  <Users className="w-5 h-5" />
                                </div>
                                <span className="font-bold text-[#1B2A4A]">Rayon {rayon}</span>
                              </div>
                              <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-600">
                                {count} pièces
                              </span>
                            </button>
                          );
                        })}
                      </motion.div>
                    )}
                  </div>
                </motion.section>
              )}

              {currentStep === 2 && selectedRayon && (
                <motion.section
                  key="step-2"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.22 }}
                  className="py-2 space-y-6"
                >
                  <div className="text-center max-w-xl mx-auto">
                    <span className="text-xs font-bold uppercase tracking-widest text-[#4D7C6F]">
                      Étape 2 sur 4 • Rayon {selectedRayon}
                    </span>
                    <h2 className="text-2xl font-bold text-[#1B2A4A] mt-1">Quelle catégorie de vêtement ?</h2>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {CATEGORIES.map((category, idx) => {
                      const count = items
                        .filter((i) => i.rayon === selectedRayon && i.category === category)
                        .reduce((acc, i) => acc + i.quantity, 0);
                      const pro = isProCategory(category);
                      return (
                        <motion.button
                          key={category}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.03 }}
                          whileHover={{ y: -4 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => setSelectedCategory(category)}
                          className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-sm hover:shadow-md hover:border-[#4D7C6F] flex flex-col items-center text-center gap-3 transition-all group"
                        >
                          <div className="w-14 h-14 rounded-2xl bg-[#F8F7F4] group-hover:bg-[#EBF3F0] text-[#1B2A4A] group-hover:text-[#4D7C6F] flex items-center justify-center transition-colors">
                            {CATEGORY_ICONS[category]}
                          </div>
                          <div>
                            <h3 className="font-bold text-[#1B2A4A] text-base">{category}</h3>
                            <div className="flex items-center justify-center gap-1.5 mt-1.5 flex-wrap">
                              <span
                                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                                  count > 0 ? 'bg-[#EBF3F0] text-[#4D7C6F]' : 'bg-slate-100 text-slate-400'
                                }`}
                              >
                                {count} en stock
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70">
                                <img src={fidPointLogo} alt="" className="w-3 h-3 object-contain" />
                                +{pro ? 20 : 10} pts
                              </span>
                            </div>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.section>
              )}

              {currentStep === 3 && selectedRayon && selectedCategory && (
                <motion.section
                  key="step-3"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.22 }}
                  className="py-2 space-y-6"
                >
                  <div className="text-center max-w-xl mx-auto">
                    <span className="text-xs font-bold uppercase tracking-widest text-[#4D7C6F]">
                      Étape 3 sur 4 • {selectedRayon} &gt; {selectedCategory}
                    </span>
                    <h2 className="text-2xl font-bold text-[#1B2A4A] mt-1">
                      {selectedCategory === 'Chaussures' ? 'Sélectionnez une pointure' : 'Sélectionnez une taille'}
                    </h2>
                  </div>

                  <div className="flex flex-wrap justify-center gap-4 max-w-3xl mx-auto">
                    {getSizesForCategory(selectedCategory).map((size, idx) => {
                      const count = items
                        .filter(
                          (i) => i.rayon === selectedRayon && i.category === selectedCategory && i.size === size
                        )
                        .reduce((acc, i) => acc + i.quantity, 0);
                      return (
                        <motion.button
                          key={size}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: idx * 0.025 }}
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => setSelectedSize(size)}
                          className={`relative w-24 h-24 rounded-2xl border flex flex-col items-center justify-center shadow-sm transition-all ${
                            count > 0
                              ? 'bg-white border-slate-200 hover:border-[#4D7C6F] hover:shadow-md text-[#1B2A4A]'
                              : 'bg-slate-50/70 border-slate-200/60 text-slate-400 hover:border-slate-300'
                          }`}
                        >
                          <span className="text-xl font-extrabold">{size}</span>
                          <span
                            className={`mt-1.5 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              count > 0 ? 'bg-[#4D7C6F] text-white' : 'bg-slate-200/80 text-slate-500'
                            }`}
                          >
                            {count} art.
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </motion.section>
              )}

              {currentStep === 4 && (
                <motion.section
                  key="step-4"
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -16 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/70 shadow-sm">
                    <div>
                      <h2 className="text-lg font-bold text-[#1B2A4A]">
                        {searchQuery.trim()
                          ? `Résultats de recherche (${filteredItems.length})`
                          : `${selectedRayon} • ${selectedCategory} • Taille ${selectedSize}`}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Cliquez sur - pour prendre une tenue ou sur + pour déposer / retourner un article sur votre compte.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 bg-[#F8F7F4] px-3 py-2 rounded-xl cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showOutOfStock}
                          onChange={(e) => setShowOutOfStock(e.target.checked)}
                          className="rounded text-[#4D7C6F] focus:ring-[#4D7C6F]"
                        />
                        <span>Afficher les épuisés</span>
                      </label>

                      <button
                        onClick={() => exportInventoryToExcel(filteredItems, 'selection-vestiaire-e2c-g1')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#EBF3F0] text-[#385C52] hover:bg-[#dcebe5] transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Exporter cette liste</span>
                      </button>
                    </div>
                  </div>

                  {filteredItems.length === 0 ? (
                    <div className="bg-white rounded-3xl p-12 text-center border border-slate-200/70 shadow-sm space-y-4">
                      <div className="w-14 h-14 rounded-2xl bg-[#F8F7F4] text-slate-400 flex items-center justify-center mx-auto">
                        <Package className="w-7 h-7" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-[#1B2A4A]">Aucun article trouvé pour cette sélection</h3>
                        <p className="text-sm text-slate-500 mt-1">
                          Vous pouvez déposer un nouveau vêtement directement dans cette catégorie.
                        </p>
                      </div>
                      <button
                        onClick={openAddModal}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#4D7C6F] text-white hover:bg-[#385C52] transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Déposer un article ici</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {filteredItems.map((item) => {
                        const isOut = item.quantity === 0;
                        const pro = isProCategory(item.category);
                        const takePts = pro ? 20 : 10;
                        const returnPts = 2;
                        return (
                          <motion.div
                            layout
                            key={item.id}
                            className={`bg-white rounded-2xl p-4 border transition-all flex flex-col justify-between gap-4 ${
                              isOut
                                ? 'border-slate-200/60 opacity-70 bg-slate-50/60'
                                : 'border-slate-200/80 shadow-sm hover:shadow-md'
                            }`}
                          >
                            <div className="flex items-start gap-3.5">
                              {item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt={item.name}
                                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-100"
                                />
                              ) : (
                                <div className="w-16 h-16 rounded-xl bg-[#F8F7F4] text-[#1B2A4A] flex items-center justify-center shrink-0">
                                  {CATEGORY_ICONS[item.category]}
                                </div>
                              )}

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#1B2A4A] text-white">
                                    {item.rayon} • T.{item.size}
                                  </span>
                                  <span
                                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                                      item.condition === 'Neuf'
                                        ? 'bg-[#EBF3F0] text-[#4D7C6F]'
                                        : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {item.condition}
                                  </span>
                                  <span
                                    title={`Prise : +${takePts} pts • Retour/Dépôt : +${returnPts} pts`}
                                    className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200/80"
                                  >
                                    <img src={fidPointLogo} alt="" className="w-3.5 h-3.5 object-contain" />
                                    +{takePts} / +{returnPts} pts
                                  </span>
                                </div>
                                <h3 className="font-bold text-[#1B2A4A] text-sm mt-1.5 leading-snug">{item.name}</h3>
                                <p className="text-xs text-slate-400 mt-0.5">
                                  {item.brand ? `Marque : ${item.brand} • ` : ''}
                                  Ajouté le {new Date(item.createdAt).toLocaleDateString('fr-FR')}
                                </p>
                              </div>
                            </div>

                            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                              <div>
                                {isOut ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-[#FDF1EE] text-[#E06D53]">
                                    Épuisé
                                  </span>
                                ) : (
                                  <span className="text-xs font-medium text-slate-500">
                                    En stock :{' '}
                                    <strong className="text-base font-extrabold text-[#1B2A4A]">{item.quantity}</strong>
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => handleAdjustQuantity(item.id, -1)}
                                  disabled={isOut}
                                  title={`Prendre la tenue (+${takePts} pts)`}
                                  className="w-9 h-9 rounded-xl border border-slate-200 flex items-center justify-center text-[#1B2A4A] hover:bg-[#FDF1EE] hover:text-[#E06D53] hover:border-[#E06D53] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                                >
                                  <Minus className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleAdjustQuantity(item.id, 1)}
                                  title={`Retour / Dépôt (+${returnPts} pts)`}
                                  className="w-9 h-9 rounded-xl bg-[#4D7C6F] text-white flex items-center justify-center hover:bg-[#385C52] transition-colors shadow-sm"
                                >
                                  <Plus className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDeleteItem(item.id)}
                                  title="Supprimer la fiche"
                                  className="w-9 h-9 rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors ml-1"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                    </div>
                  )}
                </motion.section>
              )}
            </AnimatePresence>
          </>
        )}
      </main>

      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                <h3 className="text-lg font-bold text-[#1B2A4A]">Déposer un vêtement au vestiaire</h3>
                <button onClick={() => setIsAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateItem} className="space-y-4 mt-4">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Rayon</label>
                    <select
                      value={formRayon}
                      onChange={(e) => setFormRayon(e.target.value as RayonType)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-[#F8F7F4]"
                    >
                      <option value="Homme">Homme</option>
                      <option value="Femme">Femme</option>
                      <option value="Mixte">Mixte</option>
                      <option value="Enfant">Enfant</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Catégorie</label>
                    <select
                      value={formCategory}
                      onChange={(e) => {
                        const cat = e.target.value as CategoryType;
                        setFormCategory(cat);
                        setFormSize(getSizesForCategory(cat)[0]);
                      }}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-[#F8F7F4]"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Taille</label>
                    <select
                      value={formSize}
                      onChange={(e) => setFormSize(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-[#F8F7F4]"
                    >
                      {getSizesForCategory(formCategory).map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Nom / Description *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ex : Veste de costume bleu marine"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#4D7C6F]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Marque (opt.)</label>
                    <input
                      type="text"
                      placeholder="Ex : Celio"
                      value={formBrand}
                      onChange={(e) => setFormBrand(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">État</label>
                    <select
                      value={formCondition}
                      onChange={(e) => setFormCondition(e.target.value as ConditionType)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-[#F8F7F4]"
                    >
                      <option value="Neuf">Neuf</option>
                      <option value="Très bon état">Très bon état</option>
                      <option value="Bon état">Bon état</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Quantité</label>
                    <input
                      type="number"
                      min={1}
                      value={formQuantity}
                      onChange={(e) => setFormQuantity(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#EBF3F0]/80 border border-[#4D7C6F]/25 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1B2A4A]">
                    <img src={fidPointLogo} alt="" className="w-4 h-4 object-contain" />
                    <span>Crédité sur votre compte ({currentStudent.fullName})</span>
                  </div>
                  <span className="text-xs font-extrabold text-[#4D7C6F]">
                    +{5 * Math.max(1, formQuantity)} pts
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">URL photo miniature (optionnel)</label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={formImage}
                    onChange={(e) => setFormImage(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#4D7C6F] hover:bg-[#385C52] text-white shadow-sm"
                  >
                    Enregistrer mon don
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isImportModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 space-y-5"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="w-5 h-5 text-[#4D7C6F]" />
                  <h3 className="text-lg font-bold text-[#1B2A4A]">Import & Export Excel</h3>
                </div>
                <button onClick={() => setIsImportModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8F7F4] space-y-3">
                <h4 className="text-sm font-bold text-[#1B2A4A]">1. Exporter l'inventaire (.xlsx)</h4>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => exportInventoryToExcel(items, 'stock-complet-vestiaire-e2c-g1')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-[#1B2A4A] text-white hover:bg-[#2A3F6E]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Tout le stock ({items.length} réf.)</span>
                  </button>
                  <button
                    onClick={() => exportInventoryToExcel(filteredItems, 'selection-vestiaire-e2c-g1')}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-[#1B2A4A] hover:bg-slate-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Liste filtrée ({filteredItems.length} réf.)</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#EBF3F0]/60 border border-[#4D7C6F]/20 space-y-3">
                <h4 className="text-sm font-bold text-[#1B2A4A]">2. Importer des dons en masse (.xlsx / .csv)</h4>
                <p className="text-xs text-slate-600">
                  Colonnes : <strong>Rayon, Catégorie, Taille, Nom, État, Quantité</strong>.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={downloadImportTemplate}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-[#385C52] border border-[#4D7C6F]/30 hover:bg-[#EBF3F0]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Télécharger le modèle Excel</span>
                  </button>

                  <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[#4D7C6F] text-white hover:bg-[#385C52] cursor-pointer shadow-sm">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Importer un fichier</span>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleExcelUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex justify-end">
                <button
                  onClick={handleResetDemo}
                  className="text-xs text-slate-500 hover:text-[#1B2A4A] inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Réinitialiser les données démo</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
