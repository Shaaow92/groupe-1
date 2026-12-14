import * as XLSX from 'xlsx';
import {
  CATEGORIES,
  CategoryType,
  ClothingItem,
  ConditionType,
  RayonType,
} from '../types/inventory';

export function exportInventoryToExcel(items: ClothingItem[], filenamePrefix = 'vestiaire-e2c-g1') {
  const rows = items.map((item) => ({
    Rayon: item.rayon,
    Catégorie: item.category,
    Taille: item.size,
    Nom: item.name,
    Marque: item.brand || '',
    État: item.condition,
    Quantité: item.quantity,
    Statut: item.quantity > 0 ? 'Disponible' : 'Épuisé',
    'Date ajout': new Date(item.createdAt).toLocaleDateString('fr-FR'),
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 12 },
    { wch: 22 },
    { wch: 10 },
    { wch: 42 },
    { wch: 18 },
    { wch: 16 },
    { wch: 12 },
    { wch: 14 },
    { wch: 14 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Stock Vestiaire');

  const dateTag = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filenamePrefix}-${dateTag}.xlsx`);
}

export function downloadImportTemplate() {
  const templateRows = [
    {
      Rayon: 'Homme',
      Catégorie: 'Chemises',
      Taille: 'L',
      Nom: 'Chemise bleue coton entretien',
      Marque: 'Celio',
      État: 'Très bon état',
      Quantité: 3,
    },
    {
      Rayon: 'Femme',
      Catégorie: 'Chaussures',
      Taille: '39',
      Nom: 'Ballerines noires cuir souple',
      Marque: 'Eram',
      État: 'Neuf',
      Quantité: 2,
    },
  ];

  const guideRows = [
    { Colonne: 'Rayon', Valeurs_Autorisées: 'Homme, Femme, Mixte, Enfant' },
    { Colonne: 'Catégorie', Valeurs_Autorisées: CATEGORIES.join(', ') },
    { Colonne: 'Taille', Valeurs_Autorisées: 'XS, S, M, L, XL, XXL ou pointure 36 à 46 pour Chaussures' },
    { Colonne: 'Nom', Valeurs_Autorisées: 'Libellé descriptif du vêtement (obligatoire)' },
    { Colonne: 'Marque', Valeurs_Autorisées: 'Optionnel' },
    { Colonne: 'État', Valeurs_Autorisées: 'Neuf, Très bon état, Bon état' },
    { Colonne: 'Quantité', Valeurs_Autorisées: 'Nombre entier positif (ex: 1, 2, 5)' },
  ];

  const wb = XLSX.utils.book_new();
  const wsData = XLSX.utils.json_to_sheet(templateRows);
  wsData['!cols'] = [{ wch: 12 }, { wch: 22 }, { wch: 10 }, { wch: 36 }, { wch: 16 }, { wch: 16 }, { wch: 12 }];
  const wsGuide = XLSX.utils.json_to_sheet(guideRows);
  wsGuide['!cols'] = [{ wch: 16 }, { wch: 65 }];

  XLSX.utils.book_append_sheet(wb, wsData, 'Modèle Import');
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Guide Colonnes');
  XLSX.writeFile(wb, 'modele-import-vestiaire-e2c.xlsx');
}

export async function parseExcelImport(file: File): Promise<{ items: Omit<ClothingItem, 'id' | 'createdAt' | 'updatedAt'>[]; errors: string[] }> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });

  const validRayons: RayonType[] = ['Homme', 'Femme', 'Mixte', 'Enfant'];
  const validConditions: ConditionType[] = ['Neuf', 'Très bon état', 'Bon état'];
  const items: Omit<ClothingItem, 'id' | 'createdAt' | 'updatedAt'>[] = [];
  const errors: string[] = [];

  rawRows.forEach((row, idx) => {
    const lineNum = idx + 2;
    const rayonRaw = String(row['Rayon'] ?? row['rayon'] ?? '').trim();
    const catRaw = String(row['Catégorie'] ?? row['Categorie'] ?? row['category'] ?? '').trim();
    const sizeRaw = String(row['Taille'] ?? row['taille'] ?? '').trim().toUpperCase();
    const nameRaw = String(row['Nom'] ?? row['nom'] ?? row['Description'] ?? '').trim();
    const brandRaw = String(row['Marque'] ?? row['marque'] ?? '').trim();
    const condRaw = String(row['État'] ?? row['Etat'] ?? row['état'] ?? 'Très bon état').trim();
    const qtyRaw = Number(row['Quantité'] ?? row['Quantite'] ?? row['quantité'] ?? 1);

    if (!nameRaw) {
      errors.push(`Ligne ${lineNum} : le champ "Nom" est vide.`);
      return;
    }

    const matchedRayon = validRayons.find((r) => r.toLowerCase() === rayonRaw.toLowerCase()) || 'Mixte';
    const matchedCategory =
      CATEGORIES.find((c) => c.toLowerCase() === catRaw.toLowerCase()) || ('Accessoires' as CategoryType);
    const matchedCondition =
      validConditions.find((c) => c.toLowerCase() === condRaw.toLowerCase()) || 'Très bon état';

    items.push({
      rayon: matchedRayon,
      category: matchedCategory,
      size: sizeRaw || (matchedCategory === 'Chaussures' ? '40' : 'M'),
      name: nameRaw,
      brand: brandRaw || undefined,
      condition: matchedCondition,
      quantity: Number.isFinite(qtyRaw) && qtyRaw >= 0 ? Math.floor(qtyRaw) : 1,
    });
  });

  return { items, errors };
}
